
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import {
  Animated,
  Easing,
  PanResponder,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useEffect, useMemo, useRef, useState } from "react";

import { useAppearance } from "./appearance";
import { tabBarScrollY, resetTabBarScroll } from "./tabBarMotion";

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;
type TabRoute = { key: string; name: string };

type Props = {
  role?: "owner" | "family" | "staff" | "developer";
  state: { index: number; routes: TabRoute[] };
};

const TAB_CONFIG: Record<string, { icon: Icon; label: string; path: string }> = {
  index: { icon: "home-variant-outline", label: "Home", path: "/(tabs)" },
  orders: { icon: "clipboard-text-outline", label: "Orders", path: "/(tabs)/orders" },
  users: { icon: "account-group-outline", label: "Users", path: "/(tabs)/users" },
  audit: { icon: "clipboard-text-clock-outline", label: "Audit", path: "/(tabs)/audit" },
  customers: { icon: "account-multiple-outline", label: "Customers", path: "/(tabs)/customers" },
};

const NAV_COLORS = {
  background: "#F3EDFC",
  border: "#E5D9F5",
  active: "#C9AFE9",
  activeIcon: "#493461",
  inactive: "#998BAA",
  label: "#493461",
  shadow: "#8B78A5",
};

const COLLAPSED_SIZE = 58;
const EXPANDED_HEIGHT = 68;
const SCREEN_PADDING = 16;

