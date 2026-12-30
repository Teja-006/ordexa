import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, View, Pressable, StyleSheet, Linking, Alert } from "react-native";
import { ActivityIndicator, Button, HelperText, Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRequest } from "../../src/request";
import { palette } from "../../src/theme";
import { Avatar, StatusPill, rupees } from "../../src/ui";
import { useAppearance } from "../../src/appearance";

type Profile = {
  customer: { name: string; phone: string; email?: string; address: string; location: string; notes: string };
  stats: { total_orders: number; purchase_paise: number; pending_paise: number; first_order_at: string | null };
  orders: { id: string; order_number: string; status: string; total_paise: number; garment_names?: string[] }[];
  payments: { id: string; amount_paise: number; method: string; paid_at: string }[];
};
type Tab = "orders" | "payments" | "details";
const PURPLE = "#6036B0";
const dateText = (value?: string | null) => {
  if (!value) return "Not provided";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not provided" : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};
const dateTimeText = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });
};
const prettyMethod = (method: string) => method.replace(/_/g, " ").toLowerCase().replace(/^./, c => c.toUpperCase());

export default function CustomerProfile() {
  useAppearance();
  const { id } = useLocalSearchParams<{ id: string }>();
  const request = useRequest();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<Profile | null>(null);
  const [tab, setTab] = useState<Tab>("orders");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    let active = true;
    setLoading(true);
    setError("");
    request<Profile>(`/customers/${id}`)
      .then(result => { if (active) setData(result); })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : "Unable to load customer."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, request]);
  useFocusEffect(useCallback(() => load(), [load]));

  const customer = data?.customer;
  const openPhone = async (whatsapp = false) => {
    if (!customer?.phone) { Alert.alert("Phone number missing", "Add a phone number to this customer first."); return; }
    const phone = customer.phone.replace(/\D/g, "");
    const url = whatsapp ? `https://wa.me/${phone}` : `tel:${phone}`;
    try { await Linking.openURL(url); } catch { Alert.alert("Unable to open", "Please check that the required app is installed."); }
  };

  if (loading && !data) return <View style={styles.center}><ActivityIndicator color={PURPLE} /></View>;
  if (!data || !customer) return <View style={styles.center}><HelperText type="error">{error || "Customer not found."}</HelperText><Button onPress={() => router.back()}>Go back</Button><Button onPress={() => { setLoading(true); load(); }}>Try again</Button></View>;

  const paidPercent = data.stats.purchase_paise > 0 ? Math.max(0, Math.min(100, Math.round((data.stats.purchase_paise - data.stats.pending_paise) / data.stats.purchase_paise * 100))) : 0;

  return <View style={styles.screen}>
    <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: insets.top + 10, paddingBottom: 110 + insets.bottom, gap: 13 }} showsVerticalScrollIndicator={false}>
      <View style={styles.headerActions}>
        <Pressable onPress={() => router.back()} style={styles.roundButton}><MaterialCommunityIcons name="chevron-left" size={25} color="#211B2C" /></Pressable>
        <Pressable onPress={() => router.push({ pathname: "/customers/form", params: { id } })} style={styles.roundButton}><MaterialCommunityIcons name="pencil-outline" size={20} color="#211B2C" /></Pressable>
      </View>
      <View style={styles.profileHeader}>
        <Avatar name={customer.name} size={82} />
        <Text style={styles.customerName}>{customer.name}</Text>
        <View style={styles.phoneLine}><MaterialCommunityIcons name="phone" size={19} color="#777184" /><Text style={styles.phoneText}>{customer.phone || "No phone number"}</Text></View>
      </View>
      <View style={styles.quickActions}>
        <QuickAction icon="phone-outline" label="Call" onPress={() => openPhone(false)} />
        <QuickAction icon="whatsapp" label="WhatsApp" onPress={() => openPhone(true)} />
        <QuickAction icon="plus" label="New order" onPress={() => router.push({ pathname: "/orders/new", params: { customerId: id } })} />
      </View>
      <View style={styles.balanceCard}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.balanceLabel}>Balance due</Text>
          <Text style={styles.balanceAmount}>{rupees(data.stats.pending_paise)}</Text>
          <Text style={styles.balanceCaption}>{rupees(Math.max(0, data.stats.purchase_paise - data.stats.pending_paise))} paid of {rupees(data.stats.purchase_paise)}</Text>
        </View>
        <View style={styles.progressCircle}><Text style={styles.progressText}>{paidPercent}%</Text></View>
      </View>
      <View style={styles.tabs}>
        {([ ["orders", "Orders"], ["payments", "Payments"], ["details", "Details"] ] as [Tab, string][]).map(([key, label]) => <Pressable key={key} onPress={() => setTab(key)} style={[styles.tab, tab === key && styles.activeTab]}><Text style={[styles.tabText, tab === key && styles.activeTabText]}>{label}</Text></Pressable>)}
      </View>
      {error ? <HelperText type="error">{error}</HelperText> : null}
      {tab === "orders" && <View style={styles.section}>
        {data.orders.length ? data.orders.map(order => <Pressable key={order.id} onPress={() => router.push({ pathname: "/orders/[id]", params: { id: order.id } })} style={styles.orderCard}>
          <View style={styles.orderTop}><View style={{ flex: 1, gap: 4 }}><Text style={styles.orderGarmentName} numberOfLines={2}>{order.garment_names?.filter(Boolean).join(", ") || "Garment details unavailable"}</Text><Text style={styles.orderNumber}>{order.order_number}</Text><View style={styles.statusLine}><View style={styles.statusDot} /><Text style={styles.orderStatusText}>{order.status.replace(/_/g, " ").toLowerCase().replace(/^./, c => c.toUpperCase())}</Text></View></View><Text style={styles.orderAmount}>{rupees(order.total_paise)}</Text><MaterialCommunityIcons name="chevron-right" size={20} color="#777184" /></View>
        </Pressable>) : <EmptyState title="No orders yet" subtitle="Orders placed for this customer will appear here." />}
      </View>}
      {tab === "payments" && <View style={styles.section}>
        {data.payments.length ? data.payments.map(payment => <View key={payment.id} style={styles.paymentCard}><View style={{ flex: 1, gap: 4 }}><Text style={styles.orderNumber}>{prettyMethod(payment.method)}</Text><Text style={styles.paymentDate}>{dateTimeText(payment.paid_at)}</Text></View><Text style={styles.paymentAmount}>+ {rupees(payment.amount_paise)}</Text></View>) : <EmptyState title="No payments recorded" subtitle="Payments received from this customer will appear here." />}
      </View>}
      {tab === "details" && <View style={styles.section}>
        <View style={styles.detailsCard}>
          <DetailRow label="Full name" value={customer.name} />
          <DetailRow label="Phone" value={customer.phone} />
          <DetailRow label="Email" value={customer.email} />
          <DetailRow label="Location" value={customer.location} />
          <DetailRow label="Address" value={customer.address} />
          <DetailRow label="Notes" value={customer.notes} />
          <DetailRow label="First order" value={dateText(data.stats.first_order_at)} last />
        </View>
      </View>}
    </ScrollView>
    <View style={[styles.bottomAction, { paddingBottom: Math.max(insets.bottom, 12) }]}><Button mode="contained" buttonColor={PURPLE} textColor="#FFFFFF" contentStyle={{ height: 48 }} labelStyle={{ fontWeight: "800", fontSize: 14 }} onPress={() => router.push({ pathname: "/orders/new", params: { customerId: id } })}>New Order</Button></View>
  </View>;
}

