import React from "react";
import { View, StyleSheet, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { radius, spacing } from "../../../theme/tokens";
import type { BodyMetric, WorkoutLog } from "../../../types/domain";
import { colors } from "../../../theme/colors";

type DailyBiomarkersReportProps = {
  todayMetric?: BodyMetric;
  /** Newest first. */
  todayWorkouts: WorkoutLog[];
};

export function DailyBiomarkersReport({ todayMetric, todayWorkouts }: DailyBiomarkersReportProps) {
  // The latest ANSWER of the day, not the latest session's possibly blank one.
  const energy = todayWorkouts.find((workout) => workout.checkIn?.energy)?.checkIn?.energy;
  const mood = todayWorkouts.find((workout) => workout.checkIn?.mood)?.checkIn?.mood;
  const { t } = useTranslation();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Ionicons name="body" size={18} color="#60a5fa" />
        <Text style={[styles.sectionTitle, { color: "#60a5fa" }]}>{t("dailyReport.bioMarkers")}</Text>
      </View>
      <View style={styles.metricsGrid}>
        <MetricBox
          label={t("dailyReport.weight")}
          value={todayMetric?.weight ? t("dailyReport.kgValue", { value: todayMetric.weight }) : "--"}
          icon="speedometer-outline"
          color="#60a5fa"
        />
        <MetricBox
          label={t("dailyReport.bodyFat")}
          value={todayMetric?.bodyFat ? `${todayMetric.bodyFat}%` : "--"}
          icon="analytics-outline"
          color="#a855f7"
        />
      </View>
      <View style={[styles.metricsGrid, { marginTop: 12 }]}>
        <MetricBox
          label={t("dailyReport.energy")}
          value={energy ? t("dailyReport.outOfFive", { value: energy }) : "--"}
          icon="flashlight-outline"
          color="#fbbf24"
        />
        <MetricBox
          label={t("dailyReport.mood")}
          value={mood ? t("dailyReport.outOfFive", { value: mood }) : "--"}
          icon="happy-outline"
          color="#f472b6"
        />
      </View>
    </View>
  );
}

function MetricBox({ label, value, icon, color }: { label: string; value: string; icon: any; color: string }) {
  return (
    <View style={styles.metricBox}>
      <View style={[styles.metricIconBg, { backgroundColor: color + "15" }]}>
        <Ionicons name={icon} size={16} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.metricLabel}>{label}</Text>
        <Text style={styles.metricValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md, marginBottom: spacing.xl },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginStart: 4 },
  sectionTitle: { fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  metricsGrid: { flexDirection: 'row', gap: spacing.md },
  metricBox: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: "#222" },
  metricIconBg: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  metricLabel: { color: colors.textMuted, fontSize: 12, fontWeight: "800", letterSpacing: 0.5, marginBottom: 2 },
  metricValue: { color: "#fff", fontSize: 16, fontWeight: "900" },
});
