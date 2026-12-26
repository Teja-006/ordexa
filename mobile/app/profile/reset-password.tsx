import { ScrollView, View } from "react-native";
import { HelperText, Text, TextInput } from "react-native-paper";
import { useAuth } from "../../src/auth";
import { PageTitle } from "../../src/profile-ui";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";

export default function ResetPasswordScreen() {
  useAppearance();
  const { username } = useAuth();
  return <ScrollView style={{ flex: 1, backgroundColor: palette.background }} contentContainerStyle={{ padding: 19, gap: 15 }}>
    <PageTitle title="Reset Password" subtitle="Recover access to your Ordexa account." />
    <View style={{ backgroundColor: palette.surface, borderRadius: 18, borderWidth: 1, borderColor: palette.border, padding: 15, gap: 12 }}>
      <TextInput mode="outlined" label="Account username" value={username} editable={false} />
      <HelperText type="info">Email-based password recovery is not configured on the backend yet. Ask the Main Owner to reset your password for now.</HelperText>
    </View>
  </ScrollView>;
}
