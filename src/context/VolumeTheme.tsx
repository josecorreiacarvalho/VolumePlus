import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import AsyncStorage from "@react-native-async-storage/async-storage";

export type ThemeMode = "claro" | "escuro";

const STORAGE_KEY = "@volumeplus_tema";

const light = {
  background: "#F0F5FA",
  card: "#FFFFFF",
  text: "#163454",
  secondary: "#64748B",
  muted: "#8493A8",
  primary: "#1767DC",
  cyan: "#00A9D6",
  selected: "#E5F0FF",
  border: "#E3EAF2",
  track: "#DEE7F1",
  success: "#16A34A",
};

const dark: typeof light = {
  background: "#243447",
  card: "#304358",
  text: "#F1F5F9",
  secondary: "#C2D1E2",
  muted: "#A5B7CC",
  primary: "#75B5FF",
  cyan: "#4CDAED",
  selected: "#3A526D",
  border: "#43586E",
  track: "#4C6076",
  success: "#4ADE80",
};

type ThemeContextType = {
  mode: ThemeMode;
  colors: typeof light;
  isDark: boolean;
  ready: boolean;
  setMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextType>({
  mode: "claro",
  colors: light,
  isDark: false,
  ready: false,
  setMode: () => {},
});

export function VolumeThemeProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [mode, setThemeMode] = useState<ThemeMode>("claro");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved === "claro" || saved === "escuro") {
          setThemeMode(saved);
        }
      })
      .catch(console.warn)
      .finally(() => setReady(true));
  }, []);

  function setMode(value: ThemeMode) {
    setThemeMode(value);

    AsyncStorage.setItem(STORAGE_KEY, value)
      .catch(console.warn);
  }

  return (
    <ThemeContext.Provider
      value={{
        mode,
        colors: mode === "escuro" ? dark : light,
        isDark: mode === "escuro",
        ready,
        setMode,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useVolumeTheme() {
  return useContext(ThemeContext);
}