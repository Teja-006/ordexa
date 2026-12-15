import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { palette } from "../../src/theme";

const ICONS: Record<string, keyof typeof MaterialCommunityIcons.glyphMap> = {
  index: "view-dashboard-outline", orders: "clipboard-text-outline", customers: "account-group-outline",
  reports: "chart-box-outline", more: "dots-grid",
};

export default function TabsLayout() {
  return (
    <Tabs screenOptions={({ route }) => ({
      headerShown: false,
      tabBarActiveTintColor: palette.brown,
      tabBarInactiveTintColor: palette.muted,
      tabBarStyle: { backgroundColor: palette.surface, borderTopColor: palette.border },
      tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name={ICONS[route.name]} size={size} color={color} />,
    })}>
      <Tabs.Screen name="index" options={{ title: "Dashboard" }} />
      <Tabs.Screen name="orders" options={{ title: "Orders" }} />
      <Tabs.Screen name="customers" options={{ title: "Customers" }} />
      <Tabs.Screen name="reports" options={{ title: "Reports" }} />
      <Tabs.Screen name="more" options={{ title: "More" }} />
    </Tabs>
  );
}
