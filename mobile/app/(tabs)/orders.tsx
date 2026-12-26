import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { Button, Chip, HelperText, Searchbar, Text } from "react-native-paper";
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
};
type Data = { total: number; items: Order[]; counts?: Record<string, number> };
const VIEWS = [["all", "All"], ["today", "Due today"], ["overdue", "Overdue"], ["ready", "Ready"]];

export default function Orders() {
  useAppearance();
  const request = useRequest();
  const [q, setQ] = useState("");
  const [view, setView] = useState("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Data>({ total: 0, items: [] });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      setError("");
      setLoading(true);
      request<Data>(`/orders?q=${encodeURIComponent(q)}&view=${view}&page=${page}`)
        .then((result) => { if (live) setData(result); })
        .catch((e) => { if (live) setError(e.message); })
        .finally(() => { if (live) setLoading(false); });
      return () => { live = false; };
    }, [q, view, page, request])
  );

  return (
    <View style={{ flex: 1, backgroundColor: palette.background, paddingTop: 12 }}>
      <View style={{ paddingHorizontal: 18, gap: 14, paddingBottom: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View>
            <Text style={{ fontSize: 27, fontWeight: "800", color: palette.text }}>Orders</Text>
            <Text style={{ fontSize: 13, color: palette.muted }}>{data.total} orders in your workspace</Text>
          </View>
          <Pressable onPress={() => router.push("/orders/new")} style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: palette.gold, alignItems: "center", justifyContent: "center" }}>
            <MaterialCommunityIcons name="plus" size={26} color="#17152B" />
          </Pressable>
        </View>

        <Searchbar
          placeholder="Search orders or customers"
          value={q}
          onChangeText={(value) => { setQ(value); setPage(1); }}
          style={{ backgroundColor: palette.surface, borderRadius: 15, borderWidth: 1, borderColor: palette.border }}
          inputStyle={{ fontSize: 14, minHeight: 42, color: palette.text }}
        />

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
                style={{ backgroundColor: view === item[0] ? palette.gold : palette.surfaceAlt }}
                textStyle={{ color: "#17152B", fontWeight: "700" }}
                onPress={() => { setView(item[0]); setPage(1); }}
              >
                {item[1]}{data.counts ? ` ${data.counts[item[0]] ?? ""}` : ""}
              </Chip>
            )}
          />
        </View>
      </View>

      {error ? <HelperText type="error">{error}</HelperText> : null}
      {loading && data.items.length === 0 ? (
        <View style={{ paddingHorizontal: 18 }}><ListSkeleton rows={5} /></View>
      ) : (
        <FlatList
          data={data.items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 115, gap: 10 }}
          ListEmptyComponent={
            <View style={{ alignItems: "center", padding: 35, gap: 8 }}>
              <MaterialCommunityIcons name="clipboard-text-outline" size={42} color={palette.gold} />
              <Text style={{ fontWeight: "700", color: palette.text }}>No orders found</Text>
              <Text style={{ color: palette.muted }}>Try another filter or create a new order.</Text>
            </View>
          }
          ListFooterComponent={
            <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 12 }}>
              <Button disabled={page === 1} onPress={() => setPage(page - 1)}>Previous</Button>
              <Button disabled={page * 20 >= data.total} onPress={() => setPage(page + 1)}>Next</Button>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push({ pathname: "/orders/[id]", params: { id: item.id } })}
              style={{ backgroundColor: palette.surface, borderRadius: 18, borderWidth: 1, borderColor: palette.border, padding: 14, gap: 11 }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 11 }}>
                <View style={{ width: 48, height: 58, borderRadius: 12, backgroundColor: palette.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
                  <MaterialCommunityIcons name="hanger" size={27} color={palette.brown} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={{ fontWeight: "800", color: palette.text, fontSize: 15 }}>{item.order_number}</Text>
                  <Text style={{ color: palette.muted, fontSize: 13 }}>{item.customer_name}</Text>
                  <Text style={{ color: palette.muted, fontSize: 11 }}>{item.garments} garments</Text>
                </View>
                <StatusPill status={item.status} />
                <MaterialCommunityIcons name="chevron-right" size={22} color={palette.muted} />
              </View>
              <View style={{ height: 1, backgroundColor: palette.border }} />
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ color: palette.muted, fontSize: 12 }}>Expected delivery</Text>
                <Text style={{ color: palette.text, fontWeight: "700", fontSize: 12 }}>
                  {new Date(item.expected_delivery_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                </Text>
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}
