import { StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Surface } from "../../../components/Surface";
import { Typography } from "../../../components/Typography";
import { colors } from "../../../theme/colors";
import { spacing } from "../../../theme/tokens";
import type { WeightTrend } from "../weightTrend";

/**
 * Two weekly averages and the difference. No colour on the change: losing
 * weight is progress for one client and a problem for the next.
 */
export function WeightTrendCard({ trend }: { trend: WeightTrend }) {
  const { t } = useTranslation();
  const { changeKg } = trend;

  const week = (label: string, average: number | null, count: number) => (
    <View style={styles.week}>
      <Typography variant="label" color={colors.textFaint}>{label}</Typography>
      <Typography variant="h2">{average === null ? "–" : t("weightTrend.kg", { value: average })}</Typography>
      <Typography variant="label" color={colors.textDim}>{t("weightTrend.weighIns", { count })}</Typography>
    </View>
  );

  return (
    <Surface tone="muted" style={styles.card}>
      <Typography variant="h2">{t("weightTrend.title")}</Typography>
      <View style={styles.weeks}>
        {week(t("weightTrend.previous"), trend.previousAverage, trend.previousCount)}
        {week(t("weightTrend.current"), trend.currentAverage, trend.currentCount)}
      </View>
      <Typography variant="label" color={colors.textSecondary}>
        {changeKg === null
          ? t("weightTrend.notEnough")
          : t("weightTrend.change", { value: `${changeKg > 0 ? "+" : ""}${changeKg}` })}
      </Typography>
    </Surface>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  weeks: { flexDirection: "row", gap: spacing.lg },
  week: { flex: 1, gap: spacing.xxs },
});
