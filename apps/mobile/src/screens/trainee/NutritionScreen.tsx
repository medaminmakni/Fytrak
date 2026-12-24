import { nutritionPlanKind } from "../../features/nutrition/dailyTargets";
import { completePrescribedMeal } from "../../services/nutritionService";
import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useState } from "react";
import { I18nManager, Pressable, ScrollView, StyleSheet, View, ActivityIndicator, Alert, Image } from "react-native";
import { ScreenShell } from "../../components/ScreenShell";
import { TAB_BAR_CLEARANCE } from "../../navigation/FytrakTabBar";
import { colors } from "../../theme/colors";
import { spacing, radius } from "../../theme/tokens";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { Typography } from "../../components/Typography";
import { auth } from "../../config/firebase";
import { NutritionRing } from "../../components/NutritionRing";
import { MacroItem } from "../../components/MacroItem";
import {
  saveMealLog,
  subscribeToDailyMeals,
  deleteMealLog,
  subscribeToUserProfile,
  subscribeToPrescribedMealHistory,
  applyPrescribedMeal,
  saveNutritionIntake,
  type Meal,
  type UserProfile,
  type PrescribedMeal
} from "../../services/userSession";
import { uploadMealPhoto } from "../../services/cloudinaryUpload";
import { useCurrentUser } from "../../hooks/useCurrentUser";
import { useClientDateKey } from "../../hooks/useClientDateKey";
import { ToastService } from "../../components/Toast";
import { WaterTracker } from "../../components/WaterTracker";
import { Surface } from "../../components/Surface";
import { ErrorState } from "../../components/ErrorState";
import { LogMealModal } from "../../features/nutrition/components/LogMealModal";
import { NutritionIntakeForm } from "../../features/nutrition/components/NutritionIntakeForm";
import {
  selectNutritionItems,
  selectUnscheduled,
  type ScheduledPrescribedMeal,
} from "../../features/plans/planAdapters";

