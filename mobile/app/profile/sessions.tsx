import { useCallback, useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { ActivityIndicator, Button, Icon, Text } from "react-native-paper";
import { useFocusEffect } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { api } from "../../src/api";
import { PageTitle } from "../../src/profile-ui";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";

type Session = { session_id: string; device_name: string; platform: string; app_version: string; created_at: string; last_active_at: string; is_current: boolean };

export default function SessionsScreen() {
  useAppearance();
  const [items, setItems] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const token = await SecureStore.getItemAsync("owner_token");
      if (!token) throw new Error("Please sign in again.");
      const result = await api<{ items: Session[] }>("/auth/sessions", { token });
      setItems(result.items || []);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load devices."); }
    finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const revoke = async (id: string) => {
    setBusy(id);
    try {
      const token = await SecureStore.getItemAsync("owner_token");
      if (!token) throw new Error("Please sign in again.");
      await api(`/auth/sessions/${encodeURIComponent(id)}`, { method: "DELETE", token });
      setItems(old => old.filter(item => item.session_id !== id));
    } catch (e) { Alert.alert("Could not sign out device", e instanceof Error ? e.message : "Please try again."); }
    finally { setBusy(null); }
  };

  const revokeOthers = async () => {
    setBusy("others");
    try {
      const token = await SecureStore.getItemAsync("owner_token");
      if (!token) throw new Error("Please sign in again.");
      await api("/auth/sessions/revoke-others", { method: "POST", token });
      await load();
      Alert.alert("All set", "Your other devices have been signed out.");
    } catch (e) { Alert.alert("Could not sign out devices", e instanceof Error ? e.message : "Please try again."); }
    finally { setBusy(null); }
  };

  const dateLabel = (value: string) => { const date = new Date(value); return Number.isNaN(date.getTime()) ? "Unknown" : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" }); };
  const others = items.filter(item => !item.is_current);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: palette.background }} contentContainerStyle={{ padding: 19, gap: 17 }}>
      <PageTitle title="Active Devices" subtitle="Only you can see and manage devices signed into your account." />

      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1, backgroundColor: palette.surfaceAlt, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: palette.border, gap: 3 }}>
          <Text style={{ color: palette.text, fontSize: 25, fontWeight: "900" }}>{loading ? "—" : items.length}</Text>
          <Text style={{ color: palette.muted, fontSize: 12 }}>Signed-in devices</Text>
        </View>
        <View style={{ flex: 1, backgroundColor: palette.surfaceAlt, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: palette.border, gap: 3 }}>
          <Text style={{ color: palette.text, fontSize: 25, fontWeight: "900" }}>{loading ? "—" : others.length}</Text>
          <Text style={{ color: palette.muted, fontSize: 12 }}>Other devices</Text>
        </View>
      </View>

      {loading ? <View style={{ padding: 35 }}><ActivityIndicator color={palette.brown} /></View> : error ? (
        <View style={{ backgroundColor: palette.surface, borderRadius: 17, borderWidth: 1, borderColor: palette.border, padding: 17, gap: 12 }}>
          <Text style={{ color: palette.red, lineHeight: 20 }}>{error}</Text>
          <Button mode="outlined" textColor={palette.brown} onPress={load}>Try again</Button>
        </View>
      ) : items.length === 0 ? (
        <View style={{ backgroundColor: palette.surface, borderRadius: 17, borderWidth: 1, borderColor: palette.border, padding: 22, alignItems: "center", gap: 8 }}>
          <Icon source="devices" size={34} color={palette.muted} />
          <Text style={{ color: palette.text, fontWeight: "800" }}>No active devices found</Text>
          <Text style={{ color: palette.muted, fontSize: 12, textAlign: "center" }}>Refresh this page to check your account sessions.</Text>
        </View>
      ) : items.map(item => (
        <View key={item.session_id} style={{ backgroundColor: palette.surface, borderRadius: 18, borderWidth: 1, borderColor: palette.border, padding: 16, gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 11 }}>
            <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: palette.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
              <Icon source={item.platform.toLowerCase().includes("ios") ? "cellphone" : item.platform.toLowerCase().includes("android") ? "android" : "monitor"} size={25} color={palette.brown} />
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ color: palette.text, fontSize: 15, fontWeight: "900" }}>{item.device_name || "Unknown device"}</Text>
              <Text style={{ color: palette.muted, fontSize: 12 }}>{item.platform}{item.app_version ? ` · Ordexa ${item.app_version}` : ""}</Text>
            </View>
            <View style={{ backgroundColor: item.is_current ? "#E6EFE8" : palette.surfaceAlt, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6 }}>
              <Text style={{ color: item.is_current ? "#477052" : palette.secondary, fontSize: 10, fontWeight: "900" }}>{item.is_current ? "THIS DEVICE" : "SIGNED IN"}</Text>
            </View>
          </View>
          <View style={{ height: 1, backgroundColor: palette.border }} />
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
            <Text style={{ color: palette.muted, fontSize: 11 }}>Last active</Text>
            <Text style={{ color: palette.text, fontSize: 11, fontWeight: "700", flexShrink: 1, textAlign: "right" }}>{dateLabel(item.last_active_at)}</Text>
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
            <Text style={{ color: palette.muted, fontSize: 11 }}>Signed in</Text>
            <Text style={{ color: palette.text, fontSize: 11, fontWeight: "700", flexShrink: 1, textAlign: "right" }}>{dateLabel(item.created_at)}</Text>
          </View>
          {!item.is_current ? <Button mode="outlined" textColor={palette.red} style={{ borderColor: palette.border }} loading={busy === item.session_id} disabled={!!busy} onPress={() => Alert.alert("Sign out this device?", "It will need to sign in again to access Ordexa.", [{ text: "Cancel", style: "cancel" }, { text: "Sign out", style: "destructive", onPress: () => revoke(item.session_id) }])}>Sign out this device</Button> : null}
        </View>
      ))}

      {!loading && !error && others.length > 0 ? <Button mode="contained" buttonColor={palette.brown} textColor="#FFFFFF" contentStyle={{ height: 49 }} loading={busy === "others"} disabled={!!busy} onPress={() => Alert.alert("Sign out other devices?", "This device will remain signed in. All other devices will need to log in again.", [{ text: "Cancel", style: "cancel" }, { text: "Sign out others", style: "destructive", onPress: revokeOthers }])}>Sign out all other devices</Button> : null}
      <Button mode="text" textColor={palette.brown} icon="refresh" onPress={load} disabled={!!busy || loading}>Refresh devices</Button>
    </ScrollView>
  );
}
