import { router } from "expo-router";
import { ScrollView, View } from "react-native";
import { Button, Text } from "react-native-paper";
import { useAppearance } from "../../src/appearance";
import { PageTitle } from "../../src/profile-ui";
import { palette } from "../../src/theme";

export default function ResetPasswordScreen() {
  useAppearance();
  return <ScrollView style={{ flex: 1, backgroundColor: palette.background }} contentContainerStyle={{ padding: 19, gap: 15 }}>
    <PageTitle title="Reset Password" subtitle="Request a secure password reset link by email." />
    <View style={{ backgroundColor: palette.surface, borderRadius: 18, borderWidth: 1, borderColor: palette.border, padding: 16, gap: 12 }}>
      <Text style={{ color: palette.text, lineHeight: 21 }}>We'll send a one-time link to the email address registered to your Ordexa account. The link expires after 30 minutes.</Text>
      <Button mode="contained" onPress={() => router.push("/forgot-password")} buttonColor={palette.gold} textColor="#17152B">Continue to password recovery</Button>
    </View>
  </ScrollView>;
}
