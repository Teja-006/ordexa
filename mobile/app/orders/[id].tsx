import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useCallback, useMemo, useState, useRef, type ReactNode } from "react";
import { Alert, Animated, Image, Linking, Modal, Pressable, ScrollView, View } from "react-native";
import { Button, HelperText, SegmentedButtons, Text, TextInput } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRequest } from "../../src/request";
import { useAuth } from "../../src/auth";
import { Avatar, StatusPill, ListSkeleton } from "../../src/ui";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";
import { shareInvoice, sendInvoiceToCustomer } from "../../src/invoice";

type Item = { id: string; name: string; quantity: number; status: string; maggam?: boolean; next?: string; previous?: string };
type Payment = { id: string; amount_paise: number; method: string; paid_at: string };
type History = { id: string; from?: string | null; to: string; changed_at: string; worker?: string; note?: string; workflow_stage_index?: number };
type Data = { order: { order_number: string; customer_name: string; customer_phone: string; address: string; status: string; delivery_method: string; expected_delivery_date: string; total_paise: number; paid_paise: number; notes?: string; reference_image_url?: string; fabric_image_urls?: string[]; measurements?: Record<string, string>; workflow_stages?: string[]; workflow_stage_index?: number; cancellation_reason?: string; cancellation_note?: string }; items: Item[]; payments: Payment[]; history: History[] };

const PURPLE = "#6036B0";
const RED = "#C9363E";
const SHOP_PICKUP_ADDRESS = process.env.EXPO_PUBLIC_SHOP_ADDRESS?.trim() || "Shop No. 12, Hyderabad, Telangana";
const money = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const titleCase = (v: string) => v.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
const dateText = (v?: string) => v ? new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "Not set";
const dateTimeText = (v: string) => new Date(v).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true });

function Card({ children, style }: { children: ReactNode; style?: object }) {
  return <View style={[{ backgroundColor: "#FFFFFF", borderColor: "#EEEAF4", borderWidth: 1, borderRadius: 18, padding: 14, gap: 12 }, style]}>{children}</View>;
}
function SectionHeading({ title, icon, right }: { title: string; icon: string; right?: ReactNode }) {
  return <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}><MaterialCommunityIcons name={icon as any} size={21} color={PURPLE} /><Text style={{ color: "#171421", fontSize: 15, fontWeight: "900" }}>{title}</Text></View>{right}</View>;
}


