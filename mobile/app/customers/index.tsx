import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, View } from "react-native";
import { Button, HelperText, List, Searchbar, Text, useTheme } from "react-native-paper";
import { useRequest } from "../../src/request";

type Customer = { id: string; name: string; phone: string };

export default function Customers() {
  const request = useRequest();
  const { colors } = useTheme();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ total: number; items: Customer[] }>({ total: 0, items: [] });
  const [error, setError] = useState("");

  useFocusEffect(useCallback(() => {
    let current = true;
    setError("");
    request<typeof result>(`/customers?q=${encodeURIComponent(q)}&page=${page}`)
      .then((r) => current && setResult(r))
      .catch((e) => current && setError(e.message));
    return () => { current = false; };
  }, [q, page, request]));

  return (
    <View style={{ flex: 1, padding: 16, gap: 8, backgroundColor: colors.background }}>
      <Searchbar placeholder="Name or phone" value={q} onChangeText={(t) => { setQ(t); setPage(1); }} />
      <Button mode="contained" onPress={() => router.push("/customers/form")}>Add customer</Button>
      {error ? <HelperText type="error">{error}</HelperText> : null}
      <FlatList
        data={result.items}
        keyExtractor={(c) => c.id}
        ListEmptyComponent={<Text>No customers found.</Text>}
        renderItem={({ item }) => (
          <List.Item title={item.name} description={item.phone || "No phone number"}
            onPress={() => router.push({ pathname: "/customers/[id]", params: { id: item.id } })} />
        )}
      />
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Button disabled={page === 1} onPress={() => setPage(page - 1)}>Previous</Button>
        <Text>{result.total} customers</Text>
        <Button disabled={page * 20 >= result.total} onPress={() => setPage(page + 1)}>Next</Button>
      </View>
    </View>
  );
}
