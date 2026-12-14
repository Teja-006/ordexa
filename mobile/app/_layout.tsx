import { Stack } from "expo-router";
import { View } from "react-native";
import { ActivityIndicator, Button, PaperProvider, Text } from "react-native-paper";
import { AuthProvider, useAuth } from "../src/auth";
import { theme } from "../src/theme";

function Routes() {
  const { status, restore } = useAuth();
  if (status === "loading" || status === "offline") {
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 24, gap: 16, backgroundColor: theme.colors.background }}>
        {status === "loading" ? <ActivityIndicator /> : (
          <>
            <Text variant="bodyLarge">Cannot reach the server.</Text>
            <Button mode="contained" onPress={restore}>Try again</Button>
          </>
        )}
      </View>
    );
  }
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={status === "signedIn"}>
        <Stack.Screen name="index" />
      </Stack.Protected>
      <Stack.Protected guard={status === "signedOut"}>
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <PaperProvider theme={theme}>
      <AuthProvider>
        <Routes />
      </AuthProvider>
    </PaperProvider>
  );
}
