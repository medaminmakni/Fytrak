import React from "react";
import { Image, View, StyleSheet } from "react-native";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { Typography } from "../../../components/Typography";
import { colors } from "../../../theme/colors";
import { spacing, radius } from "../../../theme/tokens";
import { NutritionRing } from "../../../components/NutritionRing";
import { MacroItem } from "../../../components/MacroItem";
import type { Meal, MacroTargets } from "../../../types/domain";

type NutritionIntelligenceCardProps = {
  meals: Meal[];
  targets: MacroTargets;
  totals: { calories: number; protein: number; carbs: number; fats: number };
  /** False when the trainee has no macro plan yet — never show invented targets. */
  hasTargets?: boolean;
};

export function NutritionIntelligenceCard({ meals, targets, totals, hasTargets = true }: NutritionIntelligenceCardProps) {
  const { t } = useTranslation();
  /*
   * Every meal, with its photo. The list stopped at three, showed no photos,
   * and vanished entirely for a client without macro targets — so the thing a
   * nutrition coach most needs to look at was the thing left out.
   */
  const mealList = meals.length > 0 ? (
    <View style={styles.mealList}>
      {meals.map((meal) => (
        <View key={meal.id} style={styles.mealItem}>
          {meal.imageUrl ? (
            <Image
              source={{ uri: meal.imageUrl }}
              style={styles.mealPhoto}
              accessibilityLabel={t("coachNutrition.photoA11y", { name: meal.name })}
            />
          ) : null}
          <View style={styles.mealText}>
            <Typography variant="h2" style={styles.mealName} numberOfLines={2}>{meal.name}</Typography>
            {meal.time ? <Typography variant="label" color={colors.textFaint}>{meal.time}</Typography> : null}
          </View>
          <Typography variant="label" color={colors.primary} style={styles.mealCals}>{t("weekly.kcal", { value: meal.calories })}</Typography>
        </View>
      ))}
    </View>
  ) : null;

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View style={[styles.iconBox, { backgroundColor: 'rgba(255, 204, 0, 0.1)' }]}>
          <Ionicons name="stats-chart" size={14} color={colors.primary} />
        </View>
        <Typography variant="label" color={colors.primary} style={styles.title}>{t("clientDay.nutrition")}</Typography>
      </View>
      {!hasTargets ? (
        <View style={styles.card}>
          <Typography variant="bodySmall" color={colors.textMuted}>
            {t("coachNutrition.noTargets")}
          </Typography>
          <Typography variant="label" color={colors.textFaint} style={{ marginTop: spacing.sm }}>
            {t("coachNutrition.logged", totals)}
          </Typography>
          {mealList}
        </View>
      ) : (
      <View style={styles.card}>
        <View style={styles.ringContainer}>
          <NutritionRing current={totals.calories} target={targets.calories} />
          <View style={styles.ringSideStats}>
            <View style={styles.macrosRow}>
              <MacroItem label={t("nutrition.protein")} current={totals.protein} target={targets.protein} color={colors.success} icon="flash" />
              <MacroItem label={t("nutrition.carbs")} current={totals.carbs} target={targets.carbs} color={colors.primary} icon="restaurant" />
              <MacroItem label={t("nutrition.fats")} current={totals.fats} target={targets.fats} color={colors.danger} icon="water" />
            </View>
          </View>
        </View>
        {mealList}
      </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginStart: 4 },
  iconBox: { width: 26, height: 26, borderRadius: radius.xs, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 12, fontWeight: '900' },
  card: { backgroundColor: colors.surfaceMuted, borderRadius: radius["2xl"], padding: spacing.xl, borderWidth: 1, borderColor: colors.borderStrong },
  ringContainer: { alignItems: 'center', gap: spacing.lg },
  ringSideStats: { alignSelf: 'stretch' },
  macrosRow: { flexDirection: 'row', gap: spacing.md },
  mealList: { marginTop: spacing.lg, borderTopWidth: 1, borderTopColor: colors.borderSubtle, paddingTop: spacing.lg, gap: spacing.md },
  mealItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  mealPhoto: { width: 72, height: 72, borderRadius: radius.md, backgroundColor: colors.bgDark },
  mealText: { flex: 1, gap: spacing.xxs },
  mealName: { fontSize: 13 },
  mealCals: { fontSize: 12 },
});
