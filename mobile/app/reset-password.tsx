import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { Link, router, useLocalSearchParams } from "expo-router";
import { Button, HelperText, Text, TextInput } from "react-native-paper";
import { useAppearance } from "../src/appearance";
import { api } from "../src/api";
import { palette } from "../src/theme";

export default function ResetPasswordScreen() {
  useAppearance();
  const params = useLocalSearchParams<{ token?: string | string[] }>();
  const token = useMemo(() => Array.isArray(params.token) ? params.token[0] : params.token, [params.token]);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const submit = async () => {
    setError(""); setSuccess("");
    if (!token) return setError("This reset link is missing its token. Request a new link.");
    if (password.length < 8) return setError("Use at least 8 characters for your new password.");
    if (password !== confirm) return setError("The passwords do not match.");
    if (busy) return;
    setBusy(true);
    try {
      const result = await api<{ message: string }>("/auth/reset-password", { method: "POST", body: { token, new_password: password } });
      setSuccess(result.message || "Your password has been updated. Sign in with your new password.");
      setPassword(""); setConfirm("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to reset your password. Request a new link.");
    } finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: palette.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 22 }} keyboardShouldPersistTaps="handled">
        <View style={{ backgroundColor: palette.surface, borderRadius: 26, borderWidth: 1, borderColor: palette.border, padding: 24, gap: 15 }}>
          <View style={{ width: 54, height: 54, borderRadius: 18, backgroundColor: palette.background, alignItems: "center", justifyContent: "center" }}><Text style={{ color: palette.brown, fontSize: 25 }}>⌑</Text></View>
          <Text style={{ color: palette.text, fontSize: 27, fontWeight: "900" }}>Create a new password</Text>
          <Text style={{ color: palette.muted, lineHeight: 21 }}>Choose a strong password you haven't used for this account before.</Text>
          <TextInput mode="outlined" label="New password" value={password} onChangeText={setPassword} secureTextEntry={!showPassword} autoCapitalize="none" autoCorrect={false} autoComplete="new-password" disabled={busy || !!success} outlineColor={palette.border} activeOutlineColor={palette.gold} textColor={palette.text} style={{ backgroundColor: palette.background }} right={<TextInput.Icon icon={showPassword ? "eye-off-outline" : "eye-outline"} onPress={() => setShowPassword(v => !v)} />}/>
          <TextInput mode="outlined" label="Confirm new password" value={confirm} onChangeText={setConfirm} secureTextEntry={!showPassword} autoCapitalize="none" autoCorrect={false} autoComplete="new-password" disabled={busy || !!success} outlineColor={palette.border} activeOutlineColor={palette.gold} textColor={palette.text} style={{ backgroundColor: palette.background }} />
          <Text style={{ color: palette.muted, fontSize: 12 }}>Minimum 8 characters.</Text>
          {!!error && <HelperText type="error" visible style={{ paddingHorizontal: 0 }}>{error}</HelperText>}
          {!!success && <HelperText type="info" visible style={{ paddingHorizontal: 0 }}>{success}</HelperText>}
          {!success ? <Button mode="contained" onPress={submit} loading={busy} disabled={busy || !password || !confirm || !token} buttonColor={palette.gold} textColor="#17152B" contentStyle={{ height: 52 }} labelStyle={{ fontWeight: "800" }}>Update password</Button> : <Button mode="contained" onPress={() => router.replace("/login")} buttonColor={palette.gold} textColor="#17152B" contentStyle={{ height: 52 }}>Go to sign in</Button>}
          <Link href="/forgot-password" style={{ color: palette.brown, textAlign: "center", fontWeight: "800" }}>Request another reset link</Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
