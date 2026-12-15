import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView } from "react-native";
import { ActivityIndicator, Button, HelperText, Text, useTheme } from "react-native-paper";
import { Avatar, Tile } from "../../src/ui";
import { View } from "react-native";
import { useRequest } from "../../src/request";

type Profile = {
  customer: { name: string; phone: string; address: string; location: string; notes: string };
  stats: { total_orders: number; purchase_paise: number; pending_paise: number; first_order_at: string | null };
  orders: { id: string; order_number: string; status: string; total_paise: number }[];
  payments: { id: string; amount_paise: number; method: string; paid_at: string }[];
};

const rupees = (p: number) => `₹${(p / 100).toLocaleString("en-IN")}`;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN");

export default function CustomerProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const request = useRequest();
  const { colors } = useTheme();
  const [data, setData] = useState<Profile | null>(null);
  const [error, setError] = useState("");

  useFocusEffect(useCallback(() => {
    setError("");
    request<Profile>(`/customers/${id}`).then(setData).catch((e) => setError(e.message));
  }, [id, request]));

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: 16, gap: 8 }}>
      {error ? <HelperText type="error">{error}</HelperText> : null}
      {!data ? (!error && <ActivityIndicator />) : (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}><Avatar name={data.customer.name} size={56} /><Text variant="headlineSmall" style={{ color: colors.primary }}>{data.customer.name}</Text></View>
          {[data.customer.phone, data.customer.address, data.customer.location, data.customer.notes]
            .filter(Boolean).map((line, i) => <Text key={i}>{line}</Text>)}
          <Button mode="outlined" onPress={() => router.push({ pathname: "/customers/form", params: { id } })}>Edit</Button>
          <Button mode="contained" onPress={() => router.push({ pathname: "/orders/new", params: { customerId: id } })}>New order</Button>
          <View style={{ flexDirection: "row", gap: 8 }}><Tile title="Orders" value={data.stats.total_orders} /><Tile title="Total spent" value={rupees(data.stats.purchase_paise)} /><Tile title="Due" value={rupees(data.stats.pending_paise)} color="#B3261E" /></View>
          {data.stats.first_order_at && <Text>First order: {day(data.stats.first_order_at)}</Text>}
          <Text variant="titleMedium">Orders</Text>
          {data.orders.length === 0 && <Text>No orders yet.</Text>}
          {data.orders.map((o) => (
            <Text key={o.id}>{o.order_number}, {o.status.replace(/_/g, " ").toLowerCase()}, {rupees(o.total_paise)}</Text>
          ))}
          <Text variant="titleMedium">Payments</Text>
          {data.payments.length === 0 && <Text>No payments yet.</Text>}
          {data.payments.map((p) => (
            <Text key={p.id}>{day(p.paid_at)}, {p.method}, {rupees(p.amount_paise)}</Text>
          ))}
        </>
      )}
    </ScrollView>
  );
}