export function WaveTabBar({ state, role }: Props) {
  useAppearance();

  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const allowed =
    role === "owner"
      ? ["index", "orders", "users", "audit"]
      : role === "developer"
        ? ["index", "orders", "audit"]
        : ["index", "orders", "customers"];

  const routes = state.routes.filter((route) =>
    allowed.includes(route.name)
  );

  const showCreate = role !== "owner" && role !== "developer";
  const activeRoute = state.routes[state.index]?.name ?? "index";
  const activeConfig = TAB_CONFIG[activeRoute] ?? TAB_CONFIG.index;

  const expandedWidth = Math.min(screenWidth - 32, 460);

  // Vertical movement boundaries based on the Home screen.
  const topBoundary = screenHeight * 0.13;
  const bottomBoundary = screenHeight + 50;

  // Initial expanded navigation position.
  const initialExpandedX = SCREEN_PADDING;
  const initialExpandedY = bottomBoundary - EXPANDED_HEIGHT;

  // Initial collapsed position.
  const initialCollapsedX = SCREEN_PADDING;
  const initialCollapsedY = bottomBoundary - COLLAPSED_SIZE;

  const [collapsed, setCollapsed] = useState(false);

  const [expandedPosition, setExpandedPosition] = useState({
    x: initialExpandedX,
    y: initialExpandedY,
  });

  const positionX = useRef(new Animated.Value(initialExpandedX)).current;
  const positionY = useRef(new Animated.Value(initialExpandedY)).current;
  const pillWidth = useRef(new Animated.Value(expandedWidth)).current;

  const indicatorX = useRef(new Animated.Value(0)).current;
  const iconPulse = useRef(new Animated.Value(1)).current;

  // Last actual collapsed position. Never overwrite this while expanded.
  const collapsedAnchor = useRef({
    x: initialCollapsedX,
    y: initialCollapsedY,
  });

  const positionRef = useRef({
    x: initialExpandedX,
    y: initialExpandedY,
  });

  const dragStart = useRef({
    x: initialCollapsedX,
    y: initialCollapsedY,
  });

  const lastActiveTap = useRef(0);

  // Keep both navigation states inside the permitted screen area.
  const clampPosition = (
    x: number,
    y: number,
    width: number,
    height: number
  ) => ({
    x: Math.max(0, Math.min(x, screenWidth - width)),
    y: Math.max(
      topBoundary,
      Math.min(y, bottomBoundary - height)
    ),
  });

  const clampExpandedPosition = (x: number, y: number) => ({
    x: Math.max(
      SCREEN_PADDING,
      Math.min(x, screenWidth - expandedWidth - SCREEN_PADDING)
    ),
    y: Math.max(
      topBoundary,
      Math.min(y, bottomBoundary - EXPANDED_HEIGHT)
    ),
  });

  const animatePosition = (
    x: number,
    y: number,
    width: number,
    height: number,
    duration = 280
  ) => {
    const next = clampPosition(x, y, width, height);

    positionRef.current = next;

    Animated.parallel([
      Animated.timing(positionX, {
        toValue: next.x,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(positionY, {
        toValue: next.y,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
    ]).start();
  };

  // Keep positions valid when screen dimensions change.
  useEffect(() => {
    const anchor = clampPosition(
      collapsedAnchor.current.x,
      collapsedAnchor.current.y,
      COLLAPSED_SIZE,
      COLLAPSED_SIZE
    );

    collapsedAnchor.current = anchor;

    if (collapsed) {
      positionRef.current = anchor;
      positionX.setValue(anchor.x);
      positionY.setValue(anchor.y);
    } else {
      const next = clampExpandedPosition(
        expandedPosition.x,
        expandedPosition.y
      );

      positionRef.current = next;
      setExpandedPosition(next);
      positionX.setValue(next.x);
      positionY.setValue(next.y);
    }
  }, [screenWidth, screenHeight]);

  // Active tab indicator.
  const routeIndex = routes.findIndex(
    (route) => route.name === activeRoute
  );

  const visualIndex =
    Math.max(0, routeIndex) +
    (showCreate && routeIndex >= 2 ? 1 : 0);

  const slotCount = routes.length + (showCreate ? 1 : 0);
  const slotWidth = (expandedWidth - 16) / Math.max(slotCount, 1);
  const targetX = visualIndex * slotWidth + (slotWidth - 40) / 2;

  useEffect(() => {
    if (collapsed) return;

    Animated.parallel([
      Animated.spring(indicatorX, {
        toValue: targetX,
        stiffness: 210,
        damping: 24,
        mass: 0.75,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(iconPulse, {
          toValue: 0.72,
          duration: 75,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.spring(iconPulse, {
          toValue: 1,
          stiffness: 240,
          damping: 13,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [activeRoute, collapsed, targetX, indicatorX, iconPulse]);

  // Shrink back to the exact saved collapsed position.
  const shrink = () => {
    if (collapsed) return;

    const anchor = collapsedAnchor.current;

    setCollapsed(true);

    Animated.parallel([
      Animated.timing(positionX, {
        toValue: anchor.x,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(positionY, {
        toValue: anchor.y,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.spring(pillWidth, {
        toValue: COLLAPSED_SIZE,
        stiffness: 175,
        damping: 23,
        mass: 0.9,
        useNativeDriver: false,
      }),
    ]).start();

    positionRef.current = anchor;
  };

  // Expand around the saved collapsed position.
  const expand = () => {
    const anchor = collapsedAnchor.current;

    const centerX = anchor.x + COLLAPSED_SIZE / 2;
    const centerY = anchor.y + COLLAPSED_SIZE / 2;

    const next = clampExpandedPosition(
      centerX - expandedWidth / 2,
      centerY - EXPANDED_HEIGHT / 2
    );

    positionRef.current = next;
    setExpandedPosition(next);
    setCollapsed(false);

    resetTabBarScroll();

    Animated.parallel([
      Animated.timing(positionX, {
        toValue: next.x,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(positionY, {
        toValue: next.y,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.spring(pillWidth, {
        toValue: expandedWidth,
        stiffness: 175,
        damping: 23,
        mass: 0.9,
        useNativeDriver: false,
      }),
    ]).start();
  };

  // Automatically shrink when scrolling down.
  useEffect(() => {
    const id = tabBarScrollY.addListener(({ value }) => {
      if (value > 55 && !collapsed) {
        shrink();
      }
    });

    return () => tabBarScrollY.removeListener(id);
  }, [collapsed, expandedWidth, screenWidth, screenHeight]);

  // Free movement within the defined screen boundaries.
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,

        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > 5 ||
          Math.abs(gesture.dy) > 5,

        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          Math.abs(gesture.dx) > 5 ||
          Math.abs(gesture.dy) > 5,

        onPanResponderGrant: () => {
          dragStart.current = { ...collapsedAnchor.current };
        },

        onPanResponderMove: (_, gesture) => {
          const next = clampPosition(
            dragStart.current.x + gesture.dx,
            dragStart.current.y + gesture.dy,
            COLLAPSED_SIZE,
            COLLAPSED_SIZE
          );

          collapsedAnchor.current = next;
          positionRef.current = next;

          positionX.setValue(next.x);
          positionY.setValue(next.y);
        },

        onPanResponderRelease: () => {},

        onPanResponderTerminate: () => {},

        onPanResponderTerminationRequest: () => false,
      }),
    [screenWidth, screenHeight, positionX, positionY]
  );

  const handleTabPress = (route: TabRoute, active: boolean) => {
    if (!active) {
      lastActiveTap.current = 0;
      router.navigate(TAB_CONFIG[route.name].path as never);
      return;
    }

    const now = Date.now();

    if (now - lastActiveTap.current < 350) {
      lastActiveTap.current = 0;
      shrink();
    } else {
      lastActiveTap.current = now;
    }
  };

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
        onPress={() => handleTabPress(route, active)}
        style={{
          flex: 1,
          minWidth: 0,
          height: 64,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          style={{
            width: 40,
            height: 40,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Animated.View
            style={{
              transform: [{ scale: active ? iconPulse : 1 }],
            }}
          >
            <MaterialCommunityIcons
              name={config.icon}
              size={23}
              color={
                active
                  ? NAV_COLORS.activeIcon
                  : NAV_COLORS.inactive
              }
            />
          </Animated.View>
        </View>

        <Text
          numberOfLines={1}
          style={{
            marginTop: 1,
            fontSize: 10,
            lineHeight: 13,
            fontWeight: active ? "800" : "600",
            color: active
              ? NAV_COLORS.label
              : NAV_COLORS.inactive,
            textAlign: "center",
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
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
      }}
    >
      <Animated.View
        {...(collapsed ? panResponder.panHandlers : {})}
        style={{
          position: "absolute",
          left: positionX,
          top: positionY,
          width: pillWidth,
          height: collapsed
            ? COLLAPSED_SIZE
            : EXPANDED_HEIGHT,
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: collapsed ? 0 : 8,
          overflow: "hidden",
          backgroundColor: NAV_COLORS.background,
          borderWidth: 1,
          borderColor: NAV_COLORS.border,
          borderRadius: 999,
          elevation: 10,
          shadowColor: NAV_COLORS.shadow,
          shadowOpacity: 0.24,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 5 },
        }}
      >
        {collapsed ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Expand navigation, current tab ${activeConfig.label}`}
            onPress={expand}
            style={{
              width: 56,
              height: 56,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Animated.View
              style={{
                transform: [{ scale: iconPulse }],
              }}
            >
              <MaterialCommunityIcons
                name={activeConfig.icon}
                size={25}
                color={NAV_COLORS.activeIcon}
              />
            </Animated.View>
          </Pressable>
        ) : (
          <View
            style={{
              flex: 1,
              height: EXPANDED_HEIGHT,
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <Animated.View
              pointerEvents="none"
              style={{
                position: "absolute",
                zIndex: 0,
                top: 7,
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: NAV_COLORS.active,
                transform: [{ translateX: indicatorX }],
              }}
            />

            {showCreate ? (
              <>
                {routes.slice(0, 2).map(renderTab)}

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Create new order"
                  onPress={() => router.push("/orders/new")}
                  style={{
                    flex: 1,
                    height: 64,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <View
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 24,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: NAV_COLORS.active,
                    }}
                  >
                    <MaterialCommunityIcons
                      name="plus"
                      size={27}
                      color={NAV_COLORS.activeIcon}
                    />
                  </View>
                </Pressable>

                {routes.slice(2).map(renderTab)}
              </>
            ) : (
              routes.map(renderTab)
            )}
          </View>
        )}
      </Animated.View>
    </View>
  );
}
