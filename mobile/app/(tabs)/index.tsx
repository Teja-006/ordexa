import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { Button, Chip, HelperText, Text, TextInput } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiError } from "../../src/api";
import { useAuth } from "../../src/auth";
import { Donut, Sparkline } from "../../src/charts";
import { authGet } from "../../src/request";
import { palette } from "../../src/theme";
import { Avatar, Card, Chevron, StatusPill, rupees } from "../../src/ui";

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;
type Order = { order_number: string; customer_name: string; expected_delivery_date: string; balance_paise: number };
type Recent = { id: string; order_number: string; customer_name: string; status: string; expected_delivery_date: string; garments: number };
type Data = {
  from_date: string; to_date: string; trend: { day: string; paise: number }[]; recent_orders: Recent[];
  summary: Record<string, number>; money: Record<string, number>; production: Record<string, number>;
  priorities: Record<string, { count: number; orders: Order[] }>;
};

const TILES: [string, string, Icon, string, string][] = [
  ["active_orders", "Active Orders", "clipboard-text-outline", "#E6F1E1", "#3E7A33"],
  ["in_production", "In Production", "content-cut", "#FCEBD0", "#B26A12"],
  ["ready_orders", "Ready for Delivery", "truck-delivery-outline", "#E6F1E1", "#2F7A4B"],
  ["overdue", "Overdue", "clock-alert-outline", "#F8D9D6", palette.red],
];
const STAGES = [["cutting", "Cutting", "#E0A040"], ["maggam", "Maggam Work", "#9A6BB5"],
  ["stitching", "Stitching", "#5E9A4C"], ["ready", "Ready", "#2F7A4B"]] as const;
const PRIORITIES = { due_today: "Deliver today", overdue: "Overdue", at_stitching: "Collect from stitching",
  ready_for_pickup: "Ready for pickup", unpaid: "Payment pending" };
const PERIODS = [["today", "Today"], ["week", "This week"], ["month", "This month"], ["custom", "Custom"]];
const ACTIONS: [string, Icon, string][] = [["New Order", "plus", "/customers"], ["Add Customer", "account-plus-outline", "/customers/form"],
  ["Collect Payment", "cash", "/orders"], ["Mark Delivery", "truck-check-outline", "/orders"]];
const shortDate = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

