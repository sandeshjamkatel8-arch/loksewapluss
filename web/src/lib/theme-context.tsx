"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type ThemeChoice = "light" | "dark" | "system";
export type FontScale = "normal" | "large" | "xlarge";

// Root font-size percentages: every rem-based size in the app
// (Tailwind's text/spacing scale) scales with this.
export const FONT_SCALE_PERCENT: Record<FontScale, number> = { normal: 100, large: 112.5, xlarge: 125 };

type ThemeContextValue = {
  theme: ThemeChoice;
  setTheme: (t: ThemeChoice) => void;
  fontScale: FontScale;
  setFontScale: (f: FontScale) => void;
  // Independent of theme (light/dark) - a warm, serif, wider-line-height
  // treatment for long-text content (passages, study material/PDF
  // viewers), the same idea as an e-reader's "reading mode". Combines
  // with either theme rather than being a third theme choice.
  readingMode: boolean;
  setReadingMode: (v: boolean) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = "loksewaplus:theme";
const FONT_KEY = "loksewaplus:font-scale";
const READING_KEY = "loksewaplus:reading-mode";

function applyFontScale(scale: FontScale) {
  document.documentElement.style.fontSize = scale === "normal" ? "" : `${FONT_SCALE_PERCENT[scale]}%`;
}

function applyTheme(theme: ThemeChoice) {
  const root = document.documentElement;
  if (theme === "system") {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    root.dataset.theme = prefersDark ? "dark" : "light";
  } else {
    root.dataset.theme = theme;
  }
}

function applyReadingMode(on: boolean) {
  document.documentElement.dataset.reading = on ? "true" : "false";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeChoice>("light");
  const [fontScale, setFontScaleState] = useState<FontScale>("normal");
  const [readingMode, setReadingModeState] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY) as ThemeChoice | null;
    const initial = stored ?? "light";
    setThemeState(initial);
    applyTheme(initial);

    const storedScale = window.localStorage.getItem(FONT_KEY) as FontScale | null;
    if (storedScale && storedScale in FONT_SCALE_PERCENT) setFontScaleState(storedScale);

    const storedReading = window.localStorage.getItem(READING_KEY) === "true";
    setReadingModeState(storedReading);
    applyReadingMode(storedReading);

    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if ((window.localStorage.getItem(STORAGE_KEY) as ThemeChoice | null) === "system") {
        applyTheme("system");
      }
    };
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  const setTheme = useCallback((t: ThemeChoice) => {
    setThemeState(t);
    window.localStorage.setItem(STORAGE_KEY, t);
    applyTheme(t);
  }, []);

  const setFontScale = useCallback((f: FontScale) => {
    setFontScaleState(f);
    window.localStorage.setItem(FONT_KEY, f);
    applyFontScale(f);
  }, []);

  const setReadingMode = useCallback((v: boolean) => {
    setReadingModeState(v);
    window.localStorage.setItem(READING_KEY, String(v));
    applyReadingMode(v);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, fontScale, setFontScale, readingMode, setReadingMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within a ThemeProvider");
  return ctx;
}
