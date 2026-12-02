import { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { ActionButton, Field, Notice } from "@/components/ui";
import { getErrorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";
import { ThemeColors, useTheme } from "@/lib/theme";

export default function LoginScreen() {
  const { signIn } = useSession();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const isWideScreen = width >= 760;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [organizationCode, setOrganizationCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError("");
    setBusy(true);
    try {
      await signIn(email.trim(), password, organizationCode || undefined);
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.keyboard}
    >
      <ScrollView
        contentContainerStyle={[styles.page, isWideScreen && styles.pageWide]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.shellShadow, isWideScreen && styles.shellShadowWide]}>
          <View style={[styles.shell, isWideScreen && styles.shellWide]}>
            <View style={[styles.brandPanel, isWideScreen && styles.brandPanelWide]}>
              <View style={styles.brandHeader}>
                <View style={styles.brandGlyph}>
                  <Text style={styles.brandGlyphText}>P</Text>
                </View>
                <Text style={styles.brandName}>PROJECTFLOW</Text>
              </View>

              <View style={styles.brandCopy}>
                <Text style={styles.brandEyebrow}>ProjectFlow workspace</Text>
                <Text style={[styles.brandTitle, isWideScreen && styles.brandTitleWide]}>
                  Good work starts with a clear view.
                </Text>
                <Text style={styles.brandDescription}>
                  Projects, people, and decisions, together in one considered workspace.
                </Text>
              </View>

              <View style={styles.brandFooter}>
                <View style={styles.accessChip}>
                  <Text style={styles.accessChipText}>Workspace access</Text>
                </View>
                <Text style={styles.brandFooterText}>Teams move forward, together.</Text>
              </View>
            </View>

            <View style={[styles.formPanel, isWideScreen && styles.formPanelWide]}>
              <Text style={styles.formEyebrow}>Welcome back</Text>
              <Text accessibilityRole="header" style={styles.formTitle}>
                Sign in to ProjectFlow
              </Text>
              <Text style={styles.formDescription}>
                Enter your details to continue to your workspace.
              </Text>

              <View style={styles.form}>
                <Field
                  label="Email"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                  keyboardType="email-address"
                  placeholder="name@company.com"
                  returnKeyType="next"
                />
                <Field
                  label="Password"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoComplete="password"
                  textContentType="password"
                  placeholder="Enter your password"
                  returnKeyType="done"
                  onSubmitEditing={() => void submit()}
                />
                <View>
                  <Field
                    label="6-digit organization code"
                    value={organizationCode}
                    onChangeText={(value) => setOrganizationCode(value.replace(/\D/g, "").slice(0, 6))}
                    keyboardType="number-pad"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="000000"
                  />
                  <Text style={styles.fieldHint}>
                    Use the code shared by your organization administrator. Employees need it to sign in; admins may leave it blank.
                  </Text>
                </View>

                {error ? <Notice error>{error}</Notice> : null}
                <ActionButton
                  label="Sign in"
                  onPress={() => void submit()}
                  busy={busy}
                  disabled={!email.trim() || !password}
                />
              </View>

              <Text style={styles.accessHelp}>
                Need access? Contact your workspace administrator.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  keyboard: { flex: 1 },
  page: {
    flexGrow: 1,
    backgroundColor: colors.surface,
  },
  pageWide: {
    justifyContent: "center",
    paddingHorizontal: 32,
    paddingVertical: 32,
    backgroundColor: colors.background,
  },
  shellShadow: {
    width: "100%",
    maxWidth: 960,
    alignSelf: "center",
    backgroundColor: colors.surface,
  },
  shellShadowWide: {
    borderRadius: 16,
    shadowColor: "#122a20",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.1,
    shadowRadius: 30,
    elevation: 5,
  },
  shell: {
    overflow: "hidden",
    backgroundColor: colors.surface,
  },
  shellWide: {
    flexDirection: "row",
    minHeight: 560,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
  },
  brandPanel: {
    gap: 14,
    padding: 20,
    backgroundColor: colors.primaryStrong,
  },
  brandPanelWide: {
    flex: 0.9,
    minHeight: 560,
    justifyContent: "space-between",
    padding: 40,
  },
  brandHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  brandGlyph: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: colors.primary,
  },
  brandGlyphText: { color: colors.surface, fontSize: 16, fontWeight: "700" },
  brandName: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
  },
  brandCopy: { gap: 6, maxWidth: 370 },
  brandEyebrow: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  brandTitle: { color: colors.surface, fontSize: 22, fontWeight: "700", lineHeight: 27 },
  brandTitleWide: { fontSize: 36, lineHeight: 43 },
  brandDescription: { color: "rgba(255,255,255,0.72)", fontSize: 13, lineHeight: 18 },
  brandFooter: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 },
  accessChip: {
    borderRadius: 999,
    backgroundColor: "rgba(216,230,109,0.16)",
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  accessChipText: { color: colors.accent, fontSize: 12, fontWeight: "600" },
  brandFooterText: { color: "rgba(255,255,255,0.58)", fontSize: 12 },
  formPanel: { padding: 22, backgroundColor: colors.surface },
  formPanelWide: { flex: 1.1, justifyContent: "center", padding: 48 },
  formEyebrow: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  formTitle: {
    marginTop: 8,
    color: colors.text,
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -0.5,
    lineHeight: 34,
  },
  formDescription: { marginTop: 6, color: colors.muted, fontSize: 14, lineHeight: 21 },
  form: { gap: 14, marginTop: 18 },
  fieldHint: { marginTop: 7, color: colors.muted, fontSize: 12, lineHeight: 17 },
  accessHelp: { marginTop: 14, color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: "center" },
  });
}
