import { File, Paths } from "expo-file-system";
import * as SecureStore from "expo-secure-store";
import * as Sharing from "expo-sharing";
import { useState } from "react";
import { ScrollView } from "react-native";
import { Button, HelperText, SegmentedButtons, Text, TextInput } from "react-native-paper";
import { Page } from "../../src/ui";
import { useRequest } from "../../src/request";

type Section = { title: string; rows: (string | number)[][] };

export default function Reports() {
  const request = useRequest();
  const today = new Date().toLocaleDateString("en-CA");
  const [from, setFrom] = useState(`${today.slice(0, 8)}01`);
  const [to, setTo] = useState(today);
  const [group, setGroup] = useState("day");
  const [sections, setSections] = useState<Section[]>([]);
  const [error, setError] = useState("");
  const path = `/reports?from=${from}&to=${to}&group=${group}`;
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : String(e));

  const show = () => { setError(""); setSections([]); request<Section[]>(path).then(setSections).catch(fail); };

  const exportPdf = async () => {
    setError("");
    try {
      const token = await SecureStore.getItemAsync("owner_token");
      const file = await File.downloadFileAsync(
        `${process.env.EXPO_PUBLIC_API_URL?.trim()}${path}&format=pdf`,
        new File(Paths.cache, `report-${from}-${to}.pdf`),
        { headers: { Authorization: `Bearer ${token}` }, idempotent: true });
      await Sharing.shareAsync(file.uri, { mimeType: "application/pdf" });
    } catch (e) { fail(e); }
  };

  return (
    <Page title="Reports">
      <TextInput mode="outlined" label="From (YYYY-MM-DD)" value={from} onChangeText={setFrom} />
      <TextInput mode="outlined" label="To (YYYY-MM-DD)" value={to} onChangeText={setTo} />
      <SegmentedButtons value={group} onValueChange={setGroup}
        buttons={[{ value: "day", label: "Daily" }, { value: "week", label: "Weekly" }, { value: "month", label: "Monthly" }]} />
      <Button mode="contained" onPress={show}>Show report</Button>
      <Button mode="outlined" onPress={exportPdf}>Export PDF</Button>
      {error ? <HelperText type="error">{error}</HelperText> : null}
      {sections.map((s) => [
        <Text key={s.title} variant="titleMedium">{s.title}</Text>,
        ...s.rows.map((r, i) => <Text key={`${s.title}${i}`}>{r[0]}: {r[1]}</Text>),
      ])}
    </Page>
  );
}
