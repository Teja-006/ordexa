import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import { KeyboardAvoidingView, ScrollView, View } from "react-native";
import { Button, HelperText, Text, TextInput } from "react-native-paper";
import { useAuth } from "../src/auth";
import { palette } from "../src/theme";

export default function Login() {
  const { signIn } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await signIn(username.trim(), password);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: palette.dark }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "space-between", padding: 24, paddingTop: 80 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: "center", gap: 6 }}>
          <MaterialCommunityIcons name="hanger" size={64} color={palette.gold} />
          <Text style={{ fontSize: 48, color: "#F7F1E8", fontFamily: "serif" }}>Ordexa</Text>
          <Text style={{ fontSize: 20, color: "#F7F1E8" }}>Sri Vrindavan</Text>
          <View style={{ width: 60, height: 2, backgroundColor: palette.gold, marginVertical: 10 }} />
          <Text style={{ fontSize: 16, color: "#CDBFAF" }}>Tailoring · Orders · Customers</Text>
        </View>
        <View style={{ backgroundColor: palette.surface, borderRadius: 24, padding: 20, gap: 12, marginTop: 32 }}>
          <Text style={{ fontSize: 20, fontWeight: "700" }}>Sign in</Text>
          <TextInput mode="outlined" label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} style={{ fontSize: 18 }} />
          <TextInput mode="outlined" label="Password" value={password} onChangeText={setPassword} secureTextEntry onSubmitEditing={submit} style={{ fontSize: 18 }} />
          {error ? <HelperText type="error" style={{ fontSize: 14 }}>{error}</HelperText> : null}
          <Button mode="contained" onPress={submit} loading={busy} disabled={busy || !username.trim() || !password}
            contentStyle={{ height: 56 }} labelStyle={{ fontSize: 18 }} icon="arrow-right">Get started</Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
