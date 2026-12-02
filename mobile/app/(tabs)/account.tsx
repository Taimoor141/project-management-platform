import { useCallback, useEffect, useState } from "react";
import { Link } from "expo-router";
import { ActionButton, Card, Heading, Muted, Notice, Screen } from "@/components/ui";
import { apiRequest, getErrorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";

type PresenceMember = { user: { id: string; presenceStatus: "ONLINE" | "AWAY" } };

export default function AccountScreen() {
  const { user, token, signOut } = useSession();
  const [presence, setPresence] = useState<"ONLINE" | "AWAY">("ONLINE");
  const [error, setError] = useState("");
  const loadPresence = useCallback(async () => {
    if (!token || !user?.id) return;
    try {
      const result = await apiRequest<{ members: PresenceMember[] }>("/api/presence", token);
      setPresence(result.members.find((member) => member.user.id === user.id)?.user.presenceStatus ?? "ONLINE");
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  }, [token, user?.id]);

  useEffect(() => { void loadPresence(); }, [loadPresence]);

  async function togglePresence() {
    if (!token) return;
    const next = presence === "ONLINE" ? "AWAY" : "ONLINE";
    try {
      await apiRequest("/api/presence", token, { method: "POST", body: { status: next } });
      setPresence(next);
      setError("");
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  }

  return (
    <Screen>
      <Heading detail={user?.email ?? undefined}>Account</Heading>
      {error ? <Notice error>{error}</Notice> : null}
      <Card>
        <Muted>{user?.name || "ProjectFlow member"}</Muted>
        <Muted>Workspace role: {user?.role ?? "Member"}</Muted>
        {user?.organizationName ? <Muted>Organization: {user.organizationName}</Muted> : null}
        <ActionButton label={`Presence: ${presence} · tap to change`} onPress={() => void togglePresence()} variant="secondary" />
      </Card>
      <Link href="/organizations" asChild><ActionButton label="Organizations" onPress={() => {}} variant="secondary" /></Link>
      <Link href="/notifications" asChild><ActionButton label="Notifications" onPress={() => {}} variant="secondary" /></Link>
      <Link href="/team" asChild><ActionButton label="Manage team accounts" onPress={() => {}} variant="secondary" /></Link>
      <Link href="/settings" asChild><ActionButton label="Account settings" onPress={() => {}} variant="secondary" /></Link>
      <Card>
        <Muted>ProjectFlow Mobile · Connects to your existing workspace.</Muted>
        <ActionButton label="Sign out" onPress={() => void signOut()} variant="danger" />
      </Card>
    </Screen>
  );
}
