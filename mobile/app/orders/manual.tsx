import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView } from "react-native";
import { Button, Checkbox, HelperText, SegmentedButtons, Text, TextInput } from "react-native-paper";
import { useRequest } from "../../src/request";

const ITEM = { name: "", category: "", fabric: "", colour: "", size: "", measurements: "", instructions: "",
  quantity: "1", rate: "", extra: "" };
type Item = typeof ITEM & { maggam: boolean };
const paise = (v: string) => Math.round(Number(v || 0) * 100);
const newKey = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export default function NewOrder() {
  const { customerId, customerName: initialCustomerName, customerPhone: initialCustomerPhone } = useLocalSearchParams<{ customerId?: string; customerName?: string; customerPhone?: string }>();
  const request = useRequest();
  const [customerName, setCustomerName] = useState(initialCustomerName ?? "");
  const [customerPhone, setCustomerPhone] = useState(initialCustomerPhone ?? "");
  const [items, setItems] = useState<Item[]>([{ ...ITEM, maggam: false }]);
  const [order, setOrder] = useState({ date: "", discount: "", gst: "", advance: "", notes: "" });
  const [delivery, setDelivery] = useState("PICKUP");
  const [method, setMethod] = useState("CASH");
  const [key] = useState(newKey);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const change = (i: number, patch: Partial<Item>) => setItems(items.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  const subtotal = items.reduce((sum, i) => sum + Number(i.quantity) * paise(i.rate) + paise(i.extra), 0);
  const total = Math.round((subtotal - paise(order.discount)) * (1 + Number(order.gst || 0) / 100));

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      if (!customerId && !customerName.trim()) throw new Error("Enter the new customer name");
      const res = await request<{ id: string }>("/orders", "POST", {
        ...(customerId ? { customer_id: customerId } : { new_customer: { name: customerName.trim(), phone: customerPhone, address: "", location: "", notes: "" } }),
        expected_delivery_date: order.date, delivery_method: delivery,
        notes: order.notes, discount_paise: paise(order.discount), gst_percent: Number(order.gst || 0),
        items: items.map(({ rate, extra, quantity, ...rest }) => ({
          ...rest, quantity: Number(quantity), rate_paise: paise(rate), extra_paise: paise(extra) })),
        advance: paise(order.advance) ? { amount_paise: paise(order.advance), method, idempotency_key: key } : null,
      });
      router.replace({ pathname: "/orders/[id]", params: { id: res.id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  const field = (label: string, value: string, onChange: (v: string) => void, numeric = false) => (
    <TextInput key={label} mode="outlined" label={label} value={value} onChangeText={onChange}
      keyboardType={numeric ? "decimal-pad" : "default"} />
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }} keyboardShouldPersistTaps="handled">
      {!customerId ? <>
        {field("Customer name", customerName, setCustomerName)}
        {field("Mobile number (optional)", customerPhone, setCustomerPhone)}
      </> : <Text variant="titleMedium">Order for {customerName || "selected customer"}</Text>}
      {items.map((item, i) => (
        [<Text key={`t${i}`} variant="titleMedium">Garment {i + 1}</Text>,
          ...(Object.keys(ITEM) as (keyof typeof ITEM)[]).map((k) =>
            <TextInput key={`${i}${k}`} mode="outlined" label={k} value={item[k]} onChangeText={(v) => change(i, { [k]: v })}
              keyboardType={["quantity", "rate", "extra"].includes(k) ? "decimal-pad" : "default"} />),
          <Checkbox.Item key={`m${i}`} label="Maggam work" status={item.maggam ? "checked" : "unchecked"}
            onPress={() => change(i, { maggam: !item.maggam })} />]
      ))}
      <Button onPress={() => setItems([...items, { ...ITEM, maggam: false }])}>Add garment</Button>
      {items.length > 1 && <Button onPress={() => setItems(items.slice(0, -1))}>Remove last garment</Button>}
      {field("Delivery date (YYYY-MM-DD)", order.date, (date) => setOrder({ ...order, date }))}
      <SegmentedButtons value={delivery} onValueChange={setDelivery}
        buttons={[{ value: "PICKUP", label: "Pickup" }, { value: "HOME", label: "Home delivery" }]} />
      {field("Discount ₹", order.discount, (discount) => setOrder({ ...order, discount }), true)}
      {field("GST %", order.gst, (gst) => setOrder({ ...order, gst }), true)}
      {field("Advance ₹", order.advance, (advance) => setOrder({ ...order, advance }), true)}
      <SegmentedButtons value={method} onValueChange={setMethod}
        buttons={["CASH", "UPI", "BANK", "OTHER"].map((m) => ({ value: m, label: m }))} />
      {field("Notes", order.notes, (notes) => setOrder({ ...order, notes }))}
      <Text variant="titleLarge">Total ₹{(total / 100).toLocaleString("en-IN")}</Text>
      {error ? <HelperText type="error">{error}</HelperText> : null}
      <Button mode="contained" onPress={save} loading={busy} disabled={busy}>Save order</Button>
    </ScrollView>
  );
}
