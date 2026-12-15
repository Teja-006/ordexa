import * as Application from "expo-application";
import * as Updates from "expo-updates";
import { ReactNode, useEffect, useState } from "react";
import { View } from "react-native";
import { Banner, Text } from "react-native-paper";
import { apiGet } from "./api";

const older = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true }) < 0;

export function UpdateGate({ children }: { children: ReactNode }) {
  const [blocked, setBlocked] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    apiGet<{ min_version: string }>("/app/version")
      .then((r) => setBlocked(!!Application.nativeApplicationVersion && older(Application.nativeApplicationVersion, r.min_version)))
      .catch((e) => console.warn("Version check failed", e));
    if (!Updates.isEnabled) return;
    (async () => {
      if ((await Updates.checkForUpdateAsync()).isAvailable) {
        await Updates.fetchUpdateAsync();
        setReady(true);
      }
    })().catch((e) => console.warn("Update check failed", e));
  }, []);

  if (blocked) {
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 24 }}>
        <Text variant="titleLarge">Please install the latest Sri Vrindavan APK to continue.</Text>
      </View>
    );
  }
  return (
    <View style={{ flex: 1 }}>
      <Banner visible={ready} actions={[{ label: "Restart", onPress: () => Updates.reloadAsync() }]}>An update is ready.</Banner>
      {children}
    </View>
  );
}
