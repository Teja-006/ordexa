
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
  priorities: Record<string, { count: number; orders: Order[] }>;
};

const PERIODS = [
  ["today", "Today"],
  ["week", "This Week"],
  ["month", "This Month"],
  ["custom", "Custom"],
] as const;

const STAGES: {
  key: string;
  label: string;
  icon: Icon;
  color: string;
  background: string;
}[] = [
  { key: "pending", label: "Pending", icon: "text-box-outline", color: "#6F628B", background: "#EDE8F5" },
  { key: "cutting", label: "Cutting", icon: "content-cut", color: "#A98232", background: "#F5EBD4" },
  { key: "maggam", label: "Maggam", icon: "needle", color: "#77658F", background: "#EEE8F5" },
  { key: "stitching", label: "Stitching", icon: "needle", color: "#6F628B", background: "#EDE8F5" },
  { key: "ready", label: "Ready", icon: "hanger", color: "#A98232", background: "#F5EBD4" },
];

const METRICS: {
  key: string;
  label: string;
  icon: Icon;
  color: string;
  background: string;
}[] = [
  { key: "active_orders", label: "Active Orders", icon: "clipboard-text-outline", color: "#675786", background: "#EEE9F5" },
  { key: "in_production", label: "In Production", icon: "content-cut", color: "#A98232", background: "#F7EEDB" },
  { key: "ready_orders", label: "Ready for Delivery", icon: "hanger", color: "#A98232", background: "#F7EEDB" },
  { key: "overdue", label: "Overdue", icon: "clock-alert-outline", color: "#B85E50", background: "#F8E8E5" },
];

const PRIORITIES: {
  key: string;
  label: string;
  subtitle: string;
  icon: Icon;
  color: string;
  background: string;
}[] = [
  { key: "due_today", label: "Delivery today", subtitle: "Orders scheduled for delivery", icon: "truck-delivery-outline", color: "#695B89", background: "#EEE8F5" },
  { key: "at_stitching", label: "From stitching", subtitle: "Garments ready for inspection", icon: "hanger", color: "#A98232", background: "#F7EEDB" },
  { key: "unpaid", label: "Pending payments", subtitle: "Bills awaiting final balance", icon: "currency-inr", color: "#B85E50", background: "#F8E8E5" },
];

const money = (value: number) => rupees(value);
const number = (value: number | undefined) => value ?? 0;

