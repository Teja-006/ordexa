import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, View, Pressable } from "react-native";
import { Text } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "../../src/auth";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";
import { useRequest } from "../../src/request";

type InstagramStatus = {
  connected: boolean;
  username: string | null;
  message: string;
};

type StudioDraft = {
  id: string;
  status: string;
  scheduled_at?: string | null;
};

const LAVENDER = "#EEE9F6";
const LAVENDER_DEEP = "#E5DDF0";
const PURPLE = "#66527F";
const GOLD = "#A58B52";
const WHITE = "#FFFFFF";
const BORDER = "#E8E3ED";

function ActionCard({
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
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 122,
        padding: 14,
        borderRadius: 17,
        backgroundColor: WHITE,
        borderWidth: 1,
        borderColor: BORDER,
        justifyContent: "space-between",
        opacity: pressed ? 0.82 : 1,
        shadowColor: "#332442",
        shadowOpacity: 0.07,
        shadowRadius: 5,
        shadowOffset: { width: 0, height: 2 },
        elevation: 2,
      })}
    >
      <View
        style={{
          width: 41,
          height: 41,
          borderRadius: 21,
          backgroundColor: LAVENDER,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <MaterialCommunityIcons name={icon} size={22} color={PURPLE} />
      </View>

      <View style={{ gap: 3 }}>
        <Text style={{ color: palette.text, fontSize: 15, fontWeight: "800" }}>
          {title}
        </Text>
        <Text style={{ color: palette.muted, fontSize: 12 }}>
          {subtitle}
        </Text>
      </View>
    </Pressable>
  );
}

function WideAction({
  icon,
  title,
  subtitle,
  right,
  onPress,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  subtitle: string;
  right?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 70,
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderRadius: 16,
        backgroundColor: WHITE,
        borderWidth: 1,
        borderColor: BORDER,
        flexDirection: "row",
        alignItems: "center",
        gap: 11,
        opacity: pressed ? 0.82 : 1,
        shadowColor: "#332442",
        shadowOpacity: 0.06,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 2 },
        elevation: 1,
      })}
    >
      <View
        style={{
          width: 42,
          height: 42,
          borderRadius: 21,
          backgroundColor: LAVENDER,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <MaterialCommunityIcons name={icon} size={22} color={PURPLE} />
      </View>

      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: palette.text, fontWeight: "800", fontSize: 14 }}>
          {title}
        </Text>
        <Text style={{ color: palette.muted, fontSize: 12 }}>
          {subtitle}
        </Text>
      </View>

      {right ? (
        <View
          style={{
            backgroundColor: LAVENDER,
            paddingHorizontal: 9,
            paddingVertical: 5,
            borderRadius: 20,
          }}
        >
          <Text style={{ color: PURPLE, fontSize: 10, fontWeight: "800" }}>
            {right}
          </Text>
        </View>
      ) : (
        <MaterialCommunityIcons
          name="chevron-right"
          size={22}
          color="#A99DB6"
        />
      )}
    </Pressable>
  );
}

