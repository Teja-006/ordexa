import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView } from "react-native";
import { Button, HelperText, TextInput, useTheme } from "react-native-paper";
import { useRequest } from "../../src/request";

const FIELDS = { name: "Name", phone: "Mobile number", address: "Address", location: "Location", notes: "Notes" };
type Form = Record<keyof typeof FIELDS, string>;
const EMPTY: Form = { name: "", phone: "", address: "", location: "", notes: "" };

export default function CustomerForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const request = useRequest();
  const { colors } = useTheme();
  const [form, setForm] = useState(EMPTY);
  const [ready, setReady] = useState(!id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");

  useEffect(() => {
    if (!id) return;
    request<{ customer: Form }>(`/customers/${id}`)
      .then((r) => { setForm(r.customer); setReady(true); })
      .catch((e) => setError(e.message));
  }, [id, request]);

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      const phone = form.phone.replace(/[\s\-()]/g, "");
      if (phone && !warning) {
        const found = await request<{ items: { id: string; name: string; phone: string }[] }>(
          `/customers?q=${encodeURIComponent(phone)}`);
        const same = found.items.find((c) => c.phone === phone && c.id !== id);
        if (same) {
          setWarning(`${same.name} already has this number. Press Save again to keep both.`);
          return;
        }
      }
      await request(id ? `/customers/${id}` : "/customers", id ? "PUT" : "POST", form);
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: 16, gap: 8 }} keyboardShouldPersistTaps="handled">
      {(Object.keys(FIELDS) as (keyof Form)[]).map((key) => (
        <TextInput key={key} mode="outlined" label={FIELDS[key]} value={form[key]}
          keyboardType={key === "phone" ? "phone-pad" : "default"}
          multiline={key === "address" || key === "notes"}
          onChangeText={(v) => { setForm({ ...form, [key]: v }); if (key === "phone") setWarning(""); }} />
      ))}
      {warning ? <HelperText type="info">{warning}</HelperText> : null}
      {error ? <HelperText type="error">{error}</HelperText> : null}
      <Button mode="contained" onPress={save} loading={busy} disabled={busy || !ready || !form.name.trim()}>Save</Button>
    </ScrollView>
  );
}
