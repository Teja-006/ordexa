import { ScrollView, View } from "react-native";
import { Button, HelperText, Text, TextInput } from "react-native-paper";
import { useState } from "react";
import { PageTitle } from "../../src/profile-ui";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";

export default function ChangePasswordScreen() {
  useAppearance();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  return <ScrollView style={{ flex: 1, backgroundColor: palette.background }} contentContainerStyle={{ padding: 19, gap: 15 }}>
    <PageTitle title="Change Password" subtitle="Keep your Ordexa account secure." />
    <View style={{ backgroundColor: palette.surface, borderRadius: 18, borderWidth: 1, borderColor: palette.border, padding: 15, gap: 12 }}>
      <TextInput mode="outlined" label="Current password" secureTextEntry value={current} onChangeText={setCurrent} />
      <TextInput mode="outlined" label="New password" secureTextEntry value={next} onChangeText={setNext} />
      <TextInput mode="outlined" label="Confirm new password" secureTextEntry value={confirm} onChangeText={setConfirm} />
      <Button mode="contained" disabled>Update Password</Button>
      <HelperText type="info">Password updates are not connected yet. The backend currently has no change-password endpoint, so this screen will not submit or pretend to save a password.</HelperText>
    </View>
  </ScrollView>;
}
