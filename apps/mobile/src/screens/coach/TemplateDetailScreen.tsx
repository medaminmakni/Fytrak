import { forwardChevron } from "../../utils/rtl";
import i18n from "../../i18n";
import { ToastService } from "../../components/Toast";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Image,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View
} from "react-native";
import { useLocaleFormat } from "../../i18n/useLocaleFormat";
import { ScreenShell } from "../../components/ScreenShell";
import { colors } from "../../theme/colors";
import { getClientTodayDateKey } from "../../utils/dateKeys";
import { prescriptionSets } from "../../features/workouts/prescriptionSets";
import { exerciseSummary } from "../../features/programs/sessionEditor";
import { formatRest, parseRestSeconds } from "../../features/shared/restValue";
import { Ionicons } from "@expo/vector-icons";
import { auth, db } from "../../config/firebase";
import { doc, getDoc, deleteDoc } from "firebase/firestore";
import { useNavigation, useRoute } from "@react-navigation/native";
import { CoachTemplate, subscribeToCoachTrainees, saveProgram } from "../../services/userSession";
import { exerciseLabel } from "../../features/workouts/exerciseNames";

/** Two initials, same rule as the clients screen. */
const initialsFor = (name: string): string => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export function TemplateDetailScreen() {
    const route = useRoute<any>();
    const navigation = useNavigation<any>();
    const { t, formatDate, tCount } = useLocaleFormat();
    const { templateId = "", type = "workout" } = route.params ?? {};

    const [template, setTemplate] = useState<CoachTemplate | null>(null);
    const [trainees, setTrainees] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [pickerVisible, setPickerVisible] = useState(false);
    const [isAssigning, setIsAssigning] = useState(false);

    useEffect(() => {
        const user = auth.currentUser;
        if (!user) return;

        const fetchTemplate = async () => {
            try {
                const ref = doc(db, "users", user.uid, "templates", templateId);
                const snap = await getDoc(ref);
                if (snap.exists()) {
                    setTemplate({ id: snap.id, ...snap.data() } as CoachTemplate);
                }
            } catch (error) {
                console.error(error);
                ToastService.error(t("forms.template.loadFailed"), t("forms.common.tryAgain"));
            } finally {
                setIsLoading(false);
            }
        };

        const unsubTrainees = subscribeToCoachTrainees(user.uid, (data) => {
            setTrainees(data.filter(t => t.assignmentStatus === "assigned"));
        });

        fetchTemplate();
        return () => unsubTrainees();
    }, [templateId]);

    const handleAssign = async (trainee: any) => {
        if (!template) return;

        /*
         * A PROGRAM is assigned here too, like a workout or a meal.
         *
         * It was opening the builder instead, on the reasoning that a program
         * needs a start date. That reasoning was right about the fact and
         * wrong about the remedy: the builder now defaults to today, so the
         * date was never actually being asked for — the coach was just made to
         * walk through a form to accept a default.
         *
         * Assigned from today, with the date named in the confirmation so it
         * is a stated fact rather than a hidden one. The confirm exists
         * because a program is weeks long: a workout lands on one day and is
         * cheap to redo, a twelve-week block is not.
         */
        if (type === "program") {
            const user = auth.currentUser;
            if (!user) return;
            const startDateKey = getClientTodayDateKey(trainee.timezone ?? null);
            const weeks = Array.isArray(template.data?.weeks) ? template.data.weeks : [];

            if (weeks.length === 0) {
                ToastService.error(t("forms.template.nothing"), t("forms.template.noWeeks"));
                return;
            }

            setPickerVisible(false);
            ToastService.confirm({
                title: t("forms.template.startFor", { name: trainee.name || t("forms.common.thisClient") }),
                message: t("forms.template.startMessage", {
                    title: template.title,
                    weeks: tCount("forms.unit.weeks", weeks.length),
                    date: formatDate(startDateKey) ?? startDateKey,
                }),
                confirmLabel: t("forms.template.start"),
                onConfirm: async () => {
                    try {
                        setIsAssigning(true);
                        await saveProgram(user.uid, trainee.id, {
                            title: template.title,
                            description: template.data?.description ?? "",
                            level: template.data?.level ?? "INTERMEDIATE",
                            durationWeeks: template.data?.durationWeeks ?? weeks.length,
                            weeks,
                            startDateKey,
                        });
                        ToastService.success(
                            t("forms.template.assigned"),
                            t("forms.template.assignedHelp", {
                                name: trainee.name || t("forms.common.thisClient"),
                                date: formatDate(startDateKey) ?? startDateKey,
                            }),
                        );
                    } catch (error) {
                        console.error(error);
                        ToastService.error(t("forms.template.notAssigned"), t("forms.common.tryAgain"));
                    } finally {
                        setIsAssigning(false);
                    }
                },
            });
            return;
        }

        /*
         * Opens the prescribe screen, filled in and dated today.
         *
         * This used to save on the first tap with no date. An undated workout is
         * offered ahead of the client's program every day until it is done, which
         * the coach was never told. Here they check the day before it is sent.
         */
        setPickerVisible(false);
        navigation.navigate(type === "workout" ? "PrescribeWorkout" : "PrescribeMeal", {
            traineeId: trainee.id,
            traineeName: trainee.name ?? "",
            initialDateKey: getClientTodayDateKey(trainee.timezone ?? null),
            template,
        });
    };

    const handleDelete = () => {
        ToastService.confirm({
            title: t("forms.template.deleteTitle"),
            message: t("forms.template.deleteMessage"),
            confirmLabel: t("forms.common.delete"),
            destructive: true,
            onConfirm: async () => {
                const user = auth.currentUser;
                if (!user) return;
                try {
                    const ref = doc(db, "users", user.uid, "templates", templateId);
                    await deleteDoc(ref);
                    navigation.goBack();
                } catch (error) {
                    console.error("[TemplateDetail] Delete failed:", error);
                    ToastService.error(t("forms.template.notDeleted"), t("forms.common.tryAgain"));
                }
            },
        });
    };

    const [searchQuery, setSearchQuery] = useState("");

    const filteredTrainees = trainees.filter(person =>
        (person.name || "").toLowerCase().includes(searchQuery.toLowerCase())
    );

    if (isLoading) {
        return (
            <ScreenShell title={t("forms.template.loading")} contentStyle={styles.center}>
                <ActivityIndicator color={colors.primary} />
            </ScreenShell>
        );
    }

    if (!template) {
        return (
            <ScreenShell title={t("forms.template.notFound")}>{null}</ScreenShell>
        );
    }

    return (
        <ScreenShell
            title={template.title}
            subtitle={t(`forms.template.kind.${type === "workout" || type === "program" ? type : "meal"}`)}
            contentStyle={styles.shellContent}
            rightActionIcon="trash-outline"
            rightActionLabel={t("a11y.deleteItem", { name: template.title })}
            onRightAction={handleDelete}
        >
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
                {type === "workout" ? (
                    <View style={styles.section}>
                        <Text style={styles.label}>{t("forms.common.exercises")}</Text>
                        {template.data.exercises?.map((ex: any, idx: number) => (
                            <View key={idx} style={styles.exerciseRow}>
                                <View style={styles.indexCircle}>
                                    <Text style={styles.indexText}>{idx + 1}</Text>
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.exName}>{exerciseLabel(ex.name)}</Text>
                                    {/*
                                      Described from `suggestedSets` via the
                                      shared summariser, not from the old
                                      `targetSets`/`targetReps` pair.

                                      Those two fields cannot express what a
                                      template now holds — per-set weights, RPE,
                                      bodyweight or timed work — so reading them
                                      directly printed "undefined sets •
                                      undefined reps" for anything built with
                                      the current editor. `prescriptionSets`
                                      bridges older templates, so both shapes
                                      render.
                                    */}
                                    <Text style={styles.exMeta}>
                                        {[
                                            exerciseSummary({ suggestedSets: prescriptionSets(ex) } as never).text,
                                            formatRest(parseRestSeconds(ex.restTime)) ? t("forms.unit.rest", { value: formatRest(parseRestSeconds(ex.restTime)) }) : null,
                                        ].filter(Boolean).join(" · ")}
                                    </Text>
                                </View>
                            </View>
                        ))}
                    </View>
                ) : type === "program" ? (
                    <View style={styles.section}>
                        <Text style={styles.label}>{t("forms.template.structure")}</Text>
                        {/*
                          Counted from the stored weeks, not from
                          `durationWeeks`. The two disagree when a coach shortens
                          a program after building it, and the count is what the
                          template actually contains.
                        */}
                        {(Array.isArray(template.data?.weeks) ? template.data.weeks : []).map((week: any, idx: number) => {
                            const sessions = Array.isArray(week?.sessions) ? week.sessions : [];
                            return (
                                <View key={week?.id ?? idx} style={styles.exerciseRow}>
                                    <View style={styles.indexCircle}>
                                        <Text style={styles.indexText}>{week?.weekNumber ?? idx + 1}</Text>
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.exName}>{week?.title?.trim() || t("forms.program.week", { number: week?.weekNumber ?? idx + 1 })}</Text>
                                        <Text style={styles.exMeta}>
                                            {tCount("forms.unit.sessions", sessions.length)}
                                            {sessions.length > 0
                                                ? ` · ${tCount("forms.unit.exercises", sessions.reduce((n: number, session: any) => n + (session?.exercises?.length ?? 0), 0))}`
                                                : ""}
                                        </Text>
                                    </View>
                                </View>
                            );
                        })}
                        {(!Array.isArray(template.data?.weeks) || template.data.weeks.length === 0) && (
                            <Text style={styles.exMeta}>{t("forms.template.noWeeks")}</Text>
                        )}
                    </View>
                ) : (
                    <View style={styles.section}>
                        <Text style={styles.label}>{t("forms.template.mealDetails")}</Text>
                        <View style={styles.mealCard}>
                            <Text style={styles.mealDesc}>{template.data.description || t("forms.template.noDescription")}</Text>
                            <View style={styles.macroRow}>
                                <View style={styles.macroItem}>
                                    <Text style={styles.macroVal}>{template.data.macros?.calories || 0}</Text>
                                    <Text style={styles.macroLabel}>{t("mealForm.calories")}</Text>
                                </View>
                                <View style={styles.macroItem}>
                                    <Text style={styles.macroVal}>{t("forms.template.grams", { value: template.data.macros?.protein || 0 })}</Text>
                                    <Text style={styles.macroLabel}>{t("mealForm.protein")}</Text>
                                </View>
                            </View>
                        </View>
                    </View>
                )}

                <View style={styles.footer}>
                    <Pressable accessibilityRole="button"
                        style={[styles.primaryBtn, { backgroundColor: colors.surfaceInset, borderWidth: 1, borderColor: "#333", marginBottom: 12 }]}
                        onPress={() => (type === "program"
                            ? navigation.navigate("CreateProgram", { templateMode: true, template })
                            : navigation.navigate("CreateTemplate", { type: type as "workout" | "meal", template }))}
                    >
                        <Text style={[styles.primaryBtnText, { color: "#fff" }]}>{t("forms.template.edit")}</Text>
                        <Ionicons name="create-outline" size={20} color="#fff" />
                    </Pressable>

                    <Pressable accessibilityRole="button" style={styles.primaryBtn} onPress={() => setPickerVisible(true)}>
                        {/* "Start" not "assign": the coach still has a start
                            date to choose and a review gate to pass. */}
                        <Text style={styles.primaryBtnText}>{t("forms.template.give")}</Text>
                        <Ionicons name="people" size={20} color={colors.primaryText} />
                    </Pressable>
                </View>
            </ScrollView>

            <Modal visible={pickerVisible} animationType="fade" transparent={true}>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>{t("forms.template.chooseClient")}</Text>
                            <Pressable accessibilityRole="button" accessibilityLabel={i18n.t("a11y.close")} onPress={() => setPickerVisible(false)} style={styles.closeBtn}>
                                <Ionicons name="close" size={24} color="#fff" />
                            </Pressable>
                        </View>

                        <View style={styles.modalSearch}>
                            <Ionicons name="search" size={18} color={colors.iconFaint} />
                            <TextInput accessibilityLabel={t("forms.template.searchClients")}
                                style={styles.modalSearchInput}
                                placeholder={t("forms.template.searchClients")}
                                placeholderTextColor={colors.textMuted}
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                            />
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                            {filteredTrainees.length === 0 ? (
                                <Text style={styles.emptyText}>
                                    {searchQuery ? t("forms.template.noClientMatch") : t("forms.template.noClients")}
                                </Text>
                            ) : (
                                filteredTrainees.map(person => (
                                    <Pressable accessibilityRole="button"
                                        key={person.id}
                                        style={styles.traineeItem}
                                        onPress={() => handleAssign(person)}
                                        disabled={isAssigning}
                                    >
                                        {/*
                                          The photo, when the client has one.
                                          `subscribeToCoachTrainees` already
                                          returns `profileImageUrl` — this list
                                          simply never read it, so every client
                                          showed as a letter while the clients
                                          screen showed their face.
                                        */}
                                        <View style={styles.avatarMini}>
                                            {person.profileImageUrl ? (
                                                <Image
                                                    source={{ uri: person.profileImageUrl }}
                                                    style={styles.avatarImage}
                                                    accessibilityLabel={t("forms.template.photoOf", { name: person.name || t("forms.common.thisClient") })}
                                                />
                                            ) : (
                                                <Text style={styles.avatarTxt}>{initialsFor(person.name || "")}</Text>
                                            )}
                                        </View>
                                        <Text style={styles.traineeName}>{person.name || t("forms.common.noName")}</Text>
                                        <Ionicons name={forwardChevron} size={18} color={colors.iconFaint} />
                                    </Pressable>
                                ))
                            )}
                        </ScrollView>
                        {isAssigning && (
                            <View style={styles.loadingOverlay}>
                                <ActivityIndicator color={colors.primary} />
                            </View>
                        )}
                    </View>
                </View>
            </Modal>
        </ScreenShell>
    );
}

