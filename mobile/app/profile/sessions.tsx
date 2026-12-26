import { ScrollView, View } from "react-native";
import { Text } from "react-native-paper";
import { useAuth } from "../../src/auth";
import { InfoCard, PageTitle } from "../../src/profile-ui";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";

export default function SessionsScreen() {
  useAppearance();
  const { username, role } = useAuth();
  return <ScrollView style={{ flex: 1, backgroundColor: palette.background }} contentContainerStyle={{ padding: 19, gap: 15 }}>
    <PageTitle title="Active Sessions" subtitle="Account access information." />
    <View style={{ backgroundColor: palette.surface, borderRadius: 18, borderWidth: 1, borderColor: palette.border, padding: 16, gap: 5 }}>
      <Text style={{ color: palette.text, fontSize: 16, fontWeight: "900" }}>Current account</Text>
      <Text style={{ color: palette.muted }}>@{username}</Text>
      <Text style={{ color: palette.brown, fontWeight: "800" }}>{role.toUpperCase()}</Text>
      <Text style={{ color: palette.success, fontWeight: "800", marginTop: 7 }}>Signed in on this device</Text>
    </View>
    <InfoCard><Text style={{ color: palette.text, fontWeight: "800", marginBottom: 4 }}>Device-level session list unavailable</Text><Text style={{ color: palette.muted, lineHeight: 20 }}>The current authentication system uses a shared account token version and does not yet store individual device sessions. This page shows your signed-in account without inventing device records.</Text></InfoCard>
  </ScrollView>;
}
