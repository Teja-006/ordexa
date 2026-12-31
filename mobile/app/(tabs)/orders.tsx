
import { tabBarScrollHandler } from "../../src/tabBarMotion";

import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  router,
  useFocusEffect,
  useLocalSearchParams,
} from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  View,
  Image,
  Animated,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Button,
  Chip,
  HelperText,
  Searchbar,
  Text,
} from "react-native-paper";

import { useRequest } from "../../src/request";
import { palette } from "../../src/theme";
import { StatusPill, ListSkeleton } from "../../src/ui";
import { useAppearance } from "../../src/appearance";

type Order = {
  id: string;
  order_number: string;
  customer_name: string;
  status: string;
  expected_delivery_date: string;
  garments: number;
  garment_names?: string[];
  reference_image_url?: string;
};

type Data = {
  total: number;
  items: Order[];
  counts?: Record<string, number>;
};

const VIEWS = [
  ["all", "All"],
  ["today", "Due today"],
  ["overdue", "Overdue"],
  ["ready", "Ready"],
];

const PRIORITY_VIEWS: Record<string, string> = {
  due_today: "Delivery Today",
  at_stitching: "Collect from Stitching",
  unpaid: "Pending Payments",
};

export default function Orders() {
  useAppearance();
  const insets = useSafeAreaInsets();

  const request = useRequest();
  const params = useLocalSearchParams<{ view?: string }>();

  const priorityView =
    params.view && PRIORITY_VIEWS[params.view]
      ? params.view
      : null;

  const [q, setQ] = useState("");
  const [view, setView] = useState(priorityView || "all");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<Data>({
    total: 0,
    items: [],
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const listRef = useRef<FlatList<Order> | null>(null);

  useFocusEffect(
    useCallback(() => {
      const frame = requestAnimationFrame(() => {
        listRef.current?.scrollToOffset({
          offset: 0,
          animated: false,
        });
      });

      return () => cancelAnimationFrame(frame);
    }, [])
  );

  // Sync the selected filter whenever dashboard navigation changes.
  useEffect(() => {
    setView(priorityView || "all");
    setPage(1);
    setQ("");
  }, [priorityView]);

  // Fetch orders whenever the screen is focused or filters change.
  useFocusEffect(
    useCallback(() => {
      let live = true;

      setError("");
      setLoading(true);

      request<Data>(
        `/orders?q=${encodeURIComponent(q)}&view=${view}&page=${page}`
      )
        .then((result) => {
          if (live) setData(result);
        })
        .catch((e) => {
          if (live) setError(e.message);
        })
        .finally(() => {
          if (live) setLoading(false);
        });

      return () => {
        live = false;
      };
    }, [q, view, page, request])
  );

  const heading = priorityView
    ? PRIORITY_VIEWS[priorityView]
    : "Orders";

  const openAllOrders = () => {
    setQ("");
    setPage(1);
    setView("all");
    router.replace("/orders");
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#F7F4FA",
        paddingTop: insets.top + 12,
      }}
    >
      <View
        style={{
          paddingHorizontal: 18,
          gap: 14,
          paddingBottom: 10,
        }}
      >
        {/* Heading */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View style={{ flex: 1, gap: 3 }}>
            <Text
              style={{
                fontSize: 27,
                fontWeight: "800",
                color: palette.text,
              }}
            >
              {heading}
            </Text>

            <Text
              style={{
                fontSize: 13,
                color: palette.muted,
              }}
            >
              {data.total}{" "}
              {data.total === 1 ? "order" : "orders"}
              {priorityView
                ? " found"
                : " in your workspace"}
            </Text>
          </View>

          <Pressable
            onPress={() => router.push("/orders/new")}
            style={{
              width: 46,
              height: 46,
              borderRadius: 15,
              backgroundColor: "#765795",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MaterialCommunityIcons
              name="plus"
              size={26}
              color="#FFFFFF"
            />
          </Pressable>
        </View>

        {/* Back to all orders */}
        {priorityView && (
          <Pressable
            onPress={openAllOrders}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              alignSelf: "flex-start",
            }}
          >
            <MaterialCommunityIcons
              name="arrow-left"
              size={19}
              color="#765795"
            />

            <Text
              style={{
                color: "#765795",
                fontWeight: "700",
                fontSize: 13,
              }}
            >
              Back to all orders
            </Text>
          </Pressable>
        )}

        {/* Search */}
        <Searchbar
          placeholder="Search orders or customers"
          value={q}
          onChangeText={(value) => {
            setQ(value);
            setPage(1);
          }}
          style={{
            backgroundColor: palette.surface,
            borderRadius: 15,
            borderWidth: 1,
            borderColor: palette.border,
          }}
          inputStyle={{
            fontSize: 14,
            minHeight: 42,
            color: palette.text,
          }}
        />

        {/* Normal order filters - hidden in priority views */}
        {!priorityView && (
          <View style={{ height: 40 }}>
            <FlatList
              horizontal
              data={VIEWS}
              keyExtractor={(item) => item[0]}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
              renderItem={({ item }) => (
                <Chip
                  selected={view === item[0]}
                  showSelectedCheck={false}
                  style={{
                    backgroundColor:
                      view === item[0]
                        ? "#C9AFE9"
                        : "#EEE8F5",
                  }}
                  textStyle={{
                    color: view === item[0] ? "#493461" : "#655A70",
                    fontWeight: "700",
                  }}
                  onPress={() => {
                    setView(item[0]);
                    setPage(1);
                  }}
                >
                  {item[1]}
                  {data.counts
                    ? ` ${data.counts[item[0]] ?? ""}`
                    : ""}
                </Chip>
              )}
            />
          </View>
        )}
      </View>

      {/* Error */}
      {error ? (
        <HelperText type="error">{error}</HelperText>
      ) : null}

      {/* Loading skeleton */}
      {loading && data.items.length === 0 ? (
        <View style={{ paddingHorizontal: 18 }}>
          <ListSkeleton rows={5} />
        </View>
      ) : (
        <Animated.FlatList
          ref={listRef}
          onScroll={tabBarScrollHandler}
          scrollEventThrottle={16}
          data={data.items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{
            paddingHorizontal: 18,
            paddingBottom: 115,
            gap: 10,
          }}
          ListEmptyComponent={
            <View
              style={{
                alignItems: "center",
                padding: 35,
                gap: 8,
              }}
            >
              <MaterialCommunityIcons
                name="clipboard-text-outline"
                size={42}
                color="#765795"
              />

              <Text
                style={{
                  fontWeight: "700",
                  color: palette.text,
                }}
              >
                No orders found
              </Text>

              <Text style={{ color: palette.muted }}>
                {priorityView
                  ? "There are currently no orders in this category."
                  : "Try another filter or create a new order."}
              </Text>
            </View>
          }
          ListFooterComponent={
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                paddingVertical: 12,
              }}
            >
              <Button
                disabled={page === 1}
                onPress={() => setPage(page - 1)}
              >
                Previous
              </Button>

              <Button
                disabled={page * 20 >= data.total}
                onPress={() => setPage(page + 1)}
              >
                Next
              </Button>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: "/orders/[id]",
                  params: { id: item.id },
                })
              }
              style={{
                backgroundColor: "#FFFEFC",
                borderRadius: 18,
                borderWidth: 1,
                borderColor: "#E8DFF0",
                padding: 14,
                gap: 11,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 11,
                }}
              >
                {item.reference_image_url ? (
                  <Image
                    source={{ uri: item.reference_image_url }}
                    style={{
                      width: 58,
                      height: 68,
                      borderRadius: 10,
                      backgroundColor: palette.surfaceAlt,
                    }}
                  />
                ) : (
                  <View
                    style={{
                      width: 58,
                      height: 68,
                      borderRadius: 10,
                      backgroundColor: palette.surfaceAlt,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <MaterialCommunityIcons
                      name="hanger"
                      size={24}
                      color={palette.muted}
                    />
                  </View>
                )}

                <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                  {/* Garment name */}
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    style={{
                      fontWeight: "800",
                      color: palette.text,
                      fontSize: 15,
                    }}
                  >
                    {item.garment_names?.length
                      ? item.garment_names.join(", ")
                      : "Order items"}
                  </Text>

                  {/* Customer name */}
                  <Text
                    numberOfLines={1}
                    style={{
                      color: palette.muted,
                      fontSize: 13,
                    }}
                  >
                    {item.customer_name}
                  </Text>

                  {/* Order number */}
                  <Text
                    style={{
                      color: palette.muted,
                      fontSize: 11,
                    }}
                  >
                    {item.order_number}
                  </Text>
                </View>

                {/* Fixed-width status and navigation column keeps every card aligned. */}
                <View
                  style={{
                    width: 132,
                    flexShrink: 0,
                    alignItems: "flex-end",
                    justifyContent: "space-between",
                    alignSelf: "stretch",
                    paddingVertical: 2,
                  }}
                >
                  <View style={{ width: "100%", alignItems: "flex-end" }}>
                    <StatusPill status={item.status} />
                  </View>
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={22}
                    color={palette.muted}
                  />
                </View>
              </View>

              <View
                style={{
                  height: 1,
                  backgroundColor: "#E8DFF0",
                }}
              />

              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                }}
              >
                <Text
                  style={{
                    color: palette.muted,
                    fontSize: 12,
                  }}
                >
                  Expected delivery
                </Text>

                <Text
                  style={{
                    color: palette.text,
                    fontWeight: "700",
                    fontSize: 12,
                  }}
                >
                  {new Date(
                    item.expected_delivery_date
                  ).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </Text>
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}