export default function Studio() {
  useAppearance();

  const insets = useSafeAreaInsets();
  const { role } = useAuth();
  const request = useRequest();

  const [instagram, setInstagram] = useState<InstagramStatus>({
    connected: false,
    username: null,
    message: "Checking Instagram connection…",
  });
  const [draftCount, setDraftCount] = useState(0);
  const [scheduledCount, setScheduledCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      request<InstagramStatus>("/studio/instagram/status")
        .then((value) => {
          if (active) setInstagram(value);
        })
        .catch(() => {
          if (active) {
            setInstagram({
              connected: false,
              username: null,
              message: "Could not check Instagram connection.",
            });
          }
        });

      request<{ items: StudioDraft[] }>("/studio/drafts")
        .then((value) => {
          if (!active) return;
          const items = value.items || [];
          setDraftCount(items.filter((item) => item.status === "DRAFT").length);
          setScheduledCount(
            items.filter(
              (item) =>
                item.status === "APPROVED" &&
                Boolean(item.scheduled_at)
            ).length
          );
        })
        .catch(() => {
          if (active) {
            setDraftCount(0);
            setScheduledCount(0);
          }
        });

      return () => {
        active = false;
      };
    }, [request])
  );

  const openCreate = (type: "post" | "story" | "caption") => {
    router.push({
      pathname: "/studio/create",
      params: { type },
    });
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.background }}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: 18,
        paddingTop: insets.top + 13,
        paddingBottom: 115,
        gap: 15,
      }}
    >
      {/* Header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <View style={{ flex: 1, gap: 3 }}>
          <Text
            style={{
              fontSize: 27,
              fontWeight: "900",
              color: palette.text,
              letterSpacing: -0.7,
            }}
          >
            Ordexa Studio
          </Text>
          <Text style={{ color: palette.muted, fontSize: 13 }}>
            Create, plan and publish for Sri Vrindavan.
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Instagram Studio"
          onPress={() => router.push("/studio/history")}
          style={{
            width: 43,
            height: 43,
            borderRadius: 22,
            backgroundColor: LAVENDER,
            borderWidth: 1,
            borderColor: "#DCD2E8",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <MaterialCommunityIcons name="instagram" size={25} color="#8A527C" />
        </Pressable>
      </View>

      {/* Brand hero */}
      <View
        style={{
          minHeight: 171,
          borderRadius: 19,
          overflow: "hidden",
          backgroundColor: LAVENDER,
          borderWidth: 1,
          borderColor: "#D9CDE6",
          paddingHorizontal: 16,
          paddingVertical: 15,
          justifyContent: "space-between",
          shadowColor: "#332442",
          shadowOpacity: 0.08,
          shadowRadius: 5,
          shadowOffset: { width: 0, height: 2 },
          elevation: 2,
        }}
      >
        <View style={{ gap: 4, zIndex: 1 }}>
          <Text
            style={{
              color: GOLD,
              fontSize: 11,
              fontWeight: "900",
              letterSpacing: 1.1,
            }}
          >
            SRI VRINDAVAN · ETHNIC WEAR
          </Text>
          <Text
            style={{
              color: "#392B4D",
              fontFamily: "serif",
              fontSize: 27,
              lineHeight: 29,
              fontWeight: "800",
              maxWidth: 245,
            }}
          >
            Made to be{"\n"}remembered.
          </Text>
          <Text style={{ color: "#62566D", fontSize: 12 }}>
            Showcase your craft, one post at a time.
          </Text>
        </View>

        <View
          style={{
            alignSelf: "flex-start",
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            backgroundColor: "#F8F5FB",
            paddingHorizontal: 9,
            paddingVertical: 5,
            borderRadius: 14,
            marginTop: 8,
          }}
        >
          <MaterialCommunityIcons name="auto-fix" size={14} color={PURPLE} />
          <Text style={{ color: "#57466B", fontSize: 10, fontWeight: "800" }}>
            Your brand's creative space
          </Text>
        </View>

        <MaterialCommunityIcons
          name="hanger"
          size={112}
          color="#9A88AD"
          style={{
            position: "absolute",
            right: 8,
            bottom: 8,
            opacity: 0.55,
          }}
        />
        <MaterialCommunityIcons
          name="flower-outline"
          size={76}
          color="#B5A5C4"
          style={{
            position: "absolute",
            right: 7,
            top: 2,
            opacity: 0.28,
          }}
        />
      </View>

      {/* Main actions */}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <ActionCard
          icon="image-plus-outline"
          title="Create Post"
          subtitle="Upload & design"
          onPress={() => openCreate("post")}
        />
        <ActionCard
          icon="cellphone"
          title="Create Story"
          subtitle="Quick promotion"
          onPress={() => openCreate("story")}
        />
      </View>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <ActionCard
          icon="auto-fix"
          title="AI Caption"
          subtitle="Write caption & tags"
          onPress={() => openCreate("caption")}
        />
        <ActionCard
          icon="calendar-month-outline"
          title="Planner"
          subtitle="Plan your content"
          onPress={() => router.push("/studio/planner")}
        />
      </View>

      {/* Pending approvals */}
      {role === "owner" ? (
        <WideAction
          icon="clipboard-check-outline"
          title="Pending Approvals"
          subtitle="Review and approve Instagram content."
          onPress={() => router.push("/studio/approvals")}
        />
      ) : null}

      {/* Instagram connection */}
      <View
        style={{
          backgroundColor: WHITE,
          borderRadius: 17,
          borderWidth: 1,
          borderColor: BORDER,
          padding: 15,
          gap: 10,
          shadowColor: "#332442",
          shadowOpacity: 0.06,
          shadowRadius: 4,
          shadowOffset: { width: 0, height: 2 },
          elevation: 1,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
          }}
        >
          <MaterialCommunityIcons name="instagram" size={22} color="#8A527C" />
          <Text
            style={{
              flex: 1,
              color: palette.text,
              fontWeight: "900",
              fontSize: 15,
            }}
          >
            Instagram connection
          </Text>
          <View
            style={{
              backgroundColor: instagram.connected ? "#E8F2E9" : LAVENDER,
              paddingHorizontal: 9,
              paddingVertical: 5,
              borderRadius: 18,
            }}
          >
            <Text
              style={{
                color: instagram.connected ? "#477A51" : "#77618D",
                fontWeight: "800",
                fontSize: 10,
              }}
            >
              {instagram.connected ? "Connected" : "Setup required"}
            </Text>
          </View>
        </View>

        <Text style={{ color: palette.text, fontSize: 12, lineHeight: 18 }}>
          {instagram.connected
            ? "Your Instagram account is connected. Posts will be previewed and approved before publishing."
            : "Connect the Sri Vrindavan professional Instagram account to enable publishing. Posts will always be previewed and approved before going live."}
        </Text>

        <View
          style={{
            alignSelf: "flex-start",
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            backgroundColor: LAVENDER,
            borderRadius: 15,
            paddingHorizontal: 9,
            paddingVertical: 6,
          }}
        >
          <MaterialCommunityIcons name="link-variant" size={13} color={PURPLE} />
          <Text style={{ color: "#5F4D75", fontSize: 11, fontWeight: "800" }}>
            Account: {instagram.username ? `@${instagram.username}` : "@srivrindavan.fabric"}
          </Text>
        </View>
      </View>

      {/* Drafts and schedule */}
      <WideAction
        icon="file-clock-outline"
        title="Drafts & schedule"
        subtitle="Your saved content will appear here."
        right={`${draftCount} Draft${draftCount === 1 ? "" : "s"}`}
        onPress={() => router.push("/studio/planner")}
      />

      {scheduledCount > 0 ? (
        <Text style={{ color: palette.muted, fontSize: 11, marginTop: -9, marginLeft: 4 }}>
          {scheduledCount} post{scheduledCount === 1 ? "" : "s"} scheduled
        </Text>
      ) : null}
    </ScrollView>
  );
}
