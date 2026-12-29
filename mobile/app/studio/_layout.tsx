import { Stack } from "expo-router";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";

/** Nested navigator for the Studio home, post/story creator, and planner. */
export default function StudioLayout() {
  useAppearance();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.background },
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="create" />
      <Stack.Screen name="planner" />
      <Stack.Screen name="history" />
      <Stack.Screen name="approvals" />
    </Stack>
  );
}
