import { say, saveErrorText } from "../i18n/say";
import { formatClientProgramDate } from "../features/programs/programDateInput";
import type { ProgramSuggestedSetShape } from "../types/domain";
import { legacySummaryFor } from "../features/workouts/prescriptionSets";
import { ToastService } from "../components/Toast";
import { useState, useEffect } from "react";
import { auth } from "../config/firebase";
import {
    savePrescribedWorkout,
    CoachTemplate,
    subscribeToCoachTemplates,
    WorkoutSetType
} from "../services/userSession";
import { ExerciseLibraryItem, t as tEx } from "../constants/exercises";
import { useExerciseSearch } from "./useExerciseSearch";
import { parseScheduleDateInput } from "../features/plans/scheduleInput";
import { saveAdjustment } from "../services/planRevisionService";
import type { PlanRevisionContext } from "../navigation/types";

export type PrescribedExerciseInput = {
    name: string;
    type: WorkoutSetType;
    /** Per-set targets, the same shape a program session carries. */
    suggestedSets: ProgramSuggestedSetShape[];
    restTime: string;
};

/**
 * @param revision Present only when the coach arrived through Adjust plan.
 *   When set, the schedule date is fixed to the day being replaced and the save
 *   writes the prescription and its revision record in one batch. When absent
 *   this hook behaves exactly as it did before — ordinary prescribing is
 *   untouched, including undated standing plans.
 */
