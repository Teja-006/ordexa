import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Button, Text, useTheme } from "react-native-paper";
import { apiGet } from "../src/api";

export default function ConnectionCheck() {
  const { colors } = useTheme();
  const [message, setMessage] = useState("Checking connection…");

  const check = useCallback(async () => {
    setMessage("Checking connection…");
    try {
      await apiGet("/health");
      setMessage("Server and database connected");
    } catch (e) {
      setMessage(`Not connected: ${e instanceof Error ? e.message : String(e)}`);
    }
  }, []);

  useEffect(() => { check(); }, [check]);

  return (
    <View style={{ flex: 1, justifyContent: "center", padding: 24, gap: 16, backgroundColor: colors.background }}>
      <Text variant="headlineMedium" style={{ color: colors.primary }}>Sri Vrindavan</Text>
      <Text variant="bodyLarge">{message}</Text>
      <Button mode="contained" onPress={check}>Check again</Button>
    </View>
  );
}
