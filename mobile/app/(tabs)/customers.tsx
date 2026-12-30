import { tabBarScrollHandler } from "../../src/tabBarMotion";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { FlatList, View, Pressable, StyleSheet, Animated } from "react-native";
import { Button, HelperText, Searchbar, Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRequest } from "../../src/request";
import { Avatar, rupees } from "../../src/ui";
import { useAppearance } from "../../src/appearance";

const PURPLE = "#6036B0";
type Customer = { id: string; name: string; phone: string; orders: number; due_paise: number };
export default function Customers() {
  useAppearance();
  const request = useRequest();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ total: number; items: Customer[] }>({ total: 0, items: [] });
  const [error, setError] = useState("");
  const listRef = useRef<FlatList<Customer> | null>(null);
  useFocusEffect(useCallback(() => {
    const frame = requestAnimationFrame(() => {
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    });
    return () => cancelAnimationFrame(frame);
  }, []));
  useFocusEffect(useCallback(() => {
    let current = true;
    setError("");
    request<{ total: number; items: Customer[] }>(`/customers?q=${encodeURIComponent(q)}&page=${page}`)
      .then(r => current && setResult(r)).catch(e => current && setError(e.message));
    return () => { current = false; };
  }, [q, page, request]));

  return <View style={styles.screen}>
    <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16, gap: 12 }}>
      <Text style={styles.title}>Customers</Text>
      <Searchbar placeholder="Search customers" value={q} onChangeText={t => { setQ(t); setPage(1); }} style={styles.search} inputStyle={{ minHeight: 42, fontSize: 13 }} />
      <Text style={styles.count}>{result.total} customers</Text>
      {error ? <HelperText type="error">{error}</HelperText> : null}
    </View>
    <Animated.FlatList ref={listRef} onScroll={tabBarScrollHandler} scrollEventThrottle={16} data={result.items} keyExtractor={c => c.id} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 100, gap: 9 }} ListEmptyComponent={<Text style={styles.empty}>No customers found.</Text>}
      ListFooterComponent={<View style={styles.pagination}><Button disabled={page === 1} onPress={() => setPage(page - 1)} textColor={PURPLE}>Previous</Button><Text style={styles.count}>Page {page}</Text><Button disabled={page * 20 >= result.total} onPress={() => setPage(page + 1)} textColor={PURPLE}>Next</Button></View>}
      renderItem={({ item }) => <Pressable onPress={() => router.push({ pathname: "/customers/[id]", params: { id: item.id } })} style={styles.customerCard}>
        <Avatar name={item.name} size={46} />
        <View style={{ flex: 1, gap: 4 }}><Text style={styles.customerName}>{item.name}</Text><Text style={styles.customerMeta}>{item.phone}</Text><Text style={styles.customerMeta}>{item.orders} orders · <Text style={{ color: item.due_paise > 0 ? "#C9363E" : "#777184", fontWeight: "700" }}>{rupees(item.due_paise)} due</Text></Text></View>
        <MaterialCommunityIcons name="chevron-right" size={22} color="#777184" />
      </Pressable>} />
    <Pressable onPress={() => router.push("/customers/form")} style={[styles.fab, { bottom: 22 + insets.bottom }]}><MaterialCommunityIcons name="plus" size={24} color="#FFFFFF" /></Pressable>
  </View>;
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F5F4F8" },
  title: { color: "#171421", fontSize: 22, fontWeight: "900" },
  search: { backgroundColor: "#FFFFFF", borderRadius: 14, elevation: 1 },
  count: { color: "#777184", fontSize: 11 },
  customerCard: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 13, flexDirection: "row", alignItems: "center", gap: 11, elevation: 1 },
  customerName: { color: "#171421", fontSize: 14, fontWeight: "800" },
  customerMeta: { color: "#777184", fontSize: 10 },
  empty: { color: "#777184", padding: 18 },
  pagination: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 10 },
  fab: { position: "absolute", right: 18, width: 54, height: 54, borderRadius: 28, backgroundColor: PURPLE, alignItems: "center", justifyContent: "center", elevation: 5 },
});
