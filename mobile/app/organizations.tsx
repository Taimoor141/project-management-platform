import { useCallback, useEffect, useState } from "react";
import { Pressable, Text } from "react-native";
import * as Clipboard from "expo-clipboard";
import { ActionButton, Card, Field, Heading, Muted, Notice, Screen, useUiStyles } from "@/components/ui";
import { apiRequest, getErrorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";

type Organization = {
  id: string; name: string; slug: string; accessCode?: string | null;
  members: { role: string }[]; _count: { members: number; projects: number };
};

export default function OrganizationsScreen() {
  const { token } = useSession();
  const uiStyles = useUiStyles();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const result = await apiRequest<{ organizations: Organization[] }>("/api/organizations", token);
      setOrganizations(result.organizations);
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  }, [token]);
  useEffect(() => { void load(); }, [load]);

  async function createOrganization() {
    if (!token) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await apiRequest("/api/organizations", token, {
        method: "POST",
        body: { name, slug: slug.trim().toLowerCase().replace(/\s+/g, "-") },
      });
      setName("");
      setSlug("");
      setNotice("Organization created.");
      await load();
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Heading detail="Workspace memberships and access codes.">Organizations</Heading>
      {error ? <Notice error>{error}</Notice> : null}
      {notice ? <Notice>{notice}</Notice> : null}
      {organizations.map((organization) => (
        <Card key={organization.id}>
          <Text style={uiStyles.label}>{organization.name}</Text>
          <Muted>/{organization.slug} · {organization.members[0]?.role}</Muted>
          <Muted>{organization._count.members} members · {organization._count.projects} projects</Muted>
          {organization.accessCode ? (
            <Pressable onPress={() => void Clipboard.setStringAsync(organization.accessCode!)}>
              <Muted>Access code: {organization.accessCode} · tap to copy</Muted>
            </Pressable>
          ) : null}
        </Card>
      ))}
      <Card>
        <Text style={uiStyles.label}>Create an organization</Text>
        <Field label="Organization name" value={name} onChangeText={setName} />
        <Field label="URL slug" value={slug} onChangeText={setSlug} autoCapitalize="none" />
        <ActionButton label="Create organization" onPress={() => void createOrganization()} busy={busy} disabled={name.trim().length < 2 || slug.trim().length < 2} />
      </Card>
    </Screen>
  );
}
