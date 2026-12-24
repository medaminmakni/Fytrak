import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Typography } from "../../../components/Typography";
import { Surface } from "../../../components/Surface";
import { colors } from "../../../theme/colors";
import { iconSize, radius, spacing } from "../../../theme/tokens";
import type { ExerciseReviewRow, SessionReview } from "../sessionReview";

type Props = {
  review: SessionReview;
  /** Shown above the rows, e.g. "Session 1 of 2". */
  sessionLabel?: string;
  /**
   * The source that can be proven for this log.
   *
   * Read from the log's own source metadata. Without it a coach cannot tell a
   * client's extra session from the one they prescribed — both appear on the
   * same day and look identical.
   */
  sourceLabel?: string;
};

/**
 * How the session went, against what was asked.
 *
 * Summary depth, not per-set: a coach deciding the next session needs to see
 * where the plan and the day diverged, and a full set-by-set dump buries that
 * under numbers they already trust the client to have entered.
 *
 * Nothing here is scored. Every line is either a pair of figures or a name, and
 * the one place a judgement would naturally go — a completion percentage — is
 * deliberately absent. "13 of 18 sets" and "Overhead press not done" are things
 * a coach can act on; 72% is a grade that hides which four sets went missing.
 */
export function SessionReviewCard({ review, sessionLabel, sourceLabel }: Props) {
  /*
   * A coach's real question is "how did the third set go", which a summary line
   * cannot answer — `top 10kg` and an average hide the set that went wrong.
   * The row is a destination; the detail pairs asked against performed.
   */
  // With no plan to compare against, nobody can say who chose the exercise.
  const extraNote = review.totalPlannedSets !== null ? " · added by the client" : "";
  const setCount = (count: number) => `${count} set${count === 1 ? "" : "s"}`;
  const [openExercise, setOpenExercise] = useState<ExerciseReviewRow | null>(null);

  if (review.rows.length === 0 && review.notDone.length === 0) return null;

  return (
    <Surface style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.headerCopy}>
          <Typography variant="bodyStrong" numberOfLines={1}>
            {sessionLabel ?? "Session"}
          </Typography>
          {sourceLabel ? (
            <Typography variant="label" color={colors.textSecondary} numberOfLines={1}>
              {sourceLabel}
            </Typography>
          ) : null}
        </View>
      </View>

      {/*
        Session-wide RPE stands ALONE. The design pairs it with "vs 8 asked",
        but prescriptions carry no target RPE, so there is nothing to compare
        against and a delta would have to be invented.
      */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryCell}>
          <Typography variant="label" color={colors.textSecondary}>SETS DONE</Typography>
          <Typography variant="bodyStrong" style={styles.figure}>
            {review.totalPlannedSets !== null
              ? `${review.totalCompletedSets} of ${review.totalPlannedSets}`
              : String(review.totalCompletedSets)}
          </Typography>
        </View>
        <View style={styles.summaryCell}>
          <Typography variant="label" color={colors.textSecondary}>AVG RPE</Typography>
          {review.averageRpe !== null ? (
            <Typography variant="bodyStrong" style={styles.figure}>
              {review.averageRpe}
              <Typography variant="label" color={colors.textTertiary}>
                {` · ${review.ratedSets} rated`}
              </Typography>
            </Typography>
          ) : (
            /* Not rated is not zero. */
            <Typography variant="label" color={colors.textTertiary}>Not rated</Typography>
          )}
        </View>
      </View>

      {review.rows.map((row) => (
        <Pressable
          key={row.name}
          onPress={() => setOpenExercise(row)}
          style={styles.exerciseRow}
          accessibilityRole="button"
          accessibilityLabel={`${row.name}. ${setCount(row.completedSets)} logged. Open set detail.`}
        >
          <View style={styles.grow}>
            <Typography variant="bodyStrong" numberOfLines={1}>{row.name}</Typography>
            {/*
              ONE FACT, NOT A SENTENCE. This packed sets, the ask and the top
              weight onto one line, which wrapped and still answered none of the
              questions a coach opens an exercise to ask. The comparison lives
              in the detail; the row only says whether it is worth opening.
            */}
            <Typography
              variant="label"
              color={row.plannedSets !== null && row.completedSets < row.plannedSets
                ? colors.warning
                : colors.textSecondary}
            >
              {row.plannedSets !== null
                ? `${row.completedSets} of ${row.plannedSets} set${row.plannedSets === 1 ? "" : "s"}`
                : `${setCount(row.completedSets)}${extraNote}`}
            </Typography>
          </View>
          {row.averageRpe !== null ? (
            <Typography variant="bodyStrong" style={styles.figure}>
              RPE {row.averageRpe}
            </Typography>
          ) : null}
          <Ionicons name="chevron-forward" size={iconSize.sm} color={colors.textSecondary} />
        </Pressable>
      ))}

      {/*
        Named, not counted. "One exercise missed" tells a coach nothing;
        "Overhead press" tells them what to ask about.
      */}
      {review.notDone.length > 0 ? (
        <View style={styles.notDoneRow}>
          <Ionicons name="remove-circle-outline" size={iconSize.sm} color={colors.textSecondary} />
          <Typography variant="label" color={colors.textSecondary} style={styles.grow}>
            Not done: {review.notDone.join(", ")}
          </Typography>
        </View>
      ) : null}
      <Modal
        visible={openExercise !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setOpenExercise(null)}
      >
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Typography variant="h2" style={styles.grow} numberOfLines={1}>
                {openExercise?.name}
              </Typography>
              <Pressable accessibilityRole="button" onPress={() => setOpenExercise(null)} accessibilityLabel="Close" hitSlop={8}>
                <Ionicons name="close" size={iconSize.md} color={colors.textSecondary} />
              </Pressable>
            </View>

            {/* What the row no longer carries, stated once where it is read. */}
            <Typography variant="label" color={colors.textSecondary}>
              {[
                openExercise?.plannedSets != null
                  ? `${openExercise.completedSets} of ${openExercise.plannedSets} sets done`
                  : `${setCount(openExercise?.completedSets ?? 0)}${extraNote}`,
                openExercise?.plannedReps ? `asked ${openExercise.plannedReps}` : null,
                openExercise?.topWeight != null ? `top ${openExercise.topWeight}kg` : null,
              ].filter(Boolean).join(" · ")}
            </Typography>

            <View style={styles.setHeaderRow}>
              <Typography variant="label" color={colors.textTertiary} style={styles.colSet}>Set</Typography>
              <Typography variant="label" color={colors.textTertiary} style={styles.col}>Asked</Typography>
              <Typography variant="label" color={colors.textTertiary} style={styles.col}>Did</Typography>
              <Typography variant="label" color={colors.textTertiary} style={styles.colRpe}>RPE</Typography>
            </View>

            <ScrollView style={{ flexGrow: 0 }}>
              {(openExercise?.sets ?? []).map((set) => {
                const ask = set.plannedDurationSec !== null
                  ? `${set.plannedDurationSec}s`
                  : set.plannedReps !== null
                    ? `${set.plannedReps}${set.plannedWeight !== null ? ` × ${set.plannedWeight}kg` : ""}`
                    : "—";
                const did = set.loggedDurationSec !== null
                  ? `${set.loggedDurationSec}s`
                  : set.loggedReps !== null
                    ? `${set.loggedReps}${set.loggedWeight !== null ? ` × ${set.loggedWeight}kg` : ""}`
                    : "—";
                /* Only the values that DIFFER are marked. No score, no verdict. */
                const differs = !set.missed && !set.extra && ask !== did && did !== "—";
                return (
                  <View key={set.setNumber} style={styles.setRow}>
                    <Typography variant="label" color={colors.textSecondary} style={styles.colSet}>
                      {set.setNumber}
                    </Typography>
                    <Typography variant="label" color={colors.textSecondary} style={styles.col}>
                      {ask}
                    </Typography>
                    <Typography
                      variant="bodyStrong"
                      color={set.missed ? colors.textTertiary : differs ? colors.warning : colors.text}
                      style={styles.col}
                    >
                      {set.missed ? "Not done" : did}
                    </Typography>
                    <Typography variant="label" color={colors.textSecondary} style={styles.colRpe}>
                      {set.loggedRpe !== null ? String(set.loggedRpe) : "—"}
                      {set.plannedRpe !== null ? ` / ${set.plannedRpe}` : ""}
                    </Typography>
                  </View>
                );
              })}
              {review.totalPlannedSets !== null && openExercise?.sets.some((set) => set.extra) ? (
                <Typography variant="label" color={colors.textTertiary} style={styles.footnote}>
                  Sets beyond the plan were added by the client.
                </Typography>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </Surface>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  headerRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  headerCopy: { flex: 1, gap: 2 },
  summaryRow: { flexDirection: "row", gap: spacing.sm },
  summaryCell: { flex: 1, gap: 2 },
  figure: { fontVariant: ["tabular-nums"] },
  exerciseRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  grow: { flex: 1 },
  sheetBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    padding: spacing.xl,
    gap: spacing.md,
    maxHeight: "80%",
  },
  sheetHeader: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  setHeaderRow: {
    flexDirection: "row", alignItems: "center", gap: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderSubtle,
    paddingBottom: spacing.xs,
  },
  setRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm },
  colSet: { width: 28, textAlign: "center" },
  col: { flex: 1, textAlign: "center" },
  colRpe: { width: 56, textAlign: "center" },
  footnote: { paddingTop: spacing.sm },
  notDoneRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
});
