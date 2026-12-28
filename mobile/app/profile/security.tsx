import { useCallback, useState } from "react";
import { ScrollView, View } from "react-native";
import { ActivityIndicator, Button, Icon, Text } from "react-native-paper";
import { useFocusEffect, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { api } from "../../src/api";
import { InfoCard, PageTitle, Section, SettingRow } from "../../src/profile-ui";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";

type Me = { email?: string | null; email_verified?: boolean };

export default function SecurityScreen() {
  useAppearance();
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await SecureStore.getItemAsync("owner_token");
      if (!token) throw new Error("Please sign in again.");
      setMe(await api<Me>("/auth/me", { token }));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load account security.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const resend = async () => {
    if (!me?.email) {
      setMessage("Add an email address to your profile before verifying it.");
      return;
    }
    setSending(true);
    setMessage("");
    try {
      await api("/auth/resend-verification", {
        method: "POST",
        body: { email: me.email },
      });
      setMessage("If this address needs verification, a new verification email has been sent. Check your inbox.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not send verification email.");
    } finally {
      setSending(false);
    }
  };

  const verified = me?.email_verified !== false;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: palette.background }} contentContainerStyle={{ padding: 19, gap: 18 }}>
      <PageTitle title="Security" subtitle="Manage your account security and access." />

      <Section title="Account protection">
        {loading ? (
          <View style={{ padding: 22, alignItems: "center" }}><ActivityIndicator color={palette.brown} /></View>
        ) : (
          <View style={{ padding: 15, gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: palette.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
                <Icon source="email-check-outline" size={23} color={verified ? palette.success : palette.warning} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ color: palette.text, fontSize: 15, fontWeight: "800" }}>Email verification</Text>
                <Text style={{ color: palette.muted, fontSize: 12 }}>{me?.email || "No email address added"}</Text>
              </View>
              <View style={{ backgroundColor: verified ? "#E6EFE8" : "#F5EAD8", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 }}>
                <Text style={{ color: verified ? "#477052" : "#9A681D", fontSize: 11, fontWeight: "800" }}>{verified ? "Verified" : "Unverified"}</Text>
              </View>
            </View>
            {!verified ? (
              <Button mode="contained" buttonColor={palette.brown} textColor="#FFFFFF" loading={sending} disabled={sending || !me?.email} onPress={resend}>Send verification email</Button>
            ) : null}
            {message ? <Text style={{ color: palette.muted, fontSize: 12, lineHeight: 18 }}>{message}</Text> : null}
          </View>
        )}
        <View style={{ height: 1, backgroundColor: palette.border }} />
        <SettingRow
          icon="lock-outline"
          title="Change Password"
          subtitle={verified ? "Update your current password" : "Verify your email to enable password changes"}
          onPress={() => router.push("/profile/change-password")}
          right={!verified ? <Icon source="lock" size={20} color={palette.muted} /> : undefined}
        />
      </Section>

      <Section title="Login activity">
        <SettingRow icon="devices" title="Active Devices" subtitle="Review and manage devices signed into your account" onPress={() => router.push("/profile/sessions")} />
      </Section>

      <InfoCard>
        <Text style={{ color: palette.text, fontWeight: "800", marginBottom: 4 }}>Protect your account</Text>
        <Text style={{ color: palette.muted, lineHeight: 20 }}>Never share your password. Sign out of devices you no longer use.</Text>
      </InfoCard>
      {message && loading ? <Text style={{ color: palette.muted, fontSize: 12 }}>{message}</Text> : null}
    </ScrollView>
  );
}
