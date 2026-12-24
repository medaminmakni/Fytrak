import { useTranslation } from "react-i18next";
import { forwardChevron } from "../../utils/rtl";
import i18n from "../../i18n";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View, Pressable, ActivityIndicator, TextInput } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { ScreenShell } from "../../components/ScreenShell";
import { colors } from "../../theme/colors";
import { iconSize } from "../../theme/tokens";
import { Ionicons } from "@expo/vector-icons";
import { auth } from "../../config/firebase";
import { subscribeToCoachTemplates, CoachTemplate } from "../../services/userSession";
import { templateSummary } from "../../features/plans/templateSummary";

export function CoachLibraryScreen() {
    const { t: tr } = useTranslation();
    const [templates, setTemplates] = useState<CoachTemplate[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<"workout" | "meal" | "program">("workout");
    const [searchQuery, setSearchQuery] = useState("");

    const navigation = useNavigation<any>();

    useEffect(() => {
        const user = auth.currentUser;
        if (!user) return;

        const unsubscribe = subscribeToCoachTemplates(user.uid, activeTab, (data) => {
            setTemplates(data);
            setIsLoading(false);
        });

        return () => unsubscribe();
    }, [activeTab]);

    const filteredTemplates = templates.filter(t =>
        t.title.toLowerCase().includes(searchQuery.toLowerCase())
    );

    /*
     * Programs are built in the PROGRAM builder, not the template editor.
     *
     * A program is weeks of sessions of exercises; CreateTemplate edits a flat
     * exercise list. Sending programs there would have meant a fourth builder.
     * `templateMode` opens the real one with no client and no start date.
     */
    const openCreate = () => {
        if (activeTab === "program") {
            navigation.navigate("CreateProgram", { templateMode: true });
            return;
        }
        navigation.navigate("CreateTemplate", { type: activeTab });
    };

    return (
        <ScreenShell
            title={tr("forms.shelf.title")}
            subtitle={tr("forms.shelf.subtitle")}
            contentStyle={styles.shellContent}
        >
            <View style={styles.headerRow}>
                <View style={styles.tabs}>
                    <Pressable accessibilityRole="button" accessibilityState={{ selected: activeTab === "workout" }}
                        style={[styles.tab, activeTab === "workout" && styles.tabActive]}
                        onPress={() => { setIsLoading(true); setActiveTab("workout"); }}
                    >
                        <Text style={[styles.tabText, activeTab === "workout" && styles.tabTextActive]}>{tr("forms.shelf.tab.workout")}</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityState={{ selected: activeTab === "meal" }}
                        style={[styles.tab, activeTab === "meal" && styles.tabActive]}
                        onPress={() => { setIsLoading(true); setActiveTab("meal"); }}
                    >
                        <Text style={[styles.tabText, activeTab === "meal" && styles.tabTextActive]}>{tr("forms.shelf.tab.meal")}</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityState={{ selected: activeTab === "program" }}
                        style={[styles.tab, activeTab === "program" && styles.tabActive]}
                        onPress={() => { setIsLoading(true); setActiveTab("program"); }}
                    >
                        <Text style={[styles.tabText, activeTab === "program" && styles.tabTextActive]}>{tr("forms.shelf.tab.program")}</Text>
                    </Pressable>
                </View>

                <Pressable accessibilityRole="button" accessibilityLabel={i18n.t("a11y.create")}
                    style={styles.addIconBtn}
                    onPress={openCreate}
                >
                    <Ionicons name="add" size={26} color={colors.primary} />
                </Pressable>
            </View>

            <View style={styles.searchBar}>
                <Ionicons name="search" size={18} color={colors.iconFaint} />
                <TextInput accessibilityLabel={tr(`forms.shelf.search.${activeTab}`)}
                    style={styles.searchInput}
                    placeholder={tr(`forms.shelf.search.${activeTab}`)}
                    placeholderTextColor={colors.textMuted}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                />
            </View>

            {isLoading ? (
                <View style={styles.loader}><ActivityIndicator color={colors.primary} /></View>
            ) : (
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
                    {filteredTemplates.length === 0 ? (
                        <View style={styles.emptyBox}>
                            <View style={styles.iconCircle}>
                                <Ionicons
                                    name={activeTab === "workout" ? "barbell-outline" : activeTab === "program" ? "calendar-outline" : "nutrition-outline"}
                                    size={40}
                                    color="#333"
                                />
                            </View>
                            <Text style={styles.emptyTitle}>{tr(searchQuery ? "forms.shelf.noMatch" : "forms.shelf.nothing")}</Text>
                            <Text style={styles.emptyText}>
                                {searchQuery
                                    ? tr("forms.shelf.noMatchHelp")
                                    : tr(`forms.shelf.empty.${activeTab}`)}
                            </Text>
                        </View>
                    ) : (
                        <View style={styles.grid}>
                            {filteredTemplates.map(t => (
                                <Pressable accessibilityRole="button"
                                    key={t.id}
                                    style={styles.templateCard}
                                    onPress={() => navigation.navigate("TemplateDetail", { templateId: t.id, type: t.type })}
                                >
                                    {/*
                                      Same neutral tile for both types. The icon
                                      carries the category — a green restaurant
                                      glyph beside a yellow barbell made colour
                                      mean "this is the food one", when green
                                      means a goal was met everywhere else in
                                      the app.
                                    */}
                                    <View style={styles.cardIconBox}>
                                        <Ionicons
                                            name={t.type === "workout" ? "barbell" : t.type === "program" ? "calendar" : "restaurant"}
                                            size={iconSize.md}
                                            color={colors.textSecondary}
                                        />
                                    </View>
                                    <View style={styles.cardContent}>
                                        <Text style={styles.templateTitle} numberOfLines={1}>{t.title}</Text>
                                        <Text style={styles.templateMeta}>
                                            {/* One summariser for every kind — the
                                                picker and this list cannot disagree. */}
                                            {templateSummary(t)}
                                        </Text>
                                    </View>
                                    <Ionicons name={forwardChevron} size={16} color={colors.iconFaint} style={styles.cardArrow} />
                                </Pressable>
                            ))}
                            <Pressable accessibilityRole="button"
                                style={styles.addFullCard}
                                onPress={openCreate}
                            >
                                <View style={styles.addCircle}>
                                    <Ionicons name="add" size={24} color={colors.primary} />
                                </View>
                                <Text style={styles.addText}>{tr(`forms.shelf.create.${activeTab}`)}</Text>
                            </Pressable>
                        </View>
                    )}
                </ScrollView>
            )}
        </ScreenShell>
    );
}



const styles = StyleSheet.create({
    shellContent: {
        paddingBottom: 0,
    },
    headerRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginTop: 10,
        marginBottom: 10,
    },
    /*
     * Shrinks so the add button always fits.
     *
     * Two tabs and a 44pt button fitted; three did not, and the button was
     * pushed against the screen edge. The tab row now gives up width before
     * the control does — a segment that is a few points narrower still reads,
     * a half-clipped button does not.
     */
    tabs: {
        flexDirection: "row",
        gap: 8,
        flexShrink: 1,
    },
    addIconBtn: {
        width: 44,
        height: 44,
        /* Never squeezed: it is the only way to create anything here. */
        flexShrink: 0,
        marginStart: 8,
        borderRadius: 12,
        backgroundColor: colors.surfaceInset,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: colors.surfaceInset,
    },
    tab: {
        /* 20 -> 14: buys back the width the third segment needs. */
        paddingHorizontal: 14,
        paddingVertical: 10,
        flexShrink: 1,
        borderRadius: 12,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.surfaceInset,
    },
    // Which segment you are on is state. The accent on this screen belongs
    // to creating a template.
    tabActive: {
        backgroundColor: colors.surfaceInset,
        borderColor: colors.surfaceInset,
    },
    tabText: {
        color: colors.textMuted,
        fontSize: 14,
        fontWeight: "700",
    },
    tabTextActive: {
        color: colors.text,
    },
    searchBar: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: colors.surface,
        borderRadius: 16,
        paddingHorizontal: 16,
        height: 52,
        gap: 12,
        borderWidth: 1,
        borderColor: colors.surfaceInset,
        marginBottom: 24,
    },
    searchInput: {
        flex: 1,
        color: "#ffffff",
        fontSize: 15,
        fontWeight: "600",
    },
    loader: {
        paddingTop: 40,
    },
    scroll: {
        paddingBottom: 100,
        gap: 24,
    },
    emptyBox: {
        backgroundColor: colors.surface,
        borderRadius: 28,
        padding: 30,
        alignItems: "center",
        borderWidth: 1,
        borderColor: colors.surfaceInset,
    },
    iconCircle: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: colors.surfaceInset,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 20,
    },
    emptyTitle: {
        color: "#ffffff",
        fontSize: 20,
        fontWeight: "900",
        marginBottom: 8,
    },
    emptyText: {
        color: colors.textMuted,
        fontSize: 14,
        textAlign: "center",
        lineHeight: 20,
        marginBottom: 24,
    },
    createBtn: {
        backgroundColor: colors.primary,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 24,
        paddingVertical: 14,
        borderRadius: 16,
        gap: 8,
    },
    createBtnText: {
        color: colors.primaryText,
        fontWeight: "900",
        fontSize: 13,
    },
    grid: {
        gap: 16,
    },
    templateCard: {
        backgroundColor: colors.surface,
        borderRadius: 24,
        padding: 16,
        paddingStart: 24,
        flexDirection: "row",
        alignItems: "center",
        borderWidth: 1,
        borderColor: colors.surfaceInset,
        overflow: "hidden",
    },
    // cardAccent removed with the green icon: a yellow bar down every workout
    // template was the other half of colour-as-category, and yellow is reserved
    // for the one next action on a screen.
    cardIconBox: {
        width: 48,
        height: 48,
        borderRadius: 14,
        backgroundColor: colors.surfaceInset,
        alignItems: "center",
        justifyContent: "center",
        marginEnd: 16,
    },
    cardContent: {
        flex: 1,
    },
    templateTitle: {
        color: "#ffffff",
        fontSize: 16,
        fontWeight: "800",
        marginBottom: 4,
    },
    templateMeta: {
        color: colors.textMuted,
        fontSize: 13,
        fontWeight: "600",
    },
    cardArrow: {
        marginStart: 8,
    },
    addFullCard: {
        height: 80,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: colors.surfaceInset,
        borderStyle: "dashed",
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 24,
        gap: 16,
    },
    addCircle: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: colors.surfaceInset,
        alignItems: "center",
        justifyContent: "center",
    },
    addText: {
        color: colors.textMuted,
        fontSize: 15,
        fontWeight: "700",
    },
});
