import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { en } from "./en";
import { am } from "./am";
import type { LanguageCode } from "../types/lottery";

const STORAGE_KEY = "ethiodraw_lang";

function getInitialLanguage(): LanguageCode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "am" || saved === "en") return saved;
  } catch {
    // ignore storage access issues
  }
  return "en";
}

const initialLng = typeof window !== "undefined" ? getInitialLanguage() : "en";

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    am: { translation: am },
  },
  lng: initialLng,
  fallbackLng: "en",
  interpolation: {
    escapeValue: false,
  },
});

if (typeof document !== "undefined") {
  document.documentElement.lang = initialLng;
}

export function setAppLanguage(lang: LanguageCode) {
  i18n.changeLanguage(lang);
  if (typeof document !== "undefined") {
    document.documentElement.lang = lang;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore
  }
}

export default i18n;