const styles = StyleSheet.create({
    shellContent: { paddingBottom: 0 },
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
    scroll: { paddingBottom: 60, gap: 24, marginTop: 10 },
    section: { gap: 16 },
    label: {
        color: colors.primary,
        fontSize: 12,
        fontWeight: "900",
    },
    exerciseRow: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: colors.surface,
        padding: 16,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: colors.surfaceInset,
        gap: 16,
    },
    indexCircle: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: colors.surfaceInset,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: "#333",
    },
    indexText: { color: colors.textMuted, fontSize: 13, fontWeight: "800" },
    exName: { color: "#fff", fontSize: 16, fontWeight: "700" },
    exMeta: { color: colors.textMuted, fontSize: 13, fontWeight: "500", marginTop: 2 },
    mealCard: {
        backgroundColor: colors.surface,
        padding: 20,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: colors.surfaceInset,
        gap: 20,
    },
    mealDesc: { color: "#fff", fontSize: 15, lineHeight: 22, fontWeight: "500" },
    macroRow: { flexDirection: "row", gap: 20 },
    macroItem: { flex: 1, gap: 4 },
    macroVal: { color: colors.primary, fontSize: 18, fontWeight: "900" },
    macroLabel: { color: colors.textMuted, fontSize: 12, fontWeight: "800" },
    footer: { marginTop: 10 },
    primaryBtn: {
        backgroundColor: colors.primary,
        height: 60,
        borderRadius: 18,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
    },
    primaryBtnText: { color: colors.primaryText, fontWeight: "900", fontSize: 15 },
    modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.85)", justifyContent: "flex-end" },
    modalContent: {
        backgroundColor: "#000",
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        height: "60%",
        padding: 24,
        borderWidth: 1,
        borderColor: colors.surfaceInset,
    },
    modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
    modalTitle: { color: "#fff", fontSize: 20, fontWeight: "900" },
    closeBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceInset, alignItems: "center", justifyContent: "center" },
    traineeItem: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: colors.surface,
        padding: 16,
        borderRadius: 20,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: "#222",
        gap: 16,
    },
    /* `overflow: hidden` clips the photo to the circle; without it the image
       renders as a square over the rounded background. */
    avatarMini: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceInset, alignItems: "center", justifyContent: "center", overflow: "hidden" },
    avatarImage: { width: "100%", height: "100%" },
    avatarTxt: { color: colors.text, fontWeight: "900", fontSize: 16 },
    traineeName: { flex: 1, color: "#fff", fontSize: 16, fontWeight: "700" },
    emptyText: { color: colors.textMuted, textAlign: "center", marginTop: 40, fontSize: 15 },
    modalSearch: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: colors.surface,
        borderRadius: 16,
        paddingHorizontal: 16,
        height: 52,
        gap: 12,
        borderWidth: 1,
        borderColor: colors.surfaceInset,
        marginBottom: 20,
    },
    modalSearchInput: {
        flex: 1,
        color: "#fff",
        fontSize: 15,
        fontWeight: "600",
    },
    loadingOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.7)", alignItems: "center", justifyContent: "center", borderRadius: 32 },
});
