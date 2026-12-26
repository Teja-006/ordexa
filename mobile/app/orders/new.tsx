import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Button, HelperText, Searchbar, Text } from "react-native-paper";
import { useRequest } from "../../src/request";
import { palette } from "../../src/theme";
import { Card } from "../../src/ui";
import { useAppearance } from "../../src/appearance";

type Customer = { id: string; name: string; phone: string; address?: string };
type SearchResult = { total: number; items: Customer[] };

export default function NewOrder() {
  useAppearance();
  const request = useRequest();
  const [mode, setMode] = useState<"choose" | "existing">("choose");
  const [query, setQuery] = useState("");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (mode !== "existing") return;
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      request<SearchResult>(`/customers?q=${encodeURIComponent(query)}&page=1&page_size=30`)
        .then((result) => { if (active) setCustomers(result.items); })
        .catch((e) => { if (active) setError(e instanceof Error ? e.message : String(e)); })
        .finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [mode, query, request]);

  const startNewCustomer = () => router.push({ pathname: "/scan", params: { customerMode: "new" } });
  const startExistingCustomer = (customer: Customer) => router.push({
    pathname: "/scan",
    params: {
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      customerAddress: customer.address ?? "",
    },
  });

  return (
    <ScrollView style={{ flex: 1, backgroundColor: palette.background }} contentContainerStyle={{ padding: 18, gap: 16 }} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 5 }}>
        <Text style={{ color: palette.text, fontSize: 25, fontWeight: "900" }}>New order</Text>
        <Text style={{ color: palette.muted, lineHeight: 20 }}>Choose the customer first. You can scan the handwritten bill and measurement sheet in the next step.</Text>
      </View>

      {mode === "choose" ? (
        <View style={{ gap: 12 }}>
          <Pressable onPress={startNewCustomer} style={{ backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: 20, padding: 18, gap: 12 }}>
            <View style={{ width: 48, height: 48, borderRadius: 15, backgroundColor: palette.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
              <MaterialCommunityIcons name="account-plus-outline" size={26} color={palette.brown} />
            </View>
            <View style={{ gap: 4 }}>
              <Text style={{ color: palette.text, fontSize: 17, fontWeight: "900" }}>Add new customer</Text>
              <Text style={{ color: palette.muted, fontSize: 13, lineHeight: 19 }}>Scan the bill. Customer details and garment information will be read from the document.</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <MaterialCommunityIcons name="scan-helper" size={18} color={palette.brown} />
              <Text style={{ color: palette.brown, fontWeight: "800" }}>Continue to scan</Text>
            </View>
          </Pressable>

          <Pressable onPress={() => { setMode("existing"); setError(""); }} style={{ backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: 20, padding: 18, gap: 12 }}>
            <View style={{ width: 48, height: 48, borderRadius: 15, backgroundColor: palette.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
              <MaterialCommunityIcons name="account-search-outline" size={26} color={palette.brown} />
            </View>
            <View style={{ gap: 4 }}>
              <Text style={{ color: palette.text, fontSize: 17, fontWeight: "900" }}>Select existing customer</Text>
              <Text style={{ color: palette.muted, fontSize: 13, lineHeight: 19 }}>Find a saved customer by name or mobile number, then scan their new bill.</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <MaterialCommunityIcons name="magnify" size={18} color={palette.brown} />
              <Text style={{ color: palette.brown, fontWeight: "800" }}>Search customers</Text>
            </View>
          </Pressable>
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          <Button icon="arrow-left" textColor={palette.brown} contentStyle={{ justifyContent: "flex-start" }} onPress={() => setMode("choose")}>Back to customer options</Button>
          <Searchbar placeholder="Search name or mobile number" value={query} onChangeText={(v) => { setQuery(v); setError(""); }} style={{ backgroundColor: palette.surface, borderRadius: 14, borderWidth: 1, borderColor: palette.border }} />
          {error ? <HelperText type="error">{error}</HelperText> : null}
          {loading ? <Text style={{ color: palette.muted }}>Searching customers…</Text> : null}
          {!loading && customers.length === 0 ? <Text style={{ color: palette.muted }}>No customers found. Try another name or number, or add a new customer.</Text> : null}
          {customers.map((customer) => (
            <Card key={customer.id} onPress={() => startExistingCustomer(customer)} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{ width: 43, height: 43, borderRadius: 22, backgroundColor: palette.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
                <MaterialCommunityIcons name="account-outline" size={23} color={palette.brown} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: palette.text, fontWeight: "800" }}>{customer.name}</Text>
                <Text style={{ color: palette.muted, fontSize: 12 }}>{customer.phone || "No mobile number"}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={22} color={palette.muted} />
            </Card>
          ))}
          <Button mode="outlined" textColor={palette.brown} onPress={startNewCustomer}>Add a new customer instead</Button>
        </View>
      )}

      <HelperText type="info">Scanning is the default. Manual entry remains available on the scan screen if a document cannot be read.</HelperText>
    </ScrollView>
  );
}