function HoldToConfirm({
  label,
  onConfirm,
  disabled = false,
}: {
  label: string;
  onConfirm: () => void;
  disabled?: boolean;
}) {
  const progress = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const triggered = useRef(false);

  const startHold = () => {
    if (disabled) return;
    triggered.current = false;
    progress.stopAnimation();
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 1500,
      useNativeDriver: false,
    }).start();
    timer.current = setTimeout(() => {
      triggered.current = true;
      timer.current = null;
      onConfirm();
    }, 1500);
  };

  const endHold = () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (!triggered.current) {
      progress.stopAnimation();
      Animated.timing(progress, {
        toValue: 0,
        duration: 120,
        useNativeDriver: false,
      }).start();
    }
  };

  const fillWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <Pressable
      onPressIn={startHold}
      onPressOut={endHold}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${label}. Press and hold for 1 seconds to confirm.`}
      style={{
        flex: 1,
        height: 48,
        backgroundColor: RED,
        borderRadius: 10,
        overflow: "hidden",
        justifyContent: "center",
        alignItems: "center",
        opacity: disabled ? 0.5 : 1,
        borderWidth: 1,
        borderColor: "#A92730",
        elevation: 2,
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: fillWidth,
          backgroundColor: "#E36A6A",
        }}
      />
      <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "800" }}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function OrderDetail() {
  useAppearance();
  const { role } = useAuth();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const request = useRequest();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [cancelVisible, setCancelVisible] = useState(false);
  const [deleteVisible, setDeleteVisible] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [historyVisible, setHistoryVisible] = useState(false);
  const [reasonPickerVisible, setReasonPickerVisible] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelNote, setCancelNote] = useState("");
  const [galleryVisible, setGalleryVisible] = useState(false);
  const [selectedImage, setSelectedImage] = useState(0);
  const [extrasVisible, setExtrasVisible] = useState(false);
  const [worker, setWorker] = useState("");
  const [workNote, setWorkNote] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [paymentKey, setPaymentKey] = useState(() => `${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const CANCEL_REASONS = ["Customer changed their mind", "Incorrect order details", "Duplicate order", "Unable to complete the order", "Customer unavailable", "Other"];

  const load = useCallback(async () => {
    if (!id || id === "undefined") { setError("Order ID is missing."); return; }
    setError("");
    try { setData(await request<Data>(`/orders/${encodeURIComponent(id)}`)); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }, [id, request]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const act = async (path: string, body?: object, after?: () => void, method: "POST" | "DELETE" = "POST") => {
    setBusy(true); setError("");
    try { await request(path, method, body); after?.(); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };
  const balance = data ? Math.max(0, data.order.total_paise - data.order.paid_paise) : 0;
  const closed = !!data && ["DELIVERED", "CANCELLED"].includes(data.order.status);
  const stages = data?.order.workflow_stages ?? ["Order Placed", "Cutting", "Maggam", "Stitching", "Ready for Delivery", "Delivered"];
  const currentStage = data?.order.workflow_stage_index ?? 0;
  const images = useMemo(() => data ? [ ...(data.order.reference_image_url ? [{ uri: data.order.reference_image_url, label: "Reference" }] : []), ...(data.order.fabric_image_urls ?? []).map((uri, i) => ({ uri, label: `Fabric ${i + 1}` })) ] : [], [data]);

  const cancelOrder = async () => {
    if (cancelReason.trim().length < 3) { setError("Please select a cancellation reason."); return; }
    setCancelVisible(false);
    await act(`/orders/${id}/cancel`, { reason: cancelReason.trim(), note: cancelNote.trim() });
    setCancelReason(""); setCancelNote("");
  };
  const confirmDelete = async () => { setDeleteVisible(false); await act(`/orders/${id}`, undefined, () => router.replace("/(tabs)/orders"), "DELETE"); };
  const changeStage = (index: number) => act(`/orders/${id}/workflow-stage`, { stage_index: index });
  const openContact = async (kind: "phone" | "whatsapp") => {
    if (!data) return;
    const phone = data.order.customer_phone.replace(/[^\d+]/g, "");
    const url = kind === "phone" ? `tel:${phone}` : `https://wa.me/${phone.replace(/\D/g, "")}`;
    try { await Linking.openURL(url); } catch { Alert.alert("Unable to open", "Please check that the required app is installed."); }
  };

  if (!id || id === "undefined") return <View style={{ flex: 1, backgroundColor: "#F7F6FB", justifyContent: "center", padding: 20 }}><Text variant="titleLarge">Order not found</Text><Button onPress={() => router.back()}>Go back</Button></View>;
  if (!data) return <View style={{ flex: 1, backgroundColor: "#F7F6FB", justifyContent: "center", padding: 20 }}>{error ? <HelperText type="error">{error}</HelperText> : <ListSkeleton rows={4} />}<Button onPress={() => router.back()}>Back</Button>{error ? <Button onPress={load}>Try again</Button> : null}</View>;

  const { order } = data;
  const stageHistory = (index: number) => { const entry = data.history.find(h => h.workflow_stage_index === index) ?? data.history.find(h => h.to?.replace(/_/g, " ").toLowerCase() === stages[index]?.toLowerCase()); return entry?.changed_at; };
  const allReady = data.items.length > 0 && data.items.every(item => ["READY_FOR_DELIVERY", "DELIVERED"].includes(item.status));
  const openDeliveryProvider = (provider: "UBER" | "RAPIDO") => {
    const drop = order.address?.trim();
    if (!drop) { Alert.alert("Customer address missing", "Please update the customer's saved address before booking delivery."); return; }
    const name = provider === "UBER" ? "Uber" : "Rapido";
    Alert.alert(`Book with ${name}`, `Pickup:\n${SHOP_PICKUP_ADDRESS}\n\nDrop-off:\n${drop}`, [{ text: "Cancel", style: "cancel" }, { text: `Open ${name}`, onPress: () => Linking.openURL(provider === "UBER" ? "https://m.uber.com/looking" : "https://www.rapido.bike/Hyderabad/main-page").catch(() => Alert.alert(`${name} couldn't be opened`, "Please open the provider app manually.")) }]);
  };

  return <View style={{ flex: 1, backgroundColor: "#F7F6FB" }}>
    <ScrollView contentContainerStyle={{ paddingHorizontal: 14, paddingTop: insets.top + 8, paddingBottom: 26 + insets.bottom, gap: 10 }} keyboardShouldPersistTaps="handled">
      {/* Order heading */}
      <View style={{ alignItems: "center", minHeight: 56, justifyContent: "center" }}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={{ position: "absolute", left: 0, top: 9, padding: 5 }}><MaterialCommunityIcons name="chevron-left" size={27} color="#211B2C" /></Pressable>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}><Text style={{ color: "#171421", fontSize: 18, fontWeight: "900" }}>Order #{order.order_number}</Text><MaterialCommunityIcons name="content-copy" size={16} color="#514B5D" /></View>
        <View style={{ marginTop: 5 }}><StatusPill status={order.status} /></View>
        <Pressable onPress={() => setMenuVisible(true)} hitSlop={12} style={{ position: "absolute", right: 0, top: 9, padding: 5 }}><MaterialCommunityIcons name="dots-vertical" size={23} color="#211B2C" /></Pressable>
      </View>

      {/* Customer and contact */}
      <Card style={{ padding: 12, gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Avatar name={order.customer_name} size={48} />
          <View style={{ flex: 1, gap: 2 }}><Text style={{ color: "#171421", fontSize: 15, fontWeight: "900" }}>{order.customer_name}</Text><Text style={{ color: "#514B5D", fontSize: 12 }}>{order.customer_phone}</Text>{data.items.length > 0 ? <Text style={{ color: "#514B5D", fontSize: 11, marginTop: 3 }} numberOfLines={2}>Garments: {data.items.map(item => `${item.name} × ${item.quantity}`).join(", ")}</Text> : null}</View>
          <Pressable onPress={() => openContact("phone")} style={{ width: 40, height: 38, borderRadius: 11, borderWidth: 1, borderColor: "#D8C9F0", alignItems: "center", justifyContent: "center" }}><MaterialCommunityIcons name="phone-outline" size={20} color={PURPLE} /></Pressable>
          <Pressable onPress={() => openContact("whatsapp")} style={{ width: 40, height: 38, borderRadius: 11, borderWidth: 1, borderColor: "#B9DEC7", alignItems: "center", justifyContent: "center" }}><MaterialCommunityIcons name="whatsapp" size={20} color="#239B55" /></Pressable>
        </View>
        <View style={{ height: 1, backgroundColor: "#F0EDF5" }} />
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          <SummaryCell icon="calendar-month-outline" label="Delivery Date" value={dateText(order.expected_delivery_date)} />
          <SummaryCell icon="currency-inr" label="Total" value={money(order.total_paise)} />
          <SummaryCell icon="cash-check" label="Advance" value={money(order.paid_paise)} color="#16834A" />
          <SummaryCell icon="credit-card-outline" label="Balance" value={money(balance)} color={balance > 0 ? RED : "#16834A"} />
        </View>
      </Card>

      {/* Image gallery */}
      {images.length > 0 && <Card style={{ padding: 12, gap: 10 }}>
        <SectionHeading title={`Reference & Fabric Images (${images.length})`} icon="image-multiple-outline" right={<Pressable onPress={() => { setSelectedImage(0); setGalleryVisible(true); }}><Text style={{ color: PURPLE, fontWeight: "800", fontSize: 12 }}>View All</Text></Pressable>} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {images.slice(0, 3).map((image, index) => <Pressable key={`${image.uri}-${index}`} onPress={() => { setSelectedImage(index); setGalleryVisible(true); }}><Image source={{ uri: image.uri }} style={{ width: 98, height: 82, borderRadius: 10, backgroundColor: "#EEEAF4" }} /></Pressable>)}
          {images.length > 3 && <Pressable onPress={() => { setSelectedImage(3); setGalleryVisible(true); }} style={{ width: 98, height: 82, borderRadius: 10, backgroundColor: "#514B5D", alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#FFFFFF", fontSize: 18, fontWeight: "900" }}>+{images.length - 3}</Text></Pressable>}
        </ScrollView>
      </Card>}

      {/* Measurements */}
      {Object.keys(order.measurements ?? {}).length > 0 && <Card style={{ padding: 12, gap: 9 }}>
        <SectionHeading title="Measurements" icon="tape-measure" right={<Text style={{ color: PURPLE, fontSize: 12, fontWeight: "800" }}>Edit</Text>} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", borderTopWidth: 1, borderLeftWidth: 1, borderColor: "#EAE6F0" }}>
          {Object.entries(order.measurements ?? {}).map(([label, value]) => <View key={label} style={{ width: "33.333%", minHeight: 47, justifyContent: "center", paddingHorizontal: 8, paddingVertical: 5, borderRightWidth: 1, borderBottomWidth: 1, borderColor: "#EAE6F0" }}><Text style={{ color: "#514B5D", fontSize: 11 }}>{label}</Text><Text style={{ color: "#171421", fontWeight: "900", fontSize: 13 }}>{value} in</Text></View>)}
        </View>
      </Card>}

      {/* Order progress timeline */}
      {!!stages.length && <Card style={{ padding: 12, gap: 9 }}>
        <SectionHeading title="Order Progress" icon="layers-outline" />
        {stages.map((name, index) => {
          const done = index < currentStage || order.status === "DELIVERED";
          const active = index === currentStage && order.status !== "CANCELLED";
          const stamp = stageHistory(index);
          return <View key={`${name}-${index}`} style={{ flexDirection: "row", alignItems: "center", minHeight: 31, gap: 9, backgroundColor: active ? "#EEE7FC" : "transparent", borderRadius: 10, paddingHorizontal: 4 }}>
            <View style={{ width: 23, alignItems: "center" }}><View style={{ width: 19, height: 19, borderRadius: 10, borderWidth: done ? 0 : active ? 2 : 1.5, borderColor: active ? PURPLE : "#C9C5D0", backgroundColor: done ? "#239B55" : "transparent", alignItems: "center", justifyContent: "center" }}>{done ? <MaterialCommunityIcons name="check" size={13} color="#FFFFFF" /> : active ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: PURPLE }} /> : null}</View></View>
            <Text style={{ flex: 1, color: active ? "#171421" : done ? "#282431" : "#514B5D", fontWeight: active ? "900" : done ? "700" : "500", fontSize: 13 }}>{name}</Text>
            {active ? <View style={{ backgroundColor: "#FFFFFF", borderRadius: 20, paddingHorizontal: 9, paddingVertical: 3 }}><Text style={{ color: PURPLE, fontSize: 10, fontWeight: "900" }}>Current</Text></View> : stamp ? <Text style={{ color: "#514B5D", fontSize: 10 }}>{dateTimeText(stamp)}</Text> : null}
          </View>;
        })}
      </Card>}

      {error ? <HelperText type="error">{error}</HelperText> : null}

      {/* Secondary existing functionality: payments and delivery only */}
      <Pressable onPress={() => setExtrasVisible(v => !v)} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 3, paddingVertical: 8 }}><Text style={{ color: "#514B5D", fontSize: 12, fontWeight: "800" }}>Payments & delivery options</Text><MaterialCommunityIcons name={extrasVisible ? "chevron-up" : "chevron-down"} color="#514B5D" size={20} /></Pressable>
      {extrasVisible && <Card>
        <Text style={{ color: "#171421", fontWeight: "900", marginTop: 4 }}>Payments ({data.payments.length})</Text>
        {data.payments.map(p => <View key={p.id} style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={{ color: "#514B5D" }}>{p.method} · {dateText(p.paid_at)}</Text><Text style={{ color: "#171421", fontWeight: "800" }}>{money(p.amount_paise)}</Text></View>)}
        {balance > 0 && order.status !== "CANCELLED" ? <><TextInput mode="outlined" label="Amount (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" /><SegmentedButtons value={paymentMethod} onValueChange={setPaymentMethod} buttons={["CASH", "UPI", "BANK", "OTHER"].map(m => ({ value: m, label: m }))} /><Button mode="contained" buttonColor={PURPLE} disabled={busy || !(Number(amount) > 0) || Math.round(Number(amount) * 100) > balance} onPress={() => act(`/orders/${id}/payments`, { amount_paise: Math.round(Number(amount) * 100), method: paymentMethod, idempotency_key: paymentKey }, () => { setAmount(""); setPaymentKey(`${Date.now()}-${Math.random().toString(36).slice(2)}`); })}>Save payment</Button></> : null}
        {allReady && !closed ? <>{order.delivery_method === "HOME" ? <><Button mode="outlined" onPress={() => openDeliveryProvider("UBER")}>Book with Uber</Button><Button mode="outlined" onPress={() => openDeliveryProvider("RAPIDO")}>Book with Rapido</Button></> : null}<Button mode="contained" buttonColor={PURPLE} onPress={() => Alert.alert("Confirm delivery", "Have you handed over the order to the customer or delivery partner?", [{ text: "Not yet", style: "cancel" }, { text: "Confirm delivered", onPress: () => act(`/orders/${id}/delivery`) }])}>Confirm delivered / handed over</Button></> : null}
      </Card>}

      {/* Bottom stage actions */}
      {!closed && <View style={{ flexDirection: "row", gap: 10, paddingTop: 2 }}>
        <Button mode="outlined" icon="arrow-left" textColor={PURPLE} style={{ flex: 1, borderColor: "#BBA7DD", borderRadius: 12 }} disabled={busy || currentStage <= 0} onPress={() => changeStage(currentStage - 1)}>Previous Stage</Button>
        <Button mode="contained" icon="arrow-right" buttonColor={PURPLE} style={{ flex: 1, borderRadius: 12 }} disabled={busy || currentStage >= stages.length - 1} onPress={() => changeStage(currentStage + 1)}>Next Stage</Button>
      </View>}
      {order.status === "CANCELLED" && order.cancellation_reason ? <Card><Text style={{ color: "#171421", fontWeight: "900" }}>Cancellation reason</Text><Text style={{ color: "#514B5D" }}>{order.cancellation_reason}</Text>{order.cancellation_note ? <Text style={{ color: "#777184" }}>{order.cancellation_note}</Text> : null}</Card> : null}
    </ScrollView>

    {/* Header menu */}
    <Modal visible={menuVisible} transparent animationType="fade" onRequestClose={() => setMenuVisible(false)}><Pressable onPress={() => setMenuVisible(false)} style={{ flex: 1, backgroundColor: "rgba(15,12,25,0.25)", alignItems: "flex-end", paddingTop: insets.top + 42, paddingRight: 14 }}><View style={{ backgroundColor: "#FFFFFF", borderRadius: 13, padding: 6, minWidth: 210 }}>
      <Pressable onPress={() => { setMenuVisible(false); setHistoryVisible(true); }} style={{ padding: 12, flexDirection: "row", gap: 9, alignItems: "center" }}><MaterialCommunityIcons name="history" size={19} color={PURPLE} /><Text style={{ color: "#171421" }}>Activity History</Text></Pressable>
      <Pressable onPress={() => { setMenuVisible(false); sendInvoiceToCustomer(order.customer_phone, order.customer_name, order.order_number, id).catch(e => setError(e.message)); }} style={{ padding: 12, flexDirection: "row", gap: 9, alignItems: "center" }}><MaterialCommunityIcons name="whatsapp" size={19} color="#218C55" /><Text style={{ color: "#171421" }}>Send Invoice on WhatsApp</Text></Pressable>
      <Pressable onPress={() => { setMenuVisible(false); shareInvoice(id, order.order_number).catch(e => setError(e.message)); }} style={{ padding: 12, flexDirection: "row", gap: 9, alignItems: "center" }}><MaterialCommunityIcons name="file-pdf-box" size={19} color={PURPLE} /><Text style={{ color: "#171421" }}>Share Invoice PDF</Text></Pressable>
      {!closed ? <Pressable onPress={() => { setMenuVisible(false); setCancelVisible(true); }} style={{ padding: 12, flexDirection: "row", gap: 9, alignItems: "center" }}><MaterialCommunityIcons name="close-circle-outline" size={19} color={RED} /><Text style={{ color: "#171421" }}>Cancel Order</Text></Pressable> : null}
      {role === "owner" ? <Pressable onPress={() => { setMenuVisible(false); setDeleteVisible(true); }} style={{ padding: 12, flexDirection: "row", gap: 9, alignItems: "center" }}><MaterialCommunityIcons name="trash-can-outline" size={19} color={RED} /><Text style={{ color: "#171421" }}>Delete Order</Text></Pressable> : null}
    </View></Pressable></Modal>

    {/* Activity history opened from the three-dot menu */}
    <Modal visible={historyVisible} transparent animationType="slide" onRequestClose={() => setHistoryVisible(false)}><View style={{ flex: 1, backgroundColor: "rgba(15,12,25,0.55)", justifyContent: "flex-end" }}><View style={{ backgroundColor: "#FFFFFF", borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18, paddingBottom: 22 + insets.bottom, maxHeight: "72%", gap: 12 }}><View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Text style={{ color: "#171421", fontSize: 18, fontWeight: "900" }}>Activity History</Text><Pressable onPress={() => setHistoryVisible(false)} hitSlop={10}><MaterialCommunityIcons name="close" size={23} color="#514B5D" /></Pressable></View><ScrollView showsVerticalScrollIndicator={false}>{data.history.length ? data.history.map(h => <View key={h.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: "#F0EDF5", gap: 3 }}><Text style={{ color: "#171421", fontWeight: "800" }}>{titleCase(h.to)}</Text><Text style={{ color: "#777184", fontSize: 11 }}>{dateTimeText(h.changed_at)}</Text>{h.worker ? <Text style={{ color: "#777184", fontSize: 11 }}>Worker: {h.worker}</Text> : null}{h.note ? <Text style={{ color: "#777184", fontSize: 11 }}>Note: {h.note}</Text> : null}</View>) : <Text style={{ color: "#777184", paddingVertical: 16 }}>No activity recorded yet.</Text>}</ScrollView></View></View></Modal>

    {/* Image viewer */}
    <Modal visible={galleryVisible} transparent animationType="fade" onRequestClose={() => setGalleryVisible(false)}><View style={{ flex: 1, backgroundColor: "rgba(10,8,18,0.94)", justifyContent: "center", padding: 18 }}><Pressable onPress={() => setGalleryVisible(false)} style={{ alignSelf: "flex-end", padding: 10 }}><MaterialCommunityIcons name="close" size={28} color="#FFFFFF" /></Pressable>{images[selectedImage] ? <><Image source={{ uri: images[selectedImage].uri }} resizeMode="contain" style={{ width: "100%", height: "72%" }} /><Text style={{ color: "#FFFFFF", textAlign: "center", marginTop: 12 }}>{images[selectedImage].label} · {selectedImage + 1}/{images.length}</Text><View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 18 }}><Button textColor="#FFFFFF" disabled={selectedImage <= 0} onPress={() => setSelectedImage(i => i - 1)}>Previous</Button><Button textColor="#FFFFFF" disabled={selectedImage >= images.length - 1} onPress={() => setSelectedImage(i => i + 1)}>Next</Button></View></> : null}</View></Modal>


    {/* Cancel dialog */}
    <Modal visible={cancelVisible} transparent animationType="fade" onRequestClose={() => setCancelVisible(false)}><View style={{ flex: 1, backgroundColor: "rgba(15,12,25,0.58)", justifyContent: "center", padding: 18 }}><View style={{ backgroundColor: "#FFFFFF", borderRadius: 20, padding: 18, gap: 12 }}><Pressable onPress={() => setCancelVisible(false)} style={{ alignSelf: "flex-end" }}><MaterialCommunityIcons name="close" size={22} color="#514B5D" /></Pressable><View style={{ alignSelf: "center", width: 50, height: 50, borderRadius: 25, backgroundColor: "#FCE8E8", alignItems: "center", justifyContent: "center" }}><MaterialCommunityIcons name="close-circle-outline" size={27} color={RED} /></View><Text style={{ color: "#171421", fontSize: 19, fontWeight: "900", textAlign: "center" }}>Cancel Order</Text><Text style={{ color: "#514B5D", textAlign: "center", fontSize: 12 }}>Please select a reason for cancelling this order.</Text><Pressable onPress={() => setReasonPickerVisible(v => !v)} style={{ borderWidth: 1, borderColor: "#D8D1E5", borderRadius: 10, padding: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><View><Text style={{ color: "#777184", fontSize: 11 }}>Reason *</Text><Text style={{ color: cancelReason ? "#201D2B" : "#777184", marginTop: 3 }}>{cancelReason || "Select a reason"}</Text></View><MaterialCommunityIcons name={reasonPickerVisible ? "chevron-up" : "chevron-down"} size={20} color="#51486B" /></Pressable>{reasonPickerVisible ? <View style={{ borderWidth: 1, borderColor: "#EEEAF4", borderRadius: 10, overflow: "hidden" }}>{CANCEL_REASONS.map(reason => <Pressable key={reason} onPress={() => { setCancelReason(reason); setReasonPickerVisible(false); }} style={{ padding: 11, borderBottomWidth: 1, borderBottomColor: "#F0EDF5" }}><Text style={{ color: "#201D2B" }}>{reason}</Text></Pressable>)}</View> : null}<TextInput mode="outlined" label="Additional Note (Optional)" value={cancelNote} onChangeText={setCancelNote} multiline numberOfLines={3} /><View style={{ flexDirection: "row", gap: 9 }}><Button mode="outlined" textColor={PURPLE} style={{ flex: 1, borderColor: "#BBA7DD" }} onPress={() => setCancelVisible(false)}>Keep Order</Button><HoldToConfirm label="Hold to Cancel" disabled={busy || !cancelReason.trim()} onConfirm={cancelOrder} /></View></View></View></Modal>

    {/* Delete dialog */}
    <Modal visible={deleteVisible} transparent animationType="fade" onRequestClose={() => setDeleteVisible(false)}><View style={{ flex: 1, backgroundColor: "rgba(15,12,25,0.58)", justifyContent: "center", padding: 18 }}><View style={{ backgroundColor: "#FFFFFF", borderRadius: 20, padding: 20, gap: 13 }}><Pressable onPress={() => setDeleteVisible(false)} style={{ alignSelf: "flex-end" }}><MaterialCommunityIcons name="close" size={22} color="#514B5D" /></Pressable><View style={{ alignSelf: "center", width: 54, height: 54, borderRadius: 27, backgroundColor: "#FCE8E8", alignItems: "center", justifyContent: "center" }}><MaterialCommunityIcons name="trash-can-outline" size={27} color={RED} /></View><Text style={{ color: "#171421", fontSize: 20, fontWeight: "900", textAlign: "center" }}>Delete Order</Text><Text style={{ color: "#514B5D", textAlign: "center", lineHeight: 21 }}>This will permanently delete {order.order_number} and all its details. This action cannot be undone.</Text><View style={{ flexDirection: "row", gap: 9, marginTop: 5 }}><Button mode="outlined" textColor={PURPLE} style={{ flex: 1, borderColor: "#BBA7DD" }} onPress={() => setDeleteVisible(false)}>Cancel</Button><HoldToConfirm label="Hold to Delete" disabled={busy} onConfirm={confirmDelete} /></View></View></View></Modal>
  </View>;
}

function SummaryCell({ icon, label, value, color = "#171421" }: { icon: string; label: string; value: string; color?: string }) {
  return <View style={{ width: "50%", minHeight: 49, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 5, paddingVertical: 5 }}><View style={{ width: 31, height: 31, borderRadius: 16, backgroundColor: "#F5F2FA", alignItems: "center", justifyContent: "center" }}><MaterialCommunityIcons name={icon as any} size={17} color="#514B5D" /></View><View style={{ flex: 1, gap: 1 }}><Text style={{ color: "#514B5D", fontSize: 10 }}>{label}</Text><Text style={{ color, fontWeight: "900", fontSize: 13 }}>{value}</Text></View></View>;
}
