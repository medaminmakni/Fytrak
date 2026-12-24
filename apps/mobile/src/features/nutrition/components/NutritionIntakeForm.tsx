import React, { useState } from "react";
import { View, StyleSheet, ScrollView, Text, Pressable, TextInput, ActivityIndicator } from "react-native";
import { useScrollToFocusedInput } from "../../../hooks/useScrollToFocusedInput";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { colors } from "../../../theme/colors";
import { spacing, radius } from "../../../theme/tokens";
import { SectionTitle } from "../../../components/SectionTitle";
import { MetricStepper } from "../../../components/MetricStepper";
import { TAB_BAR_CLEARANCE } from "../../../navigation/FytrakTabBar";

type NutritionIntakeFormProps = {
  onSave: (data: any) => Promise<void>;
  isSaving: boolean;
};

export function NutritionIntakeForm({ onSave, isSaving }: NutritionIntakeFormProps) {
  /* Android resizes for the keyboard but does not scroll the focused
     field into view; this does. See the hook for why. */
  const { scrollRef, onScroll } = useScrollToFocusedInput();
  const { t } = useTranslation();

  const [activityLevel, setActivityLevel] = useState("Moderate");
  const [allergies, setAllergies] = useState("");
  const [meds, setMeds] = useState("");
  const [smoker, setSmoker] = useState(false);
  const [cigs, setCigs] = useState(0);
  const [coffee, setCoffee] = useState(1);
  const [alcohol, setAlcohol] = useState(0);
  const [sleep, setSleep] = useState(7);
  const [dishes, setDishes] = useState("");
  const [supps, setSupps] = useState("");
  const [bedtime, setBedtime] = useState(new Date(new Date().setHours(23, 0, 0)));
  const [wakeUpTime, setWakeUpTime] = useState(new Date(new Date().setHours(7, 0, 0)));
  const [showBedtimePicker, setShowBedtimePicker] = useState(false);
  const [showWakeUpPicker, setShowWakeUpPicker] = useState(false);

  /*
   * The floating tab bar sits over the bottom of this scroll view, and the
   * submit button is the last thing in it — so without this the primary
   * action of the screen was clipped behind the capsule and unreachable.
   */
  const insets = useSafeAreaInsets();

  const handleComplete = async () => {
    const data = {
      activityLevel,
      medical: { allergies: allergies.trim() || "None", medications: meds.trim() || "None" },
      lifestyle: {
        smoker,
        cigarettesPerDay: Number(cigs),
        coffeePerDay: Number(coffee),
        alcoholPerDay: Number(alcohol),
        sleepHours: Number(sleep),
        sleepTiming: `${bedtime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - ${wakeUpTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      },
      nutrition: { specificDishes: dishes.trim() || "No specific preferences", supplements: supps.trim() || "None", regularEating: true }
    };
    await onSave(data);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  return (
    <ScrollView
      ref={scrollRef}
      onScroll={onScroll}
      scrollEventThrottle={16}
      contentContainerStyle={[
        styles.scroll,
        { paddingBottom: TAB_BAR_CLEARANCE + insets.bottom + spacing.lg },
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.formCard}>
        <SectionTitle title={t("nutritionIntake.lifestyle")} icon="body" />
        <Text style={styles.label}>{t("nutritionIntake.activityLevel")}</Text>
        <View style={styles.groupRow}>
          {["Sedentary", "Moderate", "Active"].map(l => (
            <Pressable accessibilityRole="button" accessibilityState={{ selected: activityLevel === l }} key={l} style={[styles.pill, styles.pillFill, activityLevel === l && styles.pillActive]} onPress={() => setActivityLevel(l)}>
              <Text style={[styles.pillText, activityLevel === l && styles.pillTextActive]}>{t(`nutritionIntake.activity.${l}`)}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.row}>
          <MetricStepper label={t("nutritionIntake.coffee")} value={coffee} onAdjust={(d) => setCoffee(Math.max(0, coffee + d))} />
          <MetricStepper label={t("nutritionIntake.sleepHours")} value={sleep} onAdjust={(d) => setSleep(Math.max(2, sleep + d))} />
        </View>

        <SectionTitle title={t("nutritionIntake.medical")} icon="medkit" />
        <View style={styles.inputGroup}>
          <Text style={styles.label}>{t("nutritionIntake.allergies")}</Text>
          <TextInput accessibilityLabel={t("nutritionIntake.allergies")} style={styles.input} placeholderTextColor={colors.textFaint} value={allergies} onChangeText={setAllergies} />
        </View>
        <View style={styles.inputGroup}>
          <Text style={styles.label}>{t("nutritionIntake.medications")}</Text>
          <TextInput accessibilityLabel={t("nutritionIntake.medications")} style={styles.input} placeholderTextColor={colors.textFaint} value={supps} onChangeText={setSupps} />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>{t("nutritionIntake.bedWake")}</Text>
          <View style={styles.row}>
            <Pressable accessibilityRole="button" style={[styles.input, { flex: 1 }]} onPress={() => setShowBedtimePicker(true)}>
              <Text style={styles.timeText}>{bedtime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
              <Text style={styles.miniLabel}>{t("nutritionIntake.bedtime")}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={[styles.input, { flex: 1 }]} onPress={() => setShowWakeUpPicker(true)}>
              <Text style={styles.timeText}>{wakeUpTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
              <Text style={styles.miniLabel}>{t("nutritionIntake.wakeUp")}</Text>
            </Pressable>
          </View>
          {showBedtimePicker && <DateTimePicker value={bedtime} mode="time" display="spinner" onChange={(_, d) => { setShowBedtimePicker(false); if (d) setBedtime(d); }} />}
          {showWakeUpPicker && <DateTimePicker value={wakeUpTime} mode="time" display="spinner" onChange={(_, d) => { setShowWakeUpPicker(false); if (d) setWakeUpTime(d); }} />}
        </View>

        <SectionTitle title={t("nutritionIntake.habits")} icon="cafe" />
        {/*
          Both columns are label-over-control so they line up.

          The pill previously had no label and folded its own into the value
          ("SMOKER: YES"), leaving it shorter than the stepper beside it. A
          row centring two different heights lines up neither the labels nor
          the controls, which is what looked broken.
        */}
        <View style={styles.row}>
          <View style={styles.rowItem}>
            <Text style={styles.fieldLabel}>{t("nutritionIntake.smoker")}</Text>
            <Pressable
              style={[styles.pill, smoker && styles.pillActive]}
              onPress={() => setSmoker(!smoker)}
              accessibilityRole="switch"
              accessibilityState={{ checked: smoker }}
              accessibilityLabel={t("nutritionIntake.smoker")}
            >
              <Text style={[styles.pillText, smoker && styles.pillTextActive]}>{smoker ? t("nutritionIntake.yes") : t("nutritionIntake.no")}</Text>
            </Pressable>
          </View>
          {smoker && <MetricStepper label={t("nutritionIntake.cigsPerDay")} value={cigs} onAdjust={(d) => setCigs(Math.max(1, cigs + d))} />}
        </View>

        <SectionTitle title={t("nutritionIntake.preferences")} icon="restaurant" />
        <View style={styles.inputGroup}>
          <TextInput accessibilityLabel={t("nutritionIntake.dishesPlaceholder")} style={styles.input} placeholder={t("nutritionIntake.dishesPlaceholder")} placeholderTextColor={colors.textFaint} value={dishes} onChangeText={setDishes} />
        </View>

        <Pressable accessibilityRole="button" style={styles.saveBtn} onPress={handleComplete} disabled={isSaving}>
          {isSaving ? <ActivityIndicator color={colors.primaryText} /> : <Text style={styles.saveBtnText}>{t("nutritionIntake.complete")}</Text>}
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  /* paddingBottom is applied inline — it depends on the safe-area inset. */
  scroll: { gap: spacing.md },
  formCard: { backgroundColor: colors.bgElevated, borderRadius: radius["2xl"], padding: spacing.xl, borderWidth: 1, borderColor: colors.borderStrong, gap: spacing.xl },
  label: { color: colors.textSecondary, fontSize: 12, fontWeight: "900", letterSpacing: 0.5, marginBottom: spacing.xs },
  groupRow: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.sm },
  /* flex-start, not center: the columns are equal-height by construction now,
     and centring would silently re-introduce the drift if one ever grows. */
  row: { flexDirection: "row", gap: spacing.md, alignItems: "flex-start" },
  /* Mirrors MetricStepper's own container exactly — same gap, same trailing
     margin — so the two sit on identical baselines. */
  rowItem: { flex: 1, gap: 4, marginBottom: 12 },
  /* Matches MetricStepper's label metrics. */
  fieldLabel: { color: colors.textMuted, fontSize: 14, fontWeight: "600", marginBottom: 4 },
  /* 46, not 44: the stepper's control is 36 + 4 padding + 1 border each side.
     Two pixels short read as a misalignment when set side by side. */
  pill: { height: 46, borderRadius: radius.md, backgroundColor: colors.surfaceMuted, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.borderSubtle },
  /*
   * `flex: 1` moved off `pill` and onto this.
   *
   * The activity-level pills are direct children of a ROW and need it to share
   * the width. The smoker pill sits inside a COLUMN, where `flex: 1` would
   * stretch it vertically instead and undo the alignment above. Same style,
   * opposite axis — so the growth is opted into rather than inherited.
   */
  pillFill: { flex: 1 },
  pillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  pillText: { color: colors.textSecondary, fontSize: 12, fontWeight: "900" },
  pillTextActive: { color: colors.primaryText },
  inputGroup: { gap: spacing.xxs },
  input: { height: 56, backgroundColor: colors.bgDark, borderRadius: radius.md, paddingHorizontal: spacing.lg, justifyContent: "center", borderWidth: 1, borderColor: colors.borderSubtle, color: colors.text },
  timeText: { color: colors.text, fontSize: 16, fontWeight: "700" },
  miniLabel: { color: colors.textFaint, fontSize: 12, fontWeight: "900", marginTop: 2 },
  saveBtn: { height: 60, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", marginTop: spacing.lg },
  saveBtnText: { color: colors.primaryText, fontSize: 14, fontWeight: "900" },
});
