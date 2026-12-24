import { useLocaleFormat } from "../../i18n/useLocaleFormat";
import { forwardChevron } from "../../utils/rtl";
import { ToastService } from "../../components/Toast";
import {
    StyleSheet,
    Text,
    View,
    ScrollView,
    TextInput,
    Pressable,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform
} from "react-native";
import { ScreenShell } from "../../components/ScreenShell";
import { ExerciseDetailSheet } from "../../components/ExerciseDetailSheet";
import { colors } from "../../theme/colors";
import { RestField } from "../../components/RestField";
import { parseRestSeconds, restToLegacyString } from "../../features/shared/restValue";
import { WorkoutExerciseCard } from "../../components/WorkoutExerciseCard";
import { prescriptionSets } from "../../features/workouts/prescriptionSets";
import { applySetType, nextSetFrom } from "../../features/programs/sessionEditor";
import type { WorkoutSet, ProgramSuggestedSetShape } from "../../types/domain";

// Moved to features/workouts/prescriptionRow so the template editor uses the
// same translation rather than a second copy of it.
import { asRowSet, TARGET_FIELD } from "../../features/workouts/prescriptionRow";
import { Ionicons } from "@expo/vector-icons";
import type { WorkoutSetType } from "../../services/userSession";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useWorkoutPrescriptionBuilder } from "../../hooks/useWorkoutPrescriptionBuilder";
import { TemplateLibraryModal } from "../../components/coach/TemplateLibraryModal";
import { ExerciseSearchModal } from "../../features/workouts/components/ExerciseSearchModal";
import { Typography } from "../../components/Typography";
import { DateField } from "../../components/DateField";

