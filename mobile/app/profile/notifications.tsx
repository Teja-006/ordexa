import { useCallback, useState } from "react";
import { ScrollView, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Button, HelperText, List, Switch, Text, TextInput } from "react-native-paper";
import { getPushToken } from "../../src/push";
import { useRequest } from "../../src/request";
import { InfoCard, PageTitle } from "../../src/profile-ui";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";

type Prefs = { daily_enabled: boolean; daily_time: string };
type Data = { prefs: Prefs; history: { id: string; body: string; created_at?: string }[] };

export default function NotificationSettingsScreen() {
  useAppearance();
  const request = useRequest();
  const [data, setData] = useState<Data | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await request<Data>("/notifications");
      setData(result);
      setMessage("");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    }
  }, [request]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const update = (patch: Partial<Prefs>) => {
    if (!data) return;
    setData({ ...data, prefs: { ...data.prefs, ...patch } });
  };

  const save = async () => {
    if (!data) return;
    setBusy(true);
    try {
      await request("/notifications/prefs", "PUT", data.prefs);
      setMessage("Notification preferences saved.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  };

  const enableDevice = async () => {
    setBusy(true);
    try {
      const token = await getPushToken();
      await request("/devices", "POST", { token });
      setMessage("This device is registered for supported Ordexa notifications.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  };

  return <ScrollView style={{ flex: 1, backgroundColor: palette.background }} contentContainerStyle={{ padding: 19, gap: 15 }}>
    <PageTitle title="Notifications" subtitle="Manage the updates you receive from Ordexa." />
    <InfoCard><Text style={{ color: palette.text, fontWeight: "800", marginBottom: 4 }}>Notification preferences</Text><Text style={{ color: palette.muted, lineHeight: 20 }}>Register this device to receive supported push notifications. Daily summary preferences are saved to your account.</Text></InfoCard>
    <View style={{ backgroundColor: palette.surface, borderRadius: 17, borderWidth: 1, borderColor: palette.border, overflow: "hidden" }}>
      <List.Item title="Enable on this phone" description="Register this device for push notifications" left={p => <List.Icon {...p} icon="cellphone-message" color={palette.brown} />} onPress={enableDevice} right={() => <Button compact mode="outlined" onPress={enableDevice} disabled={busy}>Enable</Button>} />
    </View>
    {data ? <View style={{ backgroundColor: palette.surface, borderRadius: 17, borderWidth: 1, borderColor: palette.border, padding: 14, gap: 12 }}>
      <Text style={{ color: palette.text, fontWeight: "900", fontSize: 16 }}>Daily summary</Text>
      <List.Item title="Daily shop summary" description="Receive a summary of orders and shop priorities" titleStyle={{ color: palette.text }} descriptionStyle={{ color: palette.muted }} right={() => <Switch value={data.prefs.daily_enabled} onValueChange={v => update({ daily_enabled: v })} color={palette.brown} />} />
      <TextInput mode="outlined" label="Delivery time (24-hour HH:MM)" value={data.prefs.daily_time} onChangeText={v => update({ daily_time: v })} />
      <Button mode="contained" onPress={save} loading={busy} disabled={busy}>Save preferences</Button>
    </View> : null}
    {message ? <HelperText type={message.toLowerCase().includes("error") ? "error" : "info"}>{message}</HelperText> : null}
    <Text style={{ color: palette.text, fontSize: 16, fontWeight: "900" }}>Notification history</Text>
    {data?.history?.length ? data.history.map(item => <View key={item.id} style={{ backgroundColor: palette.surface, borderRadius: 13, padding: 13, borderWidth: 1, borderColor: palette.border }}><Text style={{ color: palette.text }}>{item.body}</Text></View>) : <Text style={{ color: palette.muted }}>No notification history yet.</Text>}
    <Text style={{ color: palette.muted, fontSize: 11, lineHeight: 17 }}>Order-stage and payment-specific notification preferences are not exposed by the current backend yet. This screen only changes the daily-summary setting currently supported by the API.</Text>
  </ScrollView>;
}
