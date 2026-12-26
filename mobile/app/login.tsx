import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { Button, HelperText, Text, TextInput } from "react-native-paper";
import { useAuth } from "../src/auth";
import { useAppearance } from "../src/appearance";
import { palette } from "../src/theme";

export default function Login() {
  useAppearance();
  const { signIn } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const submit = async () => {
    if (!username.trim() || !password) {
      setError("Please enter your username and password.");
      return;
    }
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await signIn(username.trim(), password);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to sign in.");
      setBusy(false);
    }
  };

  const dark = palette.background === "#090814";
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: palette.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingHorizontal: 22, paddingVertical: 28 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={{ alignItems: "center", marginBottom: 26, gap: 8 }}>
          <View style={{ width: 64, height: 64, borderRadius: 21, backgroundColor: palette.gold, alignItems: "center", justifyContent: "center", shadowColor: palette.gold, shadowOpacity: 0.22, shadowRadius: 12, elevation: 4 }}>
            <MaterialCommunityIcons name="content-cut" size={34} color="#17152B" />
          </View>
          <Text style={{ fontSize: 35, fontWeight: "900", letterSpacing: -1.1, color: palette.text }}>Sri Vrindavan</Text>
          <Text style={{ fontSize: 13, color: palette.muted, letterSpacing: 0.4 }}>GARMENT MANAGEMENT</Text>
          <View style={{ height: 3, width: 42, borderRadius: 3, backgroundColor: palette.gold, marginTop: 5 }} />
        </View>

        <View style={{ backgroundColor: palette.surface, borderRadius: 26, padding: 22, borderWidth: 1, borderColor: palette.border, gap: 12, shadowColor: "#090814", shadowOpacity: dark ? 0.2 : 0.07, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 3 }}>
          <View style={{ gap: 4, marginBottom: 5 }}>
            <Text style={{ fontSize: 27, fontWeight: "900", letterSpacing: -0.7, color: palette.text }}>Welcome back</Text>
            <Text style={{ fontSize: 14, color: palette.muted }}>Sign in to continue to your workspace.</Text>
          </View>

          <Text style={{ fontSize: 11, fontWeight: "900", letterSpacing: 1, color: palette.muted }}>USERNAME</Text>
          <TextInput mode="outlined" placeholder="Enter your username" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} editable={!busy} returnKeyType="next" outlineColor={palette.border} activeOutlineColor={palette.gold} textColor={palette.text} placeholderTextColor={palette.muted} style={{ backgroundColor: palette.background, fontSize: 15, height: 54 }} left={<TextInput.Icon icon="account-outline" color={palette.muted} />} />

          <Text style={{ fontSize: 11, fontWeight: "900", letterSpacing: 1, color: palette.muted, marginTop: 5 }}>PASSWORD</Text>
          <TextInput mode="outlined" placeholder="Enter your password" value={password} onChangeText={setPassword} secureTextEntry={!showPassword} editable={!busy} autoCapitalize="none" autoCorrect={false} returnKeyType="go" onSubmitEditing={submit} outlineColor={palette.border} activeOutlineColor={palette.gold} textColor={palette.text} placeholderTextColor={palette.muted} style={{ backgroundColor: palette.background, fontSize: 15, height: 54 }} left={<TextInput.Icon icon="lock-outline" color={palette.muted} />} right={<TextInput.Icon icon={showPassword ? "eye-off-outline" : "eye-outline"} color={palette.muted} onPress={() => setShowPassword(!showPassword)} forceTextInputFocus={false} />} />

          {error ? <HelperText type="error" visible style={{ paddingHorizontal: 0 }}>{error}</HelperText> : null}

          <Button mode="contained" onPress={submit} loading={busy} disabled={busy || !username.trim() || !password} buttonColor={palette.gold} textColor="#17152B" contentStyle={{ height: 54, flexDirection: "row-reverse" }} labelStyle={{ fontSize: 15, fontWeight: "900", letterSpacing: 0.2 }} style={{ borderRadius: 15, marginTop: 8 }} icon="arrow-right">
            {busy ? "Signing in..." : "Sign in"}
          </Button>

          <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", marginTop: 7, gap: 7 }}>
            <MaterialCommunityIcons name="shield-lock-outline" size={15} color={palette.muted} />
            <Text style={{ fontSize: 12, color: palette.muted }}>Authorized shop access only</Text>
          </View>
        </View>
        <Text style={{ color: palette.muted, fontSize: 10, textAlign: "center", marginTop: 22, letterSpacing: 1 }}>ORDEXA  ·  SRI VRINDAVAN</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
