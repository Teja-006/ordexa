import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { Button, HelperText, Text, TextInput } from "react-native-paper";
import { useAuth } from "../../src/auth";
import { PageTitle } from "../../src/profile-ui";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";

export default function PersonalDetailsScreen() {
  useAppearance();
  const { displayName, username, email, role, updateProfile } = useAuth();
  const [name, setName] = useState(displayName);
  const [emailValue, setEmailValue] = useState(email);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => { setName(displayName); setEmailValue(email); }, [displayName, email]);

  const save = async () => {
    const cleanName = name.trim();
    const cleanEmail = emailValue.trim().toLowerCase();
    if (!cleanName) return setError("Display name cannot be empty.");
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return setError("Enter a valid email address.");
    setSaving(true); setError(""); setSuccess("");
    try {
      await updateProfile({ display_name: cleanName, email: cleanEmail || null });
      setSuccess("Your profile details have been updated and recorded in Audit Logs.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update your details.");
    } finally { setSaving(false); }
  };

  const changed = name.trim() !== displayName || emailValue.trim().toLowerCase() !== email.toLowerCase();
  return <ScrollView style={{ flex: 1, backgroundColor: palette.background }} contentContainerStyle={{ padding: 19, gap: 16 }}>
    <PageTitle title="Personal Details" subtitle="Update the details linked to your Ordexa account." />
    <View style={{ backgroundColor: palette.surface, borderRadius: 19, padding: 17, borderWidth: 1, borderColor: palette.border, gap: 4 }}>
      <Text style={{ color: palette.text, fontSize: 20, fontWeight: "900" }}>{displayName || "Ordexa User"}</Text>
      <Text style={{ color: palette.muted }}>@{username}</Text>
      <Text style={{ color: palette.brown, fontWeight: "900", marginTop: 4 }}>{role.toUpperCase()}</Text>
    </View>
    <View style={{ backgroundColor: palette.surface, borderRadius: 18, borderWidth: 1, borderColor: palette.border, padding: 15, gap: 13 }}>
      <View style={{ gap: 5 }}><Text style={{ color: palette.text, fontWeight: "800" }}>Display name</Text><TextInput mode="outlined" value={name} onChangeText={setName} maxLength={80} dense /></View>
      <View style={{ gap: 5 }}><Text style={{ color: palette.text, fontWeight: "800" }}>Email address</Text><TextInput mode="outlined" value={emailValue} onChangeText={setEmailValue} keyboardType="email-address" autoCapitalize="none" maxLength={254} dense /></View>
      <View style={{ gap: 5 }}><Text style={{ color: palette.text, fontWeight: "800" }}>Username</Text><TextInput mode="outlined" value={username} editable={false} dense /></View>
      <View style={{ gap: 5 }}><Text style={{ color: palette.text, fontWeight: "800" }}>Role</Text><TextInput mode="outlined" value={role.toUpperCase()} editable={false} dense /></View>
      {error ? <HelperText type="error">{error}</HelperText> : null}
      {success ? <HelperText type="info">{success}</HelperText> : null}
      <Button mode="contained" onPress={save} loading={saving} disabled={saving || !changed} buttonColor={palette.brown}>Save changes</Button>
    </View>
    <HelperText type="info">All account roles can update their own display name and email. Username and role remain controlled by the Main Owner.</HelperText>
  </ScrollView>;
}