export default function Dashboard() {
  const { restore, username } = useAuth();
  const insets = useSafeAreaInsets();
  const [period, setPeriod] = useState("today");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const latest = useRef(0);

  const load = useCallback(async (query: string) => {
    const id = ++latest.current;
    setLoading(true);
    setError("");
    try {
      const result = await authGet<Data>(`/dashboard?${query}`);
      if (id === latest.current) setData(result);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return restore();
      if (id === latest.current) { setData(null); setError(e instanceof Error ? e.message : String(e)); }
    } finally {
      if (id === latest.current) setLoading(false);
    }
  }, [restore]);

  const query = period === "custom" ? `period=custom&from=${from}&to=${to}` : `period=${period}`;
  useEffect(() => {
    if (period !== "custom") load(`period=${period}`);
    else { latest.current++; setData(null); setError(""); setLoading(false); }
  }, [period, load]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";
  const stageTotal = data ? STAGES.reduce((n, [key]) => n + data.production[key], 0) : 0;

  return (
    <ScrollView style={{ backgroundColor: palette.background }}
      contentContainerStyle={{ padding: 16, paddingTop: insets.top + 12, paddingBottom: 32, gap: 14 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => load(query)} />}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: palette.brown, alignItems: "center", justifyContent: "center" }}>
          <MaterialCommunityIcons name="content-cut" size={22} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 20, fontWeight: "700" }}>Sri Vrindavan</Text>
          <Text style={{ fontSize: 12, color: palette.muted }}>Bespoke Garments & Tailoring</Text>
        </View>
        <MaterialCommunityIcons name="bell-outline" size={26} color={palette.brown} onPress={() => router.push("/settings")} />
        <Avatar name={username} size={36} />
      </View>
      <View>
        <Text style={{ fontSize: 20, fontWeight: "600" }}>{greeting}, {username}</Text>
        <Text style={{ color: palette.muted }}>Here’s what’s happening at your store.</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {PERIODS.map(([value, name]) => <Chip key={value} selected={period === value} onPress={() => setPeriod(value)}>{name}</Chip>)}
      </ScrollView>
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
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {TILES.map(([key, name, icon, bg, fg]) => (
              <View key={key} style={{ width: "48%", flexGrow: 1, backgroundColor: bg, borderRadius: 16, padding: 14, flexDirection: "row", alignItems: "center", gap: 10 }}>
                <MaterialCommunityIcons name={icon} size={28} color={fg} />
                <View>
                  <Text style={{ fontSize: 12, color: palette.muted }}>{name}</Text>
                  <Text style={{ fontSize: 26, fontWeight: "700", color: fg }}>{data.summary[key]}</Text>
                </View>
              </View>
            ))}
          </View>
          <Card style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "600" }}>Sales Overview</Text>
              <Text style={{ color: palette.muted, fontSize: 12 }}>{data.from_date} to {data.to_date}</Text>
              <Text style={{ fontSize: 28, fontWeight: "700", color: palette.brown }}>{rupees(data.money.sales_paise)}</Text>
              <Text style={{ fontSize: 12 }}>Collected {rupees(data.money.collected_paise)}  ·  Pending {rupees(data.money.pending_paise)}</Text>
            </View>
            <View><Sparkline values={data.trend.map((t) => t.paise)} /><Text style={{ fontSize: 10, color: palette.muted, textAlign: "right" }}>Last 7 days</Text></View>
          </Card>
          <Card style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
            <Donut total={stageTotal} parts={STAGES.map(([key, , color]) => ({ value: data.production[key], color }))} />
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={{ fontWeight: "600" }}>Orders by Stage</Text>
              {STAGES.map(([key, name, color]) => (
                <View key={key} style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text><Text style={{ color }}>● </Text>{name}</Text><Text style={{ fontWeight: "600" }}>{data.production[key]}</Text>
                </View>
              ))}
            </View>
          </Card>
          <Text style={{ fontWeight: "600", fontSize: 16 }}>Quick Actions</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {ACTIONS.map(([name, icon, path], i) => (
              <Card key={name} onPress={() => router.push(path as never)}
                style={{ flex: 1, alignItems: "center", gap: 6, paddingHorizontal: 4, backgroundColor: i === 0 ? palette.brown : palette.surface }}>
                <MaterialCommunityIcons name={icon} size={24} color={i === 0 ? "#fff" : palette.brown} />
                <Text style={{ fontSize: 11, textAlign: "center", color: i === 0 ? "#fff" : palette.text }}>{name}</Text>
              </Card>
            ))}
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ fontWeight: "600", fontSize: 16 }}>Recent Orders</Text>
            <Text style={{ color: palette.brown }} onPress={() => router.push("/orders")}>View all →</Text>
          </View>
          {data.recent_orders.length === 0 && <Text style={{ color: palette.muted }}>No orders yet.</Text>}
          {data.recent_orders.map((o) => (
            <Card key={o.id} onPress={() => router.push({ pathname: "/orders/[id]", params: { id: o.id } })}
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Avatar name={o.customer_name} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "600" }}>{o.customer_name}</Text>
                <Text style={{ color: palette.muted, fontSize: 12 }}>{o.order_number} · {o.garments} Garments</Text>
              </View>
              <View style={{ alignItems: "flex-end", gap: 4 }}>
                <StatusPill status={o.status} />
                <Text style={{ fontSize: 11, color: palette.muted }}>Delivery: {shortDate(o.expected_delivery_date)}</Text>
              </View>
              <Chevron />
            </Card>
          ))}
          <Text style={{ fontWeight: "600", fontSize: 16 }}>Daily Priorities</Text>
          {Object.entries(PRIORITIES).map(([key, name]) => (
            <Card key={key} style={{ gap: 2 }}>
              <Text style={{ fontWeight: "600" }}>{name}: {data.priorities[key].count}</Text>
              {data.priorities[key].orders.map((o) => (
                <Text key={o.order_number} style={{ color: palette.muted }}>
                  {o.order_number}, {o.customer_name}, due {o.expected_delivery_date}{o.balance_paise > 0 ? `, ${rupees(o.balance_paise)} pending` : ""}
                </Text>
              ))}
            </Card>
          ))}
        </>
      )}
    </ScrollView>
  );
}
