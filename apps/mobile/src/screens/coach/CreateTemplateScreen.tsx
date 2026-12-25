import { useTranslation } from "react-i18next";
import { ToastService } from "../../components/Toast";
import { useEffect, useState } from "react";
import {
    StyleSheet,
    Text,
    View,
    ScrollView,
    TextInput,
    Pressable,
    ActivityIndicator
} from "react-native";
import { ScreenShell } from "../../components/ScreenShell";
import { colors } from "../../theme/colors";
import { RestField } from "../../components/RestField";
import { parseRestSeconds, restToLegacyString } from "../../features/shared/restValue";
import { Ionicons } from "@expo/vector-icons";
import { saveCoachTemplate, updateCoachTemplate } from "../../services/userSession";
import { auth } from "../../config/firebase";
import { useNavigation, useRoute } from "@react-navigation/native";
import { WorkoutExerciseCard } from "../../components/WorkoutExerciseCard";
import { ExerciseSearchModal } from "../../features/workouts/components/ExerciseSearchModal";
import { useExerciseSearch } from "../../hooks/useExerciseSearch";
import { prescriptionSets } from "../../features/workouts/prescriptionSets";
import { asRowSet, TARGET_FIELD } from "../../features/workouts/prescriptionRow";
import { applySetType, nextSetFrom } from "../../features/programs/sessionEditor";
import { t as tEx, type ExerciseLibraryItem } from "../../constants/exercises";
import { Typography } from "../../components/Typography";
import { MealDetailsForm } from "../../features/nutrition/components/MealDetailsForm";
import { parseDecimal } from "../../utils/decimal";

