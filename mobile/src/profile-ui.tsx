
import { ReactNode } from "react";
import { Pressable, View, ViewStyle } from "react-native";
import { Icon, IconButton, Text } from "react-native-paper";
import { router } from "expo-router";
import { palette } from "./theme";
import { useAppearance } from "./appearance";
import { useSafeAreaInsets } from "react-native-safe-area-context";


export function PageTitle({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  useAppearance();

  const insets = useSafeAreaInsets();

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-start",
        marginTop: Math.max(0, insets.top + 12 - 19),
        marginBottom: 8,
        minHeight: subtitle ? 58 : 42,
      }}
    >
      <IconButton
        icon="arrow-left"
        size={23}
        iconColor={palette.text}
        onPress={() => router.back()}
        style={{
          width: 38,
          height: 38,
          margin: 0,
          marginRight: 8,
        }}
      />

      <View style={{ flex: 1, paddingTop: 1, gap: 3 }}>
        <Text
          style={{
            color: palette.text,
            fontSize: 27,
            lineHeight: 34,
            fontWeight: "900",
            letterSpacing: -0.7,
          }}
        >
          {title}
        </Text>

        {subtitle ? (
          <Text
            style={{
              color: palette.muted,
              fontSize: 14,
              lineHeight: 20,
            }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}


export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  useAppearance();

  return (
    <View style={{ gap: 9 }}>
      <Text
        style={{
          color: palette.secondary,
          fontSize: 12,
          fontWeight: "900",
          letterSpacing: 1,
        }}
      >
        {title.toUpperCase()}
      </Text>

      <View
        style={{
          backgroundColor: palette.surface,
          borderRadius: 17,
          borderWidth: 1,
          borderColor: palette.border,
          overflow: "hidden",
        }}
      >
        {children}
      </View>
    </View>
  );
}


export function SettingRow({
  icon,
  title,
  subtitle,
  onPress,
  right,
  danger = false,
  style,
}: {
  icon: string;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  right?: ReactNode;
  danger?: boolean;
  style?: ViewStyle;
}) {
  useAppearance();

  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: 68,
          paddingHorizontal: 13,
          paddingVertical: 11,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          opacity: pressed ? 0.75 : 1,
        },
        style,
      ]}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          backgroundColor: palette.surfaceAlt,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon
          source={icon}
          size={21}
          color={danger ? palette.red : palette.brown}
        />
      </View>

      <View style={{ flex: 1, gap: 2 }}>
        <Text
          style={{
            color: danger ? palette.red : palette.text,
            fontSize: 15,
            fontWeight: "800",
          }}
        >
          {title}
        </Text>

        {subtitle ? (
          <Text style={{ color: palette.muted, fontSize: 12 }}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {right ??
        (onPress ? (
          <Icon source="chevron-right" size={23} color={palette.muted} />
        ) : null)}
    </Pressable>
  );
}

export function InfoCard({ children }: { children: ReactNode }) {
  useAppearance();

  return (
    <View
      style={{
        backgroundColor: palette.surfaceAlt,
        borderRadius: 15,
        padding: 14,
        borderWidth: 1,
        borderColor: palette.border,
      }}
    >
      {children}
    </View>
  );
}
