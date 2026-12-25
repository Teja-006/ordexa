
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import {
  Alert,
  Linking,
  ScrollView,
  View,
  Pressable,
} from "react-native";
import {
  ActivityIndicator,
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
import { Avatar, StatusPill, Tile } from "../../src/ui";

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
  };
  items: Item[];
  payments: Payment[];
  history: History[];
};

// Temporary pickup address.
// You can change this later using the mobile .env file.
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

const flowFor = (maggam?: boolean) => [
  "ORDER_PLACED",
  "CUTTING_PENDING",
  "CUTTING_IN_PROGRESS",
  "CUTTING_COMPLETED",
  ...(maggam
    ? ["MAGGAM_PENDING", "MAGGAM_IN_PROGRESS", "MAGGAM_COMPLETED"]
    : []),
  "STITCHING_PENDING",
  "STITCHING_IN_PROGRESS",
  "STITCHING_COMPLETED",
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
    : Math.max(0, activeIndex) / Math.max(1, steps.length - 1);

  return (
    <View style={{ gap: 8 }}>
      <View
        style={{
          height: 7,
          backgroundColor: "#EFE5D7",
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

  const act = async (
    path: string,
    body: object,
    after?: () => void
  ) => {
    setBusy(true);
    setError("");

    try {
      await request(path, "POST", body);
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
          <ActivityIndicator color={palette.brown} />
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

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScrollView
        contentContainerStyle={{
          padding: 16,
          paddingTop: 12,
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
            <Text style={{ color: palette.brown, fontSize: 28 }}>
              ‹
            </Text>
          </Pressable>

          <View style={{ flex: 1 }}>
            <Text
              variant="headlineSmall"
              style={{ color: palette.brown, fontWeight: "800" }}
            >
              Order Tracking
            </Text>

            <Text style={{ color: palette.muted, fontSize: 12 }}>
              {order.order_number}
            </Text>
          </View>

          <StatusPill status={order.status} />
        </View>

        {/* Customer and order information */}
        <View
          style={{
            backgroundColor: palette.surface,
            borderColor: palette.border,
            borderWidth: 1,
            borderRadius: 22,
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

          <View style={{ flexDirection: "row", gap: 8 }}>
            <Tile
              title="Delivery"
              value={dateText(order.expected_delivery_date)}
            />

            <Tile title="Total" value={money(order.total_paise)} />

            <Tile
              title="Balance"
              value={money(balance)}
              color={balance > 0 ? palette.red : "#2F7A4B"}
            />
          </View>

          <Text style={{ color: palette.muted, fontSize: 13 }}>
            {order.delivery_method === "HOME"
              ? "Home delivery"
              : "Customer pickup"}
            {order.address ? ` · ${order.address}` : ""}
          </Text>
        </View>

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
                order.order_number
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
          Update each garment separately. After saving a stage, the next
          available step appears automatically.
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
                  backgroundColor: "#F7F0E6",
                  borderRadius: 12,
                  padding: 11,
                }}
              >
                <Text style={{ color: palette.muted, fontSize: 11 }}>
                  CURRENT STEP
                </Text>

                <Text
                  style={{
                    color: palette.text,
                    fontWeight: "700",
                    marginTop: 3,
                  }}
                >
                  {isDelivered ? "Delivered" : titleCase(item.status)}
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
                      buttonColor={palette.brown}
                    >
                      Move to {titleCase(item.next)}
                    </Button>
                  )}
                </View>
              )}

              {isReady && (
                <Text style={{ color: "#2F7A4B", fontWeight: "700" }}>
                  Garment is ready for delivery.
                </Text>
              )}

              {isDelivered && (
                <Text style={{ color: "#2F7A4B", fontWeight: "700" }}>
                  This garment has been delivered.
                </Text>
              )}
            </View>
          );
        })}

        {/* Delivery booking */}
        {allReady && !closed && (
          <View
            style={{
              backgroundColor: "#E6F1E5",
              borderRadius: 16,
              padding: 14,
              gap: 8,
            }}
          >
            <Text style={{ color: "#285E36", fontWeight: "800" }}>
              All garments are ready
            </Text>

            <Text style={{ color: "#426B4B", fontSize: 13 }}>
              {order.delivery_method === "HOME"
                ? "Choose a delivery provider to arrange delivery."
                : "The customer can now collect this order."}
            </Text>

            {order.delivery_method === "HOME" &&
              order.status === "READY_FOR_DELIVERY" && (
                <>
                  <Text
                    style={{
                      color: "#285E36",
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

                  <Button
                    mode="outlined"
                    disabled={busy}
                    textColor={palette.brown}
                    onPress={() =>
                      Alert.alert(
                        "Confirm delivery",
                        "Have you booked the delivery and handed over the order?",
                        [
                          {
                            text: "Not yet",
                            style: "cancel",
                          },
                          {
                            text: "Yes, mark out for delivery",
                            onPress: () =>
                              act(`/orders/${id}/delivery`, {
                                status: "OUT_FOR_DELIVERY",
                              }),
                          },
                        ]
                      )
                    }
                  >
                    Mark out for delivery
                  </Button>
                </>
              )}

            <Button
              mode="contained"
              disabled={busy}
              buttonColor={palette.brown}
              onPress={() =>
                act(`/orders/${id}/delivery`, {
                  status: "DELIVERED",
                })
              }
            >
              Confirm delivered / handed over
            </Button>
          </View>
        )}

        {order.status === "OUT_FOR_DELIVERY" && (
          <Button
            mode="contained"
            disabled={busy}
            buttonColor="#2F7A4B"
            onPress={() =>
              act(`/orders/${id}/delivery`, {
                status: "DELIVERED",
              })
            }
          >
            Confirm delivered
          </Button>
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

        {/* Cancel order */}
        {!closed && (
          <Button
            mode="outlined"
            textColor={palette.red}
            disabled={busy}
            onPress={() => {
              if (note.trim().length < 3) {
                setError(
                  "Enter a cancellation reason in Work note before cancelling."
                );
                return;
              }

              act(`/orders/${id}/cancel`, {
                reason: note.trim(),
              });
            }}
          >
            Cancel order
          </Button>
        )}
      </ScrollView>
    </View>
  );
}
