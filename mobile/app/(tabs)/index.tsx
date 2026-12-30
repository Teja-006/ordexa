import { tabBarScrollHandler } from "../../src/tabBarMotion";

import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  RefreshControl,
  type ScrollViewInstance,
  View,
  Pressable,
  Image,
  Animated,
} from "react-native";
import { Button, HelperText, Text, TextInput } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ApiError } from "../../src/api";
import { useAuth } from "../../src/auth";
import { Donut } from "../../src/charts";
import { authGet } from "../../src/request";
import { palette } from "../../src/theme";
import { DashboardSkeleton, rupees } from "../../src/ui";
import { useAppearance } from "../../src/appearance";

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

type Order = {
  order_number: string;
  customer_name: string;
  expected_delivery_date: string;
  balance_paise: number;
};

type Recent = {
  id: string;
  order_number: string;
  customer_name: string;
  status: string;
  expected_delivery_date: string;
  garments: number;
};

type Data = {
  from_date: string;
  to_date: string;
  trend: { day: string; paise: number }[];
  recent_orders: Recent[];
  summary: Record<string, number>;
  money?: Record<string, number>;
  production: Record<string, number>;
  priorities: Record<
    string,
    { count: number; orders: Order[] }
  >;
};

const STAGES = [
  ["pending", "Pending", "#A9A1B6"],
  ["cutting", "Cutting", "#E5A12B"],
  ["maggam", "Maggam", "#9B8AB8"],
  ["stitching", "Stitching", "#756A98"],
  ["ready", "Ready", "#C28A32"],
] as const;

const PERIODS = [
  ["today", "Today"],
  ["week", "This week"],
  ["month", "This month"],
  ["custom", "Custom"],
];

const PRIORITIES: {
  key: string;
  label: string;
  subtitle: string;
  icon: Icon;
  color: string;
  background: string;
}[] = [
  {
    key: "due_today",
    label: "Delivery today",
    subtitle: "Orders due today",
    icon: "truck-delivery-outline",
    color: "#98651D",
    background: "#F8EBCF",
  },
  {
    key: "at_stitching",
    label: "Collect from stitching",
    subtitle: "Garments ready to collect",
    icon: "scissors-cutting",
    color: "#695B89",
    background: "#EEE8F5",
  },
  {
    key: "unpaid",
    label: "Pending payments",
    subtitle: "Orders with outstanding balances",
    icon: "wallet-outline",
    color: "#B85843",
    background: "#F7E5E1",
  },
];

const TILES: [
  string,
  string,
  Icon,
  string,
  string
][] = [
  [
    "active_orders",
    "Active Orders",
    "clipboard-text-outline",
    "#EEE8F3",
    "#665A85",
  ],
  [
    "in_production",
    "In Production",
    "content-cut",
    "#F8EACF",
    "#98651D",
  ],
  [
    "ready_orders",
    "Ready for Delivery",
    "truck-delivery-outline",
    "#EAE5F2",
    "#6D608B",
  ],
  [
    "overdue",
    "Overdue",
    "clock-alert-outline",
    "#F6E5E1",
    "#B65340",
  ],
];

const money = (v: number) => rupees(v);

