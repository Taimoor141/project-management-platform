import { useCallback, useEffect, useState } from "react";
import { Pressable, Text } from "react-native";
import { ActionButton, Card, Field, Heading, Muted, Notice, Screen, useUiStyles } from "@/components/ui";
import { apiRequest, getErrorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";

type Organization = { id: string; name: string; members: { role: string }[] };
type Member = { id: string; role: string; user: { id: string; name: string | null; email: string } };

export default function TeamScreen() {
  const { token } = useSession();
  const uiStyles = useUiStyles();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"MEMBER" | "ADMIN">("MEMBER");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const { organizations: items } = await apiRequest<{ organizations: Organization[] }>("/api/organizations", token);
      const manageable = items.filter((item) => ["OWNER", "ADMIN"].includes(item.members[0]?.role ?? ""));
      setOrganizations(manageable);
      const activeId = manageable.some((item) => item.id === organizationId) ? organizationId : manageable[0]?.id ?? "";
      setOrganizationId(activeId);
      if (activeId) {
        const result = await apiRequest<{ members: Member[] }>(`/api/team/accounts?organizationId=${encodeURIComponent(activeId)}`, token);
        setMembers(result.members);
      } else {
        setMembers([]);
      }
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  }, [organizationId, token]);
  useEffect(() => { void load(); }, [load]);

  async function createAccount() {
    if (!token || !organizationId) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await apiRequest("/api/team/accounts", token, {
        method: "POST",
        body: { organizationId, name, email, password, role },
      });
      setName("");
      setEmail("");
      setPassword("");
      setNotice("Account created and added to this organization.");
      await load();
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Heading detail="Create and review organization accounts.">Team accounts</Heading>
      {error ? <Notice error>{error}</Notice> : null}
      {notice ? <Notice>{notice}</Notice> : null}
      {organizations.length > 1 ? organizations.map((organization) => (
        <Pressable key={organization.id} onPress={() => setOrganizationId(organization.id)}>
          <Card><Text style={uiStyles.label}>{organization.name}{organization.id === organizationId ? " · Selected" : ""}</Text></Card>
        </Pressable>
      )) : null}
      <Card>
        <Text style={uiStyles.label}>Add an account</Text>
        <Field label="Full name" value={name} onChangeText={setName} autoComplete="name" />
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        <Field label="Temporary password (12+ characters)" value={password} onChangeText={setPassword} secureTextEntry />
        <Pressable onPress={() => setRole(role === "MEMBER" ? "ADMIN" : "MEMBER")}><Muted>Role: {role} · tap to switch</Muted></Pressable>
        <ActionButton label="Create account" onPress={() => void createAccount()} busy={busy} disabled={!organizationId || name.trim().length < 2 || !email.includes("@") || password.length < 12} />
      </Card>
      <Text style={uiStyles.label}>Active members</Text>
      {members.map((member) => (
        <Card key={member.id}>
          <Text style={uiStyles.label}>{member.user.name || member.user.email}</Text>
          <Muted>{member.user.email} · {member.role}</Muted>
        </Card>
      ))}
      {!organizations.length ? <Notice error>Only organization owners and admins can manage accounts.</Notice> : null}
    </Screen>
  );
}
