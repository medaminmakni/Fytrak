import type { ReactNode } from "react";
import React from "react";
import { I18nManager, View, Text, Pressable, TextInput, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { colors } from "../theme/colors";
import { typography } from "../theme/tokens";
import { ToastService } from "./Toast";
import type { ActiveWorkoutExerciseDraft } from "../features/workouts/activeWorkoutDraft";
import type { WorkoutSetType, WorkoutSet } from "../types/domain";
import { WorkoutSetRow } from "./WorkoutSetRow";
import { formatRest } from "../features/shared/restValue";
import { exerciseLabel } from "../features/workouts/exerciseNames";

type ExerciseLog = ActiveWorkoutExerciseDraft;

interface WorkoutExerciseCardProps {
  ex: ExerciseLog;
  exIdx: number;
  previousSummary?: string;
  previousSets?: WorkoutSet[];
  hasVideoUrl?: boolean;
  onSearchExercise: () => void;
  onOpenDetails: () => void;
  onRemove: () => void;
  onUpdateType: (type: WorkoutSetType) => void;
  onUpdateSet: (sIdx: number, field: keyof WorkoutSet, value: any) => void;
  onToggleSet: (sIdx: number) => void;
  onDuplicateSet: () => void;
  onApplyPrevious?: (sets: WorkoutSet[]) => void;
  /**
   * `log` is a trainee recording a session; `prescribe` is a coach authoring
   * one. Prescribing drops what a plan has no notion of — last session's
   * values, RPE, and completion — and keeps everything else identical, so both
   * flows share one card instead of drifting apart.
   *
   * Defaults to `log`; every existing caller is unaffected.
   */
  mode?: "log" | "prescribe";
  /** Which set types the segment offers. Logging's three unless told otherwise. */
  setTypes?: WorkoutSetType[];
  /** Rendered under the type segment. The program editor puts rest and notes here. */
  headerExtra?: ReactNode;
}

export function WorkoutExerciseCard({
  ex,
  exIdx,
  previousSummary,
  previousSets,
  hasVideoUrl,
  onSearchExercise,
  onOpenDetails,
  onRemove,
  onUpdateType,
  onUpdateSet,
  onToggleSet,
  onDuplicateSet,
  onApplyPrevious,
  mode = "log",
  setTypes,
  headerExtra,
}: WorkoutExerciseCardProps) {
  const { t } = useTranslation();
  const prescribing = mode === "prescribe";
  const name = exerciseLabel(ex.name);
  const prescribedRest = prescribing ? null : formatRest(ex.restTimeSec);
  const types = setTypes ?? (["WEIGHT_REPS", "TIME", "BODYWEIGHT"] as WorkoutSetType[]);
  /*
   * REPS_ONLY is no longer offered — it required the same single field as
   * BODYWEIGHT. Older exercises still carry it, and they render identically,
   * so it highlights BODYWEIGHT rather than leaving the segment blank.
   */
  const selectedType = ex.type === "REPS_ONLY" ? "BODYWEIGHT" : ex.type;
  return (
    <View style={styles.exerciseCard}>
      <View style={styles.exerciseHeader}>
        <View style={styles.exerciseNameRow}>
          {/*
            An UNCHOSEN exercise is the one thing on this card that must be
            acted on, and it was the quietest thing on it — dim grey text with
            no border, no icon and no background, sitting where a heading
            normally just labels the card. It now looks like the button it is,
            and drops back to a plain heading once a name exists.
          */}
          <Pressable
            style={[styles.exerciseNameInput, !ex.name && styles.exerciseNameEmpty]}
            onPress={onSearchExercise}
            accessibilityRole="button"
            accessibilityLabel={ex.name ? t("exerciseCard.changeA11y", { name }) : t("exerciseCard.choose")}
          >
            {ex.name ? (
              <Text style={[styles.exerciseNameText, { color: colors.primary }]} numberOfLines={2}>
                {name}
              </Text>
            ) : (
              <>
                <Ionicons name="search" size={16} color={colors.primary} />
                {/*
                  Body size and ONE line. At heading size this wrapped to three
                  lines inside a box already sharing its row with two icons.
                */}
                <Text style={styles.exerciseNamePrompt} numberOfLines={1}>
                  {t("exerciseCard.choose")}
                </Text>
              </>
            )}
          </Pressable>
          <View style={styles.exerciseActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("exerciseCard.detailsA11y", { name: name || t("exerciseCard.exercise") })}
              hitSlop={8}
              style={styles.infoIconBtn}
              onPress={() => {
                if (ex.name) onOpenDetails();
                else ToastService.info(t("workout.toast.notFoundTitle"), t("workout.toast.noInstructions"));
              }}
            >
              <Ionicons name={hasVideoUrl ? "videocam" : "information-circle-outline"} size={22} color={colors.primary} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("exerciseCard.removeA11y", { name: name || t("exerciseCard.exercise") })}
              hitSlop={8}
              style={styles.removeExerciseBtn}
              onPress={onRemove}
            >
              <Ionicons name="close-circle-outline" size={26} color={colors.danger} />
            </Pressable>
          </View>
        </View>
        <View style={styles.typeSelectorRow}>
          {types.map((setType) => (
            <Pressable accessibilityRole="button" accessibilityState={{ selected: selectedType === setType }}
              key={setType}
              style={[styles.typePill, selectedType === setType && styles.typePillActive]}
              onPress={() => onUpdateType(setType)}
            >
              <Text style={[styles.typePillText, selectedType === setType && styles.typePillTextActive]}>
                {t(`exerciseCard.type.${setType}`)}
              </Text>
            </Pressable>
          ))}
        </View>
        {headerExtra}
      </View>

      {!prescribing && (ex.instructions || prescribedRest) ? (
        <View style={styles.coachNote}>
          {ex.instructions ? (
            <>
              <Text style={styles.coachNoteLabel}>{t("exerciseCard.coachNote")}</Text>
              <Text style={styles.coachNoteText}>{ex.instructions}</Text>
            </>
          ) : null}
          {prescribedRest ? (
            <Text style={styles.coachNoteRest}>{t("exerciseCard.restFor", { value: prescribedRest })}</Text>
          ) : null}
        </View>
      ) : null}

      {!prescribing && previousSets && previousSets.length > 0 && previousSummary ? (
        <Pressable accessibilityRole="button" style={styles.previousValuesCard} onPress={() => onApplyPrevious?.(previousSets)}>
          <View style={styles.previousValuesIcon}>
            <Ionicons name="time-outline" size={16} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.previousValuesLabel}>{t("exerciseCard.lastSession")}</Text>
            <Text style={styles.previousValuesText} numberOfLines={1}>
              {previousSummary}
            </Text>
          </View>
          <View style={styles.previousValuesAction}>
            <Text style={styles.previousValuesActionText}>{t("exerciseCard.use")}</Text>
          </View>
        </Pressable>
      ) : null}

      <View style={styles.tableHeader}>
        <Text style={[styles.columnLabel, styles.columnLabelStart, { flex: 0.65 }]}>{t("exerciseCard.colSet")}</Text>
        {ex.type === "TIME" ? (
          <Text style={styles.columnLabel}>{t("exerciseCard.colSeconds")}</Text>
        ) : ex.type === "BODYWEIGHT" || ex.type === "REPS_ONLY" ? (
          <Text style={styles.columnLabel}>{t("exerciseCard.colReps")}</Text>
        ) : (
          <>
            <Text style={styles.columnLabel}>{t("exerciseCard.colKg")}</Text>
            <Text style={styles.columnLabel}>{t("exerciseCard.colReps")}</Text>
          </>
        )}
        {/*
          RPE. The field has existed on `WorkoutSet` since the type was written
          and nothing ever wrote it — it is what later tells a coach the load
          was wrong, and without it a session review can only compare weights.
        */}
        <Text style={styles.columnLabel}>{t("exerciseCard.colRpe")}</Text>
        {prescribing ? null : <Text style={{ flex: 0.5 }} />}
      </View>

      {/*
        The active set is the first incomplete one. Every row looked identical
        before, so after a rest the trainee had to re-find their place.
      */}
      {ex.sets.map((set, sIdx) => (
        <WorkoutSetRow
          key={sIdx}
          set={set}
          sIdx={sIdx}
          type={ex.type!}
          mode={mode}
          isActive={sIdx === ex.sets.findIndex((candidate) => !candidate.isCompleted)}
          onUpdateSet={(field, value) => onUpdateSet(sIdx, field, value)}
          onToggleSet={() => onToggleSet(sIdx)}
        />
      ))}

      <Pressable accessibilityRole="button" style={styles.addSetBtn} onPress={onDuplicateSet}>
        <Ionicons name="copy-outline" size={18} color={colors.primary} />
        <Text style={styles.addSetText}>{prescribing ? t("exerciseCard.addSetPrescribe") : t("exerciseCard.duplicateSet")}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  exerciseCard: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.surfaceInset,
  },
  exerciseHeader: { gap: 16, marginBottom: 20 },
  exerciseNameRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  exerciseNameInput: { flex: 1, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 8 },
  /*
   * Enough to read as tappable, and no more. The first attempt was a dashed
   * accent border around a filled well at heading size — it shouted, and the
   * text wrapped three ways inside it.
   */
  exerciseNameEmpty: {
    paddingHorizontal: 12,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: colors.surfaceInset,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  exerciseNameText: { flex: 1, ...typography.heading },
  exerciseNamePrompt: { flex: 1, ...typography.body, color: colors.primary },
  exerciseActions: { flexDirection: "row", gap: 8 },
  infoIconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceInset, alignItems: "center", justifyContent: "center" },
  removeExerciseBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  typeSelectorRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  typePill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: colors.surfaceInset, borderWidth: 1, borderColor: colors.surfaceInset },
  typePillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  typePillText: { color: colors.textMuted, fontSize: 12, fontWeight: "800" },
  typePillTextActive: { color: "#000" },
  tableHeader: { flexDirection: "row", marginBottom: 12, paddingHorizontal: 12, alignItems: "center" },
  columnLabel: { flex: 1, color: colors.textMuted, fontSize: 12, fontWeight: "900", textAlign: "center" },
  columnLabelStart: { textAlign: I18nManager.isRTL ? "right" : "left" },
  addSetBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 8, paddingVertical: 12, backgroundColor: colors.surfaceInset, borderRadius: 16, borderStyle: "dashed", borderWidth: 1, borderColor: "#333" },
  addSetText: { color: colors.primary, fontSize: 12, fontWeight: "800" },
  coachNote: { backgroundColor: colors.surfaceInset, borderRadius: 16, padding: 12, marginBottom: 16, gap: 4 },
  coachNoteLabel: { color: colors.primary, fontSize: 12, fontWeight: "900" },
  coachNoteText: { ...typography.body, color: colors.text },
  coachNoteRest: { color: colors.textMuted, fontSize: 13, fontWeight: "600" },
  previousValuesCard: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surfaceInset, borderRadius: 16, padding: 12, marginBottom: 16, gap: 12, borderWidth: 1, borderColor: colors.surfaceInset, borderLeftWidth: 3, borderLeftColor: colors.primary },
  previousValuesIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary + "20", alignItems: "center", justifyContent: "center" },
  previousValuesLabel: { color: colors.primary, fontSize: 12, fontWeight: "900", marginBottom: 2 },
  previousValuesText: { color: "#aaa", fontSize: 13, fontWeight: "600" },
  previousValuesAction: { backgroundColor: colors.surfaceInset, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  previousValuesActionText: { color: "#fff", fontSize: 12, fontWeight: "800" },
});
