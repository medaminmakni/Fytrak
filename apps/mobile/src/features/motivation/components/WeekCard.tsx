import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import * as Haptics from "expo-haptics";
import { PressableScale } from "../../../components/PressableScale";
import { Surface } from "../../../components/Surface";
import { ToastService } from "../../../components/Toast";
import { Typography } from "../../../components/Typography";
import { useLocaleFormat } from "../../../i18n/useLocaleFormat";
import { colors } from "../../../theme/colors";
import { radius, spacing, touchTarget } from "../../../theme/tokens";
import { WEEKLY_GOAL_OPTIONS, type WeekProgress } from "../weekProgress";
import { WeekDots } from "./WeekDots";

type Props = { week: WeekProgress; onChooseGoal: (goal: number) => Promise<void> };

/** The person's own week, against the goal they picked themselves. */
export function WeekCard({ week, onChooseGoal }: Props) {
  const { t, tCount } = useLocaleFormat();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const isChoosing = isEditing || week.goal === null;

  const choose = async (goal: number) => {
    if (isSaving) return;
    void Haptics.selectionAsync();
    setIsSaving(true);
    try {
      await onChooseGoal(goal);
      setIsEditing(false);
    } catch (error) {
      console.error("[WeekCard] Goal not saved:", error);
      ToastService.error(t("motivation.goalFailedTitle"), t("motivation.tryAgain"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Surface style={styles.card}>
      <View style={styles.header}>
        <Typography variant="h2" style={styles.grow}>{t("motivation.weekTitle")}</Typography>
        {week.goal !== null ? (
          <Pressable
            onPress={() => setIsEditing((value) => !value)}
            accessibilityRole="button"
            accessibilityHint={t("motivation.changeGoal")}
            hitSlop={12}
          >
            <Typography variant="bodyStrong" color={week.goalReached ? colors.success : colors.text}>
              {t("motivation.daysOfGoal", { done: week.trainedDays, goal: week.goal })}
            </Typography>
          </Pressable>
        ) : null}
      </View>

      <WeekDots days={week.days} />

      {isChoosing ? (
        <View style={styles.choose}>
          <Typography variant="body" color={colors.textSecondary}>{t("motivation.askGoal")}</Typography>
          <View style={styles.options}>
            {WEEKLY_GOAL_OPTIONS.map((option) => {
              const selected = option === week.goal;
              return (
                <PressableScale
                  key={option}
                  onPress={() => void choose(option)}
                  disabled={isSaving}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: isSaving }}
                  accessibilityLabel={t("motivation.goalOptionA11y", { count: option })}
                  style={[styles.option, selected && styles.optionSelected]}
                >
                  <Typography variant="bodyStrong" color={selected ? colors.primary : colors.text}>{option}</Typography>
                </PressableScale>
              );
            })}
          </View>
        </View>
      ) : week.weeksInARow >= 2 ? (
        <Typography variant="label" color={colors.textSecondary}>
          {tCount("motivation.weeksInARow", week.weeksInARow)}
        </Typography>
      ) : null}
    </Surface>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.lg },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  grow: { flex: 1 },
  choose: { gap: spacing.md },
  options: { flexDirection: "row", gap: spacing.sm },
  option: {
    flex: 1, minHeight: touchTarget.min, borderRadius: radius.nested,
    backgroundColor: colors.surfaceInset, alignItems: "center", justifyContent: "center",
  },
  optionSelected: { backgroundColor: colors.primaryMuted },
});
