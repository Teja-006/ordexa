import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ReactNode } from "react";
import { Pressable, ScrollView, StyleProp, View, ViewStyle } from "react-native";
import { Text } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { palette } from "./theme";

export const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN")}`;
export const label = (status: string) => status.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());

const TONES: [string, string, string][] = [
  ["CUTTING", "#FCEBD0", "#B26A12"], ["ORDER_PLACED", "#FCEBD0", "#B26A12"], ["MAGGAM", "#EFE3F5", "#7A4C94"],
  ["STITCHING", "#DDEFD9", "#3E7A33"], ["READY", "#D3ECDD", "#2F7A4B"], ["OUT_FOR", "#DCE8F5", "#2F5F9A"],
  ["DELIVERED", "#E6E3DE", "#5A5148"], ["CANCELLED", "#F8D9D6", palette.red],
];

export function StatusPill({ status }: { status: string }) {
  const [, bg, fg] = TONES.find(([key]) => status.startsWith(key)) ?? ["", "#E6E3DE", "#5A5148"];
  return (
    <View style={{ backgroundColor: bg, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3, alignSelf: "flex-start" }}>
      <Text style={{ color: fg, fontSize: 12, fontWeight: "600" }}>{label(status.replace(/_(PENDING|IN_PROGRESS|COMPLETED)$/, ""))}</Text>
    </View>
  );
}

export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "#EBD9BF", alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: palette.brown, fontWeight: "700", fontSize: size / 3 }}>{initials}</Text>
    </View>
  );
}

export function Card({ children, onPress, style }: { children: ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable disabled={!onPress} onPress={onPress}
      style={[{ backgroundColor: palette.surface, borderRadius: 16, borderWidth: 1, borderColor: palette.border, padding: 14 }, style]}>
      {children}
    </Pressable>
  );
}

export function Tile({ title, value, tint, color = palette.text }: { title: string; value: string | number; tint?: string; color?: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: tint ?? palette.surface, borderRadius: 14, borderWidth: 1, borderColor: palette.border, padding: 12 }}>
      <Text style={{ color: palette.muted, fontSize: 12 }}>{title}</Text>
      <Text style={{ color, fontSize: 22, fontWeight: "700", marginTop: 2 }}>{value}</Text>
    </View>
  );
}

export function Header({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
      <Text variant="headlineSmall" style={{ color: palette.text, fontWeight: "700" }}>{title}</Text>
      {right}
    </View>
  );
}

export function Page({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ backgroundColor: palette.background }} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 16, paddingTop: insets.top + 12, paddingBottom: 32, gap: 12 }}>
      <Header title={title} right={right} />
      {children}
    </ScrollView>
  );
}

export function ListPage({ title, children }: { title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: palette.background, paddingTop: insets.top + 12, paddingHorizontal: 16, gap: 10 }}>
      <Header title={title} />
      {children}
    </View>
  );
}

export function Fab({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityLabel="Add"
      style={{ position: "absolute", right: 20, bottom: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: palette.brown, alignItems: "center", justifyContent: "center", elevation: 4 }}>
      <MaterialCommunityIcons name="plus" size={28} color="#fff" />
    </Pressable>
  );
}

export function Chevron() {
  return <MaterialCommunityIcons name="chevron-right" size={22} color={palette.muted} />;
}
