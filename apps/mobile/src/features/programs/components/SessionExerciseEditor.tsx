import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Typography } from "../../../components/Typography";
import { colors } from "../../../theme/colors";
import { iconSize, radius, spacing, touchTarget, typography } from "../../../theme/tokens";
import { ExerciseSearchModal } from "../../workouts/components/ExerciseSearchModal";
import { useExerciseSearch } from "../../../hooks/useExerciseSearch";
import { t as tEx, type ExerciseLibraryItem } from "../../../constants/exercises";
import type { ProgramSessionExercise, ProgramSuggestedSet } from "../../../services/programService";
import type { WorkoutSetType } from "../../../types/domain";
import { RestField } from "../../../components/RestField";
import { WorkoutExerciseCard } from "../../../components/WorkoutExerciseCard";
import { asRowSet, TARGET_FIELD } from "../../workouts/prescriptionRow";
import {
  applySetType,
  nextSetFrom,
  openIndexAfterMove,
  openIndexAfterRemoval,
  withExerciseIds,
  type EditorExercise,
  type EditorSet,
} from "../sessionEditor";

type Props = {
  visible: boolean;
  sessionTitle: string;
  /** "Tuesday, 18 August" — the day this session actually lands on. */
  dateLabel: string | null;
  exercises: ProgramSessionExercise[];
  onChange: (exercises: ProgramSessionExercise[]) => void;
  onClose: () => void;
};

const SET_TYPES: { value: WorkoutSetType; label: string }[] = [
  { value: "WEIGHT_REPS", label: "Weight × reps" },
  { value: "BODYWEIGHT", label: "Bodyweight" },
  { value: "TIME", label: "Time" },
];

const newSet = (type: WorkoutSetType): ProgramSuggestedSet => ({ type });

/*
 * `asRowSet` and `TARGET_FIELD` come from features/workouts/prescriptionRow.
 *
 * They existed identically here, in PrescribeWorkoutScreen and in the template
 * editor — three copies of the same translation between a prescribed set and
 * the shared row. Three copies is three chances for the program builder to
 * disagree with the prescribe screen about what a set is, silently, in a
 * direction nobody would notice until a coach's numbers came out wrong.
 */

/**
 * Where a coach actually writes the session.
 *
 * The scaffold generated `exercises: []` and offered no way to fill it, so a
 * "program" was a calendar of empty sessions — a client opening one got a
 * workout with nothing in it. This is the missing half.
 *
 * It reuses the app's exercise library search and its set types rather than
 * introducing a second exercise model, so a program session and a daily
 * prescription describe work the same way and the logger can open either.
 *
 * NOTHING HERE IS GENERATED. No default sets, reps, loads or exercises are
 * suggested from the program's level or from anything else — the coach decides
 * and the app records. An empty field stays empty and blocks assignment with a
 * message naming it, which is the honest alternative to filling it in for them.
 */
