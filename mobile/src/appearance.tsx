import * as SecureStore from "expo-secure-store";
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import { applyTheme, palette } from "./theme";

export type ThemeMode = "system" | "light" | "dark";
type AppearanceContextValue = {
  mode: ThemeMode;
  resolved: "light" | "dark";
  setMode: (mode: ThemeMode) => Promise<void>;
};

const KEY = "ordexa_theme_mode";
const Context = createContext<AppearanceContextValue | null>(null);

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>("system");
  const resolved = mode === "system" ? (system === "dark" ? "dark" : "light") : mode;

  useEffect(() => {
    let active = true;
    SecureStore.getItemAsync(KEY).then((saved) => {
      if (!active) return;
      if (saved === "system" || saved === "light" || saved === "dark") setModeState(saved);
    });
    return () => { active = false; };
  }, []);

  // Apply palette synchronously before consumers render so every screen reads
  // the correct colors on the same render as the selected theme.
  useMemo(() => { applyTheme(resolved); }, [resolved]);

  const setMode = useCallback(async (next: ThemeMode) => {
    setModeState(next);
    await SecureStore.setItemAsync(KEY, next);
  }, []);

  const value = useMemo(() => ({ mode, resolved, setMode }), [mode, resolved, setMode]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useAppearance() {
  const value = useContext(Context);
  if (!value) throw new Error("useAppearance must be used inside AppearanceProvider");
  return value;
}


/** Subscribes a screen/component to appearance changes and returns the live palette. */
export function usePalette() {
  useAppearance();
  return palette;
}
