
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { palette } from "./theme";

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

type TabRoute = {
  key: string;
  name: string;
};

type Props = {
  role?: "owner" | "staff" | "developer";
  state: {
    index: number;
    routes: TabRoute[];
  };
  emitter: {
    emit: (options: {
      type: "tabPress";
      target: string;
      canPreventDefault: true;
    }) => {
      defaultPrevented?: boolean;
    };
  };
  navigateToTab: (routeKey: string) => void;
};

const ITEMS: Record<string, [Icon, string]> = {
  index: ["home-variant-outline", "Home"],
  orders: ["clipboard-text-outline", "Orders"],
  users: ["account-group-outline", "Users"],
  audit: ["clipboard-text-clock-outline", "Audit"],
  customers: ["account-multiple-outline", "Customers"],
  profile: ["account-circle-outline", "Profile"],
};

export function WaveTabBar({
  state,
  emitter,
  navigateToTab,
  role,
}: Props) {
  const { width } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();

  const isOwner = role === "owner";
  const showCreate = !isOwner;

  const height = 76 + bottom;
  const cx = width / 2;

  // Role-based navigation
  const allowedRoutes = isOwner
    ? ["index", "orders", "users", "audit", "profile"]
    : role === "developer"
      ? ["index", "orders", "audit", "profile"]
      : ["index", "orders", "customers", "profile"];

  const routes = state.routes.filter((route) =>
    allowedRoutes.includes(route.name)
  );

  // Wave design
  const path = showCreate
    ? `M0 24 C${width * 0.16} 24 ${width * 0.25} 24 ${
        cx - 82
      } 24 C${cx - 52} 24 ${cx - 48} 2 ${cx} 2 C${
        cx + 48
      } 2 ${cx + 52} 24 ${cx + 82} 24 C${
        width * 0.75
      } 24 ${width * 0.84} 24 ${width} 24 V${height} H0 Z`
    : `M0 12 Q${cx} 0 ${width} 12 V${height} H0 Z`;

  const renderTab = (route: TabRoute) => {
    const item = ITEMS[route.name];

    if (!item) return null;

    const [icon, label] = item;
    const active = state.routes[state.index]?.key === route.key;

    return (
      <Pressable
        key={route.key}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        onPress={() => {
          const event = emitter.emit({
            type: "tabPress",
            target: route.key,
            canPreventDefault: true,
          });

          if (!active && !event.defaultPrevented) {
            navigateToTab(route.key);
          }
        }}
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: 3,
          paddingTop: showCreate ? 10 : 8,
        }}
      >
        <MaterialCommunityIcons
          name={icon}
          size={25}
          color={active ? palette.brown : palette.muted}
        />

        <Text
          style={{
            fontSize: 12,
            fontWeight: active ? "800" : "600",
            color: active ? palette.brown : palette.muted,
          }}
        >
          {label}
        </Text>

        {active && (
          <View
            style={{
              width: 20,
              height: 3,
              borderRadius: 2,
              backgroundColor: palette.gold,
              marginTop: 1,
            }}
          />
        )}
      </Pressable>
    );
  };

  return (
    <View style={{ height }}>
      <Svg
        width={width}
        height={height}
        style={{ position: "absolute", top: 0 }}
      >
        <Path
          d={path}
          fill={palette.surface}
          stroke={palette.border}
          strokeWidth={1}
        />
      </Svg>

      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 14,
          height: 62,
          flexDirection: "row",
        }}
      >
        {showCreate ? (
          <>
            {routes.slice(0, 2).map(renderTab)}

            <View style={{ flex: 1 }} />

            {routes.slice(2).map(renderTab)}
          </>
        ) : (
          routes.map(renderTab)
        )}
      </View>

      {showCreate && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Create new order"
          onPress={() => router.push("/orders/new")}
          style={{
            position: "absolute",
            top: -21,
            left: cx - 31,
            width: 62,
            height: 62,
            borderRadius: 31,
            backgroundColor: palette.brown,
            alignItems: "center",
            justifyContent: "center",
            elevation: 8,
            shadowColor: "#3B2117",
            shadowOpacity: 0.2,
            shadowRadius: 9,
            shadowOffset: {
              width: 0,
              height: 4,
            },
          }}
        >
          <MaterialCommunityIcons
            name="plus"
            size={32}
            color="#FFFDF8"
          />
        </Pressable>
      )}
    </View>
  );
}
