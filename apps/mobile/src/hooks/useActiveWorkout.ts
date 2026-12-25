import i18n from "../i18n";
import { prescriptionSets } from "../features/workouts/prescriptionSets";
import { parseRestSeconds } from "../features/shared/restValue";
import { ToastService } from "../components/Toast";
import { useState, useRef, useEffect, useCallback } from "react";
import { useIsFocused } from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import { auth } from "../config/firebase";
import {
  clearActiveWorkoutDraft,
  createEmptyWorkoutExercise,
  ACTIVE_WORKOUT_DRAFT_VERSION,
  hasMeaningfulWorkoutDraft,
  loadActiveWorkoutDraft,
  saveActiveWorkoutDraft,
  type ActiveWorkoutExerciseDraft,
} from "../features/workouts/activeWorkoutDraft";
import {
  duplicateSetForNextEntry,
  estimateOneRepMax,
  getBestEstimatedOneRepMaxForExercise,
} from "../features/workouts/workoutPerformance";
import { trackEvent } from "../services/analytics";
import type { PrescribedWorkout, WorkoutLog, WorkoutSet, WorkoutSetType } from "../services/userSession";
import type { ExerciseLibraryItem } from "../constants/exercises";
import { t as tEx } from "../constants/exercises";
import type { ProgramSession } from "../services/programService";
import {
  prefillWorkoutFromSession,
  type PrescribedSession,
  type ProgramSourceMetadata,
} from "../features/programs/programWorkout";
import { exerciseLabel } from "../features/workouts/exerciseNames";

type ExerciseLog = ActiveWorkoutExerciseDraft;

/** Beyond a day an unfinished session is litter, not an interruption. */
const STALE_DRAFT_MINUTES = 24 * 60;

/** Only when the coach prescribed no rest for the exercise. */
const DEFAULT_REST_SEC = 60;

/** "Exercises: 2 · Sets logged: 3 · 15 min ago" — enough to decide on. */
function describeWorkoutDraft(
  draft: { exercises: ActiveWorkoutExerciseDraft[] },
  ageMinutes: number
): string {
  // Falls back to the row count: a draft can hold logged sets on rows whose
  // exercise was never named, and "0 exercises, 3 sets logged" is nonsense.
  const namedCount = draft.exercises.filter((exercise) => exercise.name.trim() !== "").length;
  const named = namedCount > 0 ? namedCount : draft.exercises.length;
  const logged = draft.exercises.reduce(
    (total, exercise) => total + exercise.sets.filter((set) => set.isCompleted).length,
    0
  );

  // Zero logged sets is stated, not omitted. It is the case where discarding
  // costs nothing, and the reader deserves to know that before choosing.
  const when =
    ageMinutes < 1 ? i18n.t("workout.toast.draftJustNow")
      : ageMinutes < 60 ? i18n.t("workout.toast.draftMinutes", { n: ageMinutes })
      : i18n.t("workout.toast.draftHours", { n: Math.round(ageMinutes / 60) });

  return i18n.t("workout.toast.draftSummary", { exercises: named, sets: logged, when });
}

