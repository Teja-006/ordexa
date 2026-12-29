
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, View, Pressable } from "react-native";
import { Text } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "../../src/auth";
import { palette } from "../../src/theme";
import { Card } from "../../src/ui";
import { useAppearance } from "../../src/appearance";
import { useRequest } from "../../src/request";

function StudioAction({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        {
          flex: 1,
          minHeight: 132,
          padding: 16,
          borderRadius: 22,
          backgroundColor: palette.surface,
          borderWidth: 1,
          borderColor: palette.border,
          justifyContent: "space-between",
          opacity: pressed ? 0.88 : 1,
        },
      ]}
    >
      <View
        style={{
          width: 43,
          height: 43,
          borderRadius: 14,
          backgroundColor: palette.surfaceAlt,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <MaterialCommunityIcons
          name={icon}
          size={23}
          color={palette.brown}
        />
      </View>

      <View style={{ gap: 3 }}>
        <Text style={{ fontSize: 15, fontWeight: "900", color: palette.text }}>
          {title}
        </Text>
        <Text style={{ fontSize: 12, color: palette.muted }}>
          {subtitle}
        </Text>
      </View>
    </Pressable>
  );
}

export default function Studio() {
  useAppearance();

  const insets = useSafeAreaInsets();
  const { role } = useAuth();
  const request = useRequest();
  const [instagram, setInstagram] = useState<{connected:boolean; username:string|null; message:string}>({
    connected: false, username: null, message: "Checking Instagram connection…"
  });
  useFocusEffect(useCallback(() => {
    let active = true;
    request<typeof instagram>("/studio/instagram/status")
      .then(value => { if (active) setInstagram(value); })
      .catch(() => { if (active) setInstagram({connected:false, username:null, message:"Could not check Instagram connection."}); });
    return () => { active = false; };
  }, [request]));

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.background }}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: 19,
        paddingTop: insets.top + 15,
        paddingBottom: 112,
        gap: 17,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <View style={{ gap: 4 }}>
          <Text
            style={{
              fontSize: 27,
              fontWeight: "900",
              color: palette.text,
              letterSpacing: -0.6,
            }}
          >
            Ordexa Studio
          </Text>

          <Text style={{ color: palette.muted, fontSize: 14 }}>
            Create, plan and publish for Sri Vrindavan.
          </Text>
        </View>

        <MaterialCommunityIcons
          name="instagram"
          size={31}
          color="#8A3F62"
        />
      </View>

      <View
        style={{
          height: 174,
          borderRadius: 25,
          overflow: "hidden",
          backgroundColor: "#E8D9C5",
          padding: 19,
          justifyContent: "space-between",
        }}
      >
        <View style={{ gap: 5 }}>
          <Text
            style={{
              color: palette.brown,
              fontSize: 12,
              fontWeight: "800",
              letterSpacing: 1.5,
            }}
          >
            SRI VRINDAVAN · ETHNIC WEAR
          </Text>

          <Text
            style={{
              color: palette.brown,
              fontSize: 25,
              fontWeight: "900",
              maxWidth: 230,
            }}
          >
            Made to be remembered.
          </Text>

          <Text style={{ color: "#725A47", fontSize: 13 }}>
            Showcase your craft, one post at a time.
          </Text>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
          <MaterialCommunityIcons
            name="auto-fix"
            color={palette.brown}
            size={18}
          />
          <Text
            style={{
              color: palette.brown,
              fontWeight: "800",
              fontSize: 12,
            }}
          >
            Your brand's creative space
          </Text>
        </View>

        <MaterialCommunityIcons
          name="hanger"
          size={115}
          color="#B69A79"
          style={{
            position: "absolute",
            right: 5,
            bottom: 0,
            opacity: 0.55,
          }}
        />
      </View>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <StudioAction
          icon="image-plus"
          title="Create Post"
          subtitle="Upload & design"
          onPress={() =>
            router.push({
              pathname: "/studio/create",
              params: { type: "post" },
            })
          }
        />

        <StudioAction
          icon="cellphone"
          title="Create Story"
          subtitle="Quick promotion"
          onPress={() =>
            router.push({
              pathname: "/studio/create",
              params: { type: "story" },
            })
          }
        />
      </View>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <StudioAction
          icon="calendar-month-outline"
          title="Planner"
          subtitle="Schedule approved posts"
          onPress={() => router.push("/studio/planner")}
        />
        <StudioAction
          icon="history"
          title="Post History"
          subtitle="View published posts"
          onPress={() => router.push("/studio/history")}
        />
      </View>

      {role === "owner" && (
        <Card
          onPress={() => router.push("/studio/approvals")}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            padding: 16,
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              backgroundColor: palette.surfaceAlt,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MaterialCommunityIcons
              name="clipboard-check-outline"
              size={23}
              color={palette.brown}
            />
          </View>

          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: palette.text, fontWeight: "900" }}>
              Pending Approvals
            </Text>

            <Text style={{ color: palette.muted, fontSize: 12 }}>
              Review and approve Instagram content.
            </Text>
          </View>

          <MaterialCommunityIcons
            name="chevron-right"
            size={22}
            color={palette.muted}
          />
        </Card>
      )}

      <Card style={{ gap: 9, padding: 17 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 9,
          }}
        >
          <MaterialCommunityIcons
            name="instagram"
            size={22}
            color="#8A3F62"
          />

          <Text
            style={{
              color: palette.text,
              fontWeight: "900",
              fontSize: 16,
              flex: 1,
            }}
          >
            Instagram connection
          </Text>

          <View
            style={{
              backgroundColor: "#F3E7D9",
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 20,
            }}
          >
            <Text
              style={{
                color: palette.warning,
                fontWeight: "800",
                fontSize: 11,
              }}
            >
              {instagram.connected ? "Connected" : "Not connected"}
            </Text>
          </View>
        </View>

        <Text
          style={{
            color: palette.muted,
            fontSize: 13,
            lineHeight: 19,
          }}
        >
          {instagram.message}. Posts are reviewed and approved before publishing.
        </Text>

        <Text
          style={{
            color: palette.brown,
            fontWeight: "800",
            fontSize: 13,
          }}
        >
          Account: {instagram.username ? `@${instagram.username}` : "Sri Vrindavan Instagram"}
        </Text>
      </Card>


    </ScrollView>
  );
}
