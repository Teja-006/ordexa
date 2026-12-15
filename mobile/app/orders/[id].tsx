import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView } from "react-native";
import { Button, Card, HelperText, SegmentedButtons, Text, TextInput } from "react-native-paper";
import { BillPhoto } from "../../src/BillPhoto";
import { shareInvoice } from "../../src/invoice";
import { Avatar, Card as Box, StatusPill, Tile } from "../../src/ui";
import { View } from "react-native";
import { useRequest } from "../../src/request";

type Item = { id: string; name: string; quantity: number; status: string; next?: string; previous?: string };
type Data = {
  order: { order_number: string; customer_name: string; customer_phone: string; address: string; status: string;
    delivery_method: string; expected_delivery_date: string; total_paise: number; paid_paise: number };
  items: Item[];
  payments: { id: string; amount_paise: number; method: string; paid_at: string }[];
  history: { id: string; to: string; changed_at: string; worker?: string; note?: string }[];
};
const text = (v: string) => v.replace(/_/g, " ").toLowerCase();
const rupees = (p: number) => `₹${(p / 100).toLocaleString("en-IN")}`;
const newKey = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export default function OrderDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const request = useRequest();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [worker, setWorker] = useState("");
  const [note, setNote] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("CASH");
  const [key, setKey] = useState(newKey);

  const load = useCallback(
    () => request<Data>(`/orders/${id}`).then(setData).catch((e) => setError(e.message)), [id, request]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const act = async (path: string, body: object, done?: () => void) => {
    setBusy(true);
    setError("");
    try {
      await request(path, "POST", body);
      done?.();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (!data) return <Text style={{ padding: 16 }}>{error || "Loading…"}</Text>;
  const { order } = data;
  const closed = ["DELIVERED", "CANCELLED"].includes(order.status);
  const balance = order.total_paise - order.paid_paise;
  const stage = (item: Item, status: string) =>
    act(`/orders/items/${item.id}/stage`, { status, worker, note }, () => { setWorker(""); setNote(""); });

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }} keyboardShouldPersistTaps="handled">
      <Box style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Avatar name={order.customer_name} />
          <View style={{ flex: 1 }}>
            <Text variant="titleMedium">{order.customer_name}</Text>
            <Text>{order.order_number}</Text>
          </View>
          <StatusPill status={order.status} />
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Tile title="Delivery" value={order.expected_delivery_date.slice(5)} />
          <Tile title="Total" value={rupees(order.total_paise)} />
          <Tile title="Balance" value={rupees(balance)} color={balance > 0 ? "#B3261E" : "#2F7A4B"} />
        </View>
      </Box>
      <Text>{[order.customer_phone, order.address].filter(Boolean).join(", ")}</Text>
      <Button mode="outlined" onPress={() => shareInvoice(id, order.order_number).catch((e) => setError(e.message))}>Invoice PDF / WhatsApp</Button>
      {error ? <HelperText type="error">{error}</HelperText> : null}
      {!closed && <>
        <TextInput mode="outlined" label="Worker or provider (for next update)" value={worker} onChangeText={setWorker} />
        <TextInput mode="outlined" label="Note or cancel reason" value={note} onChangeText={setNote} />
      </>}
      {data.items.map((item) => (
        <Card mode="outlined" key={item.id}>
          <Card.Title title={`${item.name} × ${item.quantity}`} right={() => <View style={{ marginRight: 12 }}><StatusPill status={item.status} /></View>} />
          {!closed && order.status !== "OUT_FOR_DELIVERY" && (
            <Card.Actions>
              {item.previous && <Button disabled={busy} onPress={() => stage(item, item.previous!)}>Back</Button>}
              {item.next && <Button mode="contained" disabled={busy} onPress={() => stage(item, item.next!)}>{text(item.next)}</Button>}
            </Card.Actions>
          )}
        </Card>
      ))}
      {order.status === "READY_FOR_DELIVERY" && order.delivery_method === "HOME" && (
        <Button disabled={busy} onPress={() => act(`/orders/${id}/delivery`, { status: "OUT_FOR_DELIVERY" })}>Send out for delivery</Button>
      )}
      {["READY_FOR_DELIVERY", "OUT_FOR_DELIVERY"].includes(order.status) && (
        <Button mode="contained" disabled={busy} onPress={() => act(`/orders/${id}/delivery`, { status: "DELIVERED" })}>Confirm handed over</Button>
      )}
      {order.status !== "CANCELLED" && balance > 0 && <>
        <TextInput mode="outlined" label="Payment ₹" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
        <SegmentedButtons value={method} onValueChange={setMethod}
          buttons={["CASH", "UPI", "BANK", "OTHER"].map((m) => ({ value: m, label: m }))} />
        <Button mode="contained" disabled={busy || !(Number(amount) > 0)}
          onPress={() => act(`/orders/${id}/payments`,
            { amount_paise: Math.round(Number(amount) * 100), method, idempotency_key: key },
            () => { setAmount(""); setKey(newKey()); })}>Record payment</Button>
      </>}
      <BillPhoto orderId={id} />
      <Text variant="titleMedium">Payments</Text>
      {data.payments.map((p) => <Text key={p.id}>{new Date(p.paid_at).toLocaleDateString("en-IN")}, {p.method}, {rupees(p.amount_paise)}</Text>)}
      <Text variant="titleMedium">History</Text>
      {data.history.map((h) => <Text key={h.id}>{new Date(h.changed_at).toLocaleString("en-IN")}: {text(h.to)} {h.worker} {h.note}</Text>)}
      {!closed && <Button disabled={busy || note.trim().length < 3} onPress={() => act(`/orders/${id}/cancel`, { reason: note })}>Cancel order (needs reason)</Button>}
    </ScrollView>
  );
}
