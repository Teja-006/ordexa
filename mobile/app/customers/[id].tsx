import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, View, Pressable, StyleSheet } from "react-native";
import { ActivityIndicator, Button, HelperText, Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useRequest } from "../../src/request";
import { palette } from "../../src/theme";
import { Avatar, StatusPill, Tile, rupees } from "../../src/ui";
import { useAppearance } from "../../src/appearance";

type Profile = {
  customer: {
    name: string;
    phone: string;
    address: string;
    location: string;
    notes: string;
  };
  stats: {
    total_orders: number;
    purchase_paise: number;
    pending_paise: number;
    first_order_at: string | null;
  };
  orders: {
    id: string;
    order_number: string;
    status: string;
    total_paise: number;
  }[];
  payments: {
    id: string;
    amount_paise: number;
    method: string;
    paid_at: string;
  }[];
};

type Tab = "orders" | "payments" | "details";

const formatDate = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const prettyMethod = (method: string) =>
  method.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());

export default function CustomerProfile() {
  useAppearance();
  const { id } = useLocalSearchParams<{ id: string }>();
  const request = useRequest();
  const insets = useSafeAreaInsets();

  const [data, setData] = useState<Profile | null>(null);
  const [tab, setTab] = useState<Tab>("orders");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      setError("");

      request<Profile>(`/customers/${id}`)
        .then((result) => {
          if (active) setData(result);
        })
        .catch((e) => {
          if (active) setError(e instanceof Error ? e.message : "Unable to load customer.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });

      return () => {
        active = false;
      };
    }, [id, request])
  );

  const customer = data?.customer;

  return (
    <View style={styles.screen}>
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backButton}>
          <MaterialCommunityIcons name="arrow-left" size={23} color={palette.text} />
        </Pressable>
        <Text style={styles.topTitle}>Customer Details</Text>
        <Pressable
          onPress={() => router.push({ pathname: "/customers/form", params: { id } })}
          hitSlop={12}
          style={styles.editButton}
          accessibilityLabel="Edit customer"
        >
          <MaterialCommunityIcons name="pencil-outline" size={20} color={palette.brown} />
        </Pressable>
      </View>

      {loading && !data ? (
        <View style={styles.center}>
          <ActivityIndicator color={palette.brown} />
        </View>
      ) : error && !data ? (
        <View style={styles.center}>
          <HelperText type="error">{error}</HelperText>
          <Button mode="contained" onPress={() => router.replace({ pathname: "/customers/[id]", params: { id } })}>
            Try again
          </Button>
        </View>
      ) : data && customer ? (
        <>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={[
              styles.content,
              { paddingBottom: 120 + insets.bottom },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {error ? <HelperText type="error">{error}</HelperText> : null}

            <View style={styles.profileHeader}>
              <Avatar name={customer.name} size={64} />
              <View style={styles.profileInfo}>
                <Text style={styles.customerName}>{customer.name}</Text>
                {!!customer.phone && (
                  <View style={styles.inlineMeta}>
                    <MaterialCommunityIcons name="phone" size={14} color={palette.muted} />
                    <Text style={styles.metaText}>{customer.phone}</Text>
                  </View>
                )}
                {!!(customer.location || customer.address) && (
                  <View style={styles.inlineMeta}>
                    <MaterialCommunityIcons name="map-marker-outline" size={14} color={palette.muted} />
                    <Text style={styles.metaText} numberOfLines={2}>
                      {[customer.location, customer.address].filter(Boolean).join(", ")}
                    </Text>
                  </View>
                )}
              </View>
            </View>

            <View style={styles.statsRow}>
              <Tile title="Total Orders" value={data.stats.total_orders} />
              <Tile title="Total Spent" value={rupees(data.stats.purchase_paise)} />
              <Tile
                title="Due Amount"
                value={rupees(data.stats.pending_paise)}
                tint="#F9EAE5"
                color={data.stats.pending_paise > 0 ? palette.red : palette.text}
              />
            </View>

            <View style={styles.tabBar}>
              {([
                ["orders", "Orders"],
                ["payments", "Payments"],
                ["details", "Details"],
              ] as [Tab, string][]).map(([key, label]) => {
                const selected = tab === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => setTab(key)}
                    style={[styles.tab, selected && styles.activeTab]}
                  >
                    <Text style={[styles.tabText, selected && styles.activeTabText]}>
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {tab === "orders" && (
              <View style={styles.section}>
                <View style={styles.sectionHeading}>
                  <Text style={styles.sectionTitle}>Order History</Text>
                  <Text style={styles.sectionCount}>{data.orders.length} orders</Text>
                </View>

                {data.orders.length === 0 ? (
                  <EmptyState
                    icon="receipt-text-outline"
                    title="No orders yet"
                    subtitle="Orders placed for this customer will appear here."
                  />
                ) : (
                  data.orders.map((order) => (
                    <Pressable
                      key={order.id}
                      onPress={() =>
                        router.push({ pathname: "/orders/[id]", params: { id: order.id } })
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`Open order ${order.order_number} to view tracking`}
                      style={({ pressed }) => [styles.itemCard, pressed && styles.itemCardPressed]}
                    >
                      <View style={styles.itemTop}>
                        <Text style={styles.itemTitle}>{order.order_number}</Text>
                        <View style={styles.orderStatus}>
                          <StatusPill status={order.status} />
                          <MaterialCommunityIcons name="chevron-right" size={22} color={palette.muted} />
                        </View>
                      </View>
                      <View style={styles.itemBottom}>
                        <Text style={styles.itemSub}>Order total</Text>
                        <Text style={styles.itemAmount}>{rupees(order.total_paise)}</Text>
                      </View>
                    </Pressable>
                  ))
                )}
              </View>
            )}

            {tab === "payments" && (
              <View style={styles.section}>
                <View style={styles.sectionHeading}>
                  <Text style={styles.sectionTitle}>Payment History</Text>
                  <Text style={styles.sectionCount}>{data.payments.length} payments</Text>
                </View>

                {data.payments.length === 0 ? (
                  <EmptyState
                    icon="cash-multiple"
                    title="No payments recorded"
                    subtitle="Payments received from this customer will appear here."
                  />
                ) : (
                  data.payments.map((payment) => (
                    <View key={payment.id} style={styles.itemCard}>
                      <View style={styles.paymentRow}>
                        <View style={styles.paymentIcon}>
                          <MaterialCommunityIcons
                            name="check"
                            size={19}
                            color={palette.secondary}
                          />
                        </View>
                        <View style={styles.paymentInfo}>
                          <Text style={styles.itemTitle}>
                            {prettyMethod(payment.method)}
                          </Text>
                          <Text style={styles.itemSub}>{formatDate(payment.paid_at)}</Text>
                        </View>
                        <Text style={styles.paymentAmount}>
                          + {rupees(payment.amount_paise)}
                        </Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {tab === "details" && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Customer Information</Text>
                <View style={styles.detailsCard}>
                  <DetailRow label="Full name" value={customer.name} />
                  <DetailRow label="Phone number" value={customer.phone} />
                  <DetailRow label="Location" value={customer.location} />
                  <DetailRow label="Address" value={customer.address} />
                  <DetailRow label="Notes" value={customer.notes} last />
                </View>
                <View style={styles.detailsCard}>
                  <DetailRow
                    label="First order"
                    value={formatDate(data.stats.first_order_at)}
                    last
                  />
                </View>
                <Button
                  mode="outlined"
                  icon="pencil-outline"
                  textColor={palette.brown}
                  style={styles.editDetailsButton}
                  onPress={() => router.push({ pathname: "/customers/form", params: { id } })}
                >
                  Edit customer details
                </Button>
              </View>
            )}
          </ScrollView>

          <View style={[styles.bottomAction, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <Button
              mode="contained"
              icon="plus"
              buttonColor={palette.brown}
              textColor="#FFFFFF"
              contentStyle={styles.newOrderContent}
              labelStyle={styles.newOrderLabel}
              onPress={() => router.push({ pathname: "/orders/new", params: { customerId: id } })}
            >
              New Order
            </Button>
          </View>
        </>
      ) : null}
    </View>
  );
}

function DetailRow({
  label,
  value,
  last = false,
}: {
  label: string;
  value?: string | null;
  last?: boolean;
}) {
  return (
    <View style={[styles.detailRow, !last && styles.detailDivider]}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value?.trim() || "Not provided"}</Text>
    </View>
  );
}

function EmptyState({
  icon,
  title,
  subtitle,
}: {
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  title: string;
  subtitle: string;
}) {
  return (
    <View style={styles.emptyState}>
      <View style={styles.emptyIcon}>
        <MaterialCommunityIcons name={icon} size={25} color={palette.brown} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptySubtitle}>{subtitle}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  topBar: {
    paddingHorizontal: 18,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
    backgroundColor: palette.background,
  },
  backButton: {
    width: 36,
    height: 36,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  topTitle: {
    flex: 1,
    color: palette.text,
    fontSize: 18,
    fontWeight: "700",
    marginLeft: 4,
  },
  editButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#EFE2CF",
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 20,
    gap: 20,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  profileInfo: {
    flex: 1,
    gap: 5,
  },
  customerName: {
    fontSize: 21,
    fontWeight: "800",
    color: palette.text,
  },
  inlineMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  metaText: {
    flex: 1,
    fontSize: 12,
    color: palette.muted,
  },
  statsRow: {
    flexDirection: "row",
    gap: 8,
  },
  tabBar: {
    flexDirection: "row",
    padding: 4,
    borderRadius: 14,
    backgroundColor: palette.surfaceAlt,
    gap: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 11,
    alignItems: "center",
  },
  activeTab: {
    backgroundColor: palette.brown,
  },
  tabText: {
    color: palette.brown,
    fontSize: 13,
    fontWeight: "600",
  },
  activeTabText: {
    color: "#FFFFFF",
  },
  section: {
    gap: 12,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: palette.text,
  },
  sectionCount: {
    fontSize: 12,
    color: palette.muted,
  },
  itemCard: {
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 15,
    padding: 14,
    gap: 12,
  },
  itemCardPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.99 }],
  },
  orderStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  itemTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  itemTitle: {
    color: palette.text,
    fontSize: 14,
    fontWeight: "700",
  },
  itemBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: palette.border,
  },
  itemSub: {
    color: palette.muted,
    fontSize: 12,
  },
  itemAmount: {
    color: palette.text,
    fontSize: 14,
    fontWeight: "700",
  },
  paymentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  paymentIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: palette.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  paymentInfo: {
    flex: 1,
    gap: 4,
  },
  paymentAmount: {
    color: palette.secondary,
    fontSize: 14,
    fontWeight: "700",
  },
  detailsCard: {
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 15,
    paddingHorizontal: 14,
  },
  detailRow: {
    paddingVertical: 13,
    gap: 5,
  },
  detailDivider: {
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
  },
  detailLabel: {
    color: palette.muted,
    fontSize: 11,
    fontWeight: "600",
  },
  detailValue: {
    color: palette.text,
    fontSize: 14,
    fontWeight: "600",
  },
  editDetailsButton: {
    borderColor: palette.border,
    borderRadius: 12,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 28,
    paddingHorizontal: 20,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 15,
    gap: 8,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#EFE2CF",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    color: palette.text,
    fontSize: 14,
    fontWeight: "700",
  },
  emptySubtitle: {
    color: palette.muted,
    fontSize: 12,
    textAlign: "center",
  },
  bottomAction: {
    paddingHorizontal: 18,
    paddingTop: 12,
    backgroundColor: palette.background,
    borderTopWidth: 1,
    borderTopColor: palette.border,
  },
  newOrderContent: {
    height: 50,
  },
  newOrderLabel: {
    fontSize: 14,
    fontWeight: "700",
  },
});
