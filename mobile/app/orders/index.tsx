import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, View } from "react-native";
import { Button, HelperText, List, Searchbar, SegmentedButtons, Text } from "react-native-paper";
import { useRequest } from "../../src/request";

type Order = { id: string; order_number: string; customer_name: string; status: string; expected_delivery_date: string };

export default function Orders() {
  const request = useRequest();
  const [q, setQ] = useState("");
  const [view, setView] = useState("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ total: number; items: Order[] }>({ total: 0, items: [] });
  const [error, setError] = useState("");

  useFocusEffect(useCallback(() => {
    let current = true;
    setError("");
    request<typeof data>(`/orders?q=${encodeURIComponent(q)}&view=${view}&page=${page}`)
      .then((r) => current && setData(r)).catch((e) => current && setError(e.message));
    return () => { current = false; };
  }, [q, view, page, request]));

  return (
    <View style={{ flex: 1, padding: 16, gap: 8 }}>
      <Searchbar placeholder="Order no, name or phone" value={q} onChangeText={(t) => { setQ(t); setPage(1); }} />
      <SegmentedButtons value={view} onValueChange={(v) => { setView(v); setPage(1); }} buttons={[
        { value: "all", label: "All" }, { value: "today", label: "Today" },
        { value: "overdue", label: "Overdue" }, { value: "ready", label: "Ready" }]} />
      {error ? <HelperText type="error">{error}</HelperText> : null}
      <FlatList data={data.items} keyExtractor={(o) => o.id} ListEmptyComponent={<Text>No orders.</Text>}
        renderItem={({ item }) => (
          <List.Item title={`${item.order_number}, ${item.customer_name}`}
            description={`${item.status.replace(/_/g, " ")}, due ${item.expected_delivery_date}`}
            onPress={() => router.push({ pathname: "/orders/[id]", params: { id: item.id } })} />
        )} />
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Button disabled={page === 1} onPress={() => setPage(page - 1)}>Previous</Button>
        <Button disabled={page * 20 >= data.total} onPress={() => setPage(page + 1)}>Next</Button>
      </View>
    </View>
  );
}
