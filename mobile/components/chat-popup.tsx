import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import type { ScrollViewInstance, TextStyle, ViewStyle } from "react-native";
import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiRequest, getErrorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";

type Channel = {
  id: string;
  name: string;
  type: "TEXT" | "AUDIO";
  organization: { name: string };
  project: { name: string } | null;
  conferences: { id: string; title: string; status: string }[];
};

type Message = {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string; name: string | null };
};

type OnlineMember = {
  user: { id: string; name: string; presenceStatus: "ONLINE" | "AWAY" };
  organization: { id: string; name: string };
};

export function ChatPopup() {
  const { token, user } = useSession();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const drawerWidth = Math.min(width * 0.92, 544);
  const drawerTranslateX = useRef(new Animated.Value(-drawerWidth)).current;
  const messagesRef = useRef<ScrollViewInstance>(null);
  const [visible, setVisible] = useState(false);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [onlineMembers, setOnlineMembers] = useState<OnlineMember[]>([]);
  const [currentUserId, setCurrentUserId] = useState(user?.id ?? "");
  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [newChannelName, setNewChannelName] = useState("");
  const [newChannelType, setNewChannelType] = useState<"TEXT" | "AUDIO">("TEXT");
  const [showCreator, setShowCreator] = useState(false);
  const [textExpanded, setTextExpanded] = useState(true);
  const [voiceExpanded, setVoiceExpanded] = useState(true);
  const [error, setError] = useState("");
  const [loadingChannels, setLoadingChannels] = useState(false);
  const [sending, setSending] = useState(false);
  const [channelBusy, setChannelBusy] = useState(false);
  const canManage = user?.role === "OWNER" || user?.role === "ADMIN";
  const activeConference = selectedChannel?.conferences.find(
    (conference) => conference.status === "LIVE" || conference.status === "SCHEDULED",
  );
  const conferenceIsLive = activeConference?.status === "LIVE";
  const textChannels = channels.filter((channel) => channel.type === "TEXT");
  const voiceChannels = channels.filter((channel) => channel.type === "AUDIO");
  const otherOnlineMembers = onlineMembers.filter((member) => member.user.id !== (currentUserId || user?.id));

  const styles = useMemo(() => StyleSheet.create({
    launcher: {
      position: "absolute",
      right: 18,
      width: 54,
      height: 54,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 27,
      backgroundColor: colors.primaryStrong,
      borderWidth: 1,
      borderColor: colors.border,
      elevation: 7,
      shadowColor: "#000",
      shadowOpacity: 0.22,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
    },
    overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.42)" },
    drawer: {
      flex: 1,
      flexDirection: "row",
      borderRightWidth: 1,
      borderRightColor: colors.border,
      backgroundColor: colors.background,
    },
    presenceRail: {
      width: 62,
      alignItems: "center",
      paddingHorizontal: 8,
      borderRightWidth: 1,
      borderRightColor: colors.border,
      backgroundColor: colors.surfaceMuted,
    },
    onlineLabel: { marginBottom: 14, color: colors.muted, fontSize: 9, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase" },
    avatar: {
      width: 38,
      height: 38,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 10,
      borderRadius: 19,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    avatarText: { color: colors.primary, fontSize: 11, fontWeight: "700" },
    onlineDot: { position: "absolute", right: 0, bottom: 0, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.success, borderWidth: 2, borderColor: colors.surfaceMuted },
    main: { flex: 1, minWidth: 0, paddingHorizontal: 12, backgroundColor: colors.background },
    header: {
      minHeight: 65,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerCopy: { flex: 1 },
    eyebrow: { color: colors.primary, fontSize: 9, fontWeight: "700", letterSpacing: 1.4, textTransform: "uppercase" },
    title: { marginTop: 4, color: colors.text, fontSize: 19, fontWeight: "700" },
    headerButton: {
      width: 34,
      height: 34,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      backgroundColor: colors.surface,
    },
    headerButtonText: { color: colors.text, fontSize: 20, fontWeight: "600" },
    createForm: {
      marginTop: 10,
      padding: 10,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      backgroundColor: colors.surface,
    },
    createTitle: { color: colors.primary, fontSize: 10, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase" },
    input: {
      minHeight: 42,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 9,
      backgroundColor: colors.background,
      color: colors.text,
      fontSize: 14,
    },
    createInput: { marginTop: 9 },
    formActions: { flexDirection: "row", gap: 8, marginTop: 8 },
    smallButton: {
      minHeight: 34,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 10,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 9,
      backgroundColor: colors.surfaceMuted,
    },
    primaryButton: { borderColor: colors.accent, backgroundColor: colors.accent },
    smallButtonText: { color: colors.text, fontSize: 11, fontWeight: "700" },
    primaryButtonText: { color: "#17251c", fontSize: 11, fontWeight: "700" },
    channelGroups: { maxHeight: 190, marginTop: 10 },
    section: { marginBottom: 8, padding: 7, borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.surface },
    sectionHeader: { minHeight: 34, flexDirection: "row", alignItems: "center", gap: 8 },
    sectionTitle: { flex: 1, color: colors.muted, fontSize: 10, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase" },
    sectionMark: { color: colors.primary, fontSize: 14, fontWeight: "700" },
    channelRow: { minHeight: 37, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 8, borderRadius: 8 },
    selectedChannelRow: { backgroundColor: colors.surfaceMuted },
    channelName: { flex: 1, color: colors.text, fontSize: 13 },
    channelMeta: { color: colors.muted, fontSize: 10 },
    emptyChannels: { paddingHorizontal: 8, paddingVertical: 8, color: colors.muted, fontSize: 11 },
    addButton: { width: 28, height: 28, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border, borderRadius: 8 },
    addButtonText: { color: colors.primary, fontSize: 19, lineHeight: 21 },
    selectedPanel: {
      flex: 1,
      minHeight: 180,
      marginTop: 4,
      padding: 10,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      backgroundColor: colors.surface,
    },
    selectedHeader: { marginBottom: 8, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
    selectedType: { color: colors.primary, fontSize: 9, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase" },
    selectedName: { marginTop: 3, color: colors.text, fontSize: 16, fontWeight: "700" },
    selectedDetail: { marginTop: 3, color: colors.muted, fontSize: 10 },
    noSelection: { flex: 1, alignItems: "center", justifyContent: "center", padding: 12 },
    noSelectionText: { marginTop: 10, color: colors.muted, fontSize: 12, textAlign: "center" },
    conference: { marginBottom: 8, padding: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.surfaceMuted },
    conferenceLabel: { color: colors.primary, fontSize: 9, fontWeight: "700", letterSpacing: 0.9, textTransform: "uppercase" },
    conferenceTitle: { marginTop: 3, color: colors.text, fontSize: 12, fontWeight: "600" },
    conferenceActions: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 7 },
    messages: { flex: 1, minHeight: 40 },
    messageCard: { marginBottom: 7, padding: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 9, backgroundColor: colors.background },
    messageAuthor: { color: colors.primary, fontSize: 10, fontWeight: "700" },
    messageBody: { marginTop: 3, color: colors.text, fontSize: 12, lineHeight: 17 },
    emptyMessages: { paddingVertical: 8, color: colors.muted, fontSize: 11 },
    composer: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 },
    messageInput: { flex: 1, minHeight: 40, maxHeight: 76, fontSize: 12 },
    sendButton: { minHeight: 40, alignItems: "center", justifyContent: "center", paddingHorizontal: 10, borderRadius: 9, backgroundColor: colors.accent },
    sendText: { color: "#17251c", fontSize: 11, fontWeight: "700" },
    error: { marginTop: 7, color: colors.danger, fontSize: 11 },
    disabled: { opacity: 0.5 },
  }), [colors]);

  const loadChannels = useCallback(async () => {
    if (!token) return [];
    const result = await apiRequest<{ channels: Channel[] }>("/api/audio/channels", token);
    setChannels(result.channels);
    setSelectedChannel((current) => current
      ? result.channels.find((channel) => channel.id === current.id) ?? null
      : null);
    return result.channels;
  }, [token]);

  useEffect(() => {
    if (!visible || !token) return;
    let active = true;
    async function loadPopupData() {
      setLoadingChannels(true);
      try {
        const [channelResult, presenceResult] = await Promise.all([
          apiRequest<{ channels: Channel[] }>("/api/audio/channels", token),
          apiRequest<{ currentUserId: string; members: OnlineMember[] }>("/api/presence", token),
        ]);
        if (!active) return;
        setChannels(channelResult.channels);
        setSelectedChannel((current) => current
          ? channelResult.channels.find((channel) => channel.id === current.id) ?? null
          : null);
        setCurrentUserId(presenceResult.currentUserId);
        setOnlineMembers(presenceResult.members);
        setError("");
      } catch (reason) {
        if (active) setError(getErrorMessage(reason));
      } finally {
        if (active) setLoadingChannels(false);
      }
    }
    void loadPopupData();
    const interval = setInterval(() => { void loadPopupData(); }, 30_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [token, visible]);

  useEffect(() => {
    if (!visible || !token || !selectedChannel) return;
    const channelId = selectedChannel.id;
    let active = true;
    async function refreshMessages() {
      try {
        const result = await apiRequest<{ messages: Message[] }>(
          `/api/audio/channels/${channelId}/messages`,
          token,
        );
        if (active) setMessages(result.messages);
      } catch (reason) {
        if (active) setError(getErrorMessage(reason));
      }
    }
    void refreshMessages();
    const interval = setInterval(() => { void refreshMessages(); }, 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [selectedChannel?.id, token, visible]);

  function openDrawer() {
    setVisible(true);
    Animated.timing(drawerTranslateX, { toValue: 0, duration: 260, useNativeDriver: true }).start();
  }

  function closeDrawer() {
    Animated.timing(drawerTranslateX, { toValue: -drawerWidth, duration: 220, useNativeDriver: true }).start(({ finished }) => {
      if (finished) setVisible(false);
    });
  }

  async function sendMessage() {
    if (!token || !selectedChannel || !draft.trim() || sending) return;
    setSending(true);
    setError("");
    try {
      const result = await apiRequest<{ message: Message }>(
        `/api/audio/channels/${selectedChannel.id}/messages`,
        token,
        { method: "POST", body: { body: draft.trim() } },
      );
      setMessages((current) => current.some((message) => message.id === result.message.id)
        ? current
        : [...current, result.message]);
      setDraft("");
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setSending(false);
    }
  }

  async function createChannel() {
    if (!token || newChannelName.trim().length < 2) return;
    setChannelBusy(true);
    setError("");
    try {
      await apiRequest("/api/audio/channels", token, {
        method: "POST",
        body: { name: newChannelName.trim(), type: newChannelType },
      });
      setNewChannelName("");
      setShowCreator(false);
      await loadChannels();
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setChannelBusy(false);
    }
  }

  async function toggleConference() {
    if (!token || !selectedChannel) return;
    setChannelBusy(true);
    setError("");
    try {
      await apiRequest("/api/audio/conferences", token, {
        method: "POST",
        body: {
          channelId: selectedChannel.id,
          title: `${selectedChannel.name} conference`,
          status: activeConference ? "ENDED" : "LIVE",
          scheduledFor: null,
        },
      });
      const refreshedChannels = await loadChannels();
      setSelectedChannel(refreshedChannels.find((channel) => channel.id === selectedChannel.id) ?? null);
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setChannelBusy(false);
    }
  }

  function selectChannel(channel: Channel) {
    setMessages([]);
    setDraft("");
    setError("");
    setSelectedChannel(channel);
  }

  function openVoiceChannel() {
    if (!selectedChannel) return;
    closeDrawer();
    router.push(`/channel/${selectedChannel.id}`);
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open team messages"
        accessibilityHint="Opens text and voice channels"
        accessibilityState={{ expanded: visible }}
        onPress={visible ? closeDrawer : openDrawer}
        style={[styles.launcher, { bottom: insets.bottom + 76 }]}
      >
        <SymbolView
          name={{ ios: "bubble.left.and.bubble.right.fill", android: "forum", web: "forum" }}
          tintColor={colors.onPrimary}
          size={23}
        />
      </Pressable>

      <Modal
        visible={visible}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={closeDrawer}
      >
        <View style={styles.overlay}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close team messages"
            onPress={closeDrawer}
            style={StyleSheet.absoluteFill}
          />
          <Animated.View
            style={[
              styles.drawer,
              {
                width: drawerWidth,
                paddingTop: insets.top + 10,
                paddingBottom: insets.bottom + 10,
                transform: [{ translateX: drawerTranslateX }],
              },
            ]}
          >
            <ScrollView
              style={styles.presenceRail}
              contentContainerStyle={{ alignItems: "center", paddingTop: 5 }}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.onlineLabel}>Online</Text>
              {otherOnlineMembers.length === 0 ? (
                <Text style={[styles.channelMeta, { textAlign: "center" }]}>No teammates online.</Text>
              ) : otherOnlineMembers.map((member) => (
                <View
                  accessibilityLabel={`${member.user.name}, ${member.user.presenceStatus.toLowerCase()}`}
                  key={`${member.organization.id}-${member.user.id}`}
                  style={styles.avatar}
                >
                  <Text style={styles.avatarText}>{getInitials(member.user.name)}</Text>
                  <View style={[styles.onlineDot, member.user.presenceStatus === "AWAY" && { backgroundColor: colors.accent }]} />
                </View>
              ))}
            </ScrollView>

            <View style={styles.main}>
              <View style={styles.header}>
                <View style={styles.headerCopy}>
                  <Text style={styles.eyebrow}>Workspace</Text>
                  <Text style={styles.title}>Channels</Text>
                </View>
                {canManage ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Create channel"
                    onPress={() => {
                      setNewChannelType("TEXT");
                      setShowCreator((current) => !current);
                    }}
                    style={styles.headerButton}
                  >
                    <Text style={styles.addButtonText}>+</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close team messages"
                  onPress={closeDrawer}
                  style={styles.headerButton}
                >
                  <Text style={styles.headerButtonText}>×</Text>
                </Pressable>
              </View>

              {showCreator ? (
                <View style={styles.createForm}>
                  <Text style={styles.createTitle}>New {newChannelType === "TEXT" ? "text" : "voice"} channel</Text>
                  <TextInput
                    accessibilityLabel="Channel name"
                    value={newChannelName}
                    onChangeText={setNewChannelName}
                    placeholder="Channel name"
                    placeholderTextColor={colors.placeholder}
                    style={[styles.input, styles.createInput]}
                  />
                  <View style={styles.formActions}>
                    <Pressable
                      accessibilityRole="button"
                      disabled={channelBusy || newChannelName.trim().length < 2}
                      onPress={() => void createChannel()}
                      style={[styles.smallButton, styles.primaryButton, (channelBusy || newChannelName.trim().length < 2) && styles.disabled]}
                    >
                      <Text style={styles.primaryButtonText}>{channelBusy ? "Creating..." : "Create"}</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={() => setShowCreator(false)} style={styles.smallButton}>
                      <Text style={styles.smallButtonText}>Cancel</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Change channel type to ${newChannelType === "TEXT" ? "voice" : "text"}`}
                      onPress={() => setNewChannelType((current) => current === "TEXT" ? "AUDIO" : "TEXT")}
                      style={styles.smallButton}
                    >
                      <Text style={styles.smallButtonText}>{newChannelType === "TEXT" ? "Text" : "Voice"}</Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}

              <ScrollView style={styles.channelGroups} contentContainerStyle={{ paddingBottom: 3 }} showsVerticalScrollIndicator>
                <ChannelGroup
                  title="Text channels"
                  marker="#"
                  expanded={textExpanded}
                  onToggle={() => setTextExpanded((current) => !current)}
                  onAdd={canManage ? () => { setNewChannelType("TEXT"); setShowCreator(true); } : undefined}
                  channels={textChannels}
                  selectedId={selectedChannel?.id}
                  loading={loadingChannels}
                  onSelect={selectChannel}
                  styles={styles}
                />
                <ChannelGroup
                  title="Voice channels"
                  marker="◉"
                  expanded={voiceExpanded}
                  onToggle={() => setVoiceExpanded((current) => !current)}
                  onAdd={canManage ? () => { setNewChannelType("AUDIO"); setShowCreator(true); } : undefined}
                  channels={voiceChannels}
                  selectedId={selectedChannel?.id}
                  loading={loadingChannels}
                  onSelect={selectChannel}
                  styles={styles}
                />
              </ScrollView>

              {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

              <View style={styles.selectedPanel}>
                {!selectedChannel ? (
                  <View style={styles.noSelection}>
                    <SymbolView
                      name={{ ios: "bubble.left.and.bubble.right.fill", android: "forum", web: "forum" }}
                      tintColor={colors.primary}
                      size={25}
                    />
                    <Text style={styles.noSelectionText}>Select a channel to start chatting.</Text>
                  </View>
                ) : (
                  <>
                    <View style={styles.selectedHeader}>
                      <Text style={styles.selectedType}>{selectedChannel.type === "TEXT" ? "Text" : "Voice"}</Text>
                      <Text numberOfLines={1} style={styles.selectedName}>{selectedChannel.name}</Text>
                      <Text numberOfLines={1} style={styles.selectedDetail}>
                        {selectedChannel.organization.name}{selectedChannel.project ? ` · ${selectedChannel.project.name}` : ""}
                      </Text>
                    </View>
                    {selectedChannel.type === "AUDIO" ? (
                      <View style={styles.conference}>
                        <Text style={styles.conferenceLabel}>Conference</Text>
                        <Text numberOfLines={1} style={styles.conferenceTitle}>
                          {activeConference?.title ?? "No live conference yet"}
                        </Text>
                        <View style={styles.conferenceActions}>
                          {canManage ? (
                            <Pressable
                              accessibilityRole="button"
                              disabled={channelBusy}
                              onPress={() => void toggleConference()}
                              style={[styles.smallButton, styles.primaryButton, channelBusy && styles.disabled]}
                            >
                              <Text style={styles.primaryButtonText}>
                                {channelBusy ? "Working..." : activeConference ? "End conference" : "Start conference"}
                              </Text>
                            </Pressable>
                          ) : null}
                          {conferenceIsLive ? (
                            <Pressable accessibilityRole="button" onPress={openVoiceChannel} style={styles.smallButton}>
                              <Text style={styles.smallButtonText}>Join voice</Text>
                            </Pressable>
                          ) : null}
                        </View>
                      </View>
                    ) : null}
                    <ScrollView
                      ref={messagesRef}
                      style={styles.messages}
                      contentContainerStyle={{ paddingBottom: 2 }}
                      keyboardShouldPersistTaps="handled"
                      onContentSizeChange={() => messagesRef.current?.scrollToEnd({ animated: true })}
                    >
                      {messages.length === 0 ? <Text style={styles.emptyMessages}>No messages yet. Start the conversation.</Text> : null}
                      {messages.map((message) => (
                        <View key={message.id} style={styles.messageCard}>
                          <Text style={styles.messageAuthor}>{message.author.name || "Team member"}</Text>
                          <Text style={styles.messageBody}>{message.body}</Text>
                        </View>
                      ))}
                    </ScrollView>
                    <View style={styles.composer}>
                      <TextInput
                        accessibilityLabel="Message this channel"
                        value={draft}
                        onChangeText={setDraft}
                        onSubmitEditing={() => void sendMessage()}
                        placeholder="Message this channel"
                        placeholderTextColor={colors.placeholder}
                        returnKeyType="send"
                        style={[styles.input, styles.messageInput]}
                      />
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Send message"
                        disabled={!draft.trim() || sending}
                        onPress={() => void sendMessage()}
                        style={[styles.sendButton, (!draft.trim() || sending) && styles.disabled]}
                      >
                        <Text style={styles.sendText}>{sending ? "..." : "Send"}</Text>
                      </Pressable>
                    </View>
                  </>
                )}
              </View>
            </View>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}

function ChannelGroup({
  title,
  marker,
  expanded,
  onToggle,
  onAdd,
  channels,
  selectedId,
  loading,
  onSelect,
  styles,
}: {
  title: string;
  marker: string;
  expanded: boolean;
  onToggle: () => void;
  onAdd?: () => void;
  channels: Channel[];
  selectedId?: string;
  loading: boolean;
  onSelect: (channel: Channel) => void;
  styles: ChannelGroupStyles;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={onToggle}
          style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}
        >
          <Text style={styles.sectionMark}>{marker}</Text>
          <Text style={styles.sectionTitle}>{title}</Text>
          <Text style={styles.channelMeta}>{expanded ? "−" : "+"}</Text>
        </Pressable>
        {onAdd ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Add ${title.toLowerCase()}`} onPress={onAdd} style={styles.addButton}>
            <Text style={styles.addButtonText}>+</Text>
          </Pressable>
        ) : null}
      </View>
      {expanded ? (
        <View>
          {channels.length === 0 ? (
            <Text style={styles.emptyChannels}>{loading ? "Loading channels..." : `No ${title.toLowerCase()} yet.`}</Text>
          ) : channels.map((channel) => (
            <Pressable
              key={channel.id}
              accessibilityRole="button"
              accessibilityLabel={`Open ${channel.type === "TEXT" ? "text" : "voice"} channel ${channel.name}`}
              accessibilityState={{ selected: selectedId === channel.id }}
              onPress={() => onSelect(channel)}
              style={({ pressed }) => [
                styles.channelRow,
                selectedId === channel.id && styles.selectedChannelRow,
                pressed && { opacity: 0.75 },
              ]}
            >
              <Text style={styles.sectionMark}>{marker}</Text>
              <Text numberOfLines={1} style={styles.channelName}>{channel.name}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function getInitials(name: string | null) {
  const initials = (name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  return initials || "?";
}

type ChannelGroupStyles = {
  section: ViewStyle;
  sectionHeader: ViewStyle;
  sectionTitle: TextStyle;
  sectionMark: TextStyle;
  channelMeta: TextStyle;
  addButton: ViewStyle;
  addButtonText: TextStyle;
  emptyChannels: TextStyle;
  channelRow: ViewStyle;
  selectedChannelRow: ViewStyle;
  channelName: TextStyle;
};
