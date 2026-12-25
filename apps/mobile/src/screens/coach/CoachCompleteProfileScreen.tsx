import { useTranslation } from "react-i18next";
import { saveErrorText } from "../../i18n/say";
import { specialtyKey } from "../../features/coaching/specialties";
import i18n from "../../i18n";
import { useMemo, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
    ScrollView,
    KeyboardAvoidingView,
    Platform
} from "react-native";
import { useScrollToFocusedInput } from "../../hooks/useScrollToFocusedInput";
import { COACH_SPECIALTIES } from "../../features/coaching/specialties";
import { ScreenShell } from "../../components/ScreenShell";
import { colors } from "../../theme/colors";
import { Ionicons } from "@expo/vector-icons";
import type { CoachProfilePayload } from "../../services/userSession";

type CoachCompleteProfileScreenProps = {
    onComplete: (payload: CoachProfilePayload) => Promise<void>;
};

// One list with trainee discovery, so every filter there can match a coach.
const SPECIALTIES = COACH_SPECIALTIES;

export function CoachCompleteProfileScreen({ onComplete }: CoachCompleteProfileScreenProps) {
    const { t } = useTranslation();
  /* Android resizes for the keyboard but does not scroll the focused
     field into view; this does. See the hook for why. */
  const { scrollRef, onScroll } = useScrollToFocusedInput();

    const [bio, setBio] = useState("");
    const [experience, setExperience] = useState("");
    const [selectedSpecialties, setSelectedSpecialties] = useState<string[]>([]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorText, setErrorText] = useState<string | null>(null);

    const canSubmit = useMemo(() =>
        bio.trim().length > 10 &&
        experience.trim().length > 0 &&
        selectedSpecialties.length > 0 &&
        !isSubmitting,
        [bio, experience, selectedSpecialties, isSubmitting]);

    const toggleSpecialty = (s: string) => {
        setSelectedSpecialties(prev =>
            prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]
        );
    };

    const handleContinue = async () => {
        if (!canSubmit) return;
        try {
            setIsSubmitting(true);
            setErrorText(null);
            await onComplete({ bio, specialties: selectedSpecialties, experience: parseInt(experience) || 0 });
        } catch (error) {
            setErrorText(saveErrorText(error));
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <ScreenShell
            keyboardAvoiding={false}
            title={t("forms.profile.setupTitle")}
            subtitle={t("forms.profile.setupHelp")}
            contentStyle={styles.shellContent}
        >
            <KeyboardAvoidingView
                // See CompleteProfileScreen: "height" double-compensates on Android.
                behavior={Platform.OS === "ios" ? "padding" : undefined}
                style={{ flex: 1 }}
            >
                <ScrollView
                    ref={scrollRef}
                    onScroll={onScroll}
                    scrollEventThrottle={16}
                    showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
                    <View style={styles.card}>
                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>{t("forms.profile.bio")}</Text>
                            <TextInput accessibilityLabel={t("forms.profile.bio")}
                                multiline
                                numberOfLines={4}
                                placeholder={t("forms.profile.bioExample")}
                                placeholderTextColor={colors.textMuted}
                                style={[styles.input, styles.textArea]}
                                value={bio}
                                onChangeText={setBio}
                            />
                        </View>

                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>{t("forms.profile.years")}</Text>
                            <View style={styles.experienceStepper}>
                                <Pressable accessibilityRole="button" accessibilityLabel={i18n.t("a11y.decrease", { label: t("forms.profile.years") })}
                                    onPress={() => {
                                        const val = parseInt(experience) || 0;
                                        if (val > 0) setExperience((val - 1).toString());
                                    }}
                                    style={styles.stepperBtn}
                                >
                                    <Ionicons name="remove" size={20} color="#fff" />
                                </Pressable>
                                <View style={styles.experienceDisplay}>
                                    <Text style={styles.experienceValue}>{experience || "0"}</Text>
                                    <Text style={styles.experienceUnit}>{t("forms.profile.yearsUnit")}</Text>
                                </View>
                                <Pressable accessibilityRole="button" accessibilityLabel={i18n.t("a11y.increase", { label: t("forms.profile.years") })}
                                    onPress={() => {
                                        const val = parseInt(experience) || 0;
                                        setExperience((val + 1).toString());
                                    }}
                                    style={styles.stepperBtn}
                                >
                                    <Ionicons name="add" size={20} color={colors.primary} />
                                </Pressable>
                            </View>
                        </View>

                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>{t("forms.profile.specialtiesPick")}</Text>
                            <View style={styles.specialtyGrid}>
                                {SPECIALTIES.map((s) => (
                                    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!selectedSpecialties.includes(s) }}
                                        key={s}
                                        onPress={() => toggleSpecialty(s)}
                                        style={[
                                            styles.specialtyPill,
                                            selectedSpecialties.includes(s) && styles.specialtyPillActive
                                        ]}
                                    >
                                        <Text style={[
                                            styles.specialtyText,
                                            selectedSpecialties.includes(s) && styles.specialtyTextActive
                                        ]}>{specialtyKey(s) ? t(specialtyKey(s) as string) : s}</Text>
                                    </Pressable>
                                ))}
                            </View>
                        </View>

                        <Pressable accessibilityRole="button"
                            style={[styles.finishBtn, !canSubmit && styles.disabledButton]}
                            disabled={!canSubmit}
                            onPress={() => void handleContinue()}
                        >
                            {isSubmitting ? (
                                <ActivityIndicator color={colors.primaryText} />
                            ) : (
                                <>
                                    <Text style={styles.finishBtnText}>{t("forms.profile.finish")}</Text>
                                    <Ionicons name="checkmark-circle" size={20} color={colors.primaryText} />
                                </>
                            )}
                        </Pressable>

                        {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}
                    </View>

                    <View style={styles.infoBox}>
                        <Ionicons name="shield-checkmark" size={18} color={colors.success} />
                        <Text style={styles.infoText}>{t("forms.profile.public")}</Text>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </ScreenShell>
    );
}

