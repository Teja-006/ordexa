import { useCallback, useRef, useState } from "react";
import { tabBarScrollHandler } from "../../src/tabBarMotion";
import { router, useFocusEffect } from "expo-router";
import {
  View,
  Animated,
  Pressable,
  type ScrollViewInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useAuth } from "../../src/auth";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";
import ProfileThemeWipe, { ProfileThemeWipeHandle } from "../../src/ProfileThemeWipe";

const PURPLE = "#65448C";
const PURPLE_DARK = "#493461";
const CARD = "#FFFEFC";

type ProfileCardProps = {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
  isDark: boolean;
};

function ProfileCard({
  icon,
  title,
  subtitle,
  onPress,
  isDark,
}: ProfileCardProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 112,
        backgroundColor: palette.surface,
        borderRadius: 19,
        borderWidth: 1,
        borderColor: palette.border,
        padding: 12,
        justifyContent: "space-between",
        opacity: pressed ? 0.86 : 1,
        elevation: 2,
        shadowColor: PURPLE,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: isDark ? 0.02 : 0.07,
        shadowRadius: 7,
      })}
    >
      <View
        style={{
          width: 39,
          height: 39,
          borderRadius: 12,
          backgroundColor: palette.surfaceAlt,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <MaterialCommunityIcons
          name={icon}
          size={22}
          color={PURPLE}
        />
      </View>

      <View style={{ gap: 3, marginTop: 10 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 3,
          }}
        >
          <Text
            numberOfLines={1}
            style={{
              flex: 1,
              color: palette.text,
              fontWeight: "800",
              fontSize: 13,
            }}
          >
            {title}
          </Text>

          <MaterialCommunityIcons
            name="chevron-right"
            size={18}
            color={palette.muted}
          />
        </View>

        <Text
          numberOfLines={2}
          style={{
            color: palette.muted,
            fontSize: 10.5,
            lineHeight: 15,
          }}
        >
          {subtitle}
        </Text>
      </View>
    </Pressable>
  );
}

function ProfileSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ gap: 11 }}>
      <Text
        style={{
          color: PURPLE_DARK,
          fontSize: 17,
          fontWeight: "800",
          letterSpacing: 0.1,
        }}
      >
        {title}
      </Text>

      <View
        style={{
          flexDirection: "row",
          gap: 10,
        }}
      >
        {children}
      </View>
    </View>
  );
}

