import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Animated, Easing, Pressable, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useEffect, useMemo, useRef, useState } from "react";

import { useAppearance } from "./appearance";
import { palette } from "./theme";
import { tabBarScrollY, resetTabBarScroll } from "./tabBarMotion";

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;
type TabRoute = { key: string; name: string };
type Props = { role?: "owner" | "family" | "staff" | "developer"; state: { index: number; routes: TabRoute[] } };

const TAB_CONFIG: Record<string, { icon: Icon; label: string; path: string }> = {
  index: { icon: "home-variant-outline", label: "Home", path: "/(tabs)" },
  orders: { icon: "clipboard-text-outline", label: "Orders", path: "/(tabs)/orders" },
  users: { icon: "account-group-outline", label: "Users", path: "/(tabs)/users" },
  audit: { icon: "clipboard-text-clock-outline", label: "Audit", path: "/(tabs)/audit" },
  customers: { icon: "account-multiple-outline", label: "Customers", path: "/(tabs)/customers" },
};

export function WaveTabBar({ state, role }: Props) {
  useAppearance();
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const allowed = role === "owner" ? ["index", "orders", "users", "audit"] : role === "developer" ? ["index", "orders", "audit"] : ["index", "orders", "customers"];
  const routes = state.routes.filter((route) => allowed.includes(route.name));
  const showCreate = role !== "owner" && role !== "developer";
  const activeRoute = state.routes[state.index]?.name ?? "index";
  const activeConfig = TAB_CONFIG[activeRoute] ?? TAB_CONFIG.index;
  const [collapsed, setCollapsed] = useState(false);
  const expandedWidth = Math.min(screenWidth - 32, 460);
  const pillWidth = useRef(new Animated.Value(expandedWidth)).current;
  const indicatorX = useRef(new Animated.Value(0)).current;
  const iconPulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const id = tabBarScrollY.addListener(({ value }) => {
      if (value > 55) setCollapsed(true);
    });
    return () => tabBarScrollY.removeListener(id);
  }, []);

  useEffect(() => {
    Animated.spring(pillWidth, {
      toValue: collapsed ? 58 : expandedWidth,
      stiffness: 175,
      damping: 23,
      mass: 0.9,
      useNativeDriver: false,
    }).start();
  }, [collapsed, expandedWidth, pillWidth]);

  const visualIndex = Math.max(0, routes.findIndex((r) => r.name === activeRoute)) + (showCreate && routes.findIndex((r) => r.name === activeRoute) >= 2 ? 1 : 0);
  const slotCount = routes.length + (showCreate ? 1 : 0);
  const slotWidth = (expandedWidth - 16) / Math.max(slotCount, 1);
  const targetX = visualIndex * slotWidth + (slotWidth - 40) / 2;

  useEffect(() => {
    if (collapsed) return;
    Animated.parallel([
      Animated.spring(indicatorX, { toValue: targetX, stiffness: 210, damping: 24, mass: 0.75, useNativeDriver: true }),
      Animated.sequence([
        Animated.timing(iconPulse, { toValue: 0.72, duration: 75, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(iconPulse, { toValue: 1, stiffness: 240, damping: 13, useNativeDriver: true }),
      ]),
    ]).start();
  }, [activeRoute, collapsed, targetX, indicatorX, iconPulse]);

  const expand = () => {
    setCollapsed(false);
    resetTabBarScroll();
  };

  const renderTab = (route: TabRoute) => {
    const config = TAB_CONFIG[route.name];
    if (!config) return null;
    const active = activeRoute === route.name;
    return (
      <Pressable key={route.key} accessibilityRole="button" accessibilityLabel={config.label} accessibilityState={{ selected: active }} onPress={() => { if (!active) router.navigate(config.path as never); }} style={{ flex: 1, minWidth: 0, height: 64, alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
          <Animated.View style={{ transform: [{ scale: active ? iconPulse : 1 }] }}>
            <MaterialCommunityIcons name={config.icon} size={23} color={active ? "#17152B" : palette.muted} />
          </Animated.View>
        </View>
        <Text numberOfLines={1} style={{ marginTop: 1, fontSize: 10, lineHeight: 13, fontWeight: active ? "800" : "600", color: active ? palette.text : palette.muted, textAlign: "center" }}>{config.label}</Text>
      </Pressable>
    );
  };

  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 78 + insets.bottom, paddingTop: 5, paddingBottom: Math.max(insets.bottom, 8), alignItems: "flex-start", paddingLeft: 24, backgroundColor: "transparent" }}>
      <Animated.View style={{ width: pillWidth, height: collapsed ? 58 : 68, flexDirection: "row", alignItems: "center", paddingHorizontal: collapsed ? 0 : 8, overflow: "hidden", backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: 999, elevation: 10, shadowColor: "#090814", shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 5 } }}>
        {collapsed ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Expand navigation, current tab ${activeConfig.label}`} onPress={expand} style={{ width: 56, height: 56, alignItems: "center", justifyContent: "center" }}>
            <Animated.View style={{ transform: [{ scale: iconPulse }] }}><MaterialCommunityIcons name={activeConfig.icon} size={25} color={palette.gold} /></Animated.View>
          </Pressable>
        ) : (
          <View style={{ flex: 1, height: 68, flexDirection: "row", alignItems: "center" }}>
            <Animated.View pointerEvents="none" style={{ position: "absolute", zIndex: 0, top: 7, width: 40, height: 40, borderRadius: 20, backgroundColor: palette.gold, transform: [{ translateX: indicatorX }] }} />
            {showCreate ? <>{routes.slice(0, 2).map(renderTab)}<Pressable accessibilityRole="button" accessibilityLabel="Create new order" onPress={() => router.push("/orders/new")} style={{ flex: 1, height: 64, alignItems: "center", justifyContent: "center" }}><View style={{ width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: palette.gold }}><MaterialCommunityIcons name="plus" size={27} color="#17152B" /></View></Pressable>{routes.slice(2).map(renderTab)}</> : routes.map(renderTab)}
          </View>
        )}
      </Animated.View>
    </View>
  );
}
