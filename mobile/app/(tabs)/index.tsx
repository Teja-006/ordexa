import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshControl, ScrollView, View, Pressable } from "react-native";
import { Button, HelperText, Text, TextInput } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiError } from "../../src/api";
import { useAuth } from "../../src/auth";
import { Donut } from "../../src/charts";
import { authGet } from "../../src/request";
import { palette } from "../../src/theme";
import { Avatar, StatusPill, rupees } from "../../src/ui";

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;
type Order = { order_number: string; customer_name: string; expected_delivery_date: string; balance_paise: number };
type Recent = { id: string; order_number: string; customer_name: string; status: string; expected_delivery_date: string; garments: number };
type Data = { from_date: string; to_date: string; trend: { day: string; paise: number }[]; recent_orders: Recent[]; summary: Record<string, number>; money: Record<string, number>; production: Record<string, number>; priorities: Record<string, { count: number; orders: Order[] }> };
const STAGES = [["cutting", "Cutting", "#DDA13E"], ["maggam", "Maggam", "#9B70AE"], ["stitching", "Stitching", "#669A54"], ["ready", "Ready", "#318052"]] as const;
const PERIODS = [["today", "Today"], ["week", "This week"], ["month", "This month"], ["custom", "Custom"]];
const PRIORITIES: Record<string, string> = { due_today: "Deliver today", overdue: "Overdue", at_stitching: "Collect from stitching", ready_for_pickup: "Ready for pickup", unpaid: "Payment pending" };
const TILES: [string, string, Icon, string, string][] = [["active_orders", "Active Orders", "clipboard-text-outline", "#F0E7DC", palette.brown], ["in_production", "In Production", "content-cut", "#F3E9D9", "#986322"], ["ready_orders", "Ready for Delivery", "truck-delivery-outline", "#E8EDDF", "#527A55"], ["overdue", "Overdue", "clock-alert-outline", "#F3E3DE", "#B65340"]];
const money = (v: number) => rupees(v);
export default function Dashboard() {
  const { restore, username } = useAuth(); const insets = useSafeAreaInsets();
  const [period, setPeriod] = useState("today"); const [from, setFrom] = useState(""); const [to, setTo] = useState("");
  const [data, setData] = useState<Data | null>(null); const [error, setError] = useState(""); const [loading, setLoading] = useState(false); const latest = useRef(0);
  const load = useCallback(async (query: string) => { const id = ++latest.current; setLoading(true); setError(""); try { const result = await authGet<Data>(`/dashboard?${query}`); if (id === latest.current) setData(result); } catch (e) { if (e instanceof ApiError && e.status === 401) return restore(); if (id === latest.current) { setData(null); setError(e instanceof Error ? e.message : String(e)); } } finally { if (id === latest.current) setLoading(false); } }, [restore]);
  useEffect(() => { if (period !== "custom") load(`period=${period}`); else { latest.current++; setData(null); setError(""); } }, [period, load]);
  const greeting = new Date().getHours() < 12 ? "Good Morning" : new Date().getHours() < 17 ? "Good Afternoon" : "Good Evening";
  const stageTotal = data ? STAGES.reduce((n, [key]) => n + (data.production[key] || 0), 0) : 0;
  return <ScrollView style={{ backgroundColor: palette.background }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 12, paddingBottom: 28, gap: 18 }} refreshControl={<RefreshControl refreshing={loading} onRefresh={() => load(period === "custom" ? `period=custom&from=${from}&to=${to}` : `period=${period}`)} tintColor={palette.brown} />} showsVerticalScrollIndicator={false}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: palette.brown, alignItems: "center", justifyContent: "center" }}><MaterialCommunityIcons name="content-cut" size={27} color="#FFFDF8" /></View>
      <View style={{ flex: 1, gap: 1 }}><Text style={{ fontSize: 22, fontWeight: "800", color: palette.text }}>Sri Vrindavan</Text><Text style={{ fontSize: 13, color: palette.muted }}>Bespoke Garments & Tailoring</Text></View>
      <Pressable onPress={() => router.push("/settings")} style={{ padding: 7 }}><MaterialCommunityIcons name="bell-outline" size={26} color={palette.brown} /></Pressable><Avatar name={username} size={42} />
    </View>
    <View style={{ gap: 3 }}><Text style={{ fontSize: 27, lineHeight: 34, fontWeight: "800", color: palette.text }}>{greeting}, {username}</Text><Text style={{ fontSize: 16, color: palette.muted }}>Here’s what’s happening at your store.</Text></View>
    <Pressable onPress={() => router.push("/orders")} style={{ height: 52, borderRadius: 17, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, flexDirection: "row", alignItems: "center", paddingHorizontal: 15, gap: 10 }}><MaterialCommunityIcons name="magnify" size={22} color={palette.muted}/><Text style={{ color: palette.muted, fontSize: 14, flex: 1 }}>Search orders, customers...</Text><MaterialCommunityIcons name="microphone-outline" size={21} color={palette.brown}/></Pressable>
    <View style={{ flexDirection: "row", gap: 9 }}>
      {[["New Order", "plus-circle-outline", "/orders/new"], ["Scan QR", "qrcode-scan", "/scan"], ["Orders", "layers-outline", "/orders"], ["Studio", "instagram", "/studio"]].map(([label, icon, path], i) => <Pressable key={label} onPress={() => router.push(path as never)} style={{ flex: 1, minHeight: 86, borderRadius: 18, backgroundColor: i === 0 ? "#F0E0CC" : palette.surface, borderWidth: 1, borderColor: palette.border, alignItems: "center", justifyContent: "center", gap: 7, paddingHorizontal: 4 }}><MaterialCommunityIcons name={icon as Icon} size={25} color={palette.brown}/><Text style={{ color: palette.text, fontWeight: "700", fontSize: 12 }}>{label}</Text></Pressable>)}
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{PERIODS.map(([value, label]) => <Pressable key={value} onPress={() => setPeriod(value)} style={{ paddingHorizontal: 17, paddingVertical: 11, borderRadius: 13, backgroundColor: period === value ? "#EBDCC8" : "#F2E8DC" }}><Text style={{ color: palette.brown, fontWeight: period === value ? "800" : "500" }}>{period === value ? "✓  " : ""}{label}</Text></Pressable>)}</ScrollView>
    {period === "custom" && <View style={{ gap: 8 }}><TextInput mode="outlined" label="From (YYYY-MM-DD)" value={from} onChangeText={setFrom}/><TextInput mode="outlined" label="To (YYYY-MM-DD)" value={to} onChangeText={setTo}/><Button mode="contained" buttonColor={palette.brown} onPress={() => load(`period=custom&from=${from}&to=${to}`)}>Apply dates</Button></View>}
    {error ? <View><HelperText type="error">{error}</HelperText><Button onPress={() => load(`period=${period}`)}>Try again</Button></View> : null}
    {data && <>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>{TILES.map(([key, label, icon, bg, fg]) => <View key={key} style={{ width: "48%", flexGrow: 1, minHeight: 102, borderRadius: 22, backgroundColor: bg, padding: 15, flexDirection: "row", alignItems: "center", gap: 12 }}><MaterialCommunityIcons name={icon} size={29} color={fg}/><View style={{ flex: 1 }}><Text style={{ color: palette.muted, fontSize: 12 }}>{label}</Text><Text style={{ color: fg, fontSize: 30, fontWeight: "800" }}>{data.summary[key] ?? 0}</Text></View></View>)}</View>
      <View style={{ backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: 23, padding: 19, gap: 8 }}><Text style={{ fontSize: 18, fontWeight: "700", color: palette.text }}>Today’s Overview</Text><Text style={{ color: palette.muted, fontSize: 12 }}>{data.from_date} to {data.to_date}</Text><Text style={{ fontSize: 31, fontWeight: "800", color: palette.brown }}>{money(data.money.sales_paise || 0)}</Text><Text style={{ color: palette.muted, fontSize: 13 }}>Collected {money(data.money.collected_paise || 0)}  ·  Pending {money(data.money.pending_paise || 0)}</Text></View>
      <View style={{ backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: 23, padding: 18, gap: 15 }}><Text style={{ fontSize: 18, fontWeight: "700", color: palette.text }}>Orders by Stage</Text><View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}><Donut total={stageTotal} parts={STAGES.map(([key,,color]) => ({ value: data.production[key] || 0, color }))}/><View style={{ flex: 1, gap: 11 }}>{STAGES.map(([key,label,color]) => <View key={key} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: color }}/><Text style={{ color: palette.text, flex: 1, fontSize: 13 }}>{label}</Text><Text style={{ color: palette.text, fontWeight: "700" }}>{data.production[key] || 0}</Text></View>)}</View></View></View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}><Text style={{ fontSize: 19, fontWeight: "800", color: palette.text }}>Recent Orders</Text><Text onPress={() => router.push("/orders")} style={{ color: palette.secondary, fontWeight: "700" }}>View all →</Text></View>
      {data.recent_orders.slice(0, 4).map(o => <Pressable key={o.id} onPress={() => router.push({ pathname: "/orders/[id]", params: { id: o.id } })} style={{ backgroundColor: palette.surface, borderRadius: 17, borderWidth: 1, borderColor: palette.border, padding: 13, flexDirection: "row", alignItems: "center", gap: 11 }}><Avatar name={o.customer_name}/><View style={{ flex: 1, gap: 3 }}><Text style={{ color: palette.text, fontWeight: "700" }}>{o.order_number}</Text><Text style={{ color: palette.muted, fontSize: 12 }}>{o.customer_name} · {o.garments} garments</Text></View><StatusPill status={o.status}/><MaterialCommunityIcons name="chevron-right" size={21} color={palette.muted}/></Pressable>)}
      <Text style={{ fontSize: 18, fontWeight: "800", color: palette.text }}>Daily Priorities</Text>{Object.entries(PRIORITIES).map(([key,label]) => <View key={key} style={{ backgroundColor: palette.surface, borderRadius: 15, borderWidth: 1, borderColor: palette.border, padding: 13, gap: 5 }}><Text style={{ color: palette.text, fontWeight: "700" }}>{label} · {data.priorities[key]?.count ?? 0}</Text>{(data.priorities[key]?.orders || []).slice(0,2).map(o => <Text key={o.order_number} style={{ color: palette.muted, fontSize: 12 }}>{o.order_number} · {o.customer_name} · Due {o.expected_delivery_date}</Text>)}</View>)}
    </>}
  </ScrollView>;
}
