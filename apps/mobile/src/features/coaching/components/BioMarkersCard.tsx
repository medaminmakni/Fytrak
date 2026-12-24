import React from "react";
import { View, StyleSheet } from "react-native";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { Typography } from "../../../components/Typography";
import { colors } from "../../../theme/colors";
import { spacing, radius } from "../../../theme/tokens";

type BioMarkersCardProps = {
  weight?: number;
  bodyFat?: number;
};

export function BioMarkersCard({ weight, bodyFat }: BioMarkersCardProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View style={[styles.iconBox, { backgroundColor: 'rgba(96, 165, 250, 0.1)' }]}>
          <Ionicons name="body" size={14} color={colors.info} />
        </View>
        <Typography variant="label" color={colors.info} style={styles.title}>{t("clientDay.bodyTitle")}</Typography>
      </View>
      <View style={styles.grid}>
        <View style={styles.metricBox}>
          <Typography variant="label" color={colors.textFaint} style={styles.metricLabel}>{t("clientDay.weight")}</Typography>
          <Typography variant="h2" style={styles.metricValue}>
            {weight ? t("clientDay.kg", { value: weight }) : "–"}
          </Typography>
        </View>
        <View style={styles.metricBox}>
          <Typography variant="label" color={colors.textFaint} style={styles.metricLabel}>{t("clientDay.bodyFat")}</Typography>
          <Typography variant="h2" style={styles.metricValue}>
            {bodyFat ? `${bodyFat}%` : "–"}
          </Typography>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginStart: 4 },
  iconBox: { width: 26, height: 26, borderRadius: radius.xs, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 12, fontWeight: '900' },
  grid: { flexDirection: 'row', gap: spacing.md },
  metricBox: { flex: 1, backgroundColor: colors.surfaceMuted, borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.borderStrong, gap: spacing.xxs },
  metricLabel: { fontSize: 12 },
  metricValue: { fontSize: 20 },
});
