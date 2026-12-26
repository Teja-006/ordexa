import { useEffect, useRef } from "react";
import { Animated, Easing, useWindowDimensions, View } from "react-native";
import Svg, { Text as SvgText } from "react-native-svg";
import { useAppearance } from "./appearance";

export function LaunchSplash() {
  const { resolved } = useAppearance();
  const isDark = resolved === "dark";
  const backdrop = isDark ? "#090814" : "#F7F3EF";
  const violet = isDark ? "#5D587B" : "#B5ABC7";
  const { width, height } = useWindowDimensions();
  const drift = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const motion = Animated.loop(
      Animated.timing(drift, {
        toValue: 1,
        duration: 11500,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    motion.start();
    Animated.timing(fade, {
      toValue: 1,
      duration: 550,
      useNativeDriver: true,
    }).start();
    return () => motion.stop();
  }, [drift, fade]);

  const translateX = drift.interpolate({ inputRange: [0, 1], outputRange: [0, -width * 0.22] });
  const translateY = drift.interpolate({ inputRange: [0, 1], outputRange: [0, height * 0.12] });

  return (
    <View style={{ flex: 1, backgroundColor: backdrop, overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={{ position: "absolute", width: width * 1.65, height: height * 1.4, opacity: fade, transform: [{ translateX }, { translateY }, { rotate: "-12deg" }] }}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${width * 1.65} ${height * 1.4}`}>
          {Array.from({ length: 13 }).map((_, index) => (
            <SvgText
              key={index}
              x={-width * 0.1}
              y={index * 112 + 45}
              fontSize={43}
              fontWeight="700"
              letterSpacing={1.4}
              fill="none"
              stroke={index % 4 === 2 ? "#D98A22" : violet}
              strokeOpacity={index % 4 === 2 ? 0.9 : (isDark ? 0.55 : 0.72)}
              strokeWidth={1.1}
            >
              ORDER • STITCH • DELIVERY
            </SvgText>
          ))}
        </Svg>
      </Animated.View>

      <Animated.View style={{ opacity: fade, alignItems: "center", justifyContent: "center", paddingHorizontal: 18 }}>
        <Svg width={width - 36} height={100} viewBox="0 0 360 100">
          <SvgText
            x="180"
            y="66"
            textAnchor="middle"
            fontSize="39"
            fontWeight="800"
            letterSpacing="-1.2"
            fill="none"
            stroke={isDark ? "#F0A12B" : "#17152B"}
            strokeWidth="1.35"
          >
            SRI VRINDAVAN
          </SvgText>
        </Svg>
      </Animated.View>
    </View>
  );
}
