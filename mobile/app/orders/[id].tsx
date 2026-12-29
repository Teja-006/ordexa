
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useCallback, useState } from "react";
import {
  Alert,
  Linking,
  Image,
  Modal,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import {
  Button,
  HelperText,
  SegmentedButtons,
  Text,
  TextInput,
} from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  shareInvoice,
  sendInvoiceToCustomer,
} from "../../src/invoice";
import { useRequest } from "../../src/request";
import { palette } from "../../src/theme";
import { Avatar, StatusPill, Tile, ListSkeleton } from "../../src/ui";
import { useAppearance } from "../../src/appearance";
import { useAuth } from "../../src/auth";

type Item = {
  id: string;
  name: string;
  quantity: number;
  status: string;
  maggam?: boolean;
  next?: string;
  previous?: string;
};

type Payment = {
  id: string;
  amount_paise: number;
  method: string;
  paid_at: string;
};

type History = {
  id: string;
  from?: string | null;
  to: string;
  changed_at: string;
  worker?: string;
  note?: string;
};

type Data = {
  order: {
    order_number: string;
    customer_name: string;
    customer_phone: string;
    address: string;
    status: string;
    delivery_method: string;
    expected_delivery_date: string;
    total_paise: number;
    paid_paise: number;
    notes?: string;
    reference_image_url?: string;
    fabric_image_urls?: string[];
    measurements?: Record<string, string>;
    workflow_stages?: string[];
    workflow_stage_index?: number;
    cancellation_reason?: string;
    cancellation_note?: string;
  };
  items: Item[];
  payments: Payment[];
  history: History[];
};

const SHOP_PICKUP_ADDRESS =
  process.env.EXPO_PUBLIC_SHOP_ADDRESS?.trim() ||
  "Shop No. 12, Hyderabad, Telangana";

const money = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

const titleCase = (value: string) =>
  value
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

const dateText = (value?: string) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "Not set";

const dateTimeText = (value: string) =>
  new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

