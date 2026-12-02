import { useCallback, useEffect, useRef, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { NativeModules, Pressable, Text } from "react-native";
import { ActionButton, Card, Field, Heading, Muted, Notice, Row, Screen, useUiStyles } from "@/components/ui";
import { apiRequest, getErrorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";

type Channel = {
  id: string; name: string; type: "TEXT" | "AUDIO"; conferences: { id: string; title: string; status: string }[];
};
type Message = { id: string; body: string; createdAt: string; author: { name: string | null } };
type Participant = { id: string; name: string | null };
type VoiceSignal = { senderId: string; type: "OFFER" | "ANSWER" | "ICE"; payload: Record<string, unknown> };
type VoiceResult = { participants: Participant[]; signals: VoiceSignal[] };
type WebRtcRuntime = typeof import("@/lib/native-webrtc");

export default function ChannelScreen() {
  const { channelId } = useLocalSearchParams<{ channelId: string }>();
  const { token, user } = useSession();
  const uiStyles = useUiStyles();
  const [channel, setChannel] = useState<Channel | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [voiceJoined, setVoiceJoined] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const localStream = useRef<import("react-native-webrtc").MediaStream | null>(null);
  const rtcModule = useRef<WebRtcRuntime | null>(null);
  const peerConnections = useRef(new Map<string, import("react-native-webrtc").RTCPeerConnection>());

  const loadChannel = useCallback(async () => {
    if (!token || !channelId) return;
    const result = await apiRequest<{ channels: Channel[] }>("/api/audio/channels", token);
    setChannel(result.channels.find((item) => item.id === channelId) ?? null);
  }, [channelId, token]);

  const loadMessages = useCallback(async () => {
    if (!token || !channelId) return;
    const result = await apiRequest<{ messages: Message[] }>(`/api/audio/channels/${channelId}/messages`, token);
    setMessages(result.messages);
  }, [channelId, token]);

  useEffect(() => {
    void Promise.all([loadChannel(), loadMessages()]).catch((reason) => setError(getErrorMessage(reason)));
    const interval = setInterval(() => {
      void Promise.all([loadChannel(), loadMessages()]).catch((reason) => setError(getErrorMessage(reason)));
    }, 5000);
    return () => clearInterval(interval);
  }, [loadChannel, loadMessages]);

  async function sendMessage() {
    if (!token || !channelId || !draft.trim()) return;
    setError("");
    setBusy(true);
    try {
      const result = await apiRequest<{ message: Message }>(`/api/audio/channels/${channelId}/messages`, token, {
        method: "POST",
        body: { body: draft.trim() },
      });
      setMessages((current) => [...current, result.message]);
      setDraft("");
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  async function toggleConference(status: "LIVE" | "ENDED") {
    if (!token || !channelId || !channel) return;
    setError("");
    setBusy(true);
    try {
      await apiRequest("/api/audio/conferences", token, {
        method: "POST",
        body: { channelId, title: `${channel.name} conference`, status, scheduledFor: null },
      });
      await loadChannel();
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  async function joinVoice() {
    if (!token || !channelId) return;
    if (!NativeModules.WebRTCModule) {
      setError("Voice calls need the ProjectFlow custom development build; Expo Go does not include WebRTC.");
      return;
    }
    setVoiceBusy(true);
    setError("");
    let stream: import("react-native-webrtc").MediaStream | null = null;
    try {
      const rtc = await import("@/lib/native-webrtc");
      rtcModule.current = rtc;
      stream = await rtc.mediaDevices.getUserMedia({ audio: true, video: false });
      await apiRequest(`/api/audio/channels/${channelId}/voice`, token, { method: "POST", body: { action: "join" } });
      localStream.current = stream;
      setVoiceMuted(false);
      setVoiceJoined(true);
    } catch (reason) {
      stream?.getTracks().forEach((track) => track.stop());
      localStream.current = null;
      setError(getErrorMessage(reason));
    } finally {
      setVoiceBusy(false);
    }
  }

  function leaveVoice() {
    setVoiceJoined(false);
    setVoiceMuted(false);
    setParticipants([]);
  }

  useEffect(() => {
    if (!voiceJoined || !token || !channelId || !user?.id || !rtcModule.current) return;
    const currentUserId = user.id;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pendingCandidates = new Map<string, Record<string, unknown>[]>();
    const offeredPeers = new Set<string>();
    const endpoint = `/api/audio/channels/${channelId}/voice`;
    const rtc = rtcModule.current;

    async function sendSignal(recipientId: string, type: VoiceSignal["type"], payload: Record<string, unknown>) {
      await apiRequest(endpoint, token, {
        method: "POST",
        body: { action: "signal", signal: { recipientId, type, payload } },
      });
    }

    function getPeer(participantId: string) {
      const existing = peerConnections.current.get(participantId);
      if (existing) return existing;
      const connection = new rtc.RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
      for (const track of localStream.current?.getTracks() ?? []) {
        if (localStream.current) connection.addTrack(track, localStream.current);
      }
      connection.onicecandidate = (event) => {
        if (event.candidate) {
          void sendSignal(participantId, "ICE", event.candidate.toJSON()).catch((reason) => setError(getErrorMessage(reason)));
        }
      };
      peerConnections.current.set(participantId, connection);
      return connection;
    }

    async function handleSignal(incoming: VoiceSignal) {
      const connection = getPeer(incoming.senderId);
      if (incoming.type === "OFFER") {
        const sessionDescription = parseSessionDescription(incoming.payload);
        await connection.setRemoteDescription(new rtc.RTCSessionDescription(sessionDescription));
        for (const candidate of pendingCandidates.get(incoming.senderId) ?? []) {
          await connection.addIceCandidate(new rtc.RTCIceCandidate(parseIceCandidate(candidate)));
        }
        pendingCandidates.delete(incoming.senderId);
        const answer = await connection.createAnswer();
        await connection.setLocalDescription(answer);
        await sendSignal(incoming.senderId, "ANSWER", answer.toJSON());
      } else if (incoming.type === "ANSWER") {
        const sessionDescription = parseSessionDescription(incoming.payload);
        await connection.setRemoteDescription(new rtc.RTCSessionDescription(sessionDescription));
        for (const candidate of pendingCandidates.get(incoming.senderId) ?? []) {
          await connection.addIceCandidate(new rtc.RTCIceCandidate(parseIceCandidate(candidate)));
        }
        pendingCandidates.delete(incoming.senderId);
      } else {
        const candidate = parseIceCandidate(incoming.payload);
        if (connection.remoteDescription) {
          await connection.addIceCandidate(new rtc.RTCIceCandidate(candidate));
        } else {
          pendingCandidates.set(incoming.senderId, [...(pendingCandidates.get(incoming.senderId) ?? []), candidate]);
        }
      }
    }

    async function poll() {
      try {
        const result = await apiRequest<VoiceResult>(endpoint, token);
        if (stopped) return;
        const currentParticipants = result.participants ?? [];
        setParticipants(currentParticipants);
        const activeIds = new Set(currentParticipants.map((participant) => participant.id).filter((id) => id !== currentUserId));
        for (const [participantId, connection] of peerConnections.current) {
          if (!activeIds.has(participantId)) {
            connection.close();
            peerConnections.current.delete(participantId);
            offeredPeers.delete(participantId);
          }
        }
        for (const participantId of activeIds) {
          const connection = getPeer(participantId);
          if (currentUserId < participantId && !offeredPeers.has(participantId)) {
            offeredPeers.add(participantId);
            const offer = await connection.createOffer();
            await connection.setLocalDescription(offer);
            await sendSignal(participantId, "OFFER", offer.toJSON());
          }
        }
        for (const signal of result.signals ?? []) await handleSignal(signal);
      } catch (reason) {
        setError(getErrorMessage(reason));
        setVoiceJoined(false);
      }
      if (!stopped) timer = setTimeout(() => void poll(), 1200);
    }

    void poll();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      for (const connection of peerConnections.current.values()) connection.close();
      peerConnections.current.clear();
      for (const track of localStream.current?.getTracks() ?? []) track.stop();
      localStream.current = null;
      void apiRequest(endpoint, token, { method: "POST", body: { action: "leave" } }).catch(() => undefined);
    };
  }, [channelId, token, user?.id, voiceJoined]);

  useEffect(() => {
    localStream.current?.getAudioTracks().forEach((track) => { track.enabled = !voiceMuted; });
  }, [voiceMuted]);

  async function approveConference() {
    await toggleConference(channel?.conferences.some((conference) => conference.status === "LIVE") ? "ENDED" : "LIVE");
  }

  const conferenceIsLive = channel?.conferences.some((conference) => conference.status === "LIVE") ?? false;
  const nativeVoiceAvailable = Boolean(NativeModules.WebRTCModule);
  if (!channel && !error) return <Screen><Muted>Loading channel...</Muted></Screen>;
  return (
    <Screen>
      <Heading detail={channel?.type === "AUDIO" ? "Audio channel and team conversation" : "Team text conversation"}>{channel?.name ?? "Channel"}</Heading>
      {error ? <Notice error>{error}</Notice> : null}
      {channel?.type === "AUDIO" ? (
        <Card>
          <Text style={uiStyles.label}>Audio conference</Text>
          <Muted>{conferenceIsLive ? "A live conference is available." : "No live conference."}</Muted>
          <ActionButton label={conferenceIsLive ? "End conference" : "Start conference"} onPress={() => void approveConference()} busy={busy} variant={conferenceIsLive ? "danger" : "primary"} />
          {conferenceIsLive ? voiceJoined ? (
            <Row>
              <ActionButton label={voiceMuted ? "Unmute" : "Mute"} onPress={() => setVoiceMuted((current) => !current)} variant="secondary" />
              <ActionButton label="Leave voice" onPress={leaveVoice} variant="danger" />
            </Row>
          ) : nativeVoiceAvailable ? (
            <ActionButton label="Join voice" onPress={() => void joinVoice()} busy={voiceBusy} />
          ) : (
            <Notice>Voice calls require the ProjectFlow development build. Expo Go does not include WebRTC.</Notice>
          ) : null}
          {voiceJoined ? <Muted>Connected participants: {participants.map((participant) => participant.id === user?.id ? "You" : participant.name || "Teammate").join(", ") || "You"}</Muted> : null}
        </Card>
      ) : null}
      <Card>
        <Text style={uiStyles.label}>Messages</Text>
        {messages.map((message) => (
          <ViewMessage key={message.id} author={message.author.name || "Teammate"} body={message.body} />
        ))}
        {!messages.length ? <Muted>No messages yet.</Muted> : null}
        <Field label="Message" value={draft} onChangeText={setDraft} multiline />
        <ActionButton label="Send message" onPress={() => void sendMessage()} busy={busy} disabled={!draft.trim()} />
      </Card>
    </Screen>
  );
}

function ViewMessage({ author, body }: { author: string; body: string }) {
  const uiStyles = useUiStyles();
  return (
    <Pressable>
      <Text style={uiStyles.label}>{author}</Text>
      <Muted>{body}</Muted>
    </Pressable>
  );
}

function parseSessionDescription(payload: Record<string, unknown>) {
  if (typeof payload.sdp !== "string" || typeof payload.type !== "string") {
    throw new Error("Received an invalid voice session description.");
  }
  return { sdp: payload.sdp, type: payload.type };
}

function parseIceCandidate(payload: Record<string, unknown>) {
  if (typeof payload.candidate !== "string") {
    throw new Error("Received an invalid voice network candidate.");
  }
  return {
    candidate: payload.candidate,
    sdpMid: typeof payload.sdpMid === "string" ? payload.sdpMid : null,
    sdpMLineIndex: typeof payload.sdpMLineIndex === "number" ? payload.sdpMLineIndex : null,
  };
}
