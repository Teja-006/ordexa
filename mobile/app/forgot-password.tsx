import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { Link } from "expo-router";
import { Button, HelperText, Text, TextInput } from "react-native-paper";
import { useAppearance } from "../src/appearance";
import { api } from "../src/api";
import { palette } from "../src/theme";

export default function ForgotPasswordScreen() {
  useAppearance();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"reset" | "verify">("reset");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const submit = async (nextMode: "reset" | "verify" = mode) => {
    const normalized = email.trim().toLowerCase();
    if (!normalized || !/^\S+@\S+\.\S+$/.test(normalized)) {
      setError("Enter a valid email address.");
      setMessage("");
      return;
    }
    if (busy) return;
    setMode(nextMode);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const endpoint = nextMode === "reset" ? "/auth/forgot-password" : "/auth/resend-verification";
      const result = await api<{ message: string }>(endpoint, {
        method: "POST",
        body: { email: normalized },
      });
      setMessage(result.message || "If the account is eligible, an email will arrive shortly. Check your inbox and spam folder.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to send the email. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: palette.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 22 }} keyboardShouldPersistTaps="handled">
        <View style={{ backgroundColor: palette.surface, borderRadius: 26, borderWidth: 1, borderColor: palette.border, padding: 24, gap: 15 }}>
          <View style={{ width: 54, height: 54, borderRadius: 18, backgroundColor: palette.background, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: palette.brown, fontSize: 26 }}>✉</Text>
          </View>
          <Text style={{ color: palette.text, fontSize: 27, fontWeight: "900", letterSpacing: -0.6 }}>Account recovery</Text>
          <Text style={{ color: palette.muted, lineHeight: 21 }}>Enter the email address linked to your Ordexa account. Choose what you need below.</Text>
          <TextInput mode="outlined" label="Registered email address" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" disabled={busy} outlineColor={palette.border} activeOutlineColor={palette.gold} textColor={palette.text} style={{ backgroundColor: palette.background }} />
          {!!error && <HelperText type="error" visible style={{ paddingHorizontal: 0 }}>{error}</HelperText>}
          {!!message && <HelperText type="info" visible style={{ paddingHorizontal: 0, lineHeight: 19 }}>{message}</HelperText>}
          <Button mode="contained" onPress={() => submit("reset")} loading={busy && mode === "reset"} disabled={busy || !email.trim()} buttonColor={palette.gold} textColor="#17152B" contentStyle={{ height: 52 }} labelStyle={{ fontWeight: "800" }}>Send password reset link</Button>
          <Button mode="outlined" onPress={() => submit("verify")} loading={busy && mode === "verify"} disabled={busy || !email.trim()} textColor={palette.brown} style={{ borderColor: palette.border }} contentStyle={{ height: 50 }} labelStyle={{ fontWeight: "700" }}>Resend verification email</Button>
          <Link href="/login" style={{ color: palette.brown, textAlign: "center", fontWeight: "800", marginTop: 4 }}>Back to sign in</Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
