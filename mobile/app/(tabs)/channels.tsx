import { useCallback, useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { Pressable, Text } from "react-native";
import { ActionButton, Card, Field, Heading, Muted, Notice, Screen, uiStyles } from "@/components/ui";
import { apiRequest, getErrorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";

type Channel = {
  id: string; name: string; type: "TEXT" | "AUDIO"; description: string | null;
  organization: { name: string }; project: { name: string } | null;
  conferences: { id: string; title: string; status: string }[];
};
type Organization = { id: string; name: string; members: { role: string }[] };

export default function ChannelsScreen() {
  const { token } = useSession();
  const router = useRouter();
  const [channels, setChannels] = useState<Channel[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [name, setName] = useState("");
  const [type, setType] = useState<"TEXT" | "AUDIO">("TEXT");
  const [organizationId, setOrganizationId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
  return (
    <Screen>
      <Heading detail="Team conversations and audio rooms.">Channels</Heading>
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
    </Screen>
  );
}
