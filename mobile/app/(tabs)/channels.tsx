import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "expo-router";
import { Animated, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { SymbolView } from "expo-symbols";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ActionButton, Card, Field, Muted, Notice, Screen, useUiStyles } from "@/components/ui";
import { apiRequest, getErrorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";

type Channel = {
  id: string; name: string; type: "TEXT" | "AUDIO"; description: string | null;
  organization: { name: string }; project: { name: string } | null;
  conferences: { id: string; title: string; status: string }[];
};
type Organization = { id: string; name: string; members: { role: string }[] };

export default function ChannelsScreen() {
  const { token } = useSession();
  const { colors } = useTheme();
  const uiStyles = useUiStyles();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [channels, setChannels] = useState<Channel[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [name, setName] = useState("");
  const [type, setType] = useState<"TEXT" | "AUDIO">("TEXT");
  const [organizationId, setOrganizationId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [textExpanded, setTextExpanded] = useState(true);
  const [voiceExpanded, setVoiceExpanded] = useState(true);
  const drawerWidth = Math.min(width * 0.9, 420);
  const drawerTranslateX = useRef(new Animated.Value(-drawerWidth)).current;
  const styles = useMemo(() => StyleSheet.create({
    headingRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 4 },
    headingCopy: { flex: 1, gap: 5 },
    drawerButton: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      backgroundColor: colors.surface,
    },
    drawerButtonPressed: { backgroundColor: colors.surfaceMuted },
  }), [colors]);

  const load = useCallback(async () => {
    if (!token) return;
    setError("");
    try {
      const [channelResult, organizationResult] = await Promise.all([
        apiRequest<{ channels: Channel[] }>("/api/audio/channels", token),
        apiRequest<{ organizations: Organization[] }>("/api/organizations", token),
      ]);
      setChannels(channelResult.channels);
      setOrganizations(organizationResult.organizations);
      setOrganizationId((current) => current || organizationResult.organizations.find((org) => ["OWNER", "ADMIN"].includes(org.members[0]?.role ?? ""))?.id || "");
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  async function createChannel() {
    if (!token || !organizationId) return;
    setError("");
    setBusy(true);
    try {
      await apiRequest("/api/audio/channels", token, {
        method: "POST",
        body: { organizationId, name, type },
      });
      setName("");
      await load();
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  const canCreate = organizations.some((organization) =>
    organization.id === organizationId && ["OWNER", "ADMIN"].includes(organization.members[0]?.role ?? ""),
  );
  const textChannels = channels.filter((channel) => channel.type === "TEXT");
  const voiceChannels = channels.filter((channel) => channel.type === "AUDIO");

  function openDrawer() {
    setDrawerVisible(true);
    Animated.timing(drawerTranslateX, { toValue: 0, duration: 260, useNativeDriver: true }).start();
  }

  function closeDrawer() {
    Animated.timing(drawerTranslateX, { toValue: -drawerWidth, duration: 220, useNativeDriver: true }).start(({ finished }) => {
      if (finished) setDrawerVisible(false);
    });
  }

  function openChannel(channelId: string) {
    closeDrawer();
    router.push(`/channel/${channelId}`);
  }

  return (
    <Screen>
      <View style={styles.headingRow}>
        <View style={styles.headingCopy}>
          <Text style={uiStyles.title}>Channels</Text>
          <Text style={uiStyles.muted}>Team conversations and audio rooms.</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Browse text and voice channels"
          onPress={openDrawer}
          style={({ pressed }) => [styles.drawerButton, pressed && styles.drawerButtonPressed]}
        >
          <SymbolView
            name={{ ios: "bubble.left.and.bubble.right.fill", android: "forum", web: "forum" }}
            tintColor={colors.primary}
            size={22}
          />
        </Pressable>
      </View>
      {error ? <Notice error>{error}</Notice> : null}
      {canCreate ? (
        <Card>
          <Text style={uiStyles.label}>Create a channel</Text>
          <Field label="Channel name" value={name} onChangeText={setName} />
          <Text style={uiStyles.label}>Type: {type}</Text>
          <Text style={uiStyles.muted} onPress={() => setType(type === "TEXT" ? "AUDIO" : "TEXT")}>Tap to switch between text and audio.</Text>
          {organizations.length > 1 ? organizations.map((organization) => (
            <Pressable key={organization.id} onPress={() => setOrganizationId(organization.id)}>
              <Muted>{organizationId === organization.id ? "◉" : "○"} {organization.name}</Muted>
            </Pressable>
          )) : null}
          <ActionButton label="Create channel" onPress={() => void createChannel()} busy={busy} disabled={name.trim().length < 2} />
        </Card>
      ) : null}
      {channels.map((channel) => (
        <Pressable key={channel.id} onPress={() => router.push(`/channel/${channel.id}`)}>
          <Card>
            <Text style={uiStyles.label}>{channel.type === "AUDIO" ? "Audio · " : "Text · "}{channel.name}</Text>
            <Muted>{channel.organization.name}{channel.project ? ` · ${channel.project.name}` : ""}</Muted>
            {channel.description ? <Muted>{channel.description}</Muted> : null}
            {channel.conferences[0] ? <Muted>Conference: {channel.conferences[0].status}</Muted> : null}
          </Card>
        </Pressable>
      ))}
      {!channels.length && !error ? <Muted>No channels are available in your organizations.</Muted> : null}
      <Modal
        visible={drawerVisible}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={closeDrawer}
      >
        <View style={drawerStyles.overlay}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close channel browser"
            onPress={closeDrawer}
            style={StyleSheet.absoluteFill}
          />
          <Animated.View
            style={[
              drawerStyles.panel,
              {
                width: drawerWidth,
                paddingTop: insets.top + 12,
                paddingBottom: insets.bottom + 12,
                transform: [{ translateX: drawerTranslateX }],
              },
            ]}
          >
            <View style={drawerStyles.header}>
              <View>
                <Text style={drawerStyles.eyebrow}>Workspace</Text>
                <Text style={drawerStyles.title}>Channels</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close channel browser"
                onPress={closeDrawer}
                style={drawerStyles.closeButton}
              >
                <Text style={drawerStyles.closeButtonText}>×</Text>
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={drawerStyles.sections}>
              <View style={drawerStyles.section}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: textExpanded }}
                  onPress={() => setTextExpanded((expanded) => !expanded)}
                  style={drawerStyles.sectionHeader}
                >
                  <Text style={drawerStyles.sectionIcon}>#</Text>
                  <Text style={drawerStyles.sectionTitle}>Text channels</Text>
                  <Text style={drawerStyles.sectionToggle}>{textExpanded ? "−" : "+"}</Text>
                </Pressable>
                {textExpanded ? (
                  <View style={drawerStyles.channelList}>
                    {textChannels.length ? textChannels.map((channel) => (
                      <Pressable
                        key={channel.id}
                        accessibilityRole="button"
                        accessibilityLabel={`Open text channel ${channel.name}`}
                        onPress={() => openChannel(channel.id)}
                        style={({ pressed }) => [drawerStyles.channelRow, pressed && drawerStyles.channelRowPressed]}
                      >
                        <Text style={drawerStyles.channelMark}>#</Text>
                        <Text numberOfLines={1} style={drawerStyles.channelName}>{channel.name}</Text>
                      </Pressable>
                    )) : <Text style={drawerStyles.emptyText}>No text channels yet.</Text>}
                  </View>
                ) : null}
              </View>
              <View style={drawerStyles.section}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: voiceExpanded }}
                  onPress={() => setVoiceExpanded((expanded) => !expanded)}
                  style={drawerStyles.sectionHeader}
                >
                  <Text style={drawerStyles.sectionIcon}>◉</Text>
                  <Text style={drawerStyles.sectionTitle}>Voice channels</Text>
                  <Text style={drawerStyles.sectionToggle}>{voiceExpanded ? "−" : "+"}</Text>
                </Pressable>
                {voiceExpanded ? (
                  <View style={drawerStyles.channelList}>
                    {voiceChannels.length ? voiceChannels.map((channel) => (
                      <Pressable
                        key={channel.id}
                        accessibilityRole="button"
                        accessibilityLabel={`Open voice channel ${channel.name}`}
                        onPress={() => openChannel(channel.id)}
                        style={({ pressed }) => [drawerStyles.channelRow, pressed && drawerStyles.channelRowPressed]}
                      >
                        <Text style={drawerStyles.channelMark}>◉</Text>
                        <Text numberOfLines={1} style={drawerStyles.channelName}>{channel.name}</Text>
                      </Pressable>
                    )) : <Text style={drawerStyles.emptyText}>No voice channels yet.</Text>}
                  </View>
                ) : null}
              </View>
              <Text style={drawerStyles.hint}>Choose a channel to open messages or voice controls.</Text>
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </Screen>
  );
}

const drawerStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.42)" },
  panel: {
    flex: 1,
    paddingHorizontal: 16,
    backgroundColor: "#12231c",
    borderRightWidth: 1,
    borderRightColor: "#294238",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#294238",
  },
  eyebrow: { color: "#d8e66d", fontSize: 10, fontWeight: "700", letterSpacing: 1.5, textTransform: "uppercase" },
  title: { marginTop: 6, color: "#ffffff", fontSize: 22, fontWeight: "700" },
  closeButton: { width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: "#20392b" },
  closeButtonText: { color: "#ffffff", fontSize: 25, lineHeight: 28 },
  sections: { gap: 14, paddingTop: 18, paddingBottom: 24 },
  section: { padding: 8, borderWidth: 1, borderColor: "#294238", borderRadius: 12, backgroundColor: "#0f2018" },
  sectionHeader: { minHeight: 38, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 8 },
  sectionIcon: { color: "#d8e66d", fontSize: 16, fontWeight: "700" },
  sectionTitle: { flex: 1, color: "#d0d8d2", fontSize: 12, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase" },
  sectionToggle: { color: "#9eaaa2", fontSize: 20, lineHeight: 22 },
  channelList: { gap: 4, paddingTop: 6 },
  channelRow: { minHeight: 42, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 10, borderRadius: 9 },
  channelRowPressed: { backgroundColor: "#20392b" },
  channelMark: { color: "#d8e66d", fontSize: 16, fontWeight: "600" },
  channelName: { flex: 1, color: "#e5ebe6", fontSize: 14 },
  emptyText: { paddingHorizontal: 10, paddingVertical: 10, color: "#78877d", fontSize: 13 },
  hint: { color: "#9eaaa2", fontSize: 13, lineHeight: 19 },
});
