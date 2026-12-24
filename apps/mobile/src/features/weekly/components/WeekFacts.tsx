import type { PropsWithChildren } from "react";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Surface } from "../../../components/Surface";
import { Typography } from "../../../components/Typography";
import { useLocaleFormat } from "../../../i18n/useLocaleFormat";
import { colors } from "../../../theme/colors";
import { iconSize, spacing } from "../../../theme/tokens";
import { signedChange } from "../../coaching/weightTrend";
import { WeekDots } from "../../motivation/components/WeekDots";
import type { WeeklyReview } from "../weeklyReview";

type Props = {
  review: WeeklyReview;
  /** Today's targets. Past ones are not kept, so they are named as today's. */
  targets: { calories: number; protein: number } | null;
};

function Section({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <Surface style={styles.card}>
      <Typography variant="h2">{title}</Typography>
      {children}
    </Surface>
  );
}

function Fact({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <View style={styles.fact} accessible accessibilityLabel={[label, value, detail].filter(Boolean).join(", ")}>
      <View style={styles.grow}>
        <Typography variant="body" color={colors.textSecondary}>{label}</Typography>
        {detail ? <Typography variant="label" color={colors.textTertiary}>{detail}</Typography> : null}
      </View>
      <Typography variant="bodyStrong">{value}</Typography>
    </View>
  );
}

const Note = ({ children }: { children: string }) => (
  <Typography variant="label" color={colors.textSecondary}>{children}</Typography>
);

/** The same facts for both people. No colour says whether a number is good. */
export function WeekFacts({ review, targets }: Props) {
  const { t, locale, formatDate } = useLocaleFormat();
  // No thousands separator: Arabic writes 7.650, which also reads as 7.65.
  const show = (value: number) => value.toLocaleString(locale, { useGrouping: false });
  const { food, weight, sleep, energy } = review;
  const finishedDays = review.days.filter((day) => !day.isToday && !day.isFuture).length;

  return (
    <>
      {review.pains.length > 0 ? (
        <Surface style={styles.card}>
          <View style={styles.header}>
            <Ionicons name="alert-circle" size={iconSize.md} color={colors.warning} />
            <Typography variant="h2" style={styles.grow}>{t("weekly.pain")}</Typography>
          </View>
          {review.pains.map((pain, index) => (
            <View key={`${pain.dateKey}-${index}`} style={styles.pain}>
              <Typography variant="body">{pain.note ?? t("weekly.painNoNote")}</Typography>
              <Typography variant="label" color={colors.textSecondary}>{formatDate(pain.dateKey) ?? pain.dateKey}</Typography>
            </View>
          ))}
        </Surface>
      ) : null}

      <Section title={t("weekly.training")}>
        <WeekDots days={review.days} />
        <Fact label={t("weekly.sessions")} value={show(review.sessions)} />
        {review.plannedSessions > 0 ? <Fact label={t("weekly.planned")} value={show(review.plannedSessions)} /> : null}
        {review.minutes > 0 ? <Fact label={t("weekly.minutes")} value={show(review.minutes)} /> : null}
        {review.volumeKg > 0 ? <Fact label={t("weekly.volume")} value={show(review.volumeKg)} /> : null}
      </Section>

      <Section title={t("weekly.food")}>
        {food ? (
          <>
            <Fact label={t("weekly.foodDays")} value={t("weekly.ofDays", { done: food.daysLogged, total: finishedDays })} />
            <Fact
              label={t("weekly.calories")}
              value={t("weekly.kcal", { value: show(food.calories) })}
              detail={targets ? t("weekly.target", { value: t("weekly.kcal", { value: show(targets.calories) }) }) : undefined}
            />
            <Fact
              label={t("weekly.protein")}
              value={t("weekly.grams", { value: show(food.protein) })}
              detail={targets ? t("weekly.target", { value: t("weekly.grams", { value: show(targets.protein) }) }) : undefined}
            />
            <Note>{t("weekly.foodAverage")}</Note>
          </>
        ) : <Note>{t("weekly.foodNone")}</Note>}
        {review.todayFoodLeftOut ? <Note>{t("weekly.foodToday")}</Note> : null}
      </Section>

      <Section title={t("weekly.weight")}>
        {weight && weight.currentAverage !== null ? (
          <>
            <Fact
              label={t("weekly.weightAverage")}
              value={t("weekly.kg", { value: show(weight.currentAverage) })}
              detail={t("weightTrend.weighIns", { count: weight.currentCount })}
            />
            {weight.previousAverage !== null ? (
              <Fact
                label={t("weekly.weightBefore")}
                value={t("weekly.kg", { value: show(weight.previousAverage) })}
                detail={t("weightTrend.weighIns", { count: weight.previousCount })}
              />
            ) : null}
            {weight.changeKg !== null ? (
              <Fact
                label={t("weekly.weightChange")}
                value={t("weekly.kg", { value: signedChange(weight.changeKg, show(weight.changeKg)) })}
              />
            ) : <Note>{t("weekly.weightFew")}</Note>}
          </>
        ) : <Note>{t("weekly.weightNone")}</Note>}
      </Section>

      <Section title={t("weekly.felt")}>
        {sleep ? (
          <Fact label={t("weekly.sleep")} value={t("weekly.hours", { value: show(sleep.hours) })} detail={t("weekly.answers", { count: sleep.answers })} />
        ) : null}
        {energy ? (
          <Fact label={t("weekly.energy")} value={t("weekly.outOfFive", { value: show(energy.rating) })} detail={t("weekly.answers", { count: energy.answers })} />
        ) : null}
        {!sleep && !energy ? <Note>{t("weekly.feltNone")}</Note> : null}
      </Section>
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  fact: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  pain: { gap: spacing.xxs },
  grow: { flex: 1 },
});
