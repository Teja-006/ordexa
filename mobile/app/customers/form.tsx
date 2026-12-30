import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, View, Pressable, StyleSheet } from "react-native";
import { Button, HelperText, Text, TextInput } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRequest } from "../../src/request";
import { useAppearance } from "../../src/appearance";

const PURPLE = "#6036B0";
const FIELDS = { name: "Name", phone: "Mobile", email: "Email", address: "Address", location: "Location", notes: "Notes" };
type Form = Record<keyof typeof FIELDS, string>;
const EMPTY: Form = { name: "", phone: "", email: "", address: "", location: "", notes: "" };

export default function CustomerForm() {
  useAppearance();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const request = useRequest();
  const insets = useSafeAreaInsets();
  const [form, setForm] = useState<Form>(EMPTY);
  const [ready, setReady] = useState(!id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");

  useEffect(() => {
    if (!id) return;
    request<{ customer: Form }>(`/customers/${id}`)
      .then(r => { setForm({ ...EMPTY, ...r.customer }); setReady(true); })
      .catch(e => setError(e instanceof Error ? e.message : String(e)));
  }, [id, request]);

  const save = async () => {
    setBusy(true); setError("");
    try {
      const phone = form.phone.replace(/[\s\-()]/g, "");
      if (phone && !warning) {
        const found = await request<{ items: { id: string; name: string; phone: string }[] }>(`/customers?q=${encodeURIComponent(phone)}`);
        const same = found.items.find(c => c.phone === phone && c.id !== id);
        if (same) { setWarning(`${same.name} already has this number. Press Save again to keep both.`); return; }
      }
      await request(id ? `/customers/${id}` : "/customers", id ? "PUT" : "POST", form);
      router.back();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  return <View style={styles.screen}>
    <Stack.Screen options={{ headerShown: false }} />
    <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={() => router.back()} style={styles.back}><MaterialCommunityIcons name="chevron-left" size={25} color="#211B2C" /></Pressable>
      <Text style={styles.title}>{id ? "Edit customer" : "New customer"}</Text>
    </View>
    <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24 + insets.bottom, gap: 12 }} keyboardShouldPersistTaps="handled">
      <Text style={styles.groupLabel}>Contact</Text>
      <View style={styles.formCard}>
        <FormField label="Name" placeholder="Full name" value={form.name} onChangeText={v => setForm({ ...form, name: v })} />
        <FormField label="Mobile" placeholder="10-digit number" value={form.phone} keyboardType="phone-pad" onChangeText={v => { setForm({ ...form, phone: v }); setWarning(""); }} />
        <FormField label="Email" placeholder="name@example.com" value={form.email} keyboardType="email-address" onChangeText={v => setForm({ ...form, email: v })} />
      </View>
      <Text style={styles.groupLabel}>Optional</Text>
      <View style={styles.formCard}>
        <FormField label="Address" placeholder="House, street" value={form.address} onChangeText={v => setForm({ ...form, address: v })} />
        <FormField label="Location" placeholder="Area or city" value={form.location} onChangeText={v => setForm({ ...form, location: v })} />
        <FormField label="Notes" placeholder="Fit preferences" value={form.notes} onChangeText={v => setForm({ ...form, notes: v })} last />
      </View>
      {warning ? <HelperText type="info">{warning}</HelperText> : null}
      {error ? <HelperText type="error">{error}</HelperText> : null}
    </ScrollView>
    <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <Button mode="contained" buttonColor={PURPLE} textColor="#FFFFFF" contentStyle={{ height: 48 }} labelStyle={{ fontWeight: "800" }} onPress={save} loading={busy} disabled={busy || !ready || !form.name.trim()}>Save customer</Button>
    </View>
  </View>;
}

function FormField({ label, placeholder, value, onChangeText, keyboardType = "default", last = false }: { label: string; placeholder: string; value: string; onChangeText: (value: string) => void; keyboardType?: "default" | "phone-pad" | "email-address"; last?: boolean }) {
  return <View style={[styles.field, !last && styles.fieldDivider]}>
    <Text style={styles.fieldLabel}>{label}</Text>
    <TextInput mode="flat" value={value} placeholder={placeholder} onChangeText={onChangeText} keyboardType={keyboardType} underlineColor="transparent" activeUnderlineColor="transparent" style={styles.input} contentStyle={styles.inputContent} dense />
  </View>;
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F5F4F8" },
  header: { paddingHorizontal: 16, paddingBottom: 8, flexDirection: "row", alignItems: "center", gap: 10 },
  back: { width: 38, height: 38, borderRadius: 20, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", elevation: 1 },
  title: { color: "#171421", fontSize: 21, fontWeight: "900" },
  groupLabel: { color: "#777184", fontSize: 11, fontWeight: "700", paddingHorizontal: 12, marginBottom: -5 },
  formCard: { backgroundColor: "#FFFFFF", borderRadius: 17, paddingHorizontal: 13, elevation: 1 },
  field: { minHeight: 57, flexDirection: "row", alignItems: "center", gap: 12 },
  fieldDivider: { borderBottomWidth: 1, borderBottomColor: "#F0EDF5" },
  fieldLabel: { width: 76, color: "#171421", fontSize: 12, fontWeight: "700" },
  input: { flex: 1, backgroundColor: "transparent", height: 48 },
  inputContent: { fontSize: 12, paddingHorizontal: 0 },
  footer: { paddingHorizontal: 16, paddingTop: 10, backgroundColor: "#F5F4F8", borderTopWidth: 1, borderTopColor: "#EAE7EF" },
});
