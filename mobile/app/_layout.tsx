import { Stack } from "expo-router";
import { View } from "react-native";
import { ActivityIndicator, Button, PaperProvider, Text } from "react-native-paper";
import { AuthProvider, useAuth } from "../src/auth";
import { theme } from "../src/theme";
import { UpdateGate } from "../src/updates";

function Routes() {
  const { status, restore } = useAuth();
  console.log("ROOT ROUTE STATUS:", status);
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
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background }, headerStyle: { backgroundColor: theme.colors.background }, headerTintColor: theme.colors.primary, headerShadowVisible: false }}>
      <Stack.Protected guard={status === "signedIn"}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="settings" options={{ headerShown: true, title: "Settings" }} />
        <Stack.Screen name="studio" options={{ headerShown: false }} />
        <Stack.Screen name="scan" options={{ headerShown: true, title: "Scan bill" }} />
        <Stack.Screen name="orders/new" options={{ headerShown: true, title: "New order" }} />
        <Stack.Screen name="orders/manual" options={{ headerShown: true, title: "Manual order entry" }} />
        <Stack.Screen name="orders/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="customers/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="customers/form" options={{ headerShown: true, title: "Customer details" }} />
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
        <UpdateGate><Routes /></UpdateGate>
      </AuthProvider>
    </PaperProvider>
  );
}