// Shared dashboard layout measurements.
const PAGE_HORIZONTAL = 20;
const SECTION_GAP = 22;
const SECTION_CONTENT_GAP = 10;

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
        const result = await authGet<Data>(`/dashboard?${query}`);
        if (id === latest.current) setData(result);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) {
          return restore();
        }
        if (id === latest.current) {
          setData(null);
          setError(e instanceof Error ? e.message : String(e));
        }
      } finally {
        if (id === latest.current) setLoading(false);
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

  const openPriority = (key: string) => {
    router.push({
      pathname: "/orders",
      params: { view: key },
    });
  };

  const isOwner = role === "owner";
  const hubLabel =
    role === "owner"
      ? "ADMIN HUB"
      : role === "family"
        ? "FAMILY HUB"
        : role === "developer"
          ? "DEVELOPER HUB"
          : "STAFF HUB";

  const stageTotal = data
    ? STAGES.reduce((total, stage) => total + number(data.production[stage.key]), 0)
    : 0;

  const taskDescription = (key: string, count: number) => {
    if (key === "due_today") return `${count} orders scheduled for pick-up`;
    if (key === "at_stitching") return `${count} garments ready for inspection`;
    return `${count} bills awaiting final balance`;
  };

  const quickActions: {
  label: string;
  detail: string;
  icon: Icon;
  path: string;
  accent?: boolean;
}[] = [
  {
    label: "New Order",
    detail: "Create a new order",
    icon: "plus-circle-outline",
    path: "/orders/new",
  },

  {
    label: "AI Studio",
    detail: "AI captions & hashtags",
    icon: "instagram",
    path: "/studio",
    accent: true,
  },
  
  {
    label: "Customers",
    detail: "Directory & history",
    icon: "account-multiple-outline",
    path: "/customers",
  },
  ...(isOwner
    ? [
        {
          label: "Reports",
          detail: "Shop analytics",
          icon: "chart-box-outline" as Icon,
          path: "/reports",
        },
      ]
    : []),
];

  const sectionTitleStyle = {
    color: palette.text,
    fontSize: 21,
    fontWeight: "800" as const,
    lineHeight: 28,
  };

  const sectionStyle = {
    width: "100%" as const,
    gap: SECTION_CONTENT_GAP,
  };

  return (
    <Animated.ScrollView
      ref={scrollRef}
      onScroll={tabBarScrollHandler}
      scrollEventThrottle={16}
      style={{ backgroundColor: palette.background }}
      contentContainerStyle={{
        paddingHorizontal: PAGE_HORIZONTAL,
        paddingTop: insets.top + 12,
        paddingBottom: 34,
        gap: SECTION_GAP,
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
      {/* SHOP IDENTITY */}
      <View
        style={{
          width: "100%",
          flexDirection: "row",
          alignItems: "center",
          gap: 11,
        }}
      >
        <View
          style={{
            width: 62,
            height: 62,
            borderRadius: 31,
            backgroundColor: "#FBF8F3",
            borderWidth: 1.2,
            borderColor: "#C7AC70",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
          }}
        >
          <Image
            source={require("../../assets/sri-vrindavan-logo.png")}
            resizeMode="contain"
            style={{ width: 56, height: 56 }}
          />
        </View>

        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 22, fontWeight: "800", color: palette.text }}>
            Sri Vrindavan
          </Text>
          <Text style={{ fontSize: 12, color: palette.muted }}>
            Bespoke Garments & Tailoring
          </Text>
          <View
            style={{
              alignSelf: "flex-start",
              marginTop: 3,
              paddingHorizontal: 9,
              paddingVertical: 3,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: "#C7AC70",
              backgroundColor: "#F3EDF7",
            }}
          >
            <Text style={{ color: "#665482", fontSize: 9, fontWeight: "800", letterSpacing: 0.7 }}>
              {hubLabel}
            </Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search orders"
          onPress={() => router.push("/orders")}
          hitSlop={8}
          style={{ padding: 5 }}
        >
          <MaterialCommunityIcons name="magnify" size={27} color={palette.text} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open profile"
          onPress={() => router.push("/profile")}
          style={{
            width: 42,
            height: 42,
            borderRadius: 21,
            backgroundColor: "#F0EBF5",
            borderWidth: 1,
            borderColor: "#C9BED8",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ color: "#665482", fontWeight: "900", fontSize: 17 }}>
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
          hitSlop={8}
          style={{ padding: 4, marginLeft: 1 }}
        >
          <MaterialCommunityIcons name="logout" size={21} color={palette.brown} />
        </Pressable>
      </View>

      {/* DATE RANGE */}
      <View
        style={{
          width: "100%",
          flexDirection: "row",
          backgroundColor: "#EAE4F1",
          borderRadius: 24,
          padding: 4,
          gap: 2,
        }}
      >
        {PERIODS.map(([value, label]) => {
          const active = period === value;
          return (
            <Pressable
              key={value}
              onPress={() => setPeriod(value)}
              style={{
                flex: 1,
                minHeight: 36,
                borderRadius: 20,
                alignItems: "center",
                justifyContent: "center",
                paddingHorizontal: 3,
                backgroundColor: active ? "#68458F" : "transparent",
              }}
            >
              <Text
                numberOfLines={1}
                style={{
                  color: active ? "#FFFFFF" : "#292333",
                  fontSize: 12,
                  fontWeight: active ? "800" : "600",
                }}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {period === "custom" && (
        <View
          style={{
            width: "100%",
            padding: 13,
            borderRadius: 17,
            backgroundColor: palette.surface,
            borderWidth: 1,
            borderColor: palette.border,
            gap: 8,
          }}
        >
          <TextInput mode="outlined" label="From (YYYY-MM-DD)" value={from} onChangeText={setFrom} />
          <TextInput mode="outlined" label="To (YYYY-MM-DD)" value={to} onChangeText={setTo} />
          <Button
            mode="contained"
            buttonColor="#68458F"
            onPress={() => load(`period=custom&from=${from}&to=${to}`)}
          >
            Apply dates
          </Button>
        </View>
      )}

      {error ? (
        <View style={{ width: "100%" }}>
          <HelperText type="error">{error}</HelperText>
          <Button onPress={() => load(`period=${period}`)}>Try again</Button>
        </View>
      ) : null}

      {!data && loading ? <DashboardSkeleton /> : null}

      {data && (
        <>
          {/* OWNER LEDGER */}
          {isOwner && data.money ? (
            <View style={sectionStyle}>
              <Text style={sectionTitleStyle}>
                Daily Ledger
              </Text>

              <Pressable
                onPress={() => router.push("/reports")}
                style={{
                  width: "100%",
                  backgroundColor: "#F2EDF6",
                  borderWidth: 1.2,
                  borderColor: "#C6AE78",
                  borderRadius: 18,
                  padding: 16,
                  gap: 8,
                  shadowColor: "#4A3A5B",
                  shadowOpacity: 0.08,
                  shadowRadius: 9,
                  shadowOffset: { width: 0, height: 4 },
                  elevation: 3,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                  <Text style={{ color: "#30283B", fontSize: 13, fontWeight: "800" }}>
                    Today’s Takings
                  </Text>
                  <Text style={{ color: palette.muted, fontSize: 12 }}>
                    • {data.from_date}
                  </Text>
                </View>

                <Text style={{ color: "#654487", fontSize: 35, fontWeight: "900", letterSpacing: -1 }}>
                  {money(number(data.money.sales_paise))}
                </Text>

                <View style={{ flexDirection: "row", gap: 25 }}>
                  <View style={{ gap: 2 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#68458F" }} />
                      <Text style={{ color: palette.muted, fontSize: 12 }}>Collected</Text>
                    </View>
                    <Text style={{ color: palette.text, fontSize: 17, fontWeight: "800", marginLeft: 13 }}>
                      {money(number(data.money.collected_paise))}
                    </Text>
                  </View>

                  <View style={{ gap: 2 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#C4A04D" }} />
                      <Text style={{ color: palette.muted, fontSize: 12 }}>Pending</Text>
                    </View>
                    <Text style={{ color: palette.text, fontSize: 17, fontWeight: "800", marginLeft: 13 }}>
                      {money(number(data.money.pending_paise))}
                    </Text>
                  </View>
                </View>

                <View style={{ height: 1, backgroundColor: "#D8CFE0", marginTop: 3 }} />
                <Text style={{ color: "#695B7B", fontSize: 12, fontStyle: "italic", fontWeight: "600" }}>
                  Financial Report & Analytics  →
                </Text>
              </Pressable>
            </View>
          ) : null}

          {/* WORKSHOP / ATELIER PIPELINE */}
          <View
            style={{
              width: "100%",
              backgroundColor: "#F0EBF6",
              borderWidth: 1.2,
              borderColor: "#C8BBD9",
              borderRadius: 19,
              padding: 15,
              gap: 13,
              shadowColor: "#4A3A5B",
              shadowOpacity: 0.07,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 3 },
              elevation: 2,
            }}
          >
            <View style={{ gap: 3 }}>
              <Text style={{ color: "#4F3B70", fontSize: 16, fontWeight: "900", letterSpacing: 0.4 }}>
                {isOwner ? "WORKLOAD" : "ATELIER WORKLOAD"}
              </Text>
              <Text style={{ color: palette.muted, fontSize: 12 }}>
                {stageTotal} garments moving across workshop stages
              </Text>
            </View>

            <View style={{ flexDirection: "row", gap: 7 }}>
              {METRICS.map((metric) => (
                <Pressable
                  key={metric.key}
                  onPress={() =>
                    router.push({ pathname: "/orders", params: { view: metric.key } })
                  }
                  style={{
                    flex: 1,
                    minWidth: 0,
                    alignItems: "center",
                    justifyContent: "center",
                    paddingVertical: 10,
                    paddingHorizontal: 3,
                    borderRadius: 13,
                    backgroundColor: "#F8F5FA",
                    borderWidth: 1.2,
                    borderColor:
                      metric.key === "overdue"
                        ? "#D99A8E"
                        : metric.key === "ready_orders"
                          ? "#C6AE78"
                          : "#C8BDD8",
                  }}
                >
                  <Text style={{ color: metric.color, fontSize: 25, fontWeight: "900" }}>
                    {number(data.summary[metric.key])}
                  </Text>
                  <Text
                    style={{
                      color: palette.text,
                      fontSize: 9,
                      lineHeight: 12,
                      textAlign: "center",
                      marginTop: 2,
                    }}
                  >
                    {metric.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={{ paddingTop: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
                {STAGES.map((stage) => (
                  <Pressable
                    key={stage.key}
                    onPress={() =>
                      router.push({ pathname: "/orders", params: { view: stage.key } })
                    }
                    style={{
                      flex: 1,
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <View
                      style={{
                        width: 43,
                        height: 43,
                        borderRadius: 22,
                        backgroundColor: "#FFFFFF",
                        borderWidth: 1,
                        borderColor: "#DDD5E6",
                        alignItems: "center",
                        justifyContent: "center",
                        shadowColor: "#49385C",
                        shadowOpacity: 0.08,
                        shadowRadius: 4,
                        shadowOffset: { width: 0, height: 2 },
                        elevation: 2,
                      }}
                    >
                      <MaterialCommunityIcons name={stage.icon} size={22} color="#695786" />
                    </View>

                    <Text style={{ color: palette.text, fontSize: 10, fontWeight: "600" }}>
                      {stage.label}
                    </Text>

                    <View
                      style={{
                        minWidth: 25,
                        paddingHorizontal: 7,
                        paddingVertical: 2,
                        borderRadius: 10,
                        backgroundColor: stage.color,
                        alignItems: "center",
                      }}
                    >
                      <Text style={{ color: "#FFFFFF", fontSize: 10, fontWeight: "900" }}>
                        {number(data.production[stage.key])}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>

          {/* QUICK ACTIONS */}
          <View style={sectionStyle}>
            <Text style={sectionTitleStyle}>
              Quick Actions
            </Text>

            <Animated.ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                gap: 10,
                paddingBottom: 3,
                paddingRight: 2,
              }}
            >
              {quickActions.map((action) => (
                <Pressable
                  key={action.label}
                  onPress={() => router.push(action.path as never)}
                  style={{
                    width: 158,
                    minHeight: 75,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 11,
                    borderRadius: 14,
                    backgroundColor: palette.surface,
                    borderWidth: 1,
                    borderColor: "#DAD4E1",
                  }}
                >
                  <MaterialCommunityIcons
                    name={action.icon}
                    size={34}
                    color="#695786"
                  />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: palette.text, fontSize: 13, fontWeight: "800" }}>
                      {action.label}
                    </Text>
                    <Text style={{ color: palette.muted, fontSize: 10, lineHeight: 13 }}>
                      {action.detail}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </Animated.ScrollView>
          </View>

          {/* PRIORITY TASKS */}
          <View style={sectionStyle}>
            <View style={{ gap: 2 }}>
              <Text style={sectionTitleStyle}>
                {isOwner ? "Priority Tasks" : "Needs You Today"}
              </Text>
            </View>

            {PRIORITIES.map((item) => {
              const count = number(data.priorities?.[item.key]?.count);

              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.label}, ${count} orders`}
                  onPress={() => openPriority(item.key)}
                  style={{
                    width: "100%",
                    minHeight: 54,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 11,
                    paddingHorizontal: 12,
                    paddingVertical: 9,
                    borderRadius: 13,
                    backgroundColor: palette.surface,
                    borderWidth: 1,
                    borderColor: "#DAD4E1",
                  }}
                >
                  <View
                    style={{
                      width: 31,
                      height: 31,
                      borderRadius: 10,
                      backgroundColor: item.background,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <MaterialCommunityIcons name={item.icon} size={18} color={item.color} />
                  </View>

                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: palette.text, fontSize: 13, fontWeight: "800" }}>
                      {item.label}
                    </Text>
                    <Text style={{ color: palette.muted, fontSize: 11 }}>
                      {taskDescription(item.key, count)}
                    </Text>
                  </View>

                  <Text style={{ color: item.color, fontSize: 19, fontWeight: "900" }}>
                    {count}
                  </Text>
                  <MaterialCommunityIcons name="chevron-right" size={19} color={palette.muted} />
                </Pressable>
              );
            })}
          </View>
        </>
      )}
    </Animated.ScrollView>
  );
}