export function useWorkoutPrescriptionBuilder(
    traineeId: string,
    navigation: any,
    revision?: PlanRevisionContext | null,
    initialDateKey?: string | null,
    /** Set when the coach came from a Library template: the form opens filled in. */
    initialTemplate?: CoachTemplate | null,
) {
    const [title, setTitle] = useState(initialTemplate?.title ?? "");
    /*
     * Blank = unscheduled, which is the pre-Phase-D behaviour and stays valid.
     * An adjustment seeds it with the day being replaced and locks it: the
     * revision record and the prescription must name the same day, and a
     * free-text field the coach could edit is exactly how they diverge.
     */
    const [scheduledDate, setScheduledDate] = useState(
        revision?.effectiveFromDateKey ?? initialDateKey ?? ""
    );
    const isAdjustment = Boolean(revision);
    const [exercises, setExercises] = useState<PrescribedExerciseInput[]>(initialTemplate?.data?.exercises ?? [
        /*
         * ONE EMPTY SET, NO NUMBERS. This defaulted to 4 × 10-12 with 60s rest,
         * so a coach who never touched the fields still shipped a prescription
         * they had not written — and it looked deliberate to the client.
         */
        { name: "", type: "WEIGHT_REPS", suggestedSets: [{ type: "WEIGHT_REPS" }], restTime: "" }
    ]);
    const [templates, setTemplates] = useState<CoachTemplate[]>([]);
    const [libModalVisible, setLibModalVisible] = useState(false);
    const [saveAsTemplate, setSaveAsTemplate] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [libSearchQuery, setLibSearchQuery] = useState("");

    // EXERCISE LIBRARY STATES
    const [exerciseModalVisible, setExerciseModalVisible] = useState(false);
    const [activeExerciseIndex, setActiveExerciseIndex] = useState<number | null>(null);
    const [selectedExerciseInfo, setSelectedExerciseInfo] = useState<ExerciseLibraryItem | null>(null);
    const {
        query: exerciseSearchQuery,
        setQuery: setExerciseSearchQuery,
        isSearching,
        filteredExercises,
        findExerciseInfo,
        searchFailure,
        retry: retryExerciseSearch,
        loadMore: loadMoreExercises,
        hasMore: hasMoreExercises,
        isLoadingMore: isLoadingMoreExercises,
    } = useExerciseSearch({ includeEquipment: true });

    const filteredTemplates = templates.filter(t =>
        t.title.toLowerCase().includes(libSearchQuery.toLowerCase())
    );

    useEffect(() => {
        const user = auth.currentUser;
        if (!user) return;
        const unsubscribe = subscribeToCoachTemplates(user.uid, "workout", (data) => {
            setTemplates(data);
        });
        return () => unsubscribe();
    }, []);

    const applyTemplate = (t: CoachTemplate) => {
        setTitle(t.title);
        if (t.data.exercises) {
            setExercises(t.data.exercises);
        }
        setLibModalVisible(false);
    };

    const applyExerciseSelection = (exercise: ExerciseLibraryItem) => {
        /*
         * Choosing an exercise names it and nothing else. It used to also set
         * 4 sets of 10-12 with 60s rest, which the coach then had to notice and
         * correct — a default is a prescription they did not write.
         */
        const next = {
            name: tEx(exercise.name),
            type: exercise.defaultType,
            suggestedSets: [{ type: exercise.defaultType }],
            restTime: "",
        };

        if (activeExerciseIndex === null) {
            setExercises((prev) => [...prev, next]);
            return;
        }

        const updated = [...exercises];
        updated[activeExerciseIndex] = { ...updated[activeExerciseIndex], ...next };
        setExercises(updated);
    };

    const addCustomExercise = (name: string) => {
        const customName = name.trim() || say("forms.program.unnamedExercise");
        const next = {
            name: customName,
            type: "WEIGHT_REPS" as WorkoutSetType,
            suggestedSets: [{ type: "WEIGHT_REPS" as WorkoutSetType }],
            restTime: "",
        };

        if (activeExerciseIndex === null) {
            setExercises((prev) => [...prev, next]);
            return;
        }

        const updated = [...exercises];
        updated[activeExerciseIndex] = { ...updated[activeExerciseIndex], ...next };
        setExercises(updated);
    };

    const addExercise = () => {
        setExercises([...exercises, { name: "", type: "WEIGHT_REPS", suggestedSets: [{ type: "WEIGHT_REPS" }], restTime: "" }]);
    };

    const updateExercise = (index: number, field: string, value: any) => {
        const newEx = [...exercises];
        newEx[index] = { ...newEx[index], [field]: value };
        setExercises(newEx);
    };

    const removeExercise = (index: number) => {
        const newEx = exercises.filter((_, i) => i !== index);
        setExercises(newEx.length ? newEx : [{ name: "", type: "WEIGHT_REPS", suggestedSets: [{ type: "WEIGHT_REPS" }], restTime: "" }]);
    };

    const handleSave = async () => {
        if (!title.trim()) {
            ToastService.error(say("forms.common.missingTitle"), say("forms.prescribe.missingWorkoutTitle"));
            return;
        }
        if (exercises.some(e => !e.name.trim())) {
            ToastService.error(say("forms.prescribe.missingExercise"), say("forms.prescribe.missingExerciseHelp"));
            return;
        }

        // A blank date is valid and means unscheduled — the pre-Phase-D
        // behaviour. Only a malformed date is rejected, and it is rejected
        // BEFORE any write so a bad value never reaches Firestore.
        const schedule = parseScheduleDateInput(scheduledDate);
        if (!schedule.ok) {
            ToastService.error(say("forms.common.checkDate"), schedule.message);
            return;
        }

        /*
         * An adjustment must carry every field its revision record needs. A
         * half-populated route parameter is how a revision ends up pointing at
         * nothing, so it is refused here rather than written incomplete.
         */
        if (revision && (!revision.effectiveFromDateKey || !revision.reason.trim())) {
            ToastService.error(say("forms.prescribe.brokenAdjust"), say("forms.prescribe.brokenAdjustHelp"));
            return;
        }

        try {
            setIsSubmitting(true);
            const user = auth.currentUser;
            if (!user) throw new Error(say("forms.common.signedOut"));

            const workoutDoc = {
                coachId: user.uid,
                coachName: user.displayName || "Your Coach",
                title: title.trim(),
                exercises: exercises.map((exercise) => ({
                    ...exercise,
                    // Older clients read targetSets/targetReps; new ones read
                    // suggestedSets. Both are written so neither breaks.
                    ...legacySummaryFor(exercise.suggestedSets ?? []),
                })),
                isCompleted: false
            };

            if (revision) {
                // One batch: the prescription and the revision that points at
                // it. Neither can exist without the other.
                await saveAdjustment(
                    {
                        traineeId,
                        kind: "workout",
                        effectiveFromDateKey: revision.effectiveFromDateKey,
                        reason: revision.reason,
                        summary: revision.summary,
                        traineeTimezone: revision.traineeTimezone,
                    },
                    { kind: "workout", workout: workoutDoc },
                );
            } else {
                await savePrescribedWorkout(traineeId, workoutDoc, schedule.scheduledDateKey);
            }

            if (saveAsTemplate && !revision) {
                const { saveCoachTemplate } = require("../services/userSession");
                await saveCoachTemplate(user.uid, {
                    title: title.trim(),
                    type: "workout",
                    data: { exercises }
                });
            }

            if (revision) {
                ToastService.success(
                    say("forms.prescribe.changeSaved"),
                    say("forms.prescribe.oneDay", { date: formatClientProgramDate(revision.effectiveFromDateKey) }),
                );
            } else {
                ToastService.success(say("forms.prescribe.workoutSent"), schedule.scheduledDateKey
                    ? say("forms.prescribe.sentDated", { date: formatClientProgramDate(schedule.scheduledDateKey) })
                    : say("forms.prescribe.sentWorkoutUndated"));
            }
            if (revision) navigation.pop(2);
            else navigation.goBack();
        } catch (error) {
            console.error(error);
            ToastService.error(
                say("forms.common.notSaved"),
                saveErrorText(error),
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return {
        title,
        setTitle,
        scheduledDate,
        setScheduledDate,
        isAdjustment,
        revision: revision ?? null,
        exercises,
        templates,
        libModalVisible,
        setLibModalVisible,
        saveAsTemplate,
        setSaveAsTemplate,
        isSubmitting,
        libSearchQuery,
        setLibSearchQuery,
        filteredTemplates,
        exerciseModalVisible,
        setExerciseModalVisible,
        exerciseSearchQuery,
        setExerciseSearchQuery,
        activeExerciseIndex,
        setActiveExerciseIndex,
        selectedExerciseInfo,
        setSelectedExerciseInfo,
        isSearching,
        filteredExercises,
        searchFailure,
        retryExerciseSearch,
        loadMoreExercises,
        hasMoreExercises,
        isLoadingMoreExercises,
        applyTemplate,
        findExerciseInfo,
        applyExerciseSelection,
        addCustomExercise,
        addExercise,
        updateExercise,
        removeExercise,
        handleSave
    };
}
