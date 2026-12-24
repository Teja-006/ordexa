import { MD3LightTheme } from "react-native-paper";

export const palette = {
  background: "#F7F1E8", surface: "#FFFDF8", border: "#E8DED1", brown: "#4B291B", text: "#28231F",
  muted: "#81776D", gold: "#B58A5A", red: "#B5503C", secondary: "#815238", success: "#527A55",
  warning: "#A9782D", dark: "#2A1810", surfaceAlt: "#F1E7D9", cream: "#F4E8D8",
};

export const theme = {
  ...MD3LightTheme,
  roundness: 3,
  colors: {
    ...MD3LightTheme.colors,
    primary: palette.brown, onPrimary: "#FFFFFF", secondary: palette.secondary,
    secondaryContainer: "#EBDCC8", onSecondaryContainer: palette.brown,
    background: palette.background, surface: palette.surface, surfaceVariant: palette.surfaceAlt,
    onSurface: palette.text, outline: palette.border, error: palette.red,
  },
};
