import { useState } from "react";
import { ActionButton, Card, Field, Heading, Notice, Screen } from "@/components/ui";
import { apiRequest, getErrorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";

export default function SettingsScreen() {
  const { token } = useSession();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function changePassword() {
    if (!token) return;
    setNotice("");
    setError("");
    setBusy(true);
    try {
      await apiRequest("/api/account/password", token, {
        method: "PATCH",
        body: { currentPassword, newPassword },
      });
      setCurrentPassword("");
      setNewPassword("");
      setNotice("Password updated.");
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Heading detail="Keep your account credentials up to date.">Account settings</Heading>
      {error ? <Notice error>{error}</Notice> : null}
      {notice ? <Notice>{notice}</Notice> : null}
      <Card>
        <Field label="Current password" value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry />
        <Field label="New password (12+ characters)" value={newPassword} onChangeText={setNewPassword} secureTextEntry />
        <ActionButton label="Change password" onPress={() => void changePassword()} busy={busy} disabled={!currentPassword || newPassword.length < 12} />
      </Card>
    </Screen>
  );
}
