import Constants from "expo-constants";
import { ScrollView, View } from "react-native";
import { Linking } from "react-native";
import { Button, Text } from "react-native-paper";
import { InfoCard, PageTitle, Section, SettingRow } from "../../src/profile-ui";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";

export default function AboutScreen() {
  useAppearance();
  const version = Constants.nativeAppVersion || Constants.expoConfig?.version || "1.0.0";
  const build = Constants.nativeBuildVersion;
  return <ScrollView style={{ flex: 1, backgroundColor: palette.background }} contentContainerStyle={{ padding: 19, gap: 16 }}>
    <PageTitle title="About Ordexa" subtitle="Sri Vrindavan Manager App" />
    <InfoCard><View style={{ alignItems: "center", paddingVertical: 12, gap: 7 }}><Text style={{ color: palette.brown, fontSize: 37, fontWeight: "900" }}>Ordexa</Text><Text style={{ color: palette.muted }}>Sri Vrindavan Manager</Text><Text style={{ color: palette.brown, fontWeight: "900", marginTop: 5 }}>VERSION {version}{build ? ` · BUILD ${build}` : ""}</Text><Text style={{ color: palette.muted, textAlign: "center", lineHeight: 20, marginTop: 8 }}>Manage orders, track stitching workflow, handle deliveries and keep your shop organized.</Text></View></InfoCard>
    <Section title="Help & support">
      <SettingRow icon="lifebuoy" title="Support" subtitle="Contact the app administrator for help" />
      <View style={{ height: 1, backgroundColor: palette.border, marginLeft: 65 }} />
      <SettingRow icon="book-open-outline" title="Help Center" subtitle="Guides and troubleshooting" />
    </Section>
    <Section title="Legal">
      <SettingRow icon="file-document-outline" title="Terms of Service" subtitle="Terms for using Ordexa" />
      <View style={{ height: 1, backgroundColor: palette.border, marginLeft: 65 }} />
      <SettingRow icon="shield-outline" title="Privacy Policy" subtitle="How account and shop data is handled" />
    </Section>
    <Text style={{ textAlign: "center", color: palette.muted, fontSize: 12 }}>© {new Date().getFullYear()} Ordexa. All rights reserved.</Text>
  </ScrollView>;
}
