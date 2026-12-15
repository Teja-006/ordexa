import { MD3LightTheme } from "react-native-paper";

export const palette = {
  background: "#F6EFE4", surface: "#FFFBF5", border: "#E8DCC8", brown: "#6B3A1E",
  text: "#2B1D14", muted: "#8A7A68", gold: "#B8893A", red: "#B3261E",
};

export const theme = {
  ...MD3LightTheme,
  roundness: 3,
  colors: {
    ...MD3LightTheme.colors,
    primary: palette.brown, onPrimary: "#FFFFFF", secondary: palette.gold,
    secondaryContainer: "#EBD9BF", onSecondaryContainer: palette.brown,
    background: palette.background, surface: palette.surface, surfaceVariant: "#F1E7D6",
    onSurface: palette.text, outline: palette.border, error: palette.red,
  },
};
