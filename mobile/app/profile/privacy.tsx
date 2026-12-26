import { ScrollView, View } from "react-native";
import { Text } from "react-native-paper";
import { InfoCard, PageTitle, Section, SettingRow } from "../../src/profile-ui";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";

export default function PrivacyScreen() {
  useAppearance();
  return <ScrollView style={{ flex: 1, backgroundColor: palette.background }} contentContainerStyle={{ padding: 19, gap: 16 }}>
    <PageTitle title="Privacy & Security" subtitle="Understand how your Ordexa account is protected." />
    <InfoCard><Text style={{ color: palette.text, fontWeight: "900", fontSize: 16, marginBottom: 5 }}>Account protection</Text><Text style={{ color: palette.muted, lineHeight: 20 }}>Ordexa uses authenticated API requests. Your sign-in token is stored in the device's secure storage and sent to the backend for protected operations.</Text></InfoCard>
    <Section title="Your account">
      <SettingRow icon="lock-check-outline" title="Password security" subtitle="Use a unique password and do not share it." />
      <View style={{ height: 1, backgroundColor: palette.border, marginLeft: 65 }} />
      <SettingRow icon="account-key-outline" title="Role-based access" subtitle="Features are restricted according to your account role." />
      <View style={{ height: 1, backgroundColor: palette.border, marginLeft: 65 }} />
      <SettingRow icon="database-lock-outline" title="Business data" subtitle="Orders and customer records are stored by the shop backend." />
    </Section>
    <Text style={{ color: palette.muted, fontSize: 11, lineHeight: 17 }}>This page is informational. Data export, two-factor authentication and a full privacy-policy page are not implemented in the current backend.</Text>
  </ScrollView>;
}
