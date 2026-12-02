import { PropsWithChildren, useMemo } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import { useTheme } from "@/lib/theme";

export function Screen({ children, scrollable = true }: PropsWithChildren<{ scrollable?: boolean }>) {
  const styles = useUiStyles();
  if (!scrollable) return <View style={styles.screen}>{children}</View>;
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Heading({ children, detail }: PropsWithChildren<{ detail?: string }>) {
  const styles = useUiStyles();
  return (
    <View style={styles.heading}>
      <Text style={styles.title}>{children}</Text>
      {detail ? <Text style={styles.muted}>{detail}</Text> : null}
    </View>
  );
}

export function Card({ children }: PropsWithChildren) {
  const styles = useUiStyles();
  return <View style={styles.card}>{children}</View>;
}

export function Field({
  label,
  multiline,
  ...props
}: TextInputProps & { label: string }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...props}
        multiline={multiline}
        placeholderTextColor={colors.placeholder}
        style={[styles.input, multiline && styles.multiline, props.style]}
      />
    </View>
  );
}

export function ActionButton({
  label,
  onPress,
  disabled = false,
  variant = "primary",
  busy = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "danger";
  busy?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === "secondary" && styles.buttonSecondary,
        variant === "danger" && styles.buttonDanger,
        (disabled || busy) && styles.buttonDisabled,
        pressed && !disabled && styles.buttonPressed,
      ]}
    >
      {busy ? <ActivityIndicator color={variant === "secondary" ? colors.primary : colors.onPrimary} /> : (
        <Text style={[styles.buttonText, variant === "secondary" && styles.buttonSecondaryText]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Notice({ children, error = false }: PropsWithChildren<{ error?: boolean }>) {
  const styles = useUiStyles();
  return <Text accessibilityRole={error ? "alert" : "text"} style={[styles.notice, error && styles.error]}>{children}</Text>;
}

export function Row({ children }: PropsWithChildren) {
  const styles = useUiStyles();
  return <View style={styles.row}>{children}</View>;
}

export function Muted({ children }: PropsWithChildren) {
  const styles = useUiStyles();
  return <Text style={styles.muted}>{children}</Text>;
}

export function useUiStyles() {
  const { colors } = useTheme();
  return useMemo(() => StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 18, gap: 14, paddingBottom: 36 },
    heading: { gap: 5, marginBottom: 4 },
    title: { color: colors.text, fontSize: 24, fontWeight: "700" },
    card: { backgroundColor: colors.surface, borderRadius: 14, padding: 16, gap: 10, borderWidth: 1, borderColor: colors.border },
    label: { color: colors.text, fontSize: 14, fontWeight: "600" },
    muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
    fieldWrap: { gap: 6 },
    input: { borderWidth: 1, borderColor: colors.border, borderRadius: 9, backgroundColor: colors.surface, color: colors.text, padding: 12, fontSize: 16 },
    multiline: { minHeight: 90, textAlignVertical: "top" },
    button: { minHeight: 46, borderRadius: 9, paddingHorizontal: 16, alignItems: "center", justifyContent: "center", backgroundColor: colors.primaryStrong },
    buttonSecondary: { backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.border },
    buttonDanger: { backgroundColor: colors.danger },
    buttonDisabled: { opacity: 0.55 },
    buttonPressed: { opacity: 0.8 },
    buttonText: { color: colors.onPrimary, fontSize: 15, fontWeight: "700" },
    buttonSecondaryText: { color: colors.primary },
    notice: { color: colors.muted, fontSize: 14, lineHeight: 20 },
    error: { color: colors.danger },
    row: { flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" },
  }), [colors]);
}
