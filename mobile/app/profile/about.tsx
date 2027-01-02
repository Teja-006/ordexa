import Constants from "expo-constants";
import { router } from "expo-router";
import { ScrollView, View, Pressable } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Text } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppearance } from "../../src/appearance";

const BG = "#F7F5FB";
const PURPLE = "#38264E";
const MUTED = "#777184";
const LAVENDER = "#EEE9F6";
const BORDER = "#E4DFEB";
const GOLD = "#A58B52";

function LinkRow({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  subtitle: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 76,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 10,
        opacity: pressed ? 0.72 : 1,
      })}
    >
      <View
        style={{
          width: 47,
          height: 47,
          borderRadius: 14,
          backgroundColor: LAVENDER,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <MaterialCommunityIcons name={icon} size={24} color={PURPLE} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ color: "#171421", fontSize: 15, fontWeight: "800" }}>
          {title}
        </Text>
        <Text style={{ color: MUTED, fontSize: 12 }}>
          {subtitle}
        </Text>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={23} color={GOLD} />
    </Pressable>
  );
}

function LinkGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
        <Text style={{ color: "#625A6D", fontSize: 13, fontWeight: "800", letterSpacing: 0.6 }}>
          {title.toUpperCase()}
        </Text>
        <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: GOLD }} />
      </View>
      <View
        style={{
          backgroundColor: "#FFFFFF",
          borderRadius: 18,
          borderWidth: 1,
          borderColor: BORDER,
          paddingHorizontal: 15,
          paddingVertical: 3,
          shadowColor: "#332442",
          shadowOpacity: 0.07,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 3 },
          elevation: 2,
        }}
      >
        {children}
      </View>
    </View>
  );
}

export default function AboutScreen() {
  useAppearance();
  const insets = useSafeAreaInsets();
  const version = "2.0.0";

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: BG }}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: 18,
        paddingTop: insets.top + 14,
        paddingBottom: 36,
        gap: 24,
      }}
    >
      {/* Header */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => router.back()}
          style={{ width: 34, height: 42, justifyContent: "center" }}
        >
          <MaterialCommunityIcons name="arrow-left" size={27} color={PURPLE} />
        </Pressable>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: PURPLE, fontSize: 27, fontFamily: "serif", fontWeight: "800" }}>
            About Ordexa
          </Text>
          <Text style={{ color: MUTED, fontSize: 14 }}>
            Sri Vrindavan Manager App
          </Text>
        </View>
        <View style={{ backgroundColor: "#F7F0D7", borderColor: "#E4D7A8", borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 5 }}>
          <Text style={{ color: "#9A8246", fontWeight: "800", fontSize: 11 }}>
            V2.0
          </Text>
        </View>
      </View>

      {/* Brand card */}
      <View
        style={{
          backgroundColor: "#FFFFFF",
          borderWidth: 1,
          borderColor: "#DED5C0",
          borderRadius: 19,
          paddingHorizontal: 17,
          paddingVertical: 27,
          alignItems: "center",
          overflow: "hidden",
          shadowColor: "#332442",
          shadowOpacity: 0.10,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 4 },
          elevation: 3,
        }}
      >
        <View style={{ position: "absolute", top: 8, left: 8, right: 8, bottom: 8, borderWidth: 1, borderColor: "#D8CBA7", borderRadius: 13 }} />
        <MaterialCommunityIcons name="needle" size={25} color={GOLD} />
        <Text style={{ color: PURPLE, fontSize: 43, fontFamily: "serif", fontWeight: "900", marginTop: 5 }}>
          Ordexa
        </Text>
        <Text style={{ color: "#51485C", fontSize: 14, marginTop: 1 }}>
          Sri Vrindavan Manager
        </Text>
        <View style={{ backgroundColor: "#F7F0D7", borderWidth: 1, borderColor: "#DCCB91", borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6, marginTop: 18 }}>
          <Text style={{ color: "#9A8246", fontWeight: "900", fontSize: 12 }}>
            VERSION 2.0.0
          </Text>
        </View>
        <Text style={{ color: "#302A35", textAlign: "center", lineHeight: 21, fontSize: 14, marginTop: 19, paddingHorizontal: 4 }}>
          Manage orders, track stitching workflow, handle deliveries and keep your shop organized.
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 18 }}>
          <View style={{ width: 70, height: 1, backgroundColor: "#D8CBA7" }} />
          <MaterialCommunityIcons name="needle" size={17} color={GOLD} />
          <View style={{ width: 70, height: 1, backgroundColor: "#D8CBA7" }} />
        </View>
      </View>

      <LinkGroup title="Help & Support">
        <LinkRow icon="lifebuoy" title="Support" subtitle="Contact the app administrator for help" />
        <View style={{ height: 1, backgroundColor: BORDER, marginLeft: 60 }} />
        <LinkRow icon="book-open-outline" title="Help Center" subtitle="Guides and troubleshooting" />
      </LinkGroup>

      <LinkGroup title="Legal">
        <LinkRow icon="file-document-outline" title="Terms of Service" subtitle="Terms for using Ordexa" />
        <View style={{ height: 1, backgroundColor: BORDER, marginLeft: 60 }} />
        <LinkRow icon="shield-outline" title="Privacy Policy" subtitle="How account and shop data is handled" />
      </LinkGroup>

      <Text style={{ textAlign: "center", color: MUTED, fontSize: 12, marginTop: -2 }}>
        © {new Date().getFullYear()} Ordexa. All rights reserved.
      </Text>
    </ScrollView>
  );
}