export default function Profile() {
  const { resolved, setMode } = useAppearance();

  const insets = useSafeAreaInsets();
  const { displayName, username, role, signOut } = useAuth();

  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const wipeRef = useRef<ProfileThemeWipeHandle>(null);
  const themeButtonRef = useRef<React.ElementRef<typeof View>>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const isDark = resolved === "dark";

  useFocusEffect(
    useCallback(() => {
      const frame = requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({
          y: 0,
          animated: false,
        });
      });

      return () => cancelAnimationFrame(frame);
    }, [])
  );

  const name = displayName || "Ordexa User";
  const handle = username ? `@${username}` : "@user";
  const isOwner = role === "owner";

  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  const toggleTheme = async () => {
    if (isTransitioning) return;
    setIsTransitioning(true);

    try {
      const screenshot = await wipeRef.current?.capture();
      if (!screenshot) throw new Error("Unable to capture Profile screen");

      themeButtonRef.current?.measureInWindow((x, y, width, height) => {
        const nextMode = isDark ? "light" : "dark";
        wipeRef.current?.reveal(
          screenshot,
          x + width / 2,
          y + height / 2,
          () => { void setMode(nextMode); },
          () => setIsTransitioning(false)
        );
      });
    } catch (error) {
      console.warn("Profile theme transition failed:", error);
      await setMode(isDark ? "light" : "dark");
      setIsTransitioning(false);
    }
  };

  return (
    <ProfileThemeWipe ref={wipeRef}>
      <Animated.ScrollView
      ref={scrollRef}
      onScroll={tabBarScrollHandler}
      scrollEventThrottle={16}
      style={{
        flex: 1,
        backgroundColor: palette.background,
      }}
      contentContainerStyle={{
        paddingHorizontal: 18,
        paddingTop: insets.top + 10,
        paddingBottom: 115,
        gap: 20,
      }}
      showsVerticalScrollIndicator={false}
    >
      {/* Top navigation */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Pressable
          onPress={() => router.back()}
          style={{
            width: 43,
            height: 43,
            borderRadius: 15,
            backgroundColor: palette.surface,
            borderWidth: 1,
            borderColor: palette.border,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={23}
            color={PURPLE_DARK}
          />
        </Pressable>

        <View style={{ flexDirection: "row", gap: 9 }}>
          {/* Notifications */}
          <Pressable
            onPress={() => router.push("/profile/notifications")}
            style={{
              width: 42,
              height: 42,
              borderRadius: 15,
              backgroundColor: palette.surface,
              borderWidth: 1,
              borderColor: palette.border,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MaterialCommunityIcons
              name="bell-outline"
              size={21}
              color={PURPLE}
            />
          </Pressable>

          {/* Direct light / dark toggle */}
          <View ref={themeButtonRef} collapsable={false}>
          <Pressable
            onPress={toggleTheme}
            disabled={isTransitioning}
            style={{
              width: 42,
              height: 42,
              borderRadius: 15,
              backgroundColor: palette.surface,
              borderWidth: 1,
              borderColor: palette.border,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MaterialCommunityIcons
              name={
                isDark
                  ? "white-balance-sunny"
                  : "moon-waning-crescent"
              }
              size={21}
              color={PURPLE}
            />
          </Pressable>
          </View>
        </View>
      </View>

      {/* Profile hero */}
      <View
        style={{
          backgroundColor: isDark ? "#33263F" : "#E9DDF5",
          borderRadius: 27,
          padding: 19,
          minHeight: 190,
          overflow: "hidden",
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
        }}
      >
        <View
          style={{
            position: "absolute",
            width: 180,
            height: 180,
            borderRadius: 100,
            backgroundColor: isDark ? "#49365A" : "#F3EAFB",
            right: -65,
            top: -75,
          }}
        />

        <View
          style={{
            flex: 1,
            justifyContent: "center",
            gap: 8,
            zIndex: 1,
          }}
        >
          <Text
            style={{
              fontSize: 27,
              lineHeight: 33,
              fontWeight: "900",
              color: isDark ? "#F5ECFF" : "#302044",
            }}
          >
            {name}
          </Text>

          <Text
            style={{
              color: isDark ? "#C2B0D2" : "#81738F",
              fontSize: 15,
              fontWeight: "600",
            }}
          >
            {handle}
          </Text>

          <View
            style={{
              alignSelf: "flex-start",
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              backgroundColor: "#F9EFCF",
              borderRadius: 20,
              borderWidth: 1,
              borderColor: "#E6CE8C",
              paddingHorizontal: 12,
              paddingVertical: 7,
              marginTop: 5,
            }}
          >
            <MaterialCommunityIcons
              name={isOwner ? "crown" : "account"}
              size={17}
              color="#987222"
            />

            <Text
              style={{
                color: "#795B1B",
                fontWeight: "800",
                fontSize: 12,
              }}
            >
              {role.toUpperCase()}
            </Text>
          </View>
        </View>

        {/* Profile avatar */}
        <View
          style={{
            width: 112,
            height: 124,
            borderRadius: 24,
            backgroundColor: CARD,
            borderWidth: 4,
            borderColor: "#FFFFFF",
            alignItems: "center",
            justifyContent: "center",
            elevation: 5,
            shadowColor: PURPLE,
            shadowOpacity: 0.15,
            shadowRadius: 8,
          }}
        >
          <Text
            style={{
              fontSize: 34,
              fontWeight: "800",
              color: PURPLE,
            }}
          >
            {initials}
          </Text>

          <View
            style={{
              position: "absolute",
              bottom: -8,
              right: -8,
              width: 34,
              height: 34,
              borderRadius: 17,
              backgroundColor: "#7444AA",
              borderWidth: 2,
              borderColor: "#FFFFFF",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MaterialCommunityIcons
              name="pencil"
              size={16}
              color="#FFFFFF"
            />
          </View>
        </View>
      </View>

      {/* Administration status */}
      <View
        style={{
          minHeight: 58,
          backgroundColor: palette.surface,
          borderRadius: 17,
          borderWidth: 1,
          borderColor: palette.border,
          paddingHorizontal: 14,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          elevation: 2,
          shadowColor: PURPLE,
          shadowOpacity: isDark ? 0.02 : 0.06,
          shadowRadius: 5,
        }}
      >
        <View
          style={{
            width: 37,
            height: 37,
            borderRadius: 12,
            backgroundColor: palette.surfaceAlt,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <MaterialCommunityIcons
            name="store-cog-outline"
            size={21}
            color={PURPLE}
          />
        </View>

        <View style={{ flex: 1, gap: 2 }}>
          <Text
            style={{
              fontWeight: "800",
              fontSize: 13,
              color: palette.text,
            }}
          >
            Ordexa Administration
          </Text>

          <Text
            style={{
              color: "#39835A",
              fontSize: 11,
              fontWeight: "700",
            }}
          >
            Active account
          </Text>
        </View>

        <View
          style={{
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: "#45B879",
          }}
        />
      </View>

      {/* Account settings */}
      <ProfileSection title="Account Settings">
        <ProfileCard
          icon="account-outline"
          title="Personal Details"
          subtitle="Name, username & email"
          onPress={() => router.push("/profile/personal")}
          isDark={isDark}
        />

        <ProfileCard
          icon="lock-outline"
          title="Security"
          subtitle="Password & access"
          onPress={() => router.push("/profile/security")}
          isDark={isDark}
        />
      </ProfileSection>

      {/* Application information */}
      <ProfileSection title="Application Info">
        <ProfileCard
          icon="information-outline"
          title="About Ordexa"
          subtitle="Version & support"
          onPress={() => router.push("/profile/about")}
          isDark={isDark}
        />

        <ProfileCard
          icon="shield-check-outline"
          title="Privacy & Security"
          subtitle="Account & data protection"
          onPress={() => router.push("/profile/privacy")}
          isDark={isDark}
        />
      </ProfileSection>

      {/* Sign out */}
      <Button
        mode="outlined"
        textColor="#B44E5B"
        icon="logout"
        style={{
          borderColor: "#EACBD4",
          borderRadius: 17,
          backgroundColor: isDark ? "#3A2630" : "#FBEAF0",
          borderWidth: 1,
          marginTop: 3,
        }}
        contentStyle={{
          height: 53,
        }}
        labelStyle={{
          fontSize: 15,
          fontWeight: "800",
        }}
        onPress={signOut}
      >
        Sign out
      </Button>
      </Animated.ScrollView>
    </ProfileThemeWipe>
  );
}