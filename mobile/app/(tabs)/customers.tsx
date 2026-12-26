import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, View } from "react-native";
import { Button, HelperText, Searchbar, Text } from "react-native-paper";
import { useRequest } from "../../src/request";
import { palette } from "../../src/theme";
import { Avatar, Card, Chevron, Fab, ListPage, rupees } from "../../src/ui";
import { useAppearance } from "../../src/appearance";

type Customer = { id: string; name: string; phone: string; orders: number; due_paise: number };

export default function Customers() {
  useAppearance();
  const request = useRequest();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ total: number; items: Customer[] }>({ total: 0, items: [] });
  const [error, setError] = useState("");

  useFocusEffect(useCallback(() => {
    let current = true;
    setError("");
    request<typeof result>(`/customers?q=${encodeURIComponent(q)}&page=${page}`)
      .then((r) => current && setResult(r)).catch((e) => current && setError(e.message));
    return () => { current = false; };
  }, [q, page, request]));

  return (
    <>
      <ListPage title="Customers">
        <Searchbar placeholder="Search customers" value={q} onChangeText={(t) => { setQ(t); setPage(1); }} style={{ backgroundColor: palette.surface, borderRadius: 16, borderWidth: 1, borderColor: palette.border }} inputStyle={{ minHeight: 48, fontSize: 15 }} />
        <Text style={{ color: palette.muted, fontSize: 13 }}>{result.total} customers</Text>
        {error ? <HelperText type="error">{error}</HelperText> : null}
        <FlatList data={result.items} keyExtractor={(c) => c.id} contentContainerStyle={{ gap: 8, paddingBottom: 90 }}
          ListEmptyComponent={<Text>No customers found.</Text>}
          ListFooterComponent={<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Button disabled={page === 1} onPress={() => setPage(page - 1)}>Previous</Button>
            <Text>{result.total} customers</Text>
            <Button disabled={page * 20 >= result.total} onPress={() => setPage(page + 1)}>Next</Button></View>}
          renderItem={({ item }) => (
            <Card onPress={() => router.push({ pathname: "/customers/[id]", params: { id: item.id } })}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Avatar name={item.name} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: "600" }}>{item.name}</Text>
                  <Text style={{ fontSize: 12, color: palette.muted }}>
                    {item.orders} Orders · <Text style={{ color: item.due_paise > 0 ? palette.red : palette.muted }}>{rupees(item.due_paise)} Due</Text>
                  </Text>
                </View>
                <Chevron />
              </View>
            </Card>
          )} />
      </ListPage>
      <Fab onPress={() => router.push("/customers/form")} />
    </>
  );
}
