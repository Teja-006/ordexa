import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { Button, Card, HelperText, SegmentedButtons, Text, TextInput, useTheme } from "react-native-paper";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiError } from "../src/api";
import { useAuth } from "../src/auth";
import { authGet } from "../src/request";

type Order = { order_number: string; customer_name: string; expected_delivery_date: string; balance_paise: number };
type Data = {
  from_date: string;
  to_date: string;
  summary: Record<string, number>;
  money: Record<string, number>;
  production: Record<string, number>;
  priorities: Record<string, { count: number; orders: Order[] }>;
};

const SUMMARY = { active_orders: "Active orders", orders_received: "Received in period", in_production: "In production",
  ready_orders: "Ready for delivery", due_today: "Due today", overdue: "Overdue" };
const MONEY = { sales_paise: "Sales in period", collected_paise: "Collected in period", pending_paise: "Pending from customers" };
const PRODUCTION = { cutting: "Cutting", maggam: "Maggam work", stitching: "Stitching", ready: "Ready",
  out_for_delivery: "Out for delivery", delivered: "Delivered in period" };
const PRIORITIES = { due_today: "Deliver today", overdue: "Overdue", at_stitching: "Collect from stitching",
  ready_for_pickup: "Ready for pickup", unpaid: "Payment pending" };

const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN")}`;

export default function Dashboard() {
  const { signOut, restore } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [period, setPeriod] = useState("today");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const latest = useRef(0);

  const load = useCallback(async (query: string) => {
    const id = ++latest.current; // ignore replies that arrive out of order
    setLoading(true);
    setError("");
    try {
      const result = await authGet<Data>(`/dashboard?${query}`);
      if (id === latest.current) setData(result);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return restore();
      if (id === latest.current) {
        setData(null);
        setError(e instanceof Error ? e.message : String(e));
      }
    } finally {
      if (id === latest.current) setLoading(false);
    }
  }, [restore]);

  const query = period === "custom" ? `period=custom&from=${from}&to=${to}` : `period=${period}`;

  useEffect(() => {
    if (period !== "custom") load(`period=${period}`);
    else { latest.current++; setData(null); setError(""); setLoading(false); }
  }, [period, load]);

  const rows = (labels: Record<string, string>, values: Record<string, number>, format = String) => (
    <Card mode="outlined">
      <Card.Content style={{ gap: 8 }}>
        {Object.entries(labels).map(([key, label]) => (
          <View key={key} style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text variant="bodyLarge">{label}</Text>
            <Text variant="titleMedium" style={{ color: colors.primary }}>{format(values[key])}</Text>
          </View>
        ))}
      </Card.Content>
    </Card>
  );

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24, gap: 12 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => load(query)} />}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text variant="headlineSmall" style={{ color: colors.primary }}>Sri Vrindavan</Text>
        <Button onPress={() => signOut().catch((e) => setError(`Could not sign out: ${e.message}`))}>Sign out</Button>
      </View>
      <Button mode="contained" onPress={() => router.push("/customers")}>Customers</Button>
      <Button mode="outlined" onPress={() => router.push("/orders")}>Orders and delivery</Button>
      <SegmentedButtons value={period} onValueChange={setPeriod} buttons={[
        { value: "today", label: "Today" }, { value: "week", label: "Week" },
        { value: "month", label: "Month" }, { value: "custom", label: "Custom" }]} />
      {period === "custom" && (
        <View style={{ gap: 8 }}>
          <TextInput mode="outlined" label="From (YYYY-MM-DD)" value={from} onChangeText={setFrom} />
          <TextInput mode="outlined" label="To (YYYY-MM-DD)" value={to} onChangeText={setTo} />
          <Button mode="contained" onPress={() => load(query)}>Show</Button>
        </View>
      )}
      {error ? <><HelperText type="error">{error}</HelperText><Button onPress={() => load(query)}>Try again</Button></> : null}
      {data && (
        <>
          <Text variant="bodySmall">Period: {data.from_date} to {data.to_date}</Text>
          {rows(SUMMARY, data.summary)}
          {rows(MONEY, data.money, (v) => rupees(Number(v)))}
          <Text variant="titleMedium">Garments by stage</Text>
          {rows(PRODUCTION, data.production)}
          <Text variant="titleMedium">Today’s priorities</Text>
          {Object.entries(PRIORITIES).map(([key, label]) => (
            <Card mode="outlined" key={key}>
              <Card.Content style={{ gap: 4 }}>
                <Text variant="titleSmall">{label}: {data.priorities[key].count}</Text>
                {data.priorities[key].orders.map((o) => (
                  <Text key={o.order_number} variant="bodyMedium">
                    {o.order_number}, {o.customer_name}, due {o.expected_delivery_date}
                    {o.balance_paise > 0 ? `, ${rupees(o.balance_paise)} pending` : ""}
                  </Text>
                ))}
              </Card.Content>
            </Card>
          ))}
        </>
      )}
    </ScrollView>
  );
}
