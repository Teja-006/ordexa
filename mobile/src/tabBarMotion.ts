import { Animated } from "react-native";

// Shared value used by the custom tab bar. Keep JS driver because the pill
// animates its height as well as opacity/scale.
export const tabBarScrollY = new Animated.Value(0);

export const tabBarScrollHandler = Animated.event(
  [{ nativeEvent: { contentOffset: { y: tabBarScrollY } } }],
  { useNativeDriver: false }
);

export function resetTabBarScroll() {
  tabBarScrollY.stopAnimation();
  tabBarScrollY.setValue(0);
}
