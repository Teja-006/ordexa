import { ScrollView } from "react-native";
import { Text } from "react-native-paper";
import { useRouter } from "expo-router";
import { InfoCard, PageTitle, Section, SettingRow } from "../../src/profile-ui";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";

export default function SecurityScreen() {
  useAppearance();
  const router = useRouter();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.background }}
      contentContainerStyle={{ padding: 19, gap: 17 }}
    >
      <PageTitle
        title="Security"
        subtitle="Manage your account security and access."
      />
      <Section title="Account protection">
        <SettingRow
          icon="lock-outline"
          title="Change Password"
          subtitle="Update your current password"
          onPress={() => router.push("/profile/change-password")}
        />
      </Section>
      <Section title="Login activity">
        <SettingRow
          icon="devices"
          title="Active Sessions"
          subtitle="Review account access information"
          onPress={() => router.push("/profile/sessions")}
        />
      </Section>
      <InfoCard>
        <Text style={{ color: palette.text, fontWeight: "800", marginBottom: 4 }}>
          Protect your account
        </Text>
        <Text style={{ color: palette.muted, lineHeight: 20 }}>
          Never share your password. Sign out when using a device that other people can access.
        </Text>
      </InfoCard>
      <Text style={{ color: palette.muted, fontSize: 11 }}>
        Device-level session management requires additional backend support.
      </Text>
    </ScrollView>
  );
}
