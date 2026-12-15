import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, ScrollView, View } from "react-native";
import { Button, Chip, HelperText, Searchbar, Text } from "react-native-paper";
import { useRequest } from "../../src/request";
import { palette } from "../../src/theme";
import { Avatar, Card, Chevron, Fab, ListPage, StatusPill } from "../../src/ui";

type Order = { id: string; order_number: string; customer_name: string; status: string; expected_delivery_date: string; garments: number };
type Data = { total: number; items: Order[]; counts?: Record<string, number> };
const VIEWS = [["all", "All"], ["today", "Due today"], ["overdue", "Overdue"], ["ready", "Ready"]];

export default function Orders() {
  const request = useRequest();
  const [q, setQ] = useState("");
  const [view, setView] = useState("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Data>({ total: 0, items: [] });
  const [error, setError] = useState("");

  useFocusEffect(useCallback(() => {
    let current = true;
    setError("");
    request<Data>(`/orders?q=${encodeURIComponent(q)}&view=${view}&page=${page}`)
      .then((r) => current && setData(r)).catch((e) => current && setError(e.message));
    return () => { current = false; };
  }, [q, view, page, request]));

  return (
    <>
      <ListPage title="Orders">
        <Searchbar placeholder="Search by customer, order no or phone" value={q} onChangeText={(t) => { setQ(t); setPage(1); }} />
        <View style={{ height: 40 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {VIEWS.map(([value, name]) => (
              <Chip key={value} selected={view === value} onPress={() => { setView(value); setPage(1); }}>
                {name}{data.counts ? ` (${data.counts[value]})` : ""}
              </Chip>))}
          </ScrollView>
        </View>
        {error ? <HelperText type="error">{error}</HelperText> : null}
        <FlatList data={data.items} keyExtractor={(o) => o.id} contentContainerStyle={{ gap: 8, paddingBottom: 90 }}
          ListEmptyComponent={<Text>No orders.</Text>}
          ListFooterComponent={<View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Button disabled={page === 1} onPress={() => setPage(page - 1)}>Previous</Button>
            <Button disabled={page * 20 >= data.total} onPress={() => setPage(page + 1)}>Next</Button></View>}
          renderItem={({ item }) => (
            <Card onPress={() => router.push({ pathname: "/orders/[id]", params: { id: item.id } })}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Avatar name={item.customer_name} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: "600" }}>{item.customer_name}</Text>
                  <Text style={{ color: palette.muted, fontSize: 12 }}>{item.order_number} · {item.garments} Garments</Text>
                </View>
                <View style={{ alignItems: "flex-end", gap: 4 }}>
                  <StatusPill status={item.status} />
                  <Text style={{ fontSize: 11, color: palette.muted }}>{new Date(item.expected_delivery_date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</Text>
                </View>
                <Chevron />
              </View>
            </Card>
          )} />
      </ListPage>
      <Fab onPress={() => router.push("/customers")} />
    </>
  );
}
