import { useState } from "react";
import { KeyboardAvoidingView, Platform, Text } from "react-native";
import { ActionButton, Card, Field, Heading, Notice, Screen } from "@/components/ui";
import { getErrorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

export default function LoginScreen() {
  const { signIn } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [organizationCode, setOrganizationCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError("");
    setBusy(true);
    try {
      await signIn(email.trim(), password, organizationCode.trim() || undefined);
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <Screen>
        <Text style={{ color: colors.primary, fontSize: 15, fontWeight: "800", letterSpacing: 1 }}>PROJECTFLOW</Text>
        <Heading detail="Sign in to your workspace from your phone.">Welcome back</Heading>
        <Card>
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" />
          <Field label="Organization code (if required)" value={organizationCode} onChangeText={setOrganizationCode} autoCapitalize="none" />
          {error ? <Notice error>{error}</Notice> : null}
          <ActionButton label="Sign in" onPress={() => void submit()} busy={busy} disabled={!email.trim() || !password} />
        </Card>
        <Notice>Use your existing ProjectFlow account. Your session is stored securely on this device.</Notice>
      </Screen>
    </KeyboardAvoidingView>
  );
}
