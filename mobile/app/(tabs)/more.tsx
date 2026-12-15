import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Button, HelperText, Text } from "react-native-paper";
import { useAuth } from "../../src/auth";
import { palette } from "../../src/theme";
import { Avatar, Card, Chevron, Page } from "../../src/ui";

export default function More() {
  const { username, signOut } = useAuth();
  const [error, setError] = useState("");
  return (
    <Page title="More">
      <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Avatar name={username} size={56} />
        <View>
          <Text variant="titleMedium">{username}</Text>
          <Text style={{ color: palette.muted }}>Store owner</Text>
        </View>
      </Card>
      <Card onPress={() => router.push("/settings")} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <MaterialCommunityIcons name="bell-outline" size={24} color={palette.brown} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: "600" }}>Notifications</Text>
          <Text style={{ color: palette.muted }}>Daily summary, reminders and history</Text>
        </View>
        <Chevron />
      </Card>
      {error ? <HelperText type="error">{error}</HelperText> : null}
      <Button mode="outlined" textColor={palette.red}
        onPress={() => signOut().catch((e) => setError(`Could not sign out: ${e.message}`))}>Sign out</Button>
    </Page>
  );
}
