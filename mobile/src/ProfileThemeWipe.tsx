import React, { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import ViewShot from "react-native-view-shot";
import Svg, { Circle, Defs, Image as SvgImage, Mask, Rect } from "react-native-svg";
import Animated, { Easing, runOnJS, useAnimatedProps, useSharedValue, withTiming } from "react-native-reanimated";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export type ProfileThemeWipeHandle = {
  capture: () => Promise<string>;
  reveal: (uri: string, screenX: number, screenY: number, changeTheme: () => void, onComplete: () => void) => void;
};

type Props = { children: React.ReactNode };

const ProfileThemeWipe = forwardRef<ProfileThemeWipeHandle, Props>(function ProfileThemeWipe({ children }, ref) {
  const shotRef = useRef<any>(null);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0, pageX: 0, pageY: 0 });
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const radius = useSharedValue(0);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const maxRadius = Math.sqrt(windowWidth * windowWidth + windowHeight * windowHeight) + 100;

  const animatedCircleProps = useAnimatedProps(() => ({ r: radius.value }));
  const hideOverlay = () => setImageUri(null);

  useImperativeHandle(ref, () => ({
    capture: async () => {
      const uri = await shotRef.current?.capture?.();
      if (!uri) throw new Error("Could not capture Profile screen");
      return uri;
    },
    reveal: (uri, screenX, screenY, changeTheme, onComplete) => {
      setOrigin({ x: screenX - size.pageX, y: screenY - size.pageY });
      setImageUri(uri);
      radius.value = 0;
      // Mount the captured old-theme screenshot first. It fully covers the
      // screen before the underlying theme changes, preventing a one-frame flash.
      requestAnimationFrame(() => {
        changeTheme();
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            radius.value = withTiming(
              maxRadius,
              { duration: 1700, easing: Easing.inOut(Easing.cubic) },
              finished => {
                if (finished) {
                  runOnJS(hideOverlay)();
                  runOnJS(onComplete)();
                }
              }
            );
          });
        });
      });
    },
  }), [maxRadius, radius, size.pageX, size.pageY]);

  const updatePosition = () => {
    viewRef.current?.measureInWindow((x, y, width, height) => setSize({ width, height, pageX: x, pageY: y }));
  };
  const viewRef = useRef<React.ElementRef<typeof View>>(null);

  return (
    <View ref={viewRef} collapsable={false} style={styles.container} onLayout={updatePosition}>
      <ViewShot ref={shotRef} style={styles.capture} options={{ format: "png", quality: 1, result: "tmpfile" }}>
        {children}
      </ViewShot>
      {imageUri && size.width > 0 && size.height > 0 && (
        <View pointerEvents="none" style={styles.overlay}>
          <Svg width={size.width} height={size.height}>
            <Defs>
              <Mask id="profileThemeMask" x="0" y="0" width={size.width} height={size.height}>
                <Rect width={size.width} height={size.height} fill="white" />
                <AnimatedCircle cx={origin.x} cy={origin.y} animatedProps={animatedCircleProps} fill="black" />
              </Mask>
            </Defs>
            <SvgImage href={{ uri: imageUri }} x="0" y="0" width={size.width} height={size.height} preserveAspectRatio="none" mask="url(#profileThemeMask)" />
          </Svg>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: { flex: 1 },
  capture: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, zIndex: 9999, elevation: 9999 },
});

export default ProfileThemeWipe;
