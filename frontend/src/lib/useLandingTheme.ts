import { useCallback, useEffect, useState } from "react";

export type LandingTheme = "dark" | "light";

const STORAGE_KEY = "koko-theme";
const EVENT_NAME = "koko-theme-change";

function readStoredTheme(): LandingTheme {
  try {
    return localStorage.getItem(STORAGE_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function useLandingTheme() {
  const [theme, setTheme] = useState<LandingTheme>(readStoredTheme);

  useEffect(() => {
    const sync = () => setTheme(readStoredTheme());
    window.addEventListener(EVENT_NAME, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT_NAME, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const toggleTheme = useCallback(() => {
    const next: LandingTheme = readStoredTheme() === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    setTheme(next);
    window.dispatchEvent(new Event(EVENT_NAME));
  }, []);

  return { theme, toggleTheme };
}