const makeKey = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2)}`;

// Simplified garment workflow.
// Maggam is included only when selected for that garment.
const flowFor = (maggam?: boolean) => [
  "ORDER_PLACED",
  "CUTTING",
  ...(maggam ? ["MAGGAM"] : []),
  "STITCHING",
  "READY_FOR_DELIVERY",
];

function ProgressTrack({ item }: { item: Item }) {
  const steps = flowFor(item.maggam);
  const current = steps.indexOf(item.status);
  const completed = item.status === "DELIVERED";

  const activeIndex = completed
    ? steps.length - 1
    : Math.max(0, current);

  const progress = completed
    ? 1
    : activeIndex / Math.max(1, steps.length - 1);

  return (
    <View style={{ gap: 8 }}>
      <View
        style={{
          height: 7,
          backgroundColor: palette.surfaceAlt,
          borderRadius: 8,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            height: 7,
            width: `${progress * 100}%`,
            backgroundColor: palette.brown,
            borderRadius: 8,
          }}
        />
      </View>

      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
        }}
      >
        <Text style={{ color: palette.muted, fontSize: 11 }}>
          Cutting
        </Text>

        {item.maggam ? (
          <Text style={{ color: palette.muted, fontSize: 11 }}>
            Maggam
          </Text>
        ) : null}

        <Text style={{ color: palette.muted, fontSize: 11 }}>
          Stitching
        </Text>

        <Text style={{ color: palette.muted, fontSize: 11 }}>
          Ready
        </Text>
      </View>
    </View>
  );
}

function SectionTitle({
  title,
  trailing,
}: {
  title: string;
  trailing?: string;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: 8,
      }}
    >
      <Text
        variant="titleLarge"
        style={{ color: palette.text, fontWeight: "800" }}
      >
        {title}
      </Text>

      {trailing ? (
        <Text style={{ color: palette.muted }}>{trailing}</Text>
      ) : null}
    </View>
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

  const [worker, setWorker] = useState("");
  const [note, setNote] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("CASH");
  const [paymentKey, setPaymentKey] = useState(makeKey);
  const [showHistory, setShowHistory] = useState(false);
  const [cancelVisible, setCancelVisible] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelNote, setCancelNote] = useState("");
  const [deleteVisible, setDeleteVisible] = useState(false);
  const [reasonPickerVisible, setReasonPickerVisible] = useState(false);
  const CANCEL_REASONS = ["Customer changed their mind", "Incorrect order details", "Duplicate order", "Unable to complete the order", "Customer unavailable", "Other"];

  const load = useCallback(async () => {
    if (!id || id === "undefined") {
      setError("Order ID is missing. Go back and open the order again.");
      return;
    }

    setError("");

    try {
      const result = await request<Data>(
        `/orders/${encodeURIComponent(id)}`
      );

      setData(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [id, request]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  // Body is optional because the updated delivery endpoint
  // accepts POST /orders/{id}/delivery without a request body.
  const act = async (
    path: string,
    body?: object,
    after?: () => void,
    method: "POST" | "DELETE" = "POST"
  ) => {
    setBusy(true);
    setError("");

    try {
      await request(path, method, body);
      after?.();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const balance = data
    ? Math.max(0, data.order.total_paise - data.order.paid_paise)
    : 0;

  const closed =
    !!data &&
    ["DELIVERED", "CANCELLED"].includes(data.order.status);

  const allReady =
    !!data &&
    data.items.length > 0 &&
    data.items.every((item) =>
      ["READY_FOR_DELIVERY", "DELIVERED"].includes(item.status)
    );

  // Open the selected delivery provider.
  // Booking and payment are completed manually in that provider.
  const openDeliveryProvider = (provider: "UBER" | "RAPIDO") => {
    if (!data) return;

    const pickup = SHOP_PICKUP_ADDRESS;
    const drop = data.order.address?.trim();

    if (!drop) {
      Alert.alert(
        "Customer address missing",
        "Please update the customer's saved address before booking delivery."
      );
      return;
    }

    const providerName = provider === "UBER" ? "Uber" : "Rapido";

    Alert.alert(
      `Book with ${providerName}`,
      `Pickup:\n${pickup}\n\nDrop-off:\n${drop}\n\nYou may need to enter these addresses manually in ${providerName}.`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: `Open ${providerName}`,
          onPress: async () => {
            const url =
              provider === "UBER"
                ? "https://m.uber.com/looking"
                : "https://www.rapido.bike/Hyderabad/main-page";

            try {
              await Linking.openURL(url);
            } catch {
              Alert.alert(
                `${providerName} couldn't be opened`,
                "Please install or open the provider app manually."
              );
            }
          },
        },
      ]
    );
  };

  if (!id || id === "undefined") {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: palette.background,
          padding: 20,
          justifyContent: "center",
        }}
      >
        <Text variant="titleLarge">Order not found</Text>

        <Text style={{ color: palette.muted, marginVertical: 8 }}>
          The order link did not contain a valid ID.
        </Text>

        <Button mode="contained" onPress={() => router.back()}>
          Go back
        </Button>
      </View>
    );
  }

  if (!data) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: palette.background,
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        {error ? (
          <HelperText type="error">{error}</HelperText>
        ) : (
          <View style={{ width: "100%", paddingTop: 18 }}><ListSkeleton rows={4} /></View>
        )}

        <Button onPress={() => router.back()}>Back</Button>

        {error ? (
          <Button onPress={load}>Try again</Button>
        ) : null}
      </View>
    );
  }

  const { order } = data;

  const stage = (item: Item, status: string) =>
    act(
      `/orders/items/${item.id}/stage`,
      {
        status,
        worker: worker.trim(),
        note: note.trim(),
      },
      () => {
        setWorker("");
        setNote("");
      }
    );

  const cancelOrder = async () => {
    if (cancelReason.trim().length < 3) {
      setError("Please enter a cancellation reason (at least 3 characters).");
      return;
    }
    setCancelVisible(false);
    await act(`/orders/${id}/cancel`, { reason: cancelReason.trim(), note: cancelNote.trim() });
    setCancelReason("");
    setCancelNote("");
  };

  const deleteOrder = () => setDeleteVisible(true);
  const confirmDelete = async () => { setDeleteVisible(false); await act(`/orders/${id}`, undefined, () => router.replace("/(tabs)/orders"), "DELETE"); };

  const confirmDelivery = () => {
    Alert.alert(
      "Confirm delivery",
      order.delivery_method === "HOME"
        ? "Have you handed over the order to the customer or delivery partner?"
        : "Has the customer collected the order?",
      [
        {
          text: "Not yet",
          style: "cancel",
        },
        {
          text: "Confirm delivered",
          onPress: () => act(`/orders/${id}/delivery`),
        },
      ]
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#F8F7FC" }}>
      <ScrollView
        contentContainerStyle={{
          padding: 14,
          paddingTop: insets.top + 10,
          paddingBottom: 28 + insets.bottom,
          gap: 14,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
          }}
        >
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            style={{ padding: 4 }}
          >
            <MaterialCommunityIcons name="arrow-left" size={24} color="#211B2C" />
          </Pressable>

          {order.reference_image_url ? <Image source={{ uri: order.reference_image_url }} style={{ width: 54, height: 62, borderRadius: 10, backgroundColor: "#EEE8FF" }} /> : null}
          <View style={{ flex: 1 }}>
            <Text variant="titleLarge" style={{ color: "#171421", fontWeight: "900" }}>{order.order_number}</Text>
            <Text style={{ color: "#777184", fontSize: 11 }}>Order details</Text>
          </View>

          <StatusPill status={order.status} />
        </View>

        {/* Customer and order information */}
        <View
          style={{
            backgroundColor: "#FFFFFF",
            borderColor: "#EEEAF4",
            borderWidth: 1,
            borderRadius: 18,
            padding: 16,
            gap: 14,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
            }}
          >
            <Avatar name={order.customer_name} size={54} />

            <View style={{ flex: 1 }}>
              <Text
                variant="titleLarge"
                style={{ color: palette.text, fontWeight: "800" }}
              >
                {order.customer_name}
              </Text>

              <Text style={{ color: palette.muted }}>
                {order.customer_phone}
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <View style={{ width: "48%" }}><Tile title="Delivery Date" value={dateText(order.expected_delivery_date)} /></View>
            <View style={{ width: "48%" }}><Tile title="Total" value={money(order.total_paise)} /></View>
            <View style={{ width: "48%" }}><Tile title="Advance" value={money(order.paid_paise)} color="#16834A" /></View>
            <View style={{ width: "48%" }}><Tile title="Balance" value={money(balance)} color={balance > 0 ? "#D32F36" : "#16834A"} /></View>
          </View>

          <Text style={{ color: palette.muted, fontSize: 13 }}>
            {order.delivery_method === "HOME"
              ? "Home delivery"
              : "Customer pickup"}
            {order.address ? ` · ${order.address}` : ""}
          </Text>
        </View>

        {(order.reference_image_url || (order.fabric_image_urls?.length ?? 0) > 0) && (
          <View style={{ backgroundColor: "#FFFFFF", borderColor: "#EEEAF4", borderWidth: 1, borderRadius: 18, padding: 14, gap: 10 }}>
            <SectionTitle title="Reference & fabric images" trailing={`${(order.fabric_image_urls?.length ?? 0) + (order.reference_image_url ? 1 : 0)} images`} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {order.reference_image_url ? <View><Image source={{ uri: order.reference_image_url }} style={{ width: 92, height: 112, borderRadius: 10 }} /><Text style={{ color: palette.muted, fontSize: 11 }}>Reference</Text></View> : null}
              {(order.fabric_image_urls ?? []).map((uri, index) => <View key={`${uri}-${index}`}><Image source={{ uri }} style={{ width: 92, height: 112, borderRadius: 10 }} /><Text style={{ color: palette.muted, fontSize: 11 }}>Fabric {index + 1}</Text></View>)}
            </View>
          </View>
        )}

        {Object.keys(order.measurements ?? {}).length > 0 && (
          <View style={{ backgroundColor: "#FFFFFF", borderColor: "#EEEAF4", borderWidth: 1, borderRadius: 18, padding: 14, gap: 10 }}>
            <SectionTitle title="Measurements" />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {Object.entries(order.measurements ?? {}).map(([label, value]) => <View key={label} style={{ width: "31%", backgroundColor: palette.surfaceAlt, padding: 10, borderRadius: 10 }}><Text style={{ color: palette.muted, fontSize: 11 }}>{label}</Text><Text style={{ color: palette.text, fontWeight: "800" }}>{value} in</Text></View>)}
            </View>
          </View>
        )}

        {/* Order-level workflow */}
        {!!order.workflow_stages?.length && (
          <View style={{ backgroundColor: "#FFFFFF", borderColor: "#EEEAF4", borderWidth: 1, borderRadius: 18, padding: 14, gap: 10 }}>
            <SectionTitle title="Order stages" />
            {order.workflow_stages.map((name, index) => {
              const active = index === (order.workflow_stage_index ?? 0);
              const done = index < (order.workflow_stage_index ?? 0);
              return <View key={`${name}-${index}`} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 5 }}><MaterialCommunityIcons name={done ? "check-circle" : active ? "record-circle" : "circle-outline"} size={19} color={done || active ? palette.brown : palette.muted} /><Text style={{ flex: 1, color: active ? palette.brown : palette.text, fontWeight: active ? "800" : "500" }}>{name}</Text>{active ? <Text style={{ color: palette.brown, fontSize: 11, fontWeight: "800" }}>CURRENT</Text> : null}</View>;
            })}
            {!closed && <View style={{ flexDirection: "row", gap: 8 }}><Button mode="outlined" disabled={busy || (order.workflow_stage_index ?? 0) <= 0} onPress={() => act(`/orders/${id}/workflow-stage`, { stage_index: (order.workflow_stage_index ?? 0) - 1 })} style={{ flex: 1 }}>Move back</Button><Button mode="contained" disabled={busy || (order.workflow_stage_index ?? 0) >= (order.workflow_stages.length - 1)} onPress={() => act(`/orders/${id}/workflow-stage`, { stage_index: (order.workflow_stage_index ?? 0) + 1 })} buttonColor="#6036B0" style={{ flex: 1 }}>Move forward</Button></View>}
          </View>
        )}

        {/* Invoice sharing */}
        <View style={{ gap: 10 }}>
          <Button
            mode="contained"
            icon="whatsapp"
            buttonColor="#218C55"
            textColor="#FFFFFF"
            style={{ borderRadius: 14 }}
            onPress={() =>
              sendInvoiceToCustomer(
                order.customer_phone,
                order.customer_name,
                order.order_number,
                id
              ).catch((e) => setError(e.message))
            }
          >
            Send to Customer on WhatsApp
          </Button>

          <Button
            mode="outlined"
            icon="file-pdf-box"
            textColor={palette.brown}
            onPress={() =>
              shareInvoice(id, order.order_number).catch((e) =>
                setError(e.message)
              )
            }
            style={{
              borderColor: palette.border,
              borderRadius: 14,
            }}
          >
            Share Invoice PDF
          </Button>
        </View>

        {error ? <HelperText type="error">{error}</HelperText> : null}

        {/* Garment progress */}
        <SectionTitle
          title="Garment progress"
          trailing={`${data.items.length} items`}
        />

        <Text style={{ color: palette.muted, fontSize: 13 }}>
          Update each garment separately. The next available stage
          appears automatically after saving.
        </Text>

        {!closed && (
          <View
            style={{
              backgroundColor: "#F0E5D5",
              padding: 14,
              borderRadius: 16,
              gap: 10,
            }}
          >
            <Text style={{ color: palette.text, fontWeight: "700" }}>
              Update details (optional)
            </Text>

            <TextInput
              mode="outlined"
              dense
              label="Worker / stitching provider"
              value={worker}
              onChangeText={setWorker}
              style={{ backgroundColor: palette.surface }}
            />

            <TextInput
              mode="outlined"
              dense
              label="Work note"
              value={note}
              onChangeText={setNote}
              style={{ backgroundColor: palette.surface }}
            />
          </View>
        )}

        {data.items.map((item) => {
          const steps = flowFor(item.maggam);
          const idx = steps.indexOf(item.status);

          const isDelivered =
            item.status === "DELIVERED" ||
            order.status === "DELIVERED";

          const isReady = item.status === "READY_FOR_DELIVERY";

          return (
            <View
              key={item.id}
              style={{
                backgroundColor: palette.surface,
                borderWidth: 1,
                borderColor: palette.border,
                borderRadius: 18,
                padding: 15,
                gap: 12,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    variant="titleMedium"
                    style={{ color: palette.text, fontWeight: "800" }}
                  >
                    {item.name} × {item.quantity}
                  </Text>

                  <Text
                    style={{
                      color: palette.muted,
                      fontSize: 12,
                      marginTop: 2,
                    }}
                  >
                    {item.maggam
                      ? "Maggam work included"
                      : "Standard stitching workflow"}
                  </Text>
                </View>

                <StatusPill status={item.status} />
              </View>

              <ProgressTrack item={item} />

              <View
  style={{
    backgroundColor: palette.surfaceAlt,
    borderRadius: 12,
    padding: 13,
    gap: 5,
  }}
>
  <Text
    style={{
      color: palette.muted,
      fontSize: 11,
      fontWeight: "700",
      letterSpacing: 0.8,
    }}
  >
    CURRENT STAGE
  </Text>

  <Text
    style={{
      color: palette.text,
      fontSize: 17,
      fontWeight: "800",
    }}
  >
    {isDelivered ? "Delivered" : titleCase(item.status)}
  </Text>

  <Text style={{ color: palette.muted, fontSize: 12 }}>
    {isDelivered
      ? "This garment has been handed over."
      : isReady
        ? "Stitching is complete. This garment is ready for delivery or pickup."
        : `The next stage is ${
            item.next ? titleCase(item.next) : "not available"
          }.`}
  </Text>
</View>
              {!closed && !isReady && idx >= 0 && (
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "flex-end",
                    gap: 8,
                    flexWrap: "wrap",
                  }}
                >
                  {item.previous && (
                    <Button
                      mode="outlined"
                      compact
                      disabled={busy}
                      onPress={() => stage(item, item.previous!)}
                    >
                      Previous step
                    </Button>
                  )}

                  {item.next && (
                    <Button
                      mode="contained"
                      compact
                      disabled={busy}
                      onPress={() => stage(item, item.next!)}
                      buttonColor="#6036B0"
                    >
                      Move to {titleCase(item.next)}
                    </Button>
                  )}
                </View>
              )}

              {isReady && (
                <Text style={{ color: palette.secondary, fontWeight: "700" }}>
                  Garment is ready for delivery.
                </Text>
              )}

              {isDelivered && (
                <Text style={{ color: palette.secondary, fontWeight: "700" }}>
                  This garment has been delivered.
                </Text>
              )}
            </View>
          );
        })}

        {/* Delivery booking and confirmation */}
        {allReady && !closed && (
          <View
            style={{
              backgroundColor: palette.surfaceAlt,
              borderRadius: 16,
              padding: 14,
              gap: 8,
            }}
          >
            <Text style={{ color: palette.text, fontWeight: "800" }}>
              All garments are ready
            </Text>

            <Text style={{ color: palette.muted, fontSize: 13 }}>
              {order.delivery_method === "HOME"
                ? "Arrange delivery using your preferred provider."
                : "The customer can now collect this order."}
            </Text>

            {order.delivery_method === "HOME" && (
              <>
                <Text
                  style={{
                    color: palette.text,
                    fontWeight: "700",
                    marginTop: 6,
                  }}
                >
                  Choose a delivery provider
                </Text>

                <Button
                  mode="contained"
                  icon="car"
                  buttonColor="#111111"
                  textColor="#FFFFFF"
                  disabled={busy}
                  onPress={() => openDeliveryProvider("UBER")}
                >
                  Book with Uber
                </Button>

                <Button
                  mode="contained"
                  icon="motorbike"
                  buttonColor="#E5A000"
                  textColor="#FFFFFF"
                  disabled={busy}
                  onPress={() => openDeliveryProvider("RAPIDO")}
                >
                  Book with Rapido
                </Button>
              </>
            )}

            <Button
              mode="contained"
              disabled={busy}
              buttonColor={palette.brown}
              onPress={confirmDelivery}
            >
              Confirm delivered / handed over
            </Button>
          </View>
        )}

        {/* Payments */}
        <SectionTitle
          title="Payments"
          trailing={`${data.payments.length} records`}
        />

        {data.payments.length === 0 ? (
          <Text style={{ color: palette.muted }}>
            No payments recorded yet.
          </Text>
        ) : (
          data.payments.map((payment) => (
            <View
              key={payment.id}
              style={{
                backgroundColor: palette.surface,
                borderRadius: 13,
                borderWidth: 1,
                borderColor: palette.border,
                padding: 13,
                flexDirection: "row",
                justifyContent: "space-between",
              }}
            >
              <View>
                <Text style={{ color: palette.text, fontWeight: "700" }}>
                  {payment.method}
                </Text>

                <Text style={{ color: palette.muted, fontSize: 12 }}>
                  {dateText(payment.paid_at)}
                </Text>
              </View>

              <Text style={{ color: palette.text, fontWeight: "800" }}>
                {money(payment.amount_paise)}
              </Text>
            </View>
          ))
        )}

        {balance > 0 && order.status !== "CANCELLED" && (
          <View
            style={{
              backgroundColor: palette.surface,
              borderWidth: 1,
              borderColor: palette.border,
              borderRadius: 18,
              padding: 14,
              gap: 10,
            }}
          >
            <Text
              variant="titleMedium"
              style={{ color: palette.text, fontWeight: "800" }}
            >
              Record a payment
            </Text>

            <Text style={{ color: palette.muted, fontSize: 12 }}>
              Remaining balance: {money(balance)}
            </Text>

            <TextInput
              mode="outlined"
              label="Amount (₹)"
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
            />

            <SegmentedButtons
              value={method}
              onValueChange={setMethod}
              buttons={["CASH", "UPI", "BANK", "OTHER"].map((m) => ({
                value: m,
                label: m,
              }))}
            />

            <Button
              mode="contained"
              disabled={
                busy ||
                !(Number(amount) > 0) ||
                Math.round(Number(amount) * 100) > balance
              }
              buttonColor={palette.brown}
              onPress={() =>
                act(
                  `/orders/${id}/payments`,
                  {
                    amount_paise: Math.round(Number(amount) * 100),
                    method,
                    idempotency_key: paymentKey,
                  },
                  () => {
                    setAmount("");
                    setPaymentKey(makeKey());
                  }
                )
              }
            >
              Save payment
            </Button>
          </View>
        )}

        {/* Activity history */}
        <Pressable
          onPress={() => setShowHistory((v) => !v)}
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            paddingVertical: 8,
          }}
        >
          <SectionTitle
            title="Activity history"
            trailing={`${data.history.length} updates`}
          />

          <Text style={{ color: palette.brown, fontWeight: "700" }}>
            {showHistory ? "Hide" : "View"}
          </Text>
        </Pressable>

        {showHistory &&
          data.history.map((entry) => (
            <View
              key={entry.id}
              style={{
                padding: 12,
                borderLeftWidth: 3,
                borderLeftColor: palette.gold,
                backgroundColor: palette.surface,
                borderRadius: 10,
                gap: 3,
              }}
            >
              <Text style={{ color: palette.text, fontWeight: "700" }}>
                {titleCase(entry.to)}
              </Text>

              <Text style={{ color: palette.muted, fontSize: 12 }}>
                {dateTimeText(entry.changed_at)}
              </Text>

              {entry.worker ? (
                <Text style={{ color: palette.muted, fontSize: 12 }}>
                  Worker: {entry.worker}
                </Text>
              ) : null}

              {entry.note ? (
                <Text style={{ color: palette.muted, fontSize: 12 }}>
                  Note: {entry.note}
                </Text>
              ) : null}
            </View>
          ))}

        {/* Cancel and delete actions */}
        {!closed && <Button mode="outlined" textColor={palette.red} disabled={busy} onPress={() => setCancelVisible(true)}>Cancel order</Button>}
        {role === "owner" ? <Button mode="text" textColor={palette.red} disabled={busy} onPress={deleteOrder}>Delete order</Button> : null}
        {order.status === "CANCELLED" && order.cancellation_reason ? <View style={{ backgroundColor: palette.surfaceAlt, padding: 12, borderRadius: 12, gap: 4 }}><Text style={{ fontWeight: "800", color: palette.text }}>Cancellation reason</Text><Text style={{ color: palette.text }}>{order.cancellation_reason}</Text>{order.cancellation_note ? <Text style={{ color: palette.muted }}>{order.cancellation_note}</Text> : null}</View> : null}
        <Modal visible={cancelVisible} transparent animationType="fade" onRequestClose={() => setCancelVisible(false)}>
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "center", padding: 20 }}>
            <View style={{ backgroundColor: palette.surface, borderRadius: 22, padding: 18, gap: 12 }}>
              <Text variant="titleLarge" style={{ color: palette.text, fontWeight: "900" }}>Cancel order</Text>
              <Text style={{ color: palette.muted }}>Please provide a reason. The order will remain in your records.</Text>
              <Pressable onPress={() => setReasonPickerVisible(v => !v)} style={{ borderWidth: 1, borderColor: "#D8D1E5", borderRadius: 10, padding: 13, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}><View><Text style={{ color: "#777184", fontSize: 11 }}>Reason *</Text><Text style={{ color: cancelReason ? "#201D2B" : "#777184", marginTop: 3 }}>{cancelReason || "Select a reason"}</Text></View><MaterialCommunityIcons name={reasonPickerVisible ? "chevron-up" : "chevron-down"} size={20} color="#51486B" /></Pressable>
              {reasonPickerVisible ? <View style={{ borderWidth: 1, borderColor: "#EEEAF4", borderRadius: 10, overflow: "hidden" }}>{CANCEL_REASONS.map(reason => <Pressable key={reason} onPress={() => { setCancelReason(reason); setReasonPickerVisible(false); }} style={{ padding: 11, borderBottomWidth: 1, borderBottomColor: "#F0EDF5" }}><Text style={{ color: "#201D2B" }}>{reason}</Text></Pressable>)}</View> : null}
              <TextInput mode="outlined" label="Additional note (optional)" value={cancelNote} onChangeText={setCancelNote} multiline />
              <View style={{ flexDirection: "row", gap: 8 }}><Button mode="outlined" onPress={() => setCancelVisible(false)} style={{ flex: 1 }}>Keep order</Button><Button mode="contained" buttonColor={palette.red} onPress={cancelOrder} disabled={busy || !cancelReason.trim()} style={{ flex: 1 }}>Cancel order</Button></View>
            </View>
          </View>
        </Modal>
        <Modal visible={deleteVisible} transparent animationType="fade" onRequestClose={() => setDeleteVisible(false)}>
          <View style={{ flex: 1, backgroundColor: "rgba(15,12,25,0.58)", justifyContent: "center", padding: 18 }}>
            <View style={{ backgroundColor: "#FFFFFF", borderRadius: 22, padding: 20, gap: 13 }}>
              <View style={{ alignSelf: "center", width: 54, height: 54, borderRadius: 27, backgroundColor: "#FCE8E8", alignItems: "center", justifyContent: "center" }}><MaterialCommunityIcons name="trash-can-outline" size={27} color="#D32F36" /></View>
              <Text style={{ color: "#171421", fontSize: 20, fontWeight: "900", textAlign: "center" }}>Delete Order</Text>
              <Text style={{ color: "#514B5D", textAlign: "center", lineHeight: 21 }}>This will permanently delete {order.order_number} and all its details. This action cannot be undone.</Text>
              <View style={{ flexDirection: "row", gap: 9, marginTop: 5 }}><Button mode="outlined" textColor="#6036B0" style={{ flex: 1, borderColor: "#6036B0" }} onPress={() => setDeleteVisible(false)}>Cancel</Button><Button mode="contained" buttonColor="#D32F36" style={{ flex: 1 }} onPress={confirmDelete} loading={busy}>Delete</Button></View>
            </View>
          </View>
        </Modal>
      </ScrollView>
    </View>
  );
}
