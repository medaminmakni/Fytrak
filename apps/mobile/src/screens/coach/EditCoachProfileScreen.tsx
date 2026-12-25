import { useTranslation } from "react-i18next";
import { specialtyKey } from "../../features/coaching/specialties";
import i18n from "../../i18n";
import { ToastService } from "../../components/Toast";
import { useState } from "react";
import {
    StyleSheet,
    Text,
    View,
    ScrollView,
    TextInput,
    Pressable,
    ActivityIndicator
} from "react-native";
import { useScrollToFocusedInput } from "../../hooks/useScrollToFocusedInput";
import { ScreenShell } from "../../components/ScreenShell";
import { colors } from "../../theme/colors";
import { Ionicons } from "@expo/vector-icons";
import { UserProfile } from "../../services/userSession";
import { auth, db } from "../../config/firebase";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { useNavigation } from "@react-navigation/native";
import { useEffect } from "react";

export function EditCoachProfileScreen() {
    const { t } = useTranslation();
  /* Android resizes for the keyboard but does not scroll the focused
     field into view; this does. See the hook for why. */
  const { scrollRef, onScroll } = useScrollToFocusedInput();

    const navigation = useNavigation<any>();
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    const [name, setName] = useState("");
    const [bio, setBio] = useState("");
    const [experience, setExperience] = useState(0);
    const [specialties, setSpecialties] = useState<string[]>([]);
    const [newSpecialty, setNewSpecialty] = useState("");

    useEffect(() => {
        const fetchProfile = async () => {
            const user = auth.currentUser;
            if (!user) return;

            try {
                const ref = doc(db, "users", user.uid);
                const snap = await getDoc(ref);
                if (snap.exists()) {
                    const data = snap.data() as UserProfile;
                    setName(data.name || "");
                    if (data.coachProfile) {
                        setBio(data.coachProfile.bio || "");
                        setExperience(Number(data.coachProfile.experience) || 0);
                        setSpecialties(data.coachProfile.specialties || []);
                    }
                }
            } catch (error) {
                console.error(error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchProfile();
    }, []);

    const handleAddSpecialty = () => {
        if (!newSpecialty.trim()) return;
        if (specialties.includes(newSpecialty.trim())) {
            setNewSpecialty("");
            return;
        }
        setSpecialties([...specialties, newSpecialty.trim()]);
        setNewSpecialty("");
    };

    const removeSpecialty = (s: string) => {
        setSpecialties(specialties.filter(item => item !== s));
    };

    const handleSave = async () => {
        if (!name.trim() || !bio.trim() || specialties.length === 0) {
            ToastService.error(t("forms.profile.missing"), t("forms.profile.missingHelp"));
            return;
        }

        try {
            setIsSaving(true);
            const user = auth.currentUser;
            if (!user) return;

            const ref = doc(db, "users", user.uid);
            await setDoc(ref, {
                name: name.trim(),
                coachProfile: {
                    bio: bio.trim(),
                    experience: experience,
                    specialties
                },
                updatedAt: serverTimestamp()
            }, { merge: true });

            ToastService.success(t("forms.profile.saved"), t("forms.profile.savedHelp"));
            navigation.goBack();
        } catch (error) {
            console.error(error);
            ToastService.error(t("forms.common.notSaved"), t("forms.common.tryAgain"));
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) return (
        <ScreenShell title={t("forms.profile.editTitle")} centered>
            <ActivityIndicator color={colors.primary} />
        </ScreenShell>
    );

    return (
        <ScreenShell
            title={t("forms.profile.editTitle")}
            subtitle={t("forms.profile.setupHelp")}
            contentStyle={styles.shellContent}
        >
            <ScrollView
                ref={scrollRef}
                onScroll={onScroll}
                scrollEventThrottle={16}
                showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
                <View style={styles.section}>
                    <Text style={styles.label}>{t("forms.profile.name")}</Text>
                    <TextInput accessibilityLabel={t("forms.profile.name")}
                        style={styles.input}
                        placeholder={t("forms.profile.nameExample")}
                        placeholderTextColor={colors.textDim}
                        value={name}
                        onChangeText={setName}
                    />
                </View>

                <View style={styles.section}>
                    <Text style={styles.label}>{t("forms.profile.bio")}</Text>
                    <TextInput accessibilityLabel={t("forms.profile.bio")}
                        style={[styles.input, styles.textArea]}
                        placeholder={t("forms.profile.bioExample")}
                        placeholderTextColor={colors.textDim}
                        multiline
                        numberOfLines={4}
                        value={bio}
                        onChangeText={setBio}
                    />
                </View>

                <View style={styles.section}>
                    <Text style={styles.label}>{t("forms.profile.years")}</Text>
                    <View style={styles.stepperContainer}>
                        <Pressable accessibilityRole="button" accessibilityLabel={i18n.t("a11y.decrease", { label: t("forms.profile.years") })}
                            style={styles.stepperBtn}
                            onPress={() => setExperience(Math.max(0, experience - 1))}
                        >
                            <Ionicons name="remove" size={24} color={colors.primary} />
                        </Pressable>
                        <View style={styles.stepperValue}>
                            <Text style={styles.stepperText}>{experience}</Text>
                            <Text style={styles.stepperSubtext}>{t("forms.profile.yearsUnit")}</Text>
                        </View>
                        <Pressable accessibilityRole="button" accessibilityLabel={i18n.t("a11y.increase", { label: t("forms.profile.years") })}
                            style={styles.stepperBtn}
                            onPress={() => setExperience(experience + 1)}
                        >
                            <Ionicons name="add" size={24} color={colors.primary} />
                        </Pressable>
                    </View>
                </View>

                <View style={styles.section}>
                    <Text style={styles.label}>{t("forms.profile.specialties")}</Text>
                    <View style={styles.specialtyInputRow}>
                        <TextInput accessibilityLabel={t("forms.profile.addSpecialty")}
                            style={[styles.input, { flex: 1, marginBottom: 0 }]}
                            placeholder={t("forms.profile.addSpecialty")}
                            placeholderTextColor={colors.textDim}
                            value={newSpecialty}
                            onChangeText={setNewSpecialty}
                            onSubmitEditing={handleAddSpecialty}
                        />
                        <Pressable accessibilityRole="button" accessibilityLabel={t("forms.profile.addSpecialty")} style={styles.addMiniBtn} onPress={handleAddSpecialty}>
                            <Ionicons name="add" size={24} color={colors.primaryText} />
                        </Pressable>
                    </View>

                    <View style={styles.tagGrid}>
                        {specialties.map(s => (
                            <Pressable accessibilityRole="button"
                                key={s}
                                style={styles.tag}
                                onPress={() => removeSpecialty(s)}
                            >
                                <Text style={styles.tagText}>{specialtyKey(s) ? t(specialtyKey(s) as string) : s}</Text>
                                <Ionicons name="close-circle" size={14} color={colors.primary} style={{ marginStart: 4 }} />
                            </Pressable>
                        ))}
                    </View>
                </View>

                <View style={styles.footer}>
                    <Pressable accessibilityRole="button"
                        style={[styles.saveBtn, isSaving && { opacity: 0.7 }]}
                        onPress={handleSave}
                        disabled={isSaving}
                    >
                        {isSaving ? <ActivityIndicator color={colors.primaryText} /> : (
                            <>
                                <Text style={styles.saveBtnText}>{t("forms.profile.save")}</Text>
                                <Ionicons name="checkmark-done" size={20} color={colors.primaryText} />
                            </>
                        )}
                    </Pressable>
                </View>
            </ScrollView>
        </ScreenShell>
    );
}

const styles = StyleSheet.create({
    shellContent: { paddingBottom: 0 },
    scroll: { paddingBottom: 60, gap: 24, marginTop: 10 },
    section: { gap: 10 },
    label: {
        color: colors.primary,
        fontSize: 12,
        fontWeight: "900",
        paddingStart: 4,
    },
    input: {
        backgroundColor: colors.surface,
        borderRadius: 16,
        padding: 16,
        color: "#fff",
        fontSize: 15,
        borderWidth: 1,
        borderColor: colors.surfaceInset,
        marginBottom: 4,
    },
    textArea: {
        height: 120,
        textAlignVertical: "top",
    },
    specialtyInputRow: {
        flexDirection: "row",
        gap: 12,
        alignItems: "center",
    },
    // Secondary to the save button, which is this screen's one accent.
    addMiniBtn: {
        width: 52,
        height: 52,
        borderRadius: 14,
        backgroundColor: colors.surfaceInset,
        alignItems: "center",
        justifyContent: "center",
    },
    tagGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
        marginTop: 4,
    },
    tag: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: colors.surfaceInset,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: "#333",
    },
    tagText: {
        color: colors.primary,
        fontSize: 13,
        fontWeight: "700",
    },
    footer: {
        marginTop: 20,
    },
    saveBtn: {
        backgroundColor: colors.primary,
        borderRadius: 20,
        height: 60,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
    },
    saveBtnText: {
        color: colors.primaryText,
        fontWeight: "900",
        fontSize: 15,
    },
    stepperContainer: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: colors.surface,
        borderRadius: 20,
        padding: 8,
        borderWidth: 1,
        borderColor: colors.surfaceInset,
        justifyContent: "space-between",
    },
    stepperBtn: {
        width: 50,
        height: 50,
        borderRadius: 15,
        backgroundColor: colors.surfaceInset,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: "#333",
    },
    stepperValue: {
        alignItems: "center",
        flex: 1,
    },
    stepperText: {
        color: "#fff",
        fontSize: 24,
        fontWeight: "900",
    },
    stepperSubtext: {
        color: colors.primary,
        fontSize: 12,
        fontWeight: "800",
        marginTop: -2,
    },
});
