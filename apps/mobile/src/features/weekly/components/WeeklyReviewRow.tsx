import { I18nManager, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { PressableScale } from "../../../components/PressableScale";
import { Typography } from "../../../components/Typography";
import { colors } from "../../../theme/colors";
import { iconSize, radius, spacing, touchTarget } from "../../../theme/tokens";

/** The way into the weekly page, for the coach and for the client. */
export function WeeklyReviewRow({ subtitle, onPress }: { subtitle: string; onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${t("weekly.title")}. ${subtitle}`}
      style={styles.row}
    >
      <Ionicons name="stats-chart-outline" size={iconSize.md} color={colors.textSecondary} />
      <View style={styles.grow}>
        <Typography variant="bodyStrong">{t("weekly.title")}</Typography>
        <Typography variant="label" color={colors.textSecondary}>{subtitle}</Typography>
      </View>
      <Ionicons name={I18nManager.isRTL ? "chevron-back" : "chevron-forward"} size={iconSize.sm} color={colors.textTertiary} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: touchTarget.large,
    padding: spacing.lg, borderRadius: radius.nested, backgroundColor: colors.surface,
  },
  grow: { flex: 1, gap: 2 },
});
