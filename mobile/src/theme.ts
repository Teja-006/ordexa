import { MD3DarkTheme, MD3LightTheme } from "react-native-paper";

const light = {
  background: "#F7F3EF",
  surface: "#FFFCF8",
  border: "#E8DED7",
  brown: "#17152B",
  text: "#201D2B",
  muted: "#827B8D",
  gold: "#E5A12B",
  red: "#C65B55",
  secondary: "#81749F",
  success: "#66758F",
  warning: "#B77A23",
  dark: "#0B0A18",
  surfaceAlt: "#EEE8E5",
  cream: "#F5EDE7",
};

const dark = {
  background: "#090814",
  surface: "#171527",
  border: "#302B45",
  brown: "#F0B34C",
  text: "#F8F4F0",
  muted: "#AAA3BC",
  gold: "#F2AD38",
  red: "#E17A78",
  secondary: "#A89BC8",
  success: "#A7A0C6",
  warning: "#F0B34C",
  dark: "#05040D",
  surfaceAlt: "#211E35",
  cream: "#2B2740",
};

export type Palette = typeof light;
export const palette: Palette = { ...light };

export const lightTheme = {
  ...MD3LightTheme,
  roundness: 4,
  colors: {
    ...MD3LightTheme.colors,
    primary: light.brown, onPrimary: "#FFFFFF", secondary: light.secondary,
    secondaryContainer: light.surfaceAlt, onSecondaryContainer: light.brown,
    background: light.background, surface: light.surface, surfaceVariant: light.surfaceAlt,
    onSurface: light.text, outline: light.border, error: light.red,
  },
};

export const darkTheme = {
  ...MD3DarkTheme,
  roundness: 4,
  colors: {
    ...MD3DarkTheme.colors,
    primary: dark.gold, onPrimary: dark.dark, secondary: dark.secondary,
    secondaryContainer: dark.surfaceAlt, onSecondaryContainer: dark.text,
    background: dark.background, surface: dark.surface, surfaceVariant: dark.surfaceAlt,
    onSurface: dark.text, outline: dark.border, error: dark.red,
  },
};

export let theme = lightTheme;
export function getPaperTheme(scheme: "light" | "dark") {
  return scheme === "dark" ? darkTheme : lightTheme;
}

export function applyTheme(scheme: "light" | "dark") {
  const values = scheme === "dark" ? dark : light;
  Object.assign(palette, values);
  theme = scheme === "dark" ? darkTheme : lightTheme;
  const base = scheme === "dark" ? MD3DarkTheme : MD3LightTheme;
  Object.assign(theme.colors, base.colors, {
    primary: scheme === "dark" ? palette.gold : palette.brown,
    onPrimary: scheme === "dark" ? palette.dark : "#FFFFFF",
    secondary: palette.secondary,
    secondaryContainer: palette.surfaceAlt,
    onSecondaryContainer: palette.text,
    background: palette.background,
    surface: palette.surface,
    surfaceVariant: palette.surfaceAlt,
    onSurface: palette.text,
    outline: palette.border,
    error: palette.red,
  });
}
