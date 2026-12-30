import { useCallback, useRef } from "react";
import { tabBarScrollHandler } from "../../src/tabBarMotion";
import { router, useFocusEffect } from "expo-router";
import { View, Animated, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Text } from "react-native-paper";
import { useAuth } from "../../src/auth";
import { PageTitle, Section, SettingRow } from "../../src/profile-ui";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";

export default function Profile() {
  useAppearance();
  const insets = useSafeAreaInsets();
  const { displayName, username, role, signOut } = useAuth();
  const scrollRef = useRef<ScrollViewInstance | null>(null);

  useFocusEffect(
    useCallback(() => {
      const frame = requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ y: 0, animated: false });
      });
      return () => cancelAnimationFrame(frame);
    }, [])
  );

  return (
    <Animated.ScrollView
      ref={scrollRef}
      onScroll={tabBarScrollHandler}
      scrollEventThrottle={16}
      style={{ flex: 1, backgroundColor: palette.background }}
      contentContainerStyle={{
        paddingHorizontal: 19,
        paddingTop: insets.top + 8,
        paddingBottom: 30,
        gap: 17,
      }}
      showsVerticalScrollIndicator={false}
    >
      <PageTitle title="Profile" />

      <View style={{ backgroundColor: palette.surface, borderRadius: 22, padding: 19, borderWidth: 1, borderColor: palette.border, flexDirection: "row", alignItems: "center", gap: 14 }}>
        <View style={{ width: 62, height: 62, borderRadius: 31, backgroundColor: palette.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontSize: 28, color: palette.brown }}>♙</Text>
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ fontSize: 21, fontWeight: "900", color: palette.text }}>{displayName || "Ordexa User"}</Text>
          <Text style={{ color: palette.muted }}>@{username}</Text>
          <Text style={{ color: palette.brown, fontWeight: "900", fontSize: 12 }}>{role.toUpperCase()}</Text>
        </View>
      </View>

      <Section title="Account">
        <SettingRow icon="account-outline" title="Personal Details" subtitle="Name, username and email" onPress={() => router.push("/profile/personal")} />
        <View style={{ height: 1, backgroundColor: palette.border, marginLeft: 65 }} />
        <SettingRow icon="lock-outline" title="Security" subtitle="Password and account access" onPress={() => router.push("/profile/security")} />
      </Section>

      <Section title="Preferences">
        <SettingRow icon="bell-outline" title="Notifications" subtitle="Daily summary and device notifications" onPress={() => router.push("/profile/notifications")} />
        <View style={{ height: 1, backgroundColor: palette.border, marginLeft: 65 }} />
        <SettingRow icon="theme-light-dark" title="Appearance" subtitle="System default, light or dark theme" onPress={() => router.push("/profile/appearance")} />
      </Section>

      <Section title="App information">
        <SettingRow icon="information-outline" title="About Ordexa" subtitle="Version, support and app details" onPress={() => router.push("/profile/about")} />
        <View style={{ height: 1, backgroundColor: palette.border, marginLeft: 65 }} />
        <SettingRow icon="shield-check-outline" title="Privacy & Security" subtitle="Account and data protection" onPress={() => router.push("/profile/privacy")} />
      </Section>

      <Button mode="outlined" textColor={palette.red} style={{ borderColor: palette.border, borderRadius: 14 }} contentStyle={{ height: 46 }} onPress={signOut} icon="logout">Sign out</Button>
    </Animated.ScrollView>
  );
}
