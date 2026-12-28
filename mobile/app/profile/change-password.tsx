import { useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { Button, HelperText, Icon, Text, TextInput } from "react-native-paper";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { api, ApiError } from "../../src/api";
import { PageTitle } from "../../src/profile-ui";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";

export default function ChangePasswordScreen() {
  useAppearance();
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNext, setShowNext] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const matches = confirm.length > 0 && next === confirm;
  const strongEnough = next.length >= 8;

  const submit = async () => {
    if (!strongEnough) return Alert.alert("Password too short", "Use at least 8 characters.");
    if (next === current) return Alert.alert("Choose a new password", "Your new password must be different from your current password.");
    if (next !== confirm) return Alert.alert("Passwords do not match", "Please confirm your new password.");
    setBusy(true);
    try {
      const token = await SecureStore.getItemAsync("owner_token");
      if (!token) throw new Error("Please sign in again.");
      await api("/auth/change-password", { method: "POST", token, body: { current_password: current, new_password: next } });
      await SecureStore.deleteItemAsync("owner_token");
      Alert.alert("Password updated", "Your password has changed and all devices have been signed out. Please sign in again.", [{ text: "Sign in", onPress: () => router.replace("/login") }]);
    } catch (error) {
      const message = error instanceof ApiError ? error.message : error instanceof Error ? error.message : "Please try again.";
      Alert.alert("Could not change password", message);
    } finally { setBusy(false); }
  };

  const eye = (visible: boolean, toggle: () => void) => <TextInput.Icon icon={visible ? "eye-off-outline" : "eye-outline"} onPress={toggle} />;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: palette.background }} contentContainerStyle={{ padding: 19, gap: 17 }} keyboardShouldPersistTaps="handled">
      <PageTitle title="Change Password" subtitle="Keep your Ordexa account secure with a new password." />
      <View style={{ backgroundColor: palette.surface, borderRadius: 20, borderWidth: 1, borderColor: palette.border, padding: 17, gap: 15 }}>
        <View style={{ gap: 5 }}>
          <Text style={{ color: palette.text, fontSize: 17, fontWeight: "800" }}>Update your password</Text>
          <Text style={{ color: palette.muted, fontSize: 13, lineHeight: 19 }}>Enter your current password, then choose a new one you haven't used for this account.</Text>
        </View>
        <View style={{ gap: 5 }}>
          <TextInput mode="outlined" label="Current password" value={current} onChangeText={setCurrent} secureTextEntry={!showCurrent} autoCapitalize="none" autoCorrect={false} outlineColor={palette.border} activeOutlineColor={palette.secondary} style={{ backgroundColor: palette.surface }} right={eye(showCurrent, () => setShowCurrent(v => !v))} />
          <TextInput mode="outlined" label="New password" value={next} onChangeText={setNext} secureTextEntry={!showNext} autoCapitalize="none" autoCorrect={false} outlineColor={palette.border} activeOutlineColor={palette.secondary} style={{ backgroundColor: palette.surface }} right={eye(showNext, () => setShowNext(v => !v))} />
          <HelperText type={next.length === 0 || strongEnough ? "info" : "error"}>Use at least 8 characters.</HelperText>
          <TextInput mode="outlined" label="Confirm new password" value={confirm} onChangeText={setConfirm} secureTextEntry={!showConfirm} autoCapitalize="none" autoCorrect={false} outlineColor={palette.border} activeOutlineColor={palette.secondary} style={{ backgroundColor: palette.surface }} right={eye(showConfirm, () => setShowConfirm(v => !v))} />
          {confirm.length > 0 ? <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Icon source={matches ? "check-circle" : "alert-circle-outline"} size={16} color={matches ? palette.success : palette.warning} /><Text style={{ color: matches ? palette.success : palette.warning, fontSize: 12 }}>{matches ? "Passwords match" : "Passwords do not match"}</Text></View> : null}
        </View>
        <Button mode="contained" buttonColor={palette.brown} textColor="#FFFFFF" contentStyle={{ height: 50 }} labelStyle={{ fontWeight: "800" }} loading={busy} disabled={busy || !current || !strongEnough || !matches} onPress={submit}>Update Password</Button>
      </View>
      <View style={{ backgroundColor: palette.surfaceAlt, borderRadius: 16, borderWidth: 1, borderColor: palette.border, padding: 15, flexDirection: "row", gap: 11 }}>
        <Icon source="shield-lock-outline" size={23} color={palette.secondary} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ color: palette.text, fontWeight: "800" }}>A quick security note</Text>
          <Text style={{ color: palette.muted, fontSize: 12, lineHeight: 18 }}>Email verification is required. After a successful password change, all devices will be signed out and you'll need to log in again.</Text>
        </View>
      </View>
    </ScrollView>
  );
}
