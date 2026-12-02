import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getAppStorageItem, setAppStorageItem } from "@/lib/app-storage";

export type ThemeMode = "light" | "dark";

export type ThemeColors = {
  background: string;
  surface: string;
  surfaceMuted: string;
  text: string;
  muted: string;
  placeholder: string;
  border: string;
  primary: string;
  primaryStrong: string;
  onPrimary: string;
  accent: string;
  danger: string;
  success: string;
};

const palettes: Record<ThemeMode, ThemeColors> = {
  light: {
    background: "#f2f5f2",
    surface: "#ffffff",
    surfaceMuted: "#eaf0ec",
    text: "#172521",
    muted: "#64716a",
    placeholder: "#89958e",
    border: "#d9e2dc",
    primary: "#176b55",
    primaryStrong: "#105340",
    onPrimary: "#ffffff",
    accent: "#d8e66d",
    danger: "#bd4c3a",
    success: "#176b55",
  },
  dark: {
    background: "#101815",
    surface: "#17221d",
    surfaceMuted: "#213128",
    text: "#edf3ef",
    muted: "#a6b1aa",
    placeholder: "#87958c",
    border: "#32453a",
    primary: "#8ad7b4",
    primaryStrong: "#176b55",
    onPrimary: "#ffffff",
    accent: "#d8e66d",
    danger: "#bd4c3a",
    success: "#8ad7b4",
  },
};

type ThemeContextValue = {
  mode: ThemeMode;
  colors: ThemeColors;
  setMode: (mode: ThemeMode) => Promise<void>;
  toggleMode: () => Promise<void>;
};

const THEME_KEY = "projectflow.mobile.theme";
const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: PropsWithChildren) {
  const [mode, setModeState] = useState<ThemeMode>("light");

  useEffect(() => {
    let active = true;
    void getAppStorageItem(THEME_KEY).then((savedMode) => {
      if (active && (savedMode === "light" || savedMode === "dark")) setModeState(savedMode);
    }).catch((reason: unknown) => {
      console.error("Unable to restore the saved appearance preference.", reason);
    });
    return () => { active = false; };
  }, []);

  const setMode = useCallback(async (nextMode: ThemeMode) => {
    await setAppStorageItem(THEME_KEY, nextMode);
    setModeState(nextMode);
  }, []);
  const toggleMode = useCallback(async () => {
    await setMode(mode === "dark" ? "light" : "dark");
  }, [mode, setMode]);
  const value = useMemo(
    () => ({ mode, colors: palettes[mode], setMode, toggleMode }),
    [mode, setMode, toggleMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider.");
  return context;
}
