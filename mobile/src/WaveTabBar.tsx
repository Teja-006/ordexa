
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import {
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAppearance } from "./appearance";
import { palette } from "./theme";

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

type TabRoute = {
  key: string;
  name: string;
};

type Props = {
  role?: "owner" | "family" | "staff" | "developer";
  state: {
    index: number;
    routes: TabRoute[];
  };
};

const TAB_CONFIG: Record<
  string,
  { icon: Icon; label: string; path: string }
> = {
  index: {
    icon: "home-variant-outline",
    label: "Home",
    path: "/(tabs)",
  },
  orders: {
    icon: "clipboard-text-outline",
    label: "Orders",
    path: "/(tabs)/orders",
  },
  users: {
    icon: "account-group-outline",
    label: "Users",
    path: "/(tabs)/users",
  },
  audit: {
    icon: "clipboard-text-clock-outline",
    label: "Audit",
    path: "/(tabs)/audit",
  },
  customers: {
    icon: "account-multiple-outline",
    label: "Customers",
    path: "/(tabs)/customers",
  },
};

export function WaveTabBar({ state, role }: Props) {
  useAppearance();

  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const allowedRoutes =
    role === "owner"
      ? ["index", "orders", "users", "audit"]
      : role === "developer"
        ? ["index", "orders", "audit"]
        : ["index", "orders", "customers"];

  const routes = state.routes.filter((route) =>
    allowedRoutes.includes(route.name)
  );

  const showCreate =
    role !== "owner" && role !== "developer";

  const activeRoute = state.routes[state.index]?.name;

  const renderTab = (route: TabRoute) => {
    const config = TAB_CONFIG[route.name];
    if (!config) return null;

    const active = activeRoute === route.name;

    return (
      <Pressable
        key={route.key}
        accessibilityRole="button"
        accessibilityLabel={config.label}
        accessibilityState={{ selected: active }}
        onPress={() => {
          if (!active) {
            router.navigate(config.path as never);
          }
        }}
        style={{
          flex: 1,
          height: 64,
          minWidth: 0,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "transparent",
        }}
      >
        {/* Fixed circular active indicator */}
        <View
          style={{
            width: 44,
            height: 44,
            minWidth: 44,
            minHeight: 44,
            aspectRatio: 1,
            borderRadius: 999,
            overflow: "hidden",
            alignItems: "center",
            justifyContent: "center",
            alignSelf: "center",
            backgroundColor: active
              ? palette.gold
              : "transparent",
          }}
        >
          <MaterialCommunityIcons
            name={config.icon}
            size={23}
            color={active ? "#17152B" : palette.muted}
          />
        </View>

        <Text
          numberOfLines={1}
          style={{
            marginTop: 1,
            fontSize: 10,
            lineHeight: 13,
            fontWeight: active ? "800" : "600",
            color: active ? palette.text : palette.muted,
            textAlign: "center",
            backgroundColor: "transparent",
          }}
        >
          {config.label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View
      pointerEvents="box-none"
      style={{
        width: "100%",
        height: 78 + insets.bottom,
        paddingTop: 5,
        paddingBottom: Math.max(insets.bottom, 8),
        alignItems: "center",
        backgroundColor: "transparent",
      }}
    >
      <View
        style={{
          width: Math.min(width - 32, 460),
          height: 68,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-evenly",
          paddingHorizontal: 8,
          backgroundColor: palette.surface,
          borderWidth: 1,
          borderColor: palette.border,
          borderRadius: 999,
          overflow: "hidden",
          elevation: 8,
          shadowColor: "#090814",
          shadowOpacity: 0.12,
          shadowRadius: 12,
          shadowOffset: {
            width: 0,
            height: 5,
          },
        }}
      >
        {showCreate ? (
          <>
            {routes.slice(0, 2).map(renderTab)}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create new order"
              onPress={() => router.push("/orders/new")}
              style={{
                width: 44,
                height: 44,
                borderRadius: 999,
                overflow: "hidden",
                flexShrink: 0,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: palette.gold,
              }}
            >
              <MaterialCommunityIcons
                name="plus"
                size={25}
                color="#17152B"
              />
            </Pressable>

            {routes.slice(2).map(renderTab)}
          </>
        ) : (
          routes.map(renderTab)
        )}
      </View>
    </View>
  );
}
