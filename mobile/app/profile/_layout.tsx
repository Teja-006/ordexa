
import { Stack } from "expo-router";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";

export default function ProfileSettingsLayout() {
  useAppearance();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: {
          backgroundColor: palette.background,
        },
        animation: "slide_from_right",
      }}
    />
  );
}
