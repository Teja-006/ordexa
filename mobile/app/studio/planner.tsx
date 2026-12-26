import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ScrollView, View, Pressable } from "react-native";
import { Text } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { palette } from "../../src/theme";
import { Card } from "../../src/ui";
import { useAppearance } from "../../src/appearance";

export default function StudioPlanner() {
  useAppearance();
  const insets = useSafeAreaInsets();
  return <ScrollView style={{ flex: 1, backgroundColor: palette.background }} contentContainerStyle={{ padding: 18, paddingTop: insets.top + 12, paddingBottom: 40, gap: 15 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Pressable onPress={() => router.back()}><MaterialCommunityIcons name="arrow-left" size={25} color={palette.text} /></Pressable>
      <Text style={{ fontSize: 23, fontWeight: "900", color: palette.text }}>Content Planner</Text>
    </View>
    <Card style={{ gap: 8 }}>
      <Text style={{ fontSize: 17, fontWeight: "900", color: palette.text }}>Plan your next collection</Text>
      <Text style={{ color: palette.muted, lineHeight: 20 }}>Keep product launches, wedding wear showcases and seasonal promotions organised in one place.</Text>
      <View style={{ backgroundColor: palette.surfaceAlt, padding: 14, borderRadius: 14, flexDirection: "row", alignItems: "center", gap: 10 }}>
        <MaterialCommunityIcons name="calendar-clock-outline" size={23} color={palette.brown} />
        <Text style={{ color: palette.brown, fontWeight: "700", flex: 1 }}>Scheduling will be enabled after Instagram publishing is connected.</Text>
      </View>
    </Card>
    {["Wedding collection showcase", "New sherwani designs", "Behind the scenes: tailoring", "Customer delivery highlights"].map((item, i) => <Card key={item} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: palette.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
        <MaterialCommunityIcons name={i % 2 ? "image-outline" : "calendar-star"} size={21} color={palette.brown} />
      </View>
      <View style={{ flex: 1 }}><Text style={{ color: palette.text, fontWeight: "800" }}>{item}</Text><Text style={{ color: palette.muted, fontSize: 12 }}>Suggested content idea</Text></View>
    </Card>)}
  </ScrollView>;
}