const styles = StyleSheet.create({
    shellContent: {
        paddingBottom: 0,
    },
    scroll: {
        paddingBottom: 40,
        marginTop: 10,
        gap: 20,
    },
    card: {
        backgroundColor: colors.surface,
        borderRadius: 28,
        padding: 24,
        borderWidth: 1,
        borderColor: colors.surfaceInset,
        gap: 24,
    },
    inputGroup: {
        gap: 12,
    },
    label: {
        color: "#ffffff",
        fontSize: 16,
        fontWeight: "700",
        marginStart: 2,
    },
    input: {
        backgroundColor: colors.surfaceInset,
        borderRadius: 16,
        paddingHorizontal: 16,
        paddingVertical: 14,
        color: "#ffffff",
        fontSize: 15,
        fontWeight: "600",
        borderWidth: 1,
        borderColor: colors.surfaceInset,
    },
    experienceStepper: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: colors.surfaceInset,
        borderRadius: 20,
        padding: 8,
        borderWidth: 1,
        borderColor: colors.surfaceInset,
    },
    stepperBtn: {
        width: 50,
        height: 50,
        borderRadius: 15,
        backgroundColor: colors.surfaceInset,
        alignItems: "center",
        justifyContent: "center",
    },
    experienceDisplay: {
        alignItems: "center",
    },
    experienceValue: {
        color: colors.primary,
        fontSize: 24,
        fontWeight: "900",
    },
    experienceUnit: {
        color: colors.textMuted,
        fontSize: 12,
        fontWeight: "800",
        marginTop: -4,
    },
    textArea: {
        minHeight: 120,
        textAlignVertical: "top",
    },
    specialtyGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },
    specialtyPill: {
        backgroundColor: colors.surfaceInset,
        borderRadius: 12,
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderWidth: 1,
        borderColor: colors.surfaceInset,
    },
    specialtyPillActive: {
        borderColor: colors.primary,
        backgroundColor: "#22251a",
    },
    specialtyText: {
        color: colors.textMuted,
        fontWeight: "700",
        fontSize: 13,
    },
    specialtyTextActive: {
        color: colors.primary,
    },
    finishBtn: {
        backgroundColor: colors.primary,
        borderRadius: 18,
        height: 60,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        marginTop: 8,
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
        elevation: 8,
    },
    finishBtnText: {
        color: colors.primaryText,
        fontWeight: "900",
        fontSize: 14,
    },
    disabledButton: {
        opacity: 0.5,
    },
    errorText: {
        color: colors.danger,
        textAlign: "center",
        fontSize: 14,
        fontWeight: "600",
    },
    infoBox: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        backgroundColor: colors.surface,
        padding: 16,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: colors.surfaceInset,
    },
    infoText: {
        flex: 1,
        color: colors.textMuted,
        fontSize: 13,
        fontWeight: "500",
        lineHeight: 18,
    },
});
