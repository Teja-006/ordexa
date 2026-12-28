import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { ActivityIndicator, Button, PaperProvider, Text } from "react-native-paper";
import { AuthProvider, useAuth } from "../src/auth";
import { AppearanceProvider, useAppearance } from "../src/appearance";
import { getPaperTheme, theme } from "../src/theme";
import { UpdateGate } from "../src/updates";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { LaunchSplash } from "../src/LaunchSplash";

function Routes() {
  const { status, restore } = useAuth();
  if (status === "loading" || status === "offline") {
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 24, gap: 16, backgroundColor: theme.colors.background }}>
        {status === "loading" ? <ActivityIndicator /> : <><Text variant="bodyLarge">Cannot reach the server.</Text><Button mode="contained" onPress={restore}>Try again</Button></>}
      </View>
    );
  }
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background }, headerStyle: { backgroundColor: theme.colors.background }, headerTintColor: theme.colors.primary, headerShadowVisible: false }}>
      <Stack.Screen name="forgot-password" options={{ headerShown: false }} />
      <Stack.Screen name="reset-password" options={{ headerShown: false }} />
      <Stack.Screen name="verify-email" options={{ headerShown: false }} />
      <Stack.Protected guard={status === "signedIn"}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="settings" options={{ headerShown: false }} />
        <Stack.Screen name="studio" options={{ headerShown: false }} />
        <Stack.Screen name="scan" options={{ headerShown: true, title: "Scan bill" }} />
        <Stack.Screen name="orders/new" options={{ headerShown: true, title: "New order" }} />
        <Stack.Screen name="orders/manual" options={{ headerShown: true, title: "Manual order entry" }} />
        <Stack.Screen name="orders/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="customers/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="customers/form" options={{ headerShown: true, title: "Customer details" }} />
      </Stack.Protected>
      <Stack.Protected guard={status === "signedOut"}><Stack.Screen name="login" /></Stack.Protected>
    </Stack>
  );
}

function LaunchGate({ children }: { children: ReactNode }) {
  const [showSplash, setShowSplash] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 2300);
    return () => clearTimeout(timer);
  }, []);
  return showSplash ? <LaunchSplash /> : <>{children}</>;
}

function AppShell() {
  // The appearance provider mutates the shared palette and Paper theme.
  const { resolved } = useAppearance();
  return <PaperProvider theme={getPaperTheme(resolved)}><StatusBar style={resolved === "dark" ? "light" : "dark"} /><AuthProvider><UpdateGate><LaunchGate><Routes /></LaunchGate></UpdateGate></AuthProvider></PaperProvider>;
}

export default function RootLayout() {
  return <AppearanceProvider><AppShell /></AppearanceProvider>;
}
