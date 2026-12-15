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
        <Stack.Screen name="orders/index" options={{ headerShown: true, title: "Orders" }} />
        <Stack.Screen name="orders/new" options={{ headerShown: true, title: "New order" }} />
        <Stack.Screen name="orders/[id]" options={{ headerShown: true, title: "Order" }} />
        <Stack.Screen name="customers/index" options={{ headerShown: true, title: "Customers" }} />
        <Stack.Screen name="customers/[id]" options={{ headerShown: true, title: "Customer" }} />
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
        <Routes />
      </AuthProvider>
    </PaperProvider>
  );
}
