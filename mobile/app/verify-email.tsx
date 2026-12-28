import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { Link, router, useLocalSearchParams } from "expo-router";
import { Button, HelperText, Text } from "react-native-paper";
import { useAppearance } from "../src/appearance";
import { api } from "../src/api";
import { palette } from "../src/theme";

export default function VerifyEmailScreen() {
  useAppearance();
  const params = useLocalSearchParams<{ token?: string | string[] }>();
  const token = useMemo(() => Array.isArray(params.token) ? params.token[0] : params.token, [params.token]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const verify = async () => {
    if (!token) { setError("The verification token is missing. Request another verification email."); return; }
    if (busy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await api<{ message: string }>("/auth/verify-email", { method: "POST", body: { token } });
      setMessage(result.message || "Your email address has been verified. You can now sign in.");
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to verify this email address."); }
    finally { setBusy(false); }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: palette.background }} contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 22 }}>
      <View style={{ backgroundColor: palette.surface, borderRadius: 26, borderWidth: 1, borderColor: palette.border, padding: 24, gap: 15 }}>
        <View style={{ width: 54, height: 54, borderRadius: 18, backgroundColor: palette.background, alignItems: "center", justifyContent: "center" }}><Text style={{ color: palette.brown, fontSize: 25 }}>✓</Text></View>
        <Text style={{ color: palette.text, fontSize: 27, fontWeight: "900" }}>Verify your email</Text>
        <Text style={{ color: palette.muted, lineHeight: 21 }}>Confirm that this email address belongs to you to finish setting up your Ordexa account.</Text>
        {!!error && <HelperText type="error" visible style={{ paddingHorizontal: 0 }}>{error}</HelperText>}
        {!!message && <HelperText type="info" visible style={{ paddingHorizontal: 0 }}>{message}</HelperText>}
        {!message && <Button mode="contained" onPress={verify} loading={busy} disabled={busy || !token} buttonColor={palette.gold} textColor="#17152B" contentStyle={{ height: 52 }} labelStyle={{ fontWeight: "800" }}>Confirm email address</Button>}
        {!!message && <Button mode="contained" onPress={() => router.replace("/login")} buttonColor={palette.gold} textColor="#17152B">Go to sign in</Button>}
        {!token && <Text style={{ color: palette.muted, fontSize: 13 }}>Open the verification link from your Ordexa email, or request a new one from the recovery screen.</Text>}
        <Link href="/forgot-password" style={{ color: palette.brown, textAlign: "center", fontWeight: "800" }}>Resend verification email</Link>
        <Link href="/login" style={{ color: palette.brown, textAlign: "center", fontWeight: "800" }}>Back to sign in</Link>
      </View>
    </ScrollView>
  );
}
