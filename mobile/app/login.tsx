import { useState } from "react";
import { KeyboardAvoidingView } from "react-native";
import { Button, HelperText, Text, TextInput, useTheme } from "react-native-paper";
import { useAuth } from "../src/auth";

export default function Login() {
  const { signIn } = useAuth();
  const { colors } = useTheme();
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
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: "center", padding: 24, gap: 12, backgroundColor: colors.background }}>
      <Text variant="headlineLarge" style={{ color: colors.primary }}>Sri Vrindavan</Text>
      <TextInput mode="outlined" label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} />
      <TextInput mode="outlined" label="Password" value={password} onChangeText={setPassword} secureTextEntry onSubmitEditing={submit} />
      {error ? <HelperText type="error">{error}</HelperText> : null}
      <Button mode="contained" onPress={submit} loading={busy} disabled={busy || !username.trim() || !password}>Sign in</Button>
    </KeyboardAvoidingView>
  );
}