export function CreateTemplateScreen() {
    const { t } = useTranslation();
    const route = useRoute<any>();
    const navigation = useNavigation();
    const { type = "workout", template } = route.params ?? {}; // template is present if editing

    const [title, setTitle] = useState(template?.title || "");

    /*
     * Exercises are stored in the SAME shape a prescription uses — `name`,
     * `suggestedSets`, `restTime` — not the old `targetSets` / `targetReps`
     * pair.
     *
     * That old shape was not just inconsistent, it was broken: `applyTemplate`
     * in useWorkoutPrescriptionBuilder drops a template's exercises straight
     * into the prescribe builder, which reads `suggestedSets`. A template made
     * on this screen therefore loaded with no sets at all, while one saved from
     * "Save to Library" on the prescribe screen loaded fine. Same library, two
     * shapes, and only one of them worked.
     *
     * Existing templates are bridged on open by `prescriptionSets`, which
     * already knows how to expand `targetSets`/`targetReps` into real sets, so
     * nothing in the library becomes unopenable.
     */
    const [exercises, setExercises] = useState<any[]>(() => {
        const stored = template?.data?.exercises;
        if (!Array.isArray(stored) || stored.length === 0) {
            return [{ name: "", type: "WEIGHT_REPS", suggestedSets: [{ type: "WEIGHT_REPS" }], restTime: "" }];
        }
        return stored.map((ex: any) => ({
            ...ex,
            suggestedSets: prescriptionSets(ex),
        }));
    });

    const [activeExerciseIndex, setActiveExerciseIndex] = useState<number | null>(null);
    const [isExerciseModalVisible, setExerciseModalVisible] = useState(false);
    const {
        query: exerciseSearchQuery,
        setQuery: setExerciseSearchQuery,
        isSearching,
        filteredExercises,
        searchFailure,
        retry: retryExerciseSearch,
        loadMore: loadMoreExercises,
        hasMore: hasMoreExercises,
        isLoadingMore: isLoadingMoreExercises,
    } = useExerciseSearch({ includeEquipment: true });
    const [mealData, setMealData] = useState(template?.type === "meal" ? template.data : { description: "", macros: { calories: 0, protein: 0, carbs: 0, fats: 0 } });

    /*
     * Macros as TEXT, because MealDetailsForm is a set of text inputs and ""
     * is not the same as 0 — a coach clearing a field to retype it should not
     * see a zero appear under their cursor.
     */
    const initialMacros = (template?.type === "meal" ? template.data?.macros : null)
        ?? { calories: 0, protein: 0, carbs: 0, fats: 0 };
    const [macroText, setMacroText] = useState({
        calories: initialMacros.calories ? String(initialMacros.calories) : "",
        protein: initialMacros.protein ? String(initialMacros.protein) : "",
        carbs: initialMacros.carbs ? String(initialMacros.carbs) : "",
        fats: initialMacros.fats ? String(initialMacros.fats) : "",
    });

    /* Digits only. The old form let any text into a numeric field. */
    const setMacro = (key: "calories" | "protein" | "carbs" | "fats", value: string) => {
        setMacroText((current) => ({ ...current, [key]: value.replace(/[^0-9]/g, "") }));
    };

    const [isSubmitting, setIsSubmitting] = useState(false);

    /*
     * A new row is EMPTY. The old one arrived as "4 sets of 10-12, 60s rest" —
     * a prescription the coach never wrote, which they then had to notice and
     * correct. The prescribe screen removed exactly this default already.
     */
    const addExercise = () => {
        setExercises([...exercises, { name: "", type: "WEIGHT_REPS", suggestedSets: [{ type: "WEIGHT_REPS" }], restTime: "" }]);
    };

    /** Choosing an exercise names it and sets its type. Nothing else. */
    const applyExerciseSelection = (exercise: ExerciseLibraryItem) => {
        if (activeExerciseIndex === null) return;
        const idx = activeExerciseIndex;
        const type = exercise.defaultType ?? "WEIGHT_REPS";
        setExercises((current) => current.map((ex, i) => i === idx
            ? { ...ex, name: tEx(exercise.name), type, suggestedSets: applySetType(prescriptionSets(ex) as never, type as never) }
            : ex));
        setExerciseModalVisible(false);
        setActiveExerciseIndex(null);
    };

    const updateExercise = (index: number, field: string, value: any) => {
        const newEx = [...exercises];
        newEx[index] = { ...newEx[index], [field]: value };
        setExercises(newEx);
    };

    const handleSave = async () => {
        if (!title.trim()) {
            ToastService.error(t("forms.common.missingTitle"), t("forms.template.nameMissing"));
            return;
        }

        try {
            setIsSubmitting(true);
            const user = auth.currentUser;
            if (!user) throw new Error(t("forms.common.signedOut"));

            /*
             * Written in the shape every existing reader already expects —
             * `description` plus a `macros` object. Unchanged from before; only
             * the editor that produces it changed.
             *
             * Carbs and fats are now actually settable. The old form had inputs
             * for calories and protein only, so every meal template ever saved
             * recorded 0g carbs and 0g fat.
             */
            const templateData = type === "workout"
                ? { exercises }
                : {
                    ...mealData,
                    macros: {
                        calories: parseDecimal(macroText.calories) ?? 0,
                        protein: parseDecimal(macroText.protein) ?? 0,
                        carbs: parseDecimal(macroText.carbs) ?? 0,
                        fats: parseDecimal(macroText.fats) ?? 0,
                    },
                };

            if (template?.id) {
                await updateCoachTemplate(user.uid, template.id, {
                    title: title.trim(),
                    data: templateData
                });
                ToastService.success(t("forms.template.updated"), t("forms.template.updatedHelp"));
                    navigation.goBack();
            } else {
                await saveCoachTemplate(user.uid, {
                    title: title.trim(),
                    type,
                    data: templateData
                });
                ToastService.success(t("forms.template.saved"), t("forms.template.savedHelp"));
                    navigation.goBack();
            }
        } catch (error) {
            console.error(error);
            ToastService.error(t("forms.common.notSaved"), t("forms.common.tryAgain"));
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <ScreenShell
            title={template
                ? t("forms.template.edit")
                : type === "workout" ? t("forms.template.newWorkout") : t("forms.template.newMeal")}
            subtitle={t("forms.template.help")}
            contentStyle={styles.shellContent}
        >
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
                <View style={styles.card}>
                    <Text style={styles.label}>{t("forms.template.name")}</Text>
                    <TextInput accessibilityLabel={t("forms.template.name")}
                        style={styles.titleInput}
                        placeholder={type === "workout" ? t("forms.template.workoutExample") : t("forms.template.mealExample")}
                        placeholderTextColor={colors.textDim}
                        value={title}
                        onChangeText={setTitle}
                    />
                </View>

                {type === "workout" ? (
                    <>
                        <View style={styles.cardHeader}>
                            <Ionicons name="list" size={18} color={colors.primary} />
                            <Typography variant="h2">{t("forms.common.exercises")}</Typography>
                        </View>

                        {/*
                          The SAME card the prescribe screen uses.

                          This was a hand-rolled editor: a bare text field for
                          the name, numeric boxes for sets and reps, and no way
                          to express per-set weight, RPE, bodyweight or timed
                          work. A coach building a template got a different tool
                          — and a weaker one — than the coach prescribing the
                          identical workout one screen away.
                        */}
                        {exercises.map((ex: any, idx: number) => (
                            <WorkoutExerciseCard
                                key={idx}
                                mode="prescribe"
                                setTypes={["WEIGHT_REPS", "BODYWEIGHT", "TIME"]}
                                /* Type derived from the sets, never a second field. */
                                ex={{
                                    name: ex.name,
                                    type: prescriptionSets(ex)[0]?.type ?? ex.type ?? "WEIGHT_REPS",
                                    sets: prescriptionSets(ex).map(asRowSet),
                                } as never}
                                exIdx={idx}
                                onSearchExercise={() => {
                                    setActiveExerciseIndex(idx);
                                    setExerciseSearchQuery("");
                                    setExerciseModalVisible(true);
                                }}
                                onOpenDetails={() => {}}
                                onRemove={() => setExercises(exercises.filter((_: any, i: number) => i !== idx))}
                                onUpdateType={(next) => updateExercise(
                                    idx,
                                    "suggestedSets",
                                    applySetType(prescriptionSets(ex) as never, next as never),
                                )}
                                onUpdateSet={(setIdx, field, value) => {
                                    const target = TARGET_FIELD[field as string];
                                    if (!target) return;
                                    const numeric = Number(value);
                                    updateExercise(idx, "suggestedSets", prescriptionSets(ex).map((set, i) =>
                                        i === setIdx
                                            ? { ...set, [target]: Number.isFinite(numeric) && numeric > 0 ? numeric : undefined }
                                            : set));
                                }}
                                onToggleSet={() => {}}
                                onDuplicateSet={() => {
                                    /* See PrescribeWorkoutScreen: a bare copy of
                                       the last element carries stale fields. */
                                    const sets = prescriptionSets(ex);
                                    updateExercise(idx, "suggestedSets", [
                                        ...sets,
                                        nextSetFrom(sets as never, (ex.type ?? "WEIGHT_REPS") as never),
                                    ]);
                                }}
                                headerExtra={
                                    <RestField
                                        value={parseRestSeconds(ex.restTime)}
                                        onChange={(seconds) =>
                                            updateExercise(idx, "restTime", restToLegacyString(seconds))}
                                    />
                                }
                            />
                        ))}

                        <Pressable accessibilityRole="button" style={styles.addBtn} onPress={addExercise}>
                            <Ionicons name="add-circle" size={24} color={colors.primary} />
                            <Text style={styles.addBtnText}>{t("forms.common.addExercise")}</Text>
                        </Pressable>
                    </>
                ) : (
                    <View style={styles.exerciseCard}>
                        {/*
                          The SAME form as "Log a Meal", not a lookalike.

                          A composed food-list editor was tried here first and
                          was the wrong answer: it invented a second way to
                          describe a meal, when the app already has one the
                          trainee uses every day. Extracting that form and
                          rendering it here means one search, one macro grid,
                          one set of behaviours.

                          No photo: a template is a plan for a meal nobody has
                          eaten yet, so there is nothing to photograph.
                        */}
                        <MealDetailsForm
                            name={mealData.description}
                            onNameChange={(v) => setMealData({ ...mealData, description: v })}
                            namePlaceholder={t("forms.template.mealName")}
                            calories={macroText.calories}
                            protein={macroText.protein}
                            carbs={macroText.carbs}
                            fats={macroText.fats}
                            onCaloriesChange={(v) => setMacro("calories", v)}
                            onProteinChange={(v) => setMacro("protein", v)}
                            onCarbsChange={(v) => setMacro("carbs", v)}
                            onFatsChange={(v) => setMacro("fats", v)}
                        />
                    </View>
                )}

                <View style={styles.footer}>
                    <Pressable accessibilityRole="button"
                        style={[styles.saveBtn, isSubmitting && { opacity: 0.7 }]}
                        onPress={handleSave}
                        disabled={isSubmitting}
                    >
                        {isSubmitting ? <ActivityIndicator color={colors.primaryText} /> : (
                            <>
                                <Text style={styles.saveBtnText}>{template ? t("forms.template.update") : t("forms.template.save")}</Text>
                                <Ionicons name="bookmark" size={20} color={colors.primaryText} />
                            </>
                        )}
                    </Pressable>
                </View>
            </ScrollView>

            {/* The same picker used when logging and when prescribing, so a
                template is built from the same library with the same search. */}
            <ExerciseSearchModal
                visible={isExerciseModalVisible}
                query={exerciseSearchQuery}
                onQueryChange={setExerciseSearchQuery}
                isSearching={isSearching}
                results={filteredExercises}
                searchFailure={searchFailure}
                onRetry={retryExerciseSearch}
                onLoadMore={loadMoreExercises}
                hasMore={hasMoreExercises}
                isLoadingMore={isLoadingMoreExercises}
                onClose={() => {
                    setExerciseModalVisible(false);
                    setActiveExerciseIndex(null);
                }}
                onOpenDetails={() => {}}
                onSelectExercise={applyExerciseSelection}
                onAddCustom={(name) => {
                    if (activeExerciseIndex === null) return;
                    const idx = activeExerciseIndex;
                    setExercises((current) => current.map((ex, i) => i === idx ? { ...ex, name } : ex));
                    setExerciseModalVisible(false);
                    setActiveExerciseIndex(null);
                }}
            />
        </ScreenShell>
    );
}

const styles = StyleSheet.create({
    shellContent: { paddingBottom: 0 },
    scroll: { paddingBottom: 60, gap: 20, marginTop: 10 },
    /* Matches the "Exercises" heading on the prescribe screen. */
    cardHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },

    card: {
        backgroundColor: colors.surface,
        borderRadius: 20,
        padding: 20,
        borderWidth: 1,
        borderColor: colors.surfaceInset,
        gap: 8,
    },
    label: { color: colors.primary, fontSize: 12, fontWeight: "900" },
    titleInput: { color: "#ffffff", fontSize: 20, fontWeight: "800", paddingVertical: 8 },
    exerciseCard: { backgroundColor: colors.surfaceInset, borderRadius: 20, padding: 20, gap: 16, borderWidth: 1, borderColor: colors.surfaceInset },
    exNameInput: { backgroundColor: colors.surface, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, color: "#ffffff", fontSize: 16, fontWeight: "700", borderWidth: 1, borderColor: colors.surfaceInset },
    paramGrid: { flexDirection: "row", gap: 12 },
    paramItem: { flex: 1, gap: 6 },
    paramLabel: { color: colors.textMuted, fontSize: 12, fontWeight: "900", textAlign: "center" },
    paramInput: { backgroundColor: colors.surface, borderRadius: 10, paddingVertical: 10, textAlign: "center", color: colors.primary, fontSize: 15, fontWeight: "800", borderWidth: 1, borderColor: colors.surfaceInset },
    addBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 16, gap: 10, backgroundColor: colors.surface, borderRadius: 16, borderStyle: "dashed", borderWidth: 1, borderColor: "#333" },
    addBtnText: { color: colors.primary, fontWeight: "900", fontSize: 13 },
    footer: { marginTop: 10 },
    saveBtn: { backgroundColor: colors.primary, borderRadius: 20, height: 64, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 },
    saveBtnText: { color: colors.primaryText, fontWeight: "900", fontSize: 16 },
});
