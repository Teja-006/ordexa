import { useAppearance } from "../src/appearance";
import { useEffect, useState } from "react";
import { ScrollView } from "react-native";
import { Button, HelperText, List, Switch, Text, TextInput } from "react-native-paper";
import { getPushToken } from "../src/push";
import { useRequest } from "../src/request";

type Data = { prefs: { daily_enabled: boolean; daily_time: string }; history: { id: string; body: string }[] };

export default function Settings() {
  useAppearance();
  const request = useRequest();
  const [data, setData] = useState<Data | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => { request<Data>("/notifications").then(setData).catch((e) => setMessage(e.message)); }, [request]);

  const run = async (work: () => Promise<unknown>, success: string) => {
    try { await work(); setMessage(success); }
    catch (e) { setMessage(e instanceof Error ? e.message : String(e)); }
  };

  if (!data) return <Text style={{ padding: 16 }}>{message || "Loading…"}</Text>;
  const prefs = data.prefs;
  const set = (patch: Partial<Data["prefs"]>) => setData({ ...data, prefs: { ...prefs, ...patch } });

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }}>
      <Button mode="contained" onPress={() => run(async () => request("/devices", "POST", { token: await getPushToken() }), "This phone will get notifications")}>Enable on this phone</Button>
      <List.Item title="Daily summary" right={() => <Switch value={prefs.daily_enabled} onValueChange={(v) => set({ daily_enabled: v })} />} />
      <TextInput mode="outlined" label="Time (24-hour, HH:MM)" value={prefs.daily_time} onChangeText={(v) => set({ daily_time: v })} />
      <Button mode="outlined" onPress={() => run(() => request("/notifications/prefs", "PUT", prefs), "Saved")}>Save</Button>
      {message ? <HelperText type="info">{message}</HelperText> : null}
      <Text variant="titleMedium">History</Text>
      {data.history.map((h) => <Text key={h.id}>{h.id.replace("daily-", "")}{"\n"}{h.body}</Text>)}
    </ScrollView>
  );
}
