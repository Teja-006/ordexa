
import { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Text as SvgText } from "react-native-svg";
import { useAppearance } from "./appearance";

const ROW_GAP = 112;
const COLUMN_GAP = 680;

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
        duration: 20000,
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

    return () => {
      motion.stop();
      drift.stopAnimation();
      fade.stopAnimation();
    };
  }, [drift, fade]);

  // Right-to-left movement. One complete repeat interval
  // ensures the pattern returns to its exact starting position.
  const translateX = drift.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -COLUMN_GAP],
  });

  const canvasWidth = width * 3;
  const canvasHeight = height * 3;

  const rowCount = Math.ceil(canvasHeight / ROW_GAP) + 8;
  const columnCount = Math.ceil(canvasWidth / COLUMN_GAP) + 5;

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: backdrop,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: -width,
          top: -height,
          width: canvasWidth,
          height: canvasHeight,
          opacity: fade,
          transform: [
            { translateX },
            { rotate: "-12deg" },
          ],
        }}
      >
        <Svg
          width={canvasWidth}
          height={canvasHeight}
          viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
        >
          {Array.from({ length: rowCount }).map((_, row) =>
            Array.from({ length: columnCount }).map((__, column) => {
              const stagger = row % 2 === 0 ? 0 : COLUMN_GAP / 2;

              return (
                <SvgText
                  key={`${row}-${column}`}
                  x={column * COLUMN_GAP + stagger - width * 0.8}
                  y={row * ROW_GAP + 45}
                  fontSize={43}
                  fontWeight="700"
                  letterSpacing={1.4}
                  fill="none"
                  stroke={row % 4 === 2 ? "#D98A22" : violet}
                  strokeOpacity={
                    row % 4 === 2
                      ? 0.9
                      : isDark
                        ? 0.55
                        : 0.72
                  }
                  strokeWidth={1.1}
                >
                  ORDER • STITCH • DELIVERY
                </SvgText>
              );
            })
          )}
        </Svg>
      </Animated.View>

      <Animated.View
        style={{
          opacity: fade,
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: 18,
        }}
      >
        <Svg
          width={width - 36}
          height={100}
          viewBox="0 0 360 100"
        >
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