export function SessionExerciseEditor({
  visible, sessionTitle, dateLabel, exercises, onChange, onClose,
}: Props) {
  const [searchFor, setSearchFor] = useState<number | null>(null);
  const { query, setQuery, filteredExercises, isSearching, searchFailure, retry, loadMore, hasMore, isLoadingMore } =
    useExerciseSearch();

  // Legacy program exercises predate the id field. Backfill as soon as the
  // editor opens so merely reordering existing rows cannot change identity.
  useEffect(() => {
    if (!visible || !exercises.some((exercise) => !exercise.id)) return;
    onChange(withExerciseIds(exercises as EditorExercise[]) as ProgramSessionExercise[]);
  }, [visible, exercises, onChange]);

  const patch = (index: number, next: Partial<ProgramSessionExercise>) => {
    onChange(exercises.map((exercise, i) => (i === index ? { ...exercise, ...next } : exercise)));
  };

  const patchSet = (exIdx: number, setIdx: number, next: Partial<ProgramSuggestedSet>) => {
    patch(exIdx, {
      suggestedSets: exercises[exIdx].suggestedSets.map((set, i) =>
        i === setIdx ? { ...set, ...next } : set),
    });
  };

  const numeric = (raw: string): number | undefined => {
    const trimmed = raw.trim();
    if (trimmed === "") return undefined;
    const value = Number(trimmed);
    // Never store NaN or a negative prescription.
    return Number.isFinite(value) && value > 0 ? value : undefined;
  };


  const removeExercise = (index: number) => {
    onChange(exercises.filter((_, i) => i !== index));
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={() => (searchFor !== null ? setSearchFor(null) : onClose())}
    >
      {/* The dark backdrop shows, not white, where the avoiding view stays short. */}
      <View style={styles.screen}>
      {/* Set inputs sit low in a long form; the keyboard covered them. */}
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.header}>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Done" style={styles.headerBtn}>
            <Ionicons name="chevron-back" size={iconSize.lg} color={colors.text} />
          </Pressable>
          <View style={styles.grow}>
            <Typography variant="h2" numberOfLines={1}>{sessionTitle}</Typography>
            {/*
              The date, not the offset. A coach should not have to work out what
              "day 2" means; the integer stays the persisted truth underneath.
            */}
            <Typography variant="label" color={colors.textSecondary}>
              {dateLabel ?? "No date — set the program start date"}
            </Typography>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {exercises.length === 0 ? (
            <Typography variant="label" color={colors.textTertiary}>
              No exercises yet. A session must have at least one before the program can be assigned.
            </Typography>
          ) : null}

          {exercises.map((exercise, exIdx) => {
            const type = (exercise.suggestedSets[0]?.type ?? "WEIGHT_REPS") as WorkoutSetType;
            return (
              <WorkoutExerciseCard
                key={exercise.id ?? `${exercise.name}-${exIdx}`}
                mode="prescribe"
                /* Programs support all four; logging's segment offers three. */
                setTypes={SET_TYPES.map((entry) => entry.value)}
                ex={{
                  name: exercise.name,
                  type,
                  sets: exercise.suggestedSets.map(asRowSet),
                } as never}
                exIdx={exIdx}
                onSearchExercise={() => { setSearchFor(exIdx); setQuery(""); }}
                onOpenDetails={() => {}}
                onRemove={() => onChange(exercises.filter((_, i) => i !== exIdx))}
                onUpdateType={(next) => patch(exIdx, {
                  suggestedSets: applySetType(
                    exercise.suggestedSets as EditorSet[], next as EditorSet["type"],
                  ) as typeof exercise.suggestedSets,
                })}
                onUpdateSet={(setIdx, field, value) => {
                  const target = TARGET_FIELD[field as string];
                  if (!target) return;
                  const numeric = Number(value);
                  patchSet(exIdx, setIdx, {
                    [target]: Number.isFinite(numeric) && numeric > 0 ? numeric : undefined,
                  });
                }}
                onToggleSet={() => {}}
                onDuplicateSet={() => patch(exIdx, {
                  suggestedSets: [
                    ...exercise.suggestedSets,
                    nextSetFrom(exercise.suggestedSets as EditorSet[]) as ProgramSuggestedSet,
                  ],
                })}
                headerExtra={
                  <>
                    <TextInput
                      style={styles.input}
                      value={exercise.instructions ?? ""}
                      onChangeText={(v) => patch(exIdx, { instructions: v })}
                      placeholder="Instructions for this exercise (optional)"
                      placeholderTextColor={colors.textTertiary}
                      multiline
                      accessibilityLabel="Exercise instructions"
                    />
                    <RestField
                      value={exercise.restTimeSec}
                      onChange={(seconds) => patch(exIdx, { restTimeSec: seconds })}
                    />
                  </>
                }
              />
            );
          })}

          <Pressable
            onPress={() => {
              /*
               * `id` is documented on ProgramSessionExercise as "Stable
               * identity. Never array position" and nothing had ever written
               * one. This editor reorders exercises, which is precisely when
               * that identity has to already exist.
               */
              onChange(withExerciseIds([
                ...(exercises as EditorExercise[]),
                { name: "", suggestedSets: [newSet("WEIGHT_REPS")] },
              ]) as ProgramSessionExercise[]);
                        setSearchFor(exercises.length);
              setQuery("");
            }}
            style={styles.addExercise}
            accessibilityRole="button"
            accessibilityLabel="Add an exercise"
          >
            <Ionicons name="add" size={iconSize.md} color={colors.primary} />
            <Typography variant="button" color={colors.primary}>Add exercise</Typography>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
      </View>

      <ExerciseSearchModal
        visible={searchFor !== null}
        presentation="embedded"
        query={query}
        onQueryChange={setQuery}
        isSearching={isSearching}
        results={filteredExercises}
        searchFailure={searchFailure}
        onRetry={retry}
        onLoadMore={loadMore}
        hasMore={hasMore}
        isLoadingMore={isLoadingMore}
        onClose={() => setSearchFor(null)}
        onOpenDetails={() => {}}
        onSelectExercise={(exercise: ExerciseLibraryItem) => {
          // `tEx` resolves the library's localized name to a plain string, the
          // same way the logger does — so a program exercise and a logged one
          // carry identical names and the coach's review can match them.
          if (searchFor !== null) patch(searchFor, { name: tEx(exercise.name) });
          setSearchFor(null);
        }}
        onAddCustom={(name: string) => {
          if (searchFor !== null) patch(searchFor, { name: name.trim() });
          setSearchFor(null);
        }}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: "row", alignItems: "center", gap: spacing.md,
    padding: spacing.lg, paddingTop: spacing["4xl"],
  },
  headerBtn: { minWidth: touchTarget.min, minHeight: touchTarget.min, alignItems: "center", justifyContent: "center" },
  grow: { flex: 1 },
  scroll: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing["4xl"] },
  input: {
    backgroundColor: colors.surfaceInset, borderRadius: radius.nested,
    minHeight: touchTarget.min, paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    color: colors.text, ...typography.body,
  },
  setStatus: { width: iconSize.sm, alignItems: "center", justifyContent: "center" },
  addExercise: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm,
    minHeight: touchTarget.large, borderRadius: radius.card, backgroundColor: colors.surface,
  },
});