export function PrescribeWorkoutScreen() {
    const { t, formatDate } = useLocaleFormat();
    const route = useRoute<any>();
    const navigation = useNavigation<any>();
    const { traineeId = "", traineeName = "", initialDateKey = "" } = route.params ?? {};
    /*
     * Present only when the coach came through Adjust plan. Undefined is the
     * ordinary prescribing flow, which is unchanged in every respect.
     */
    const revision = route.params?.revision ?? null;

    const {
        title,
        setTitle,
        scheduledDate,
        setScheduledDate,
        isAdjustment,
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
        loadMoreExercises,
        hasMoreExercises,
        isLoadingMoreExercises,
        retryExerciseSearch,
        applyTemplate,
        findExerciseInfo,
        applyExerciseSelection,
        addCustomExercise,
        addExercise,
        updateExercise,
        removeExercise,
        handleSave
    } = useWorkoutPrescriptionBuilder(traineeId, navigation, revision, initialDateKey, route.params?.template ?? null);

    return (
        <ScreenShell
            keyboardAvoiding={false}
            title={t("forms.prescribe.workoutTitle")}
            subtitle={t("forms.prescribe.for", { name: traineeName || t("forms.common.thisClient") })}
            contentStyle={styles.shellContent}
        >
            <KeyboardAvoidingView 
                behavior={Platform.OS === "ios" ? "padding" : undefined}
                style={{ flex: 1 }}
                keyboardVerticalOffset={Platform.OS === "ios" ? 100 : 0}
            >
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
                    
                    {/* LIBRARY SHORTCUT */}
                    <Pressable accessibilityRole="button"
                        style={styles.card}
                        onPress={() => templates.length > 0 ? setLibModalVisible(true) : ToastService.error(t("forms.prescribe.libraryEmpty"), t("forms.prescribe.libraryEmptyWorkout"))}
                    >
                        <View style={styles.cardHeader}>
                            <Ionicons name="library" size={18} color={colors.primary} />
                            <Typography variant="h2">{t("forms.prescribe.library")}</Typography>
                        </View>
                        <View style={styles.libContent}>
                            <Typography variant="bodySmall" color={colors.textMuted}>{t("forms.prescribe.libraryCount", { count: templates.length })}</Typography>
                            <Ionicons name={forwardChevron} size={16} color={colors.iconFaint} />
                        </View>
                    </Pressable>

                    {/* ROUTINE CONFIG */}
                    <View style={styles.card}>
                        <View style={styles.cardHeader}>
                            <Ionicons name="create" size={18} color={colors.primary} />
                            <Typography variant="h2">{t("forms.prescribe.details")}</Typography>
                        </View>
                        <View style={styles.inputGroup}>
                            <Typography variant="label" color={colors.textMuted} style={{ fontSize: 12 }}>{t("forms.prescribe.name")}</Typography>
                            <TextInput accessibilityLabel={t("forms.prescribe.name")}
                                placeholder={t("forms.prescribe.workoutExample")}
                                placeholderTextColor={colors.textDim}
                                style={styles.textInput}
                                value={title}
                                onChangeText={setTitle}
                            />
                        </View>
                        <View style={styles.inputGroup}>
                            <Typography variant="label" color={colors.textMuted} style={{ fontSize: 12 }}>
                                {isAdjustment ? t("forms.prescribe.replacing") : t("forms.prescribe.date")}
                            </Typography>
                            {/*
                              Locked on an adjustment. The revision record and
                              this prescription must name the same day; an
                              editable field is exactly how the two diverge, and
                              nothing downstream could detect it afterwards.
                            */}
                            <DateField
                                value={scheduledDate}
                                onChange={setScheduledDate}
                                disabled={isAdjustment}
                                clearable={!isAdjustment}
                                placeholder={t("forms.prescribe.noDate")}
                            />
                            <Typography variant="label" color={colors.textDim} style={{ fontSize: 12 }}>
                                {isAdjustment
                                    ? t("forms.prescribe.oneDay", { date: formatDate(scheduledDate) })
                                    : scheduledDate.trim()
                                        ? t("forms.prescribe.workoutDated", { date: formatDate(scheduledDate.trim()) })
                                        : t("forms.prescribe.workoutUndated")}
                            </Typography>
                            {isAdjustment && revision?.reason ? (
                                <Typography variant="label" color={colors.textDim} style={{ fontSize: 12 }}>
                                    {t("forms.prescribe.reason", { reason: revision.reason })}
                                </Typography>
                            ) : null}
                        </View>
                    </View>

                    {/* EXERCISE BUILDER */}
                    <View style={styles.builderCard}>
                        <View style={styles.cardHeader}>
                            <Ionicons name="list" size={18} color={colors.primary} />
                            <Typography variant="h2">{t("forms.common.exercises")}</Typography>
                        </View>

                        {exercises.map((ex, idx) => (
                            <WorkoutExerciseCard
                                key={idx}
                                mode="prescribe"
                                setTypes={["WEIGHT_REPS", "BODYWEIGHT", "TIME"]}
                                /*
                                 * Type is DERIVED from the sets, never read from
                                 * a second field. `ex.type` and the sets' own
                                 * type disagreed the moment one was written, and
                                 * the card happened to read the stale one.
                                 */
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
                                onOpenDetails={() => {
                                    const info = findExerciseInfo(ex.name);
                                    if (info) setSelectedExerciseInfo(info);
                                }}
                                onRemove={() => removeExercise(idx)}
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
                                    /*
                                     * `nextSetFrom`, not a bare copy of the last
                                     * element. The inline version carried stale
                                     * fields across a type change — duplicating a
                                     * TIME set kept the `targetReps` left over
                                     * from when it was WEIGHT_REPS — and handed
                                     * back the SAME object rather than a new one.
                                     * The program editor already used this.
                                     */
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
                            <Ionicons name="add" size={20} color={colors.primary} />
                            <Typography variant="label" color={colors.primary}>{t("forms.common.addExercise")}</Typography>
                        </Pressable>
                    </View>

                    {/* Template saving is a separate write. Keep adjustment
                        commit semantics limited to the atomic prescription +
                        revision pair so a template failure cannot invite a
                        duplicate adjustment retry. */}
                    {!isAdjustment ? (
                        <Pressable accessibilityRole="button"
                            style={[styles.card, saveAsTemplate && { borderColor: colors.primary }]}
                            onPress={() => setSaveAsTemplate(!saveAsTemplate)}
                        >
                            <View style={styles.templateRow}>
                                <Ionicons name={saveAsTemplate ? "checkbox" : "square-outline"} size={22} color={saveAsTemplate ? colors.primary : colors.iconFaint} />
                                <View style={{ flex: 1 }}>
                                    <Typography variant="h2" style={{ fontSize: 15 }}>{t("forms.prescribe.saveCopy")}</Typography>
                                    <Typography variant="label" color={colors.textMuted}>{t("forms.prescribe.saveCopyHelp")}</Typography>
                                </View>
                            </View>
                        </Pressable>
                    ) : null}

                    {/* FOOTER */}
                    <View style={styles.footer}>
                        <Pressable accessibilityRole="button"
                            style={[styles.primaryAction, isSubmitting && { opacity: 0.7 }]}
                            onPress={handleSave}
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? <ActivityIndicator color="#000" /> : (
                                <>
                                    <Typography style={{ color: "#000", fontWeight: '900', fontSize: 14 }}>
                                        {isAdjustment ? t("forms.prescribe.saveChange") : t("forms.prescribe.sendWorkout")}
                                    </Typography>
                                    <Ionicons name="send" size={16} color="#000" />
                                </>
                            )}
                        </Pressable>
                    </View>

                </ScrollView>
            </KeyboardAvoidingView>

            {/* MODALS */}
            <TemplateLibraryModal
                visible={libModalVisible}
                onClose={() => setLibModalVisible(false)}
                searchQuery={libSearchQuery}
                onSearchChange={setLibSearchQuery}
                filteredTemplates={filteredTemplates}
                onApplyTemplate={applyTemplate}
            />

            <ExerciseSearchModal
                visible={exerciseModalVisible}
                query={exerciseSearchQuery}
                onQueryChange={setExerciseSearchQuery}
                isSearching={isSearching}
                results={filteredExercises}
                searchFailure={searchFailure}
                onRetry={retryExerciseSearch}
                onLoadMore={loadMoreExercises}
                hasMore={hasMoreExercises}
                isLoadingMore={isLoadingMoreExercises}
                onClose={() => setExerciseModalVisible(false)}
                onOpenDetails={(exercise) => setSelectedExerciseInfo(exercise)}
                onSelectExercise={(exercise) => {
                    applyExerciseSelection(exercise);
                    setExerciseModalVisible(false);
                    setExerciseSearchQuery("");
                }}
                onAddCustom={(name) => {
                    addCustomExercise(name);
                    setExerciseModalVisible(false);
                    setExerciseSearchQuery("");
                }}
            />

            <ExerciseDetailSheet
                exercise={selectedExerciseInfo}
                isVisible={!!selectedExerciseInfo}
                onClose={() => setSelectedExerciseInfo(null)}
                primaryActionLabel={t("forms.prescribe.addToWorkout")}
                onPrimaryAction={(exercise) => {
                    applyExerciseSelection(exercise);
                    setSelectedExerciseInfo(null);
                    setExerciseModalVisible(false);
                    setExerciseSearchQuery("");
                }}
            />

        </ScreenShell>
    );
}

const styles = StyleSheet.create({
    shellContent: { paddingBottom: 0 },
    scroll: { paddingBottom: 100, gap: 16, marginTop: 10 },
    
    card: { backgroundColor: colors.surface, borderRadius: 24, padding: 20, borderWidth: 1, borderColor: "#333", gap: 16 },
    cardHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
    libContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flex: 1 },

    inputGroup: { gap: 8 },
    textInput: { backgroundColor: colors.bg, borderRadius: 16, padding: 16, color: '#fff', fontSize: 16, fontWeight: '700', borderWidth: 1, borderColor: colors.surfaceInset },

    builderCard: { backgroundColor: colors.surface, borderRadius: 24, padding: 18, borderWidth: 1, borderColor: "#333", gap: 16 },
    exerciseItem: { backgroundColor: colors.bg, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: colors.surfaceInset, gap: 16 },
    exTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    exIndexBox: { width: 24, height: 24, borderRadius: 6, backgroundColor: colors.surfaceInset, alignItems: 'center', justifyContent: 'center' },
    exIndexText: { color: colors.primary, fontSize: 12, fontWeight: '900' },
    exSelector: { flex: 1 },
    exActions: { flexDirection: 'row', gap: 8 },
    exActionIcon: { width: 32, height: 32, borderRadius: 8, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.surfaceInset },

    exParams: { flexDirection: 'row', gap: 10 },
    paramBox: { flex: 1, gap: 4 },
    paramLabel: { textAlign: 'center', fontSize: 12, fontWeight: '900' },
    paramInput: { backgroundColor: colors.surface, borderRadius: 10, paddingVertical: 10, textAlign: 'center', color: colors.primary, fontSize: 16, fontWeight: '900', borderWidth: 1, borderColor: colors.surfaceInset },

    addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, gap: 8, borderStyle: 'dashed', borderWidth: 1, borderColor: colors.surfaceInset, borderRadius: 16 },

    templateRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },

    footer: { marginTop: 8 },
    primaryAction: { backgroundColor: colors.primary, height: 60, borderRadius: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
});
