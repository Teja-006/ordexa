import { Tabs, usePathname, router } from "expo-router";
import { useAuth } from "../../src/auth";
import { useAppearance } from "../../src/appearance";
import { WaveTabBar } from "../../src/WaveTabBar";
import { PanResponder, View } from "react-native";
import { useMemo, useRef } from "react";

const TAB_PATHS: Record<string, string> = {
  index: "/(tabs)",
  orders: "/(tabs)/orders",
  users: "/(tabs)/users",
  audit: "/(tabs)/audit",
  customers: "/(tabs)/customers",
};

export default function TabsLayout() {
  useAppearance();
  const { role } = useAuth();
  const pathname = usePathname();
  const isOwner = role === "owner";
  const canViewAudit = isOwner || role === "developer";
  const allowed = role === "owner" ? ["index", "orders", "users", "audit"] : role === "developer" ? ["index", "orders", "audit"] : ["index", "orders", "customers"];
  const current = allowed.find((name) => name === "index" ? pathname === "/(tabs)" || pathname === "/(tabs)/" || pathname === "/" : pathname.endsWith(`/${name}`)) ?? "index";
  const currentRef = useRef(current);
  currentRef.current = current;
  const allowedRef = useRef(allowed);
  allowedRef.current = allowed;

  // Capture only clear horizontal gestures at the tab-layout boundary. Capture
  // phase is required so child screen/list responders cannot swallow the swipe.
  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onStartShouldSetPanResponderCapture: () => false,
    onMoveShouldSetPanResponder: (_event, g) => Math.abs(g.dx) > 36 && Math.abs(g.dx) > Math.abs(g.dy) * 1.35,
    onMoveShouldSetPanResponderCapture: (_event, g) => Math.abs(g.dx) > 36 && Math.abs(g.dx) > Math.abs(g.dy) * 1.35,
    onPanResponderTerminationRequest: () => false,
    onPanResponderRelease: (_event, g) => {
      if (Math.abs(g.dx) < 65 || Math.abs(g.dx) < Math.abs(g.dy) * 1.35) return;
      const tabs = allowedRef.current;
      const index = tabs.indexOf(currentRef.current);
      const nextIndex = g.dx < 0 ? index + 1 : index - 1;
      if (nextIndex < 0 || nextIndex >= tabs.length) return;
      router.navigate(TAB_PATHS[tabs[nextIndex]] as never);
    },
  }), []);

  return (
    <View style={{ flex: 1 }} {...panResponder.panHandlers}>
      <Tabs tabBar={(props) => <WaveTabBar {...props} role={role} />} screenOptions={{ headerShown: false, tabBarHideOnKeyboard: true, tabBarStyle: { position: "absolute", backgroundColor: "transparent", borderTopWidth: 0, elevation: 0 } }}>
        <Tabs.Screen name="index" options={{ title: "Home" }} />
        <Tabs.Screen name="orders" options={{ title: "Orders" }} />
        <Tabs.Screen name="users" options={{ title: "Users", href: isOwner ? undefined : null }} />
        <Tabs.Screen name="audit" options={{ title: "Audit", href: canViewAudit ? undefined : null }} />
        <Tabs.Screen name="customers" options={{ title: "Customers", href: isOwner ? null : undefined }} />
        <Tabs.Screen name="profile" options={{ title: "Profile", href: null }} />
        <Tabs.Screen name="more" options={{ href: null }} />
        <Tabs.Screen name="reports" options={{ href: null }} />
      </Tabs>
    </View>
  );
}
