import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ReactNode } from "react";
import { Animated, Pressable, ScrollView, StyleProp, View, ViewStyle } from "react-native";
import { useEffect, useRef } from "react";
import { Text } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { palette } from "./theme";

export const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN")}`;
export const label = (status: string) => status.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());

const TONES: [string, string, string][] = [
  ["CUTTING", "#F8E8C9", "#98651D"], ["ORDER_PLACED", "#F8E8C9", "#98651D"], ["MAGGAM", "#EAE4F4", "#71608F"],
  ["STITCHING", "#E9E5F2", "#655A87"], ["READY", "#F8E8C9", "#98651D"], ["OUT_FOR", "#E3E8F2", "#4F5E83"],
  ["DELIVERED", "#EAE6DF", "#62584D"], ["CANCELLED", "#F4E0DA", palette.red],
];

export function StatusPill({ status }: { status: string }) {
  const [, bg, fg] = TONES.find(([key]) => status.startsWith(key)) ?? ["", "#EAE6DF", "#62584D"];
  return <View style={{ backgroundColor: bg, borderRadius: 20, paddingHorizontal: 11, paddingVertical: 5, alignSelf: "flex-start" }}>
    <Text style={{ color: fg, fontSize: 12, fontWeight: "700" }}>{label(status.replace(/_(PENDING|IN_PROGRESS|COMPLETED)$/, ""))}</Text>
  </View>;
}

export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "#EBDCC7", borderWidth: 1, borderColor: "#DDC8AC", alignItems: "center", justifyContent: "center" }}>
    <Text style={{ color: palette.brown, fontWeight: "800", fontSize: size / 3 }}>{initials}</Text>
  </View>;
}

export function Card({ children, onPress, style }: { children: ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  return <Pressable disabled={!onPress} onPress={onPress} android_ripple={onPress ? { color: "#EDE1D2" } : undefined}
    style={[{ backgroundColor: palette.surface, borderRadius: 20, borderWidth: 1, borderColor: palette.border, padding: 15, shadowColor: "#4B291B", shadowOpacity: 0.045, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 1 }, style]}>
    {children}
  </Pressable>;
}

export function Tile({ title, value, tint, color = palette.text }: { title: string; value: string | number; tint?: string; color?: string }) {
  return <View style={{ flex: 1, backgroundColor: tint ?? palette.surface, borderRadius: 18, borderWidth: 1, borderColor: palette.border, padding: 14 }}>
    <Text style={{ color: palette.muted, fontSize: 13, fontWeight: "500" }}>{title}</Text>
    <Text style={{ color, fontSize: 25, fontWeight: "800", marginTop: 3 }}>{value}</Text>
  </View>;
}

export function Header({ title, right }: { title: string; right?: ReactNode }) {
  return <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 2 }}>
    <Text variant="headlineSmall" style={{ color: palette.text, fontWeight: "800", letterSpacing: -0.5 }}>{title}</Text>{right}
  </View>;
}

export function Page({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return <ScrollView style={{ flex: 1, backgroundColor: palette.background }} keyboardShouldPersistTaps="handled"
    contentContainerStyle={{ paddingHorizontal: 17, paddingTop: insets.top + 12, paddingBottom: 36, gap: 14 }}>
    <Header title={title} right={right} />{children}
  </ScrollView>;
}

export function ListPage({ title, children }: { title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return <View style={{ flex: 1, backgroundColor: palette.background, paddingTop: insets.top + 12, paddingHorizontal: 17, gap: 12 }}>
    <Header title={title} />{children}
  </View>;
}

export function Fab({ onPress }: { onPress: () => void }) {
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Add new"
    style={{ position: "absolute", right: 20, bottom: 104, width: 58, height: 58, borderRadius: 29, backgroundColor: palette.brown, alignItems: "center", justifyContent: "center", elevation: 5, shadowColor: "#2A1810", shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } }}>
    <MaterialCommunityIcons name="plus" size={30} color="#fff" />
  </Pressable>;
}

export function Chevron() { return <MaterialCommunityIcons name="chevron-right" size={23} color={palette.muted} />; }

export function SkeletonBlock({ width = "100%", height = 14, radius = 9, style }: { width?: number | string; height?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const opacity = useRef(new Animated.Value(0.48)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 0.9, duration: 650, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0.48, duration: 650, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View style={[{ width, height, borderRadius: radius, backgroundColor: palette.surfaceAlt, opacity }, style]} />;
}

export function DashboardSkeleton() {
  return <View style={{ gap: 17 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <SkeletonBlock width={48} height={48} radius={24} />
      <View style={{ flex: 1, gap: 7 }}><SkeletonBlock width="58%" height={17} /><SkeletonBlock width="42%" height={11} /></View>
      <SkeletonBlock width={34} height={34} radius={17} />
    </View>
    <View style={{ gap: 8 }}><SkeletonBlock width="66%" height={25} /><SkeletonBlock width="80%" height={13} /></View>
    <SkeletonBlock height={48} radius={15} />
    <View style={{ flexDirection: "row", gap: 8 }}>{[1,2,3,4].map(x => <View key={x} style={{ flex: 1, gap: 8, backgroundColor: palette.surface, padding: 12, borderRadius: 16 }}><SkeletonBlock width={30} height={30} radius={9} /><SkeletonBlock width="85%" height={10} /></View>)}</View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>{[1,2,3,4].map(x => <View key={x} style={{ width: "48%", flexGrow: 1, padding: 15, gap: 10, borderRadius: 18, backgroundColor: palette.surface }}><SkeletonBlock width="65%" height={11} /><SkeletonBlock width="42%" height={28} /></View>)}</View>
    <View style={{ backgroundColor: palette.surface, borderRadius: 20, padding: 18, gap: 12 }}><SkeletonBlock width="55%" height={16} /><SkeletonBlock width="38%" height={30} /><SkeletonBlock width="75%" height={12} /></View>
  </View>;
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return <View style={{ gap: 11 }}>
    {Array.from({ length: rows }).map((_, index) => <View key={index} style={{ backgroundColor: palette.surface, borderRadius: 18, borderWidth: 1, borderColor: palette.border, padding: 14, gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 11 }}>
        <SkeletonBlock width={48} height={54} radius={12} />
        <View style={{ flex: 1, gap: 7 }}><SkeletonBlock width="62%" height={14} /><SkeletonBlock width="44%" height={11} /><SkeletonBlock width="30%" height={10} /></View>
        <SkeletonBlock width={70} height={24} radius={14} />
      </View>
      <SkeletonBlock width="100%" height={1} radius={1} />
      <SkeletonBlock width="75%" height={11} />
    </View>)}
  </View>;
}