export function useActiveWorkout(workouts: WorkoutLog[]) {
  const [workoutName, setWorkoutName] = useState(""); // empty shows and saves the translated default name
  const [exercises, setExercises] = useState<ExerciseLog[]>([]);
  const [activePrescriptionId, setActivePrescriptionId] = useState<string | null>(null);
  /*
   * Which program session this log is being performed against, if any.
   *
   * Carried to the save so completion can be PROVEN from the log rather than
   * written onto the coach's program document — which the trainee must not be
   * able to modify.
   */
  const [programSource, setProgramSource] = useState<ProgramSourceMetadata | null>(null);
  const [workoutStartedAt, setWorkoutStartedAt] = useState(new Date().toISOString());
  /*
   * The clock starts with the first exercise. It started when the tab first
   * loaded, so opening the app in the morning and training in the evening logged
   * a nine-hour session. A resumed draft keeps the start time it was saved with.
   */
  const wasEmptyRef = useRef(true);
  const isResumingRef = useRef(false);
  useEffect(() => {
    if (wasEmptyRef.current && exercises.length > 0 && !isResumingRef.current) {
      setWorkoutStartedAt(new Date().toISOString());
    }
    if (exercises.length > 0) isResumingRef.current = false;
    wasEmptyRef.current = exercises.length === 0;
  }, [exercises.length]);
  
  const hasLoadedDraftRef = useRef(false);
  const isCompletingWorkoutRef = useRef(false);

  // REST TIMER
  const [restTimeLeft, setRestTimeLeft] = useState(0);
  const [timerActive, setTimerActive] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // LOCAL ACTIVE WORKOUT DRAFT
  /*
   * ONLY ASK WHILE THIS SCREEN IS IN FRONT.
   *
   * The prompt used to fire on mount. This screen lives in a tab navigator
   * that keeps screens mounted, so it appeared over whatever tab the reader
   * was actually on — usually Today — and then "Resume" set state on a screen
   * they could not see and "Discard" cleared storage silently. Both buttons
   * worked; neither did anything visible, so the dialog read as broken.
   *
   * Asking only when focused means the answer lands where the question was.
   */
  const isFocused = useIsFocused();
  const hasPromptedRef = useRef(false);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user || !isFocused || hasPromptedRef.current) return;

    let isMounted = true;

    loadActiveWorkoutDraft(user.uid).then((draft) => {
      if (!isMounted) return;

      hasLoadedDraftRef.current = true;
      hasPromptedRef.current = true;
      if (!draft || !hasMeaningfulWorkoutDraft(draft)) return;

      const ageMinutes = Math.max(0, Math.round((Date.now() - new Date(draft.updatedAt).getTime()) / 60000));

      /*
       * A draft older than a day is not an interrupted session, it is
       * litter — and being asked about Tuesday's abandoned session on Friday
       * is what made this feel like it appeared at random. Dropped without
       * asking, because there is nothing to decide.
       */
      if (ageMinutes > STALE_DRAFT_MINUTES) {
        void clearActiveWorkoutDraft(user.uid);
        return;
      }

      ToastService.confirm({
        title: i18n.t("workout.toast.resumeTitle"),
        // Says WHAT is saved. "An unfinished session" gave the reader no way
        // to judge whether discarding would lose anything.
        message: describeWorkoutDraft(draft, ageMinutes),
        confirmLabel: i18n.t("workout.toast.resume"),
        cancelLabel: i18n.t("workout.toast.discard"),
        // Discard deletes the logged sets, so a tap outside must not count.
        requireChoice: true,
        onCancel: () => void clearActiveWorkoutDraft(user.uid),
        onConfirm: () => {
          trackEvent("active_workout_resumed", {
            exerciseCount: draft.exercises.length,
            ageMinutes,
          });
          isResumingRef.current = draft.exercises.length > 0;
          setWorkoutName(draft.workoutName);
          setActivePrescriptionId(draft.activePrescriptionId);
          // Restores the link to the program session. v1 drafts carry null,
          // which is the honest answer — they never recorded one.
          setProgramSource(draft.programSource);
          setWorkoutStartedAt(draft.startedAt);
          setExercises(draft.exercises.length > 0 ? draft.exercises : []);
        },
      });
    }).catch((error) => {
      /*
       * Autosave is gated on `hasLoadedDraftRef`, so leaving it false after a
       * failed read would silently disable saving for the whole session —
       * every set logged afterwards would be lost on a crash. Better to lose
       * the unread draft than the workout being performed right now.
       */
      console.warn("[ActiveWorkout] Could not read the saved draft:", error);
      if (!isMounted) return;
      hasLoadedDraftRef.current = true;
      hasPromptedRef.current = true;
    });

    return () => {
      isMounted = false;
    };
  }, [isFocused]);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user || !hasLoadedDraftRef.current || isCompletingWorkoutRef.current) return;

    const draft = {
      version: ACTIVE_WORKOUT_DRAFT_VERSION,
      userId: user.uid,
      workoutName,
      activePrescriptionId,
      programSource,
      exercises,
      startedAt: workoutStartedAt,
      updatedAt: new Date().toISOString(),
    };

    const autosave = setTimeout(() => {
      if (hasMeaningfulWorkoutDraft(draft)) {
        void saveActiveWorkoutDraft(draft);
      } else {
        void clearActiveWorkoutDraft(user.uid);
      }
    }, 400);

    return () => clearTimeout(autosave);
  }, [activePrescriptionId, programSource, exercises, workoutName, workoutStartedAt]);

  // TIMER LOGIC
  // Deliberately depends on `timerActive` only. Including `restTimeLeft` here
  // (as it previously did) tore down and re-created the interval on every tick,
  // restarting the 1000ms clock after each render commit and accumulating
  // drift. The functional updater below already sees the latest value, so the
  // interval can be created once per active period.
  useEffect(() => {
    if (!timerActive) return;

    timerRef.current = setInterval(() => {
      setRestTimeLeft(prev => {
        if (prev <= 1) {
          setTimerActive(false);
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [timerActive]);

  // WORKOUT ACTIONS
  const initFromPrescribed = useCallback((p: PrescribedWorkout) => {
    setWorkoutName(p.title);
    setActivePrescriptionId(p.id);
    /*
     * Clears any program session left over from a previous workout.
     *
     * Without this, opening a program session and then switching to a daily
     * prescription produced a log carrying BOTH — and the stale source would
     * have completed a program session the client never performed.
     */
    setProgramSource(null);
    setWorkoutStartedAt(new Date().toISOString());
    setExercises(p.exercises.map(ex => {
      const exType = ex.type || "WEIGHT_REPS";
      return {
        name: ex.name,
        type: exType,
        restTimeSec: parseRestSeconds(ex.restTime),
        /*
         * Reads per-set targets when the prescription has them and expands the
         * legacy summary when it does not, so a document written before this
         * still opens — then LOADS the coach's numbers into the fields the
         * client edits. Sets are created incomplete, so a seeded value records
         * nothing until it is ticked.
         */
        sets: prescriptionSets(ex).map((set) => ({
          type: exType,
          reps: set.targetReps,
          weight: set.targetWeight,
          durationSec: set.targetDurationSec,
          rpe: set.targetRpe != null ? String(set.targetRpe) : undefined,
          isCompleted: false,
        }))
      };
    }));
  }, []);

  /**
   * Opens a program session in the logger.
   *
   * Three things changed here, all of which were losing the coach's work:
   *
   * 1. `instructions` and `restTimeSec` were dropped entirely, so a coach
   *    writing "neutral grip if the shoulder complains" watched it never reach
   *    the person it was written for.
   * 2. The coach's `targetReps`/`targetWeight` were written straight into the
   *    client's `reps`/`weight`. The ask and the outcome were therefore the same
   *    number the moment the log saved, and no later screen could tell whether
   *    the client had hit the target or entered anything at all. Targets now
   *    ride alongside the loaded numbers, and nothing counts until it is ticked.
   * 3. Nothing recorded WHICH session was being performed, so a finished
   *    workout could never be matched back to the prescription that asked for
   *    it. The source metadata is carried to the save.
   */
  const initFromProgramSession = useCallback((
    session: ProgramSession,
    programId: string,
    scheduledDateKey: string,
  ) => {
    const prefilled = prefillWorkoutFromSession(
      session as unknown as PrescribedSession,
      programId,
      scheduledDateKey,
    );
    setWorkoutName(prefilled.name);
    setActivePrescriptionId(null);
    setProgramSource(prefilled.source);
    setWorkoutStartedAt(new Date().toISOString());
    setExercises(prefilled.exercises.map((exercise) => ({
      name: exercise.name,
      type: exercise.type as WorkoutSetType,
      instructions: exercise.instructions,
      restTimeSec: exercise.restTimeSec,
      // Whole sets. Copying field by field dropped the loaded numbers, so the
      // client opened the coach's session and saw dashes instead of 40 kg x 6.
      sets: exercise.sets.map((set) => ({ ...set, type: set.type as WorkoutSetType })),
    })));
  }, []);

  /**
   * After a workout is saved: the next one is its own. The name, the start time
   * and the link to the coach's prescription used to stay, so a free workout
   * logged next was saved under the coach's title and counted as their session.
   */
  const resetWorkout = useCallback(() => {
    setExercises([]);
    setWorkoutName("");
    setActivePrescriptionId(null);
    setProgramSource(null);
    setTimerActive(false);
    setRestTimeLeft(0);
  }, []);

  const addExerciseCard = useCallback(() => {
    setExercises((current) => [...current, createEmptyWorkoutExercise()]);
  }, []);

  const toggleSet = useCallback((exIdx: number, sIdx: number) => {
    const exercise = exercises[exIdx];
    const set = exercise?.sets[sIdx];
    if (!exercise || !set) return;

    const willComplete = !set.isCompleted;
    const updatedSet = { ...set, isCompleted: willComplete };

    // Keep React state updaters pure. Toast and timer updates below target
    // other components and must not run while React evaluates this update.
    setExercises((current) => current.map((currentExercise, exerciseIndex) => (
      exerciseIndex === exIdx
        ? {
            ...currentExercise,
            sets: currentExercise.sets.map((currentSet, setIndex) => (
              setIndex === sIdx ? updatedSet : currentSet
            )),
          }
        : currentExercise
    )));

    if (willComplete) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setRestTimeLeft(exercise.restTimeSec ?? DEFAULT_REST_SEC);
      setTimerActive(true);

      const estimatedMax = estimateOneRepMax(updatedSet);
      const previousBest = getBestEstimatedOneRepMaxForExercise(exercise.name, workouts);
      // A first attempt is a starting point, not a record.
      if (previousBest > 0 && estimatedMax > previousBest + 0.5) {
        ToastService.success(
          i18n.t("workout.toast.potentialPr"),
          i18n.t("workout.toast.potentialPrMessage", { exercise: exerciseLabel(exercise.name), kg: Math.round(estimatedMax) })
        );
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } else {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setTimerActive(false);
      setRestTimeLeft(0);
    }
  }, [exercises, workouts]);

  const updateSet = useCallback((exIdx: number, sIdx: number, field: keyof WorkoutSet, value: any) => {
    setExercises((current) => {
      const next = [...current];
      next[exIdx].sets[sIdx] = { ...next[exIdx].sets[sIdx], [field]: value };
      return next;
    });
  }, []);

  const duplicateSet = useCallback((exIdx: number) => {
    setExercises(current => {
      const next = [...current];
      const previousSet = next[exIdx].sets[next[exIdx].sets.length - 1];
      next[exIdx].sets.push(previousSet ? duplicateSetForNextEntry(previousSet, next[exIdx].type) : { type: next[exIdx].type, isCompleted: false });
      return next;
    });
  }, []);

  const applyPreviousValues = useCallback((exIdx: number, previousSets: WorkoutSet[]) => {
    if (previousSets.length === 0) return;

    setExercises((current) => current.map((exercise, index) => {
      if (index !== exIdx) return exercise;

      const nextSets = exercise.sets.map((set, setIndex) => {
        if (set.isCompleted) return set;
        const previous = previousSets[setIndex];
        if (!previous) return set;
        return {
          ...set,
          weight: previous.weight,
          reps: previous.reps,
          durationSec: previous.durationSec,
          rpe: undefined,
        };
      });

      if (previousSets.length > nextSets.length) {
        previousSets.slice(nextSets.length).forEach((previous) => {
          // Effort is today's answer, never last session's.
          nextSets.push({ ...duplicateSetForNextEntry(previous, exercise.type), rpe: undefined });
        });
      }

      return { ...exercise, sets: nextSets };
    }));

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    ToastService.success(i18n.t("workout.toast.loadedTitle"), i18n.t("workout.toast.loadedMessage"));
  }, []);

  const removeExercise = useCallback((exIdx: number) => {
    setExercises(current => current.filter((_, i) => i !== exIdx));
  }, []);

  const updateExerciseType = useCallback((exIdx: number, type: WorkoutSetType) => {
    setExercises(current => {
      const next = [...current];
      next[exIdx].type = type;
      next[exIdx].sets.forEach(s => s.type = type);
      return next;
    });
  }, []);

  const undoLastCompletedSet = useCallback(() => {
    for (let exIdx = exercises.length - 1; exIdx >= 0; exIdx -= 1) {
      for (let setIdx = exercises[exIdx].sets.length - 1; setIdx >= 0; setIdx -= 1) {
        if (exercises[exIdx].sets[setIdx].isCompleted) {
          setExercises((current) => current.map((exercise, exerciseIndex) => {
            if (exerciseIndex !== exIdx) return exercise;
            return {
              ...exercise,
              sets: exercise.sets.map((set, index) => (
                index === setIdx ? { ...set, isCompleted: false } : set
              )),
            };
          }));
          setTimerActive(false);
          setRestTimeLeft(0);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          ToastService.info(i18n.t("workout.toast.undoneTitle"), i18n.t("workout.toast.undoneMessage", { set: setIdx + 1 }));
          return;
        }
      }
    }
  }, [exercises]);

  return {
    workoutName, setWorkoutName,
    exercises, setExercises,
    activePrescriptionId,
    programSource, setProgramSource,
setActivePrescriptionId,
    workoutStartedAt, setWorkoutStartedAt,
    isCompletingWorkoutRef,
    restTimeLeft, setRestTimeLeft,
    timerActive, setTimerActive,
    initFromPrescribed,
    initFromProgramSession,
    resetWorkout,
    addExerciseCard,
    toggleSet,
    updateSet,
    duplicateSet,
    applyPreviousValues,
    removeExercise,
    updateExerciseType,
    undoLastCompletedSet,
  };
}
