import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { setAppLanguage, SUPPORTED_LANGUAGES } from "../../../i18n";
import type { AppLanguage } from "../../../i18n/resources";
import { ToastService } from "../../../components/Toast";
import { colors } from "../../../theme/colors";
import { radius, spacing, touchTarget } from "../../../theme/tokens";

/**
 * Each language is named in itself. Someone who cannot read the current
 * language must still be able to find their own in this list.
 */
const ENDONYMS: Record<AppLanguage, string> = {
  en: "English",
  fr: "Français",
  ar: "العربية",
};

/**
 * In-app language choice.
 *
 * Until this existed the app followed the phone's language only, so French
 * and Arabic could not be tried without changing the whole device.
 */
export function LanguagePicker() {
  const { t, i18n } = useTranslation();
  const current = i18n.language;

  const choose = async (language: AppLanguage) => {
    if (language === current) return;
    const { restartNeeded } = await setAppLanguage(language);
    if (restartNeeded) {
      // Read in the NEW language: changeLanguage has already resolved.
      ToastService.info(i18n.t("languagePicker.restartTitle"), i18n.t("languagePicker.restartMessage"));
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{t("languagePicker.title")}</Text>
      <View style={styles.row} accessibilityRole="radiogroup">
        {SUPPORTED_LANGUAGES.map((language) => {
          const active = language === current;
          return (
            <Pressable
              key={language}
              onPress={() => void choose(language)}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={ENDONYMS[language]}
              style={[styles.option, active && styles.optionActive]}
            >
              {active ? <Ionicons name="checkmark" size={14} color={colors.primaryText} /> : null}
              <Text style={[styles.optionText, active && styles.optionTextActive]}>{ENDONYMS[language]}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
  },
  title: { color: colors.textSecondary, fontSize: 12, fontWeight: "800", letterSpacing: 0.6 },
  row: { flexDirection: "row", gap: spacing.sm },
  option: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    minHeight: touchTarget.min,
    borderRadius: radius.nested,
    backgroundColor: colors.surfaceInset,
  },
  optionActive: { backgroundColor: colors.primary },
  optionText: { color: colors.text, fontSize: 14, fontWeight: "700" },
  optionTextActive: { color: colors.primaryText },
});
