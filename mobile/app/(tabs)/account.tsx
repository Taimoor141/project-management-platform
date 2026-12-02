import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "expo-router";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { ActionButton, Card, Heading, Muted, Notice, Screen } from "@/components/ui";
import { apiRequest, getErrorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";

type PresenceMember = { user: { id: string; presenceStatus: "ONLINE" | "AWAY" } };

function getRoleName(role: string | null | undefined) {
  if (role === "OWNER") return "Workspace owner";
  if (role === "ADMIN") return "Workspace admin";
  return "Employee";
}

function getInitials(name: string | null | undefined) {
  return (name || "ProjectFlow member")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export default function AccountScreen() {
  const { user, token, signOut } = useSession();
  const { colors, mode, setMode } = useTheme();
  const styles = useMemo(() => StyleSheet.create({
    profileRow: { flexDirection: "row", alignItems: "center", gap: 14 },
    avatar: {
      width: 58,
      height: 58,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 18,
      backgroundColor: colors.primaryStrong,
    },
    avatarText: { color: colors.onPrimary, fontSize: 20, fontWeight: "800" },
    profileName: { color: colors.text, fontSize: 19, fontWeight: "700" },
    roleBadge: {
      alignSelf: "flex-start",
      marginTop: 6,
      borderRadius: 999,
      backgroundColor: colors.surfaceMuted,
      paddingHorizontal: 10,
      paddingVertical: 5,
      color: colors.primary,
      fontSize: 12,
      fontWeight: "700",
    },
    sectionHeading: { color: colors.text, fontSize: 15, fontWeight: "700" },
    settingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16 },
    settingText: { flex: 1, gap: 3 },
    label: { color: colors.text, fontSize: 14, fontWeight: "600" },
    presenceButton: { alignSelf: "flex-start" },
    appInfo: { color: colors.muted, fontSize: 12, textAlign: "center" },
  }), [colors]);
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

  async function setDarkMode(enabled: boolean) {
    try {
      await setMode(enabled ? "dark" : "light");
      setError("");
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  }

  return (
    <Screen>
      <Heading detail="Manage your profile, workspace access, and preferences.">Account</Heading>
      {error ? <Notice error>{error}</Notice> : null}
      <Card>
        <View style={styles.profileRow}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{getInitials(user?.name)}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.profileName}>{user?.name || "ProjectFlow member"}</Text>
            <Muted>{user?.email || "Signed-in workspace account"}</Muted>
            <Text style={styles.roleBadge}>{getRoleName(user?.role)}</Text>
          </View>
        </View>
      </Card>
      <Card>
        <Text style={styles.sectionHeading}>Workspace presence</Text>
        {user?.organizationName ? <Muted>{user.organizationName}</Muted> : <Muted>Your active workspace</Muted>}
        <Pressable
          accessibilityRole="button"
          onPress={() => void togglePresence()}
          style={({ pressed }) => [styles.presenceButton, pressed && { opacity: 0.75 }]}
        >
          <Muted>●  {presence === "ONLINE" ? "Available to teammates" : "Away"} · tap to change</Muted>
        </Pressable>
      </Card>
      <Card>
        <View style={styles.settingRow}>
          <View style={styles.settingText}>
            <Text style={styles.sectionHeading}>Appearance</Text>
            <Text style={styles.label}>Dark mode</Text>
            <Muted>Use a darker palette throughout ProjectFlow.</Muted>
          </View>
          <Switch
            accessibilityLabel="Dark mode"
            value={mode === "dark"}
            onValueChange={(enabled) => void setDarkMode(enabled)}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={colors.surface}
          />
        </View>
      </Card>
      <Card>
        <Text style={styles.sectionHeading}>Workspace tools</Text>
        <Link href="/organizations" asChild><ActionButton label="Organizations" onPress={() => {}} variant="secondary" /></Link>
        <Link href="/notifications" asChild><ActionButton label="Notifications" onPress={() => {}} variant="secondary" /></Link>
        {user?.role === "OWNER" || user?.role === "ADMIN" ? (
          <Link href="/team" asChild><ActionButton label="Manage team accounts" onPress={() => {}} variant="secondary" /></Link>
        ) : null}
        <Link href="/settings" asChild><ActionButton label="Account settings" onPress={() => {}} variant="secondary" /></Link>
      </Card>
      <Card>
        <ActionButton label="Sign out" onPress={() => void signOut()} variant="danger" />
      </Card>
      <Text style={styles.appInfo}>ProjectFlow Mobile · Securely connected to your workspace</Text>
    </Screen>
  );
}
