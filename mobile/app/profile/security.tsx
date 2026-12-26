import { router } from "expo-router";
import { ScrollView, View } from "react-native";
import { Text } from "react-native-paper";
import { InfoCard, PageTitle, Section, SettingRow } from "../../src/profile-ui";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";

export default function SecurityScreen() {
  useAppearance();
  return <ScrollView style={{ flex: 1, backgroundColor: palette.background }} contentContainerStyle={{ padding: 19, gap: 17 }}>
    <PageTitle title="Security" subtitle="Manage your account security and access." />
    <Section title="Account protection">
      <SettingRow icon="lock-outline" title="Change Password" subtitle="Update your current password" onPress={() => router.push("/profile/change-password")} />
      <View style={{ height: 1, backgroundColor: palette.border, marginLeft: 65 }} />
      <SettingRow icon="key-outline" title="Reset Password" subtitle="Password recovery options" onPress={() => router.push("/profile/reset-password")} />
    </Section>
    <Section title="Login activity">
      <SettingRow icon="devices" title="Active Sessions" subtitle="Review account access information" onPress={() => router.push("/profile/sessions")} />
    </Section>
    <InfoCard><Text style={{ color: palette.text, fontWeight: "800", marginBottom: 4 }}>Protect your account</Text><Text style={{ color: palette.muted, lineHeight: 20 }}>Never share your password. Sign out when using a device that other people can access.</Text></InfoCard>
    <Text style={{ color: palette.muted, fontSize: 11 }}>Password recovery and device-level session management require additional backend support.</Text>
  </ScrollView>;
}