export default function Dashboard() {
  useAppearance();

  const { restore, username, role, signOut } = useAuth();
  const insets = useSafeAreaInsets();

  const [period, setPeriod] = useState("today");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const latest = useRef(0);
  const scrollRef = useRef<ScrollViewInstance | null>(null);

  useFocusEffect(
    useCallback(() => {
      const frame = requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ y: 0, animated: false });
      });
      return () => cancelAnimationFrame(frame);
    }, [])
  );

  const load = useCallback(
    async (query: string) => {
      const id = ++latest.current;

      setLoading(true);
      setError("");

      try {
        const result = await authGet<Data>(
          `/dashboard?${query}`
        );

        if (id === latest.current) {
          setData(result);
        }
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) {
          return restore();
        }

        if (id === latest.current) {
          setData(null);
          setError(
            e instanceof Error ? e.message : String(e)
          );
        }
      } finally {
        if (id === latest.current) {
          setLoading(false);
        }
      }
    },
    [restore]
  );

  useEffect(() => {
    if (period !== "custom") {
      load(`period=${period}`);
    } else {
      latest.current++;
      setData(null);
      setError("");
    }
  }, [period, load]);

  const stageTotal = data
    ? STAGES.reduce(
        (n, [key]) => n + (data.production[key] || 0),
        0
      )
    : 0;

  const openPriority = (key: string) => {
    const filters: Record<string, string> = {
      due_today: "due_today",
      at_stitching: "at_stitching",
      unpaid: "unpaid",
    };

    router.push({
      pathname: "/orders",
      params: { view: filters[key] },
    });
  };

  return (
    <Animated.ScrollView
      ref={scrollRef}
      onScroll={tabBarScrollHandler}
      scrollEventThrottle={16}
      style={{ backgroundColor: palette.background }}
      contentContainerStyle={{
        paddingHorizontal: 20,
        paddingTop: insets.top + 12,
        paddingBottom: 28,
        gap: 18,
      }}
      refreshControl={
        <RefreshControl
          refreshing={loading}
          onRefresh={() =>
            load(
              period === "custom"
                ? `period=custom&from=${from}&to=${to}`
                : `period=${period}`
            )
          }
          tintColor={palette.brown}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* SHOP HEADER */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
        }}
      >
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: 28,
            backgroundColor: "#F7F3EF",
            borderWidth: 1,
            borderColor: palette.border,
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
          }}
        >
          <Image
            source={require("../../assets/sri-vrindavan-logo.png")}
            resizeMode="contain"
            style={{ width: 49, height: 49 }}
          />
        </View>

        <View style={{ flex: 1, gap: 1 }}>
          <Text
            style={{
              fontSize: 22,
              fontWeight: "800",
              color: palette.text,
            }}
          >
            Sri Vrindavan
          </Text>

          <Text
            style={{
              fontSize: 13,
              color: palette.muted,
            }}
          >
            Bespoke Garments & Tailoring
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open profile and account settings"
          onPress={() => router.push("/profile")}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: palette.surfaceAlt,
            borderWidth: 1,
            borderColor: palette.border,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            style={{
              color: palette.brown,
              fontWeight: "900",
              fontSize: 17,
            }}
          >
            {(username || "A").charAt(0).toUpperCase()}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          onPress={async () => {
            try {
              await signOut();
              router.replace("/login");
            } catch {
              // Keep the current session if the sign-out request fails.
            }
          }}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: palette.surfaceAlt,
            borderWidth: 1,
            borderColor: palette.border,
            alignItems: "center",
            justifyContent: "center",
            marginLeft: 2,
          }}
        >
          <MaterialCommunityIcons
            name="logout"
            size={23}
            color={palette.brown}
          />
        </Pressable>
      </View>

      {/* SEARCH - GREETING REMOVED */}
      <Pressable
        onPress={() => router.push("/orders")}
        style={{
          height: 52,
          borderRadius: 17,
          backgroundColor: palette.surface,
          borderWidth: 1,
          borderColor: palette.border,
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 15,
          gap: 10,
        }}
      >
        <MaterialCommunityIcons
          name="magnify"
          size={22}
          color={palette.muted}
        />

        <Text
          style={{
            color: palette.muted,
            fontSize: 14,
            flex: 1,
          }}
        >
          Search orders, customers...
        </Text>

        <MaterialCommunityIcons
          name="microphone-outline"
          size={21}
          color={palette.brown}
        />
      </Pressable>

      {/* QUICK ACTIONS */}
      <View style={{ flexDirection: "row", gap: 9 }}>
        {[
          ["New Order", "plus-circle-outline", "/orders/new"],
          ["AI Studio", "instagram", "/studio"],
          ["Customers", "account-group-outline", "/customers"],
          ...(role === "owner"
            ? [["Financial Report", "chart-box-outline", "/reports"]]
            : []),
        ].map(([label, icon, path], i) => (
          <Pressable
            key={label}
            onPress={() => router.push(path as never)}
            style={{
              flex: 1,
              minHeight: 86,
              borderRadius: 18,
              backgroundColor:
                i === 0 ? palette.surfaceAlt : palette.surface,
              borderWidth: 1,
              borderColor: palette.border,
              alignItems: "center",
              justifyContent: "center",
              gap: 7,
              paddingHorizontal: 4,
            }}
          >
            <MaterialCommunityIcons
              name={icon as Icon}
              size={25}
              color={palette.brown}
            />

            <Text
              style={{
                color: palette.text,
                fontWeight: "700",
                fontSize: 12,
                textAlign: "center",
                width: "100%",
                lineHeight: 16,
              }}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* DATE FILTERS */}
      <Animated.ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {PERIODS.map(([value, label]) => (
          <Pressable
            key={value}
            onPress={() => setPeriod(value)}
            style={{
              paddingHorizontal: 17,
              paddingVertical: 11,
              borderRadius: 13,
              backgroundColor:
                period === value
                  ? palette.gold
                  : palette.surfaceAlt,
            }}
          >
            <Text
              style={{
                color: palette.brown,
                fontWeight: period === value ? "800" : "500",
              }}
            >
              {period === value ? "✓  " : ""}
              {label}
            </Text>
          </Pressable>
        ))}
      </Animated.ScrollView>

      {period === "custom" && (
        <View style={{ gap: 8 }}>
          <TextInput
            mode="outlined"
            label="From (YYYY-MM-DD)"
            value={from}
            onChangeText={setFrom}
          />

          <TextInput
            mode="outlined"
            label="To (YYYY-MM-DD)"
            value={to}
            onChangeText={setTo}
          />

          <Button
            mode="contained"
            buttonColor={palette.brown}
            onPress={() =>
              load(`period=custom&from=${from}&to=${to}`)
            }
          >
            Apply dates
          </Button>
        </View>
      )}

      {error ? (
        <View>
          <HelperText type="error">{error}</HelperText>
          <Button onPress={() => load(`period=${period}`)}>
            Try again
          </Button>
        </View>
      ) : null}

      {/* SKELETON LOADING PRESERVED */}
      {!data && loading ? <DashboardSkeleton /> : null}

      {data && (
        <>
          {/* BUSINESS OVERVIEW */}
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            {TILES.map(
              ([key, label, icon, bg, fg]) => (
                <Pressable
                  key={key}
                  onPress={() =>
                    router.push({
                      pathname: "/orders",
                      params: { view: key },
                    })
                  }
                  style={{
                    width: "48%",
                    flexGrow: 1,
                    minHeight: 102,
                    borderRadius: 22,
                    backgroundColor: bg,
                    padding: 15,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <MaterialCommunityIcons
                    name={icon}
                    size={29}
                    color={fg}
                  />

                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        color: palette.muted,
                        fontSize: 12,
                      }}
                    >
                      {label}
                    </Text>

                    <Text
                      style={{
                        color: fg,
                        fontSize: 30,
                        fontWeight: "800",
                      }}
                    >
                      {data.summary[key] ?? 0}
                    </Text>
                  </View>
                </Pressable>
              )
            )}
          </View>

          {/* FINANCIAL OVERVIEW - OWNER ONLY */}
          {role === "owner" && data.money ? (
            <View
              style={{
                backgroundColor: palette.surface,
                borderWidth: 1,
                borderColor: palette.border,
                borderRadius: 23,
                padding: 19,
                gap: 8,
              }}
            >
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: "700",
                  color: palette.text,
                }}
              >
                Today’s Financial Overview
              </Text>

              <Text
                style={{
                  color: palette.muted,
                  fontSize: 12,
                }}
              >
                {data.from_date} to {data.to_date}
              </Text>

              <Text
                style={{
                  fontSize: 31,
                  fontWeight: "800",
                  color: palette.brown,
                }}
              >
                {money(data.money.sales_paise || 0)}
              </Text>

              <Text
                style={{
                  color: palette.muted,
                  fontSize: 13,
                }}
              >
                Collected {money(data.money.collected_paise || 0)}
                {"  ·  "}
                Pending {money(data.money.pending_paise || 0)}
              </Text>

              <Pressable onPress={() => router.push("/reports")}>
                <Text
                  style={{
                    color: palette.brown,
                    fontWeight: "800",
                  }}
                >
                  Open financial report →
                </Text>
              </Pressable>
            </View>
          ) : null}

          {/* ORDERS BY STAGE */}
          <View
            style={{
              backgroundColor: palette.surface,
              borderWidth: 1,
              borderColor: palette.border,
              borderRadius: 23,
              padding: 18,
              gap: 15,
            }}
          >
            <Text
              style={{
                fontSize: 18,
                fontWeight: "700",
                color: palette.text,
              }}
            >
              Orders by Stage
            </Text>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 16,
              }}
            >
              <Donut
                total={stageTotal}
                parts={STAGES.map(([key, , color]) => ({
                  value: data.production[key] || 0,
                  color,
                }))}
              />

              <View style={{ flex: 1, gap: 11 }}>
                {STAGES.map(([key, label, color]) => (
                  <View
                    key={key}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <View
                      style={{
                        width: 9,
                        height: 9,
                        borderRadius: 5,
                        backgroundColor: color,
                      }}
                    />

                    <Text
                      style={{
                        color: palette.text,
                        flex: 1,
                        fontSize: 13,
                      }}
                    >
                      {label}
                    </Text>

                    <Text
                      style={{
                        color: palette.text,
                        fontWeight: "700",
                      }}
                    >
                      {data.production[key] || 0}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          {/* DAILY PRIORITIES */}
          <View style={{ gap: 11 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Text
                style={{
                  fontSize: 19,
                  fontWeight: "800",
                  color: palette.text,
                }}
              >
                Daily Priorities
              </Text>

              <Text
                style={{
                  color: palette.muted,
                  fontSize: 11,
                }}
              >
                Tap to view orders
              </Text>
            </View>

            {PRIORITIES.map((item) => {
              const priority = data.priorities[item.key];
              const orders = priority?.orders || [];
              const count = priority?.count ?? 0;

              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.label}, ${count} orders`}
                  onPress={() => openPriority(item.key)}
                  style={{
                    backgroundColor: palette.surface,
                    borderWidth: 1,
                    borderColor: palette.border,
                    borderRadius: 18,
                    padding: 14,
                    gap: 11,
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                    }}
                  >
                    <View
                      style={{
                        width: 43,
                        height: 43,
                        borderRadius: 15,
                        backgroundColor: item.background,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <MaterialCommunityIcons
                        name={item.icon}
                        size={22}
                        color={item.color}
                      />
                    </View>

                    <View style={{ flex: 1, gap: 3 }}>
                      <Text
                        style={{
                          color: palette.text,
                          fontWeight: "800",
                          fontSize: 14,
                        }}
                      >
                        {item.label}
                      </Text>

                      <Text
                        style={{
                          color: palette.muted,
                          fontSize: 11,
                        }}
                      >
                        {item.subtitle}
                      </Text>
                    </View>

                    <Text
                      style={{
                        color: item.color,
                        fontSize: 25,
                        fontWeight: "900",
                      }}
                    >
                      {count}
                    </Text>

                    <MaterialCommunityIcons
                      name="chevron-right"
                      size={22}
                      color={palette.muted}
                    />
                  </View>

                  {orders.length > 0 ? (
                    <View
                      style={{
                        borderTopWidth: 1,
                        borderTopColor: palette.border,
                        paddingTop: 9,
                        gap: 7,
                      }}
                    >
                      {orders.slice(0, 2).map((order) => (
                        <View
                          key={order.order_number}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 8,
                          }}
                        >
                          <View style={{ flex: 1 }}>
                            <Text
                              style={{
                                color: palette.text,
                                fontSize: 12,
                                fontWeight: "700",
                              }}
                            >
                              {order.order_number}
                            </Text>

                            <Text
                              style={{
                                color: palette.muted,
                                fontSize: 11,
                              }}
                            >
                              {order.customer_name}
                            </Text>
                          </View>

                          <Text
                            style={{
                              color: palette.muted,
                              fontSize: 10,
                            }}
                          >
                            Due {order.expected_delivery_date}
                          </Text>
                        </View>
                      ))}

                      {count > orders.length ? (
                        <Text
                          style={{
                            color: palette.secondary,
                            fontSize: 11,
                            fontWeight: "700",
                          }}
                        >
                          +{count - orders.length} more orders
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </>
      )}
    </Animated.ScrollView>
  );
}