function QuickAction({ icon, label, onPress }: { icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"]; label: string; onPress: () => void }) {
  return <Pressable onPress={onPress} style={styles.quickAction}><MaterialCommunityIcons name={icon} size={19} color={PURPLE} /><Text style={styles.quickActionText}>{label}</Text></Pressable>;
}
function DetailRow({ label, value, last = false }: { label: string; value?: string | null; last?: boolean }) {
  return <View style={[styles.detailRow, !last && styles.detailDivider]}><Text style={styles.detailLabel}>{label}</Text><Text style={styles.detailValue}>{value?.trim() || "Not provided"}</Text></View>;
}
function EmptyState({ title, subtitle }: { title: string; subtitle: string }) {
  return <View style={styles.emptyState}><Text style={styles.emptyTitle}>{title}</Text><Text style={styles.emptySubtitle}>{subtitle}</Text></View>;
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F5F4F8" },
  center: { flex: 1, backgroundColor: "#F5F4F8", alignItems: "center", justifyContent: "center", padding: 24 },
  headerActions: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  roundButton: { width: 38, height: 38, borderRadius: 20, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", elevation: 2 },
  profileHeader: { alignItems: "center", gap: 5, paddingTop: 2, paddingBottom: 4 },
  customerName: { color: "#171421", fontSize: 25, fontWeight: "900", marginTop: 3, textAlign: "center" },
  phoneLine: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  phoneText: { color: "#777184", fontSize: 16, fontWeight: "600" },
  quickActions: { flexDirection: "row", gap: 8 },
  quickAction: { flex: 1, minHeight: 48, borderRadius: 13, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", gap: 3, elevation: 1 },
  quickActionText: { color: PURPLE, fontSize: 10, fontWeight: "700" },
  balanceCard: { minHeight: 90, borderRadius: 17, backgroundColor: "#FFFFFF", padding: 14, flexDirection: "row", alignItems: "center", elevation: 1 },
  balanceLabel: { color: "#777184", fontSize: 11 },
  balanceAmount: { color: "#171421", fontSize: 25, fontWeight: "900" },
  balanceCaption: { color: "#777184", fontSize: 10 },
  progressCircle: { width: 55, height: 55, borderRadius: 28, borderWidth: 5, borderColor: "#E7E3EC", borderTopColor: "#E59A16", borderRightColor: "#E59A16", alignItems: "center", justifyContent: "center" },
  progressText: { color: "#171421", fontSize: 11, fontWeight: "900" },
  tabs: { flexDirection: "row", padding: 3, borderRadius: 12, backgroundColor: "#E9E7ED", gap: 3 },
  tab: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 9 },
  activeTab: { backgroundColor: "#FFFFFF", elevation: 1 },
  tabText: { color: "#514B5D", fontSize: 11, fontWeight: "600" },
  activeTabText: { color: "#171421", fontWeight: "800" },
  section: { gap: 9 },
  orderCard: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 14, elevation: 1 },
  orderTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  orderGarmentName: { color: "#171421", fontSize: 15, fontWeight: "900" },
  orderNumber: { color: "#777184", fontSize: 11, fontWeight: "700" },
  statusLine: { flexDirection: "row", alignItems: "center", gap: 5 },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#E5A11B" },
  orderStatusText: { color: "#777184", fontSize: 10 },
  orderAmount: { color: "#171421", fontSize: 12, fontWeight: "800" },
  paymentCard: { backgroundColor: "#FFFFFF", borderRadius: 15, padding: 14, flexDirection: "row", alignItems: "center", elevation: 1 },
  paymentDate: { color: "#777184", fontSize: 10 },
  paymentAmount: { color: "#16834A", fontSize: 13, fontWeight: "900" },
  detailsCard: { backgroundColor: "#FFFFFF", borderRadius: 16, paddingHorizontal: 14, elevation: 1 },
  detailRow: { paddingVertical: 12, gap: 4 },
  detailDivider: { borderBottomWidth: 1, borderBottomColor: "#F0EDF5" },
  detailLabel: { color: "#777184", fontSize: 10 },
  detailValue: { color: "#171421", fontSize: 12, fontWeight: "700" },
  emptyState: { backgroundColor: "#FFFFFF", borderRadius: 15, padding: 22, alignItems: "center", gap: 6 },
  emptyTitle: { color: "#171421", fontWeight: "800" },
  emptySubtitle: { color: "#777184", fontSize: 11, textAlign: "center" },
  bottomAction: { paddingHorizontal: 16, paddingTop: 10, backgroundColor: "#F5F4F8", borderTopWidth: 1, borderTopColor: "#EAE7EF" },
});