export function NutritionScreen() {
  const { t } = useTranslation();
  const uid = useCurrentUser();
  const [meals, setMeals] = useState<Meal[]>([]);
  const [prescribed, setPrescribed] = useState<PrescribedMeal[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileRetryToken, setProfileRetryToken] = useState(0);
  const [applyingPlanId, setApplyingPlanId] = useState<string | null>(null);
  const [isLogModalVisible, setIsLogModalVisible] = useState(false);
  const [isSavingMeal, setIsSavingMeal] = useState(false);
  const [showIntake, setShowIntake] = useState(false);
  const [isSavingIntake, setIsSavingIntake] = useState(false);
  const dateKey = useClientDateKey(profile?.timezone);

  useEffect(() => {
    if (!uid) return;

    const unsubMeals = subscribeToDailyMeals(uid, dateKey, (data) => {
      setMeals(data);
      if (profile) setIsLoading(false);
    });

    const unsubProfile = subscribeToUserProfile(
      uid,
      (data) => {
        setProfile(data);
        setProfileError(null);
        if (data.nutritionProfileCompleted !== true) setShowIntake(true);
        setIsLoading(false);
      },
      /*
       * Deliberately does NOT open the intake sheet. `showIntake` is driven by
       * `nutritionProfileCompleted !== true`, and a failed read tells us
       * nothing about whether they completed it — pushing someone back through
       * nutrition onboarding because the network dropped would be the same
       * class of mistake as inventing their targets.
       */
      () => {
        setProfileError("load_failed");
        setIsLoading(false);
      }
    );

    const unsubPrescribed = subscribeToPrescribedMealHistory(uid, (data) => {
      setPrescribed(data);
    });

    return () => {
      unsubMeals(); unsubProfile(); unsubPrescribed();
    };
    // `profile` is intentionally not a dependency: it is set *by* this effect,
    // so including it re-subscribes every listener on first load. uid and
    // dateKey are the only real inputs — dateKey so the meal list rolls over
    // at midnight rather than pinning to the day the screen was opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, dateKey, profileRetryToken]);

  /*
   * The trainee's real targets, or null.
   *
   * This was `profile?.macroTargets || { calories: 2100, protein: 160, carbs:
   * 220, fats: 65 }`. A trainee who had never been given a plan saw
   * "0 / 2100 kcal" and three macro bars filling against numbers nobody set —
   * indistinguishable from targets their coach had actually written.
   *
   * Logged values are unaffected: what they ate is a fact either way, and it
   * still renders in full below.
   */
  const targets = useMemo(() => profile?.macroTargets ?? null, [profile]);
  const hasTargets = targets != null;

  const totals = useMemo(() => meals.reduce(
    (acc, meal) => ({
      calories: acc.calories + (meal.calories || 0),
      protein: acc.protein + (meal.protein || 0),
      carbs: acc.carbs + (meal.carbs || 0),
      fats: acc.fats + (meal.fats || 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fats: 0 }
  ), [meals]);

  const scheduledMeals = prescribed as ScheduledPrescribedMeal[];
  const coachPlans = useMemo(() => {
    const today = selectNutritionItems(scheduledMeals.filter((plan) => plan.scheduledDateKey === dateKey));
    const isToday = today.length > 0;
    return {
      isToday,
      items: isToday
        ? today
        : selectUnscheduled(scheduledMeals).filter((plan) => plan.isApplied !== true).slice(0, 1),
    };
  }, [dateKey, prescribed]);

  const handleSaveIntake = async (data: any) => {
    if (!auth.currentUser) return;
    try {
      setIsSavingIntake(true);
      await saveNutritionIntake(auth.currentUser.uid, data);
      setShowIntake(false);
    } catch (e) {
      ToastService.error(t("nutrition.toast.errorTitle"), t("nutrition.toast.intakeFailed"));
    } finally {
      setIsSavingIntake(false);
    }
  };

  const handleSaveMeal = async (data: any): Promise<boolean> => {
    if (!uid) return false;

    try {
      setIsSavingMeal(true);
      let imageUrl: string | undefined;
      if (data.imageUri) {
        const result = await uploadMealPhoto(data.imageUri);
        imageUrl = result.secureUrl;
      }
      await saveMealLog(uid, {
        name: data.name,
        calories: data.calories,
        protein: data.protein,
        carbs: data.carbs,
        fats: data.fats,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        ...(imageUrl && { imageUrl }),
      }, profile?.timezone);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return true;
    } catch (error) {
      console.error(error);
      ToastService.error(t("nutrition.toast.errorTitle"), t("nutrition.toast.logFailed"));
      return false;
    } finally {
      setIsSavingMeal(false);
    }
  };

  const handleDeleteMeal = (id: string, name: string) => {
    ToastService.confirm({
      title: t("nutrition.toast.deleteTitle"),
      message: t("nutrition.toast.deleteMessage", { name }),
      confirmLabel: t("nutrition.toast.delete"),
      destructive: true,
      onConfirm: async () => {
        if (auth.currentUser) await deleteMealLog(auth.currentUser.uid, id);
      },
    });
  };

  const handleApplyCoachPlan = async (plan: PrescribedMeal) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const kind = nutritionPlanKind(plan.macros);
    try {
      setApplyingPlanId(plan.id);
      if (kind !== "daily_targets") {
        // A single meal is logged as a meal; it never changes the day's targets.
        if (kind === "single_meal" && !(await handleSaveMeal({ name: plan.title, ...plan.macros }))) return;
        await completePrescribedMeal(uid, plan.id);
        return;
      }
      await applyPrescribedMeal(uid, plan.id, plan.macros);
      ToastService.success(t("nutrition.toast.appliedTitle"), t("nutrition.toast.appliedMessage"));
    } catch (error) { console.error(error); ToastService.error(t("nutrition.toast.errorTitle"), t("nutrition.toast.applyFailed")); }
    finally { setApplyingPlanId(null); }
  };

  if (profileError) {
    return (
      <ScreenShell title={t("nutrition.title")} subtitle={t("nutrition.subtitle")} contentStyle={styles.shellContent}>
        <ErrorState
          title={t("nutrition.loadErrorTitle")}
          message={t("nutrition.loadErrorMessage")}
          onRetry={() => {
            setProfileError(null);
            setIsLoading(true);
            setProfileRetryToken((value) => value + 1);
          }}
        />
      </ScreenShell>
    );
  }

  if (showIntake) {
    return (
      <ScreenShell title={t("nutrition.title")} subtitle={t("nutrition.intakeSubtitle")} contentStyle={styles.shellContent}>
        <NutritionIntakeForm onSave={handleSaveIntake} isSaving={isSavingIntake} />
      </ScreenShell>
    );
  }

  return (
    <>
      <ScreenShell title={t("nutrition.title")} subtitle={t("nutrition.subtitle")} contentStyle={styles.shellContent}>
        {isLoading ? <View style={styles.loader}><ActivityIndicator color={colors.primary} /></View> : (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
            
            {/* 1. NUTRITION SUMMARY */}
            <Surface style={styles.summaryCard}>
              <View style={styles.summaryHeader}>
                <View style={{ flex: 1 }}>
                  <Typography variant="label" color={colors.textMuted}>{t("nutrition.calorieIntake")}</Typography>
                  <Typography variant="metric" style={styles.largeMetric}>
                    {totals.calories}{" "}
                    <Typography style={styles.metricSub}>
                      {hasTargets ? t("nutrition.ofTargetKcal", { target: targets.calories }) : t("nutrition.kcalLogged")}
                    </Typography>
                  </Typography>
                  {/*
                    Stated once, plainly, instead of a denominator nobody set.
                    The layout is unchanged — this replaces the "/ 2100" text.
                  */}
                  {!hasTargets && (
                    <Typography variant="label" color={colors.textDim}>
                      {t("nutrition.noTargets")}
                    </Typography>
                  )}
                </View>
                <NutritionRing current={totals.calories} target={targets?.calories ?? null} />
              </View>
              <View style={styles.macrosRow}>
                <MacroItem label={t("nutrition.protein")} current={totals.protein} target={targets?.protein ?? null} color={colors.success} icon="flash" />
                <MacroItem label={t("nutrition.carbs")} current={totals.carbs} target={targets?.carbs ?? null} color={colors.primary} icon="restaurant" />
                <MacroItem label={t("nutrition.fats")} current={totals.fats} target={targets?.fats ?? null} color={colors.danger} icon="water" />
              </View>
            </Surface>

            {/* 2. COACH PLAN — the easiest path, so it comes first. */}
            {(profile?.isPremium || profile?.assignmentStatus === "assigned") && coachPlans.items.map((plan) => (
              <View key={plan.id} style={styles.coachBanner}>
                <View style={styles.bannerHeader}>
                  <Ionicons name="sparkles" size={18} color={colors.primary} />
                  <Typography variant="label" color={colors.primary} style={{ fontWeight: '900' }}>
                    {coachPlans.isToday ? t("nutrition.todaysCoachPlan") : t("nutrition.unscheduledCoachPlan")}
                  </Typography>
                </View>
                <Typography variant="h2" style={styles.bannerTitle}>{plan.title}</Typography>
                {(plan.macros?.calories ?? 0) > 0 ? (
                <View style={styles.bannerMacros}>
                  <MacroStat val={plan.macros.calories} label={t("nutrition.statKcal")} />
                  <MacroStat val={plan.macros.protein} label={t("nutrition.statProtein")} />
                  <MacroStat val={plan.macros.carbs} label={t("nutrition.statCarbs")} />
                  <MacroStat val={plan.macros.fats} label={t("nutrition.statFats")} />
                </View>
                ) : null}
                {plan.description ? (
                  <Typography variant="body" color={colors.textSecondary} style={{ marginBottom: 12 }}>
                    {plan.description}
                  </Typography>
                ) : null}
                <Pressable accessibilityRole="button"
                  style={styles.applyBtn}
                  onPress={() => handleApplyCoachPlan(plan)}
                  disabled={!!applyingPlanId || plan.isApplied === true}
                >
                  {applyingPlanId === plan.id
                    ? <ActivityIndicator size="small" color="#000" />
                    : <><Typography style={styles.applyBtnText}>{t(`nutrition.planAction.${nutritionPlanKind(plan.macros)}.${plan.isApplied ? "done" : "todo"}`)}</Typography><Ionicons name="checkmark-circle" size={18} color="#000" /></>}
                </Pressable>
              </View>
            ))}

            {/* 3. LOG ACTION */}
            <Pressable accessibilityRole="button" 
              style={styles.mainLogBtn} 
              onPress={() => setIsLogModalVisible(true)}
            >
              <View style={styles.mainLogBtnContent}>
                <View style={styles.logIconCircle}>
                  <Ionicons name="add" size={24} color={colors.primaryText} />
                </View>
                <View>
                  <Typography variant="h2" style={{ fontSize: 18, marginBottom: 2 }}>{t("nutrition.logMeal")}</Typography>
                  <Typography variant="label" color={colors.textDim}>{t("nutrition.logMealHint")}</Typography>
                </View>
              </View>
              <Ionicons name={I18nManager.isRTL ? "chevron-back" : "chevron-forward"} size={20} color={colors.borderSubtle} />
            </Pressable>

            {/*
              Water sits BELOW the plan and the log action now.
              Following the coach's plan has to be the shortest path on this
              screen; a secondary tracker standing between the targets and the
              plan made the plan the third thing a trainee saw.
            */}
            <WaterTracker />

            {/* 5. HISTORY SECTION */}
            <View style={styles.historySection}>
              <View style={styles.sectionHeader}>
                <Ionicons name="list" size={18} color={colors.primary} />
                <Typography variant="h2" style={{ fontSize: 16 }}>{t("nutrition.todaysLog")}</Typography>
              </View>
              {meals.length === 0 ? (
                <View style={styles.emptyHistory}>
                  <Ionicons name="restaurant-outline" size={32} color={colors.borderStrong} />
                  <Typography variant="label" color={colors.textDim} style={{ marginTop: 10 }}>{t("nutrition.noMeals")}</Typography>
                </View>
              ) : (
                meals.map((meal) => (
                  <View key={meal.id} style={styles.mealItem}>
                    {(meal as any).imageUrl ? (
                      <Image source={{ uri: (meal as any).imageUrl }} style={styles.mealThumb} />
                    ) : (
                      <View style={styles.mealIcon}><Ionicons name="fast-food" size={20} color={colors.primary} /></View>
                    )}
                    <View style={styles.mealInfo}>
                      <Typography variant="h2" style={styles.mealName}>{meal.name}</Typography>
                      <Typography variant="label" color={colors.textFaint} style={{ fontSize: 12 }}>{meal.time}</Typography>
                    </View>
                    <View style={styles.mealStats}>
                      <Typography variant="h2" style={styles.mealCalories}>{meal.calories} <Typography style={{ fontSize: 12, color: colors.textFaint }}>{t("nutrition.kcal")}</Typography></Typography>
                      <Typography variant="label" color={colors.success} style={{ fontSize: 12, fontWeight: '900' }}>{t("nutrition.proteinG", { value: meal.protein })}</Typography>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t("a11y.deleteItem", { name: meal.name })}
                      onPress={() => handleDeleteMeal(meal.id, meal.name)}
                      style={styles.mealDelete}
                    >
                      <Ionicons name="trash-outline" size={20} color={colors.textSecondary} />
                    </Pressable>
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        )}
      </ScreenShell>

      <LogMealModal
        visible={isLogModalVisible}
        onClose={() => setIsLogModalVisible(false)}
        onSave={handleSaveMeal}
        isSaving={isSavingMeal}
      />
    </>
  );
}

function MacroStat({ val, label }: any) {
  return (
    <View style={styles.bannerMacroItem}>
        <Typography style={styles.macroValText}>{val}</Typography>
        <Typography style={styles.macroLabelText}>{label}</Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  shellContent: { paddingBottom: 0 },
  loader: { flex: 1, alignItems: "center", justifyContent: "center" },
  /* Was a hand-picked 120. Same intent, now tied to the bar's real height so
     it tracks any change to the capsule instead of drifting out of date. */
  scroll: { paddingBottom: TAB_BAR_CLEARANCE + spacing.lg, gap: spacing.lg },
  
  // Geometry now comes from <Surface>; only the layout the card needs remains.
  summaryCard: { gap: 24, marginTop: 10 },
  summaryHeader: { flexDirection: "row", alignItems: "center", gap: 20 },
  largeMetric: { fontSize: 32 },
  metricSub: { fontSize: 14, color: colors.textFaint },
  macrosRow: { flexDirection: "row", gap: spacing.md },

  coachBanner: { backgroundColor: colors.bgElevated, padding: spacing.xl, borderRadius: radius["2xl"], borderWidth: 1, borderColor: colors.primary, gap: 12 },
  bannerHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bannerTitle: { fontSize: 20 },
  bannerMacros: { flexDirection: 'row', gap: 12, backgroundColor: colors.bgDark, padding: spacing.md, borderRadius: radius.md },
  bannerMacroItem: { flex: 1, alignItems: 'center' },
  macroValText: { fontSize: 16, fontWeight: '900', color: colors.primary },
  macroLabelText: { fontSize: 12, color: colors.textFaint, fontWeight: '900' },
  applyBtn: { height: 50, backgroundColor: colors.primary, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 4 },
  applyBtnText: { color: colors.primaryText, fontWeight: '900', fontSize: 13 },

  mainLogBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bgElevated, padding: spacing.lg, borderRadius: radius["2xl"], borderWidth: 1, borderColor: colors.borderStrong, justifyContent: 'space-between' },
  mainLogBtnContent: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  logIconCircle: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },

  historySection: { gap: spacing.md },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginStart: 4 },
  emptyHistory: { height: 140, backgroundColor: colors.bgDark, borderRadius: radius["2xl"], alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.borderSubtle, borderStyle: 'dashed' },
  
  mealItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bgElevated, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderStrong, gap: spacing.md },
  mealThumb: { width: 50, height: 50, borderRadius: radius.md, backgroundColor: colors.bgDark },
  mealIcon: { width: 50, height: 50, borderRadius: radius.md, backgroundColor: colors.bgDark, alignItems: 'center', justifyContent: 'center' },
  mealInfo: { flex: 1, gap: 2 },
  mealName: { fontSize: 15 },
  mealDelete: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginEnd: -spacing.sm },
  mealStats: { alignItems: 'flex-end', gap: 2 },
  mealCalories: { fontSize: 16, fontWeight: '900' },
});
