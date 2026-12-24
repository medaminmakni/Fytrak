import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { getLocales } from "expo-localization";
import { I18nManager } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { resources, AppLanguage } from "./resources";

export const SUPPORTED_LANGUAGES: AppLanguage[] = ["en", "fr", "ar"];

/** The user's explicit choice from Profile. Absent means "follow the device". */
const LANGUAGE_STORAGE_KEY = "fytrak.language";

const isSupported = (value: unknown): value is AppLanguage =>
  typeof value === "string" && (SUPPORTED_LANGUAGES as string[]).includes(value);

const getDeviceLanguage = (): AppLanguage => {
  const deviceLanguage = getLocales()[0]?.languageCode?.toLowerCase();
  return isSupported(deviceLanguage) ? deviceLanguage : "en";
};

/**
 * Asks the native layer for the direction `language` needs.
 *
 * KNOWN LIMITATION — direction changes need a restart. `forceRTL` only takes
 * effect when the native layer starts again, and there is no production-safe
 * reload without adding expo-updates. So the TEXT switches immediately and the
 * LAYOUT direction follows on the next launch; the language picker says so
 * rather than pretending otherwise. Returns true when a restart is pending.
 */
const applyDirection = (language: AppLanguage): boolean => {
  const shouldUseRTL = language === "ar";
  I18nManager.allowRTL(shouldUseRTL);
  // Always written: `isRTL` is what this launch STARTED with, not what is saved
  // for the next one, so skipping the write when they match can leave a stale value.
  I18nManager.forceRTL(shouldUseRTL);
  return I18nManager.isRTL !== shouldUseRTL;
};

// The direction is NOT applied here. The saved choice is not known yet, and
// applying the device's one laid every second Arabic launch out left-to-right.
const initialLanguage = getDeviceLanguage();

void i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage,
  fallbackLng: "en",
  interpolation: {
    escapeValue: false,
  },
});

/**
 * Applies a language chosen in a previous session.
 *
 * Awaited during App's splash, alongside font loading, so the first screen
 * already renders in the chosen language. Storage failures fall back to the
 * device language — never block startup on a preference.
 */
export const loadStoredLanguage = async (): Promise<void> => {
  try {
    const stored = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
    const language = isSupported(stored) ? stored : initialLanguage;
    applyDirection(language);
    if (language !== i18n.language) await i18n.changeLanguage(language);
  } catch (error) {
    console.warn("[i18n] Could not read the saved language:", error);
  }
};

/**
 * Switches the app language and remembers it.
 *
 * Returns whether the layout direction will only change after a restart
 * (switching to or from Arabic), so the caller can tell the user.
 */
export const setAppLanguage = async (language: AppLanguage): Promise<{ restartNeeded: boolean }> => {
  const restartNeeded = applyDirection(language);
  await i18n.changeLanguage(language);
  try {
    await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch (error) {
    // The switch still applies for this session.
    console.warn("[i18n] Could not save the language:", error);
  }
  return { restartNeeded };
};

export default i18n;
