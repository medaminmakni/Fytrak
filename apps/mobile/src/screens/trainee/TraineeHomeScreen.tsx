import { ToastService } from "../../components/Toast";
import { useEffect, useMemo, useState } from "react";
import { I18nManager, Pressable, StyleSheet, View, ActivityIndicator, ScrollView } from "react-native";
import { ScreenShell } from "../../components/ScreenShell";
import { colors } from "../../theme/colors";
import { spacing, radius, touchTarget } from "../../theme/tokens";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { TraineeHomeNavigation } from "../../navigation/types";
import { Typography } from "../../components/Typography";
import { useTraineeDashboard } from "../../hooks/useTraineeDashboard";
import { deriveTodayState } from "../../features/today/todayState";
import { TodaySessionCard } from "../../features/today/components/TodaySessionCard";
import { TodayTargets } from "../../features/today/components/TodayTargets";
import { TodayQuickActions } from "../../features/today/components/TodayQuickActions";
import { Surface } from "../../components/Surface";
import { saveWeeklyGoal, subscribeToUserProfile, updateCheckInTaskStatus, type UserProfile } from "../../services/userSession";
import { markThreadRead, sendChatMessage } from "../../services/chatService";
import { PressableScale } from "../../components/PressableScale";
import { CoachCard } from "../../features/motivation/components/CoachCard";
import { readCoachNote } from "../../features/motivation/coachNote";
import { WeeklyReviewRow } from "../../features/weekly/components/WeeklyReviewRow";
import { WeekCard } from "../../features/motivation/components/WeekCard";
import { buildWeekProgress, pickTodayLine } from "../../features/motivation/weekProgress";
import { useWorkoutHistory } from "../../hooks/useWorkouts";
import { logOut } from "../../services/auth";
import { toSafeDate } from "../../utils/chartFilters";
import { auth } from "../../config/firebase";
import type { ProgramSession } from "../../services/programService";
import { ErrorState } from "../../components/ErrorState";
import { useLocaleFormat } from "../../i18n/useLocaleFormat";
import { ProgramEntryRow } from "../../features/programs/components/ProgramEntryRow";
import { selectTraineeProgram, traineeProgramState } from "../../features/programs/traineeProgramView";

type TraineeHomeScreenProps = {
  onQuickAskCoach: () => void;
};

export function TraineeHomeScreen({ onQuickAskCoach }: TraineeHomeScreenProps) {
  const navigation = useNavigation<TraineeHomeNavigation>();
  const { t, tCount, locale } = useLocaleFormat();
  const {
    profile,
    workouts,
    todayWorkoutPlan,
    todayPlanRevisions,
    planStatus,
    hasProgramCoveringToday,
    isTodayProgramSessionCompleted,
    dateKey,
    meals,
    checkInTasks,
    isLoading,
    profileError,
    retryProfile,
    isPremium,
    nutritionStats,
    greeting,
    programs,
    lastMessage,
  } = useTraineeDashboard();
  const hasAssignedCoach = profile?.assignmentStatus === "assigned" && !!profile?.selectedCoachId;

  // Name and photo as the coach keeps them, not the copy saved at sign-up.
  const coachId = hasAssignedCoach ? profile?.selectedCoachId ?? null : null;
  const [coach, setCoach] = useState<UserProfile | null>(null);
  useEffect(() => {
    setCoach(null);
    if (!coachId) return;
    return subscribeToUserProfile(coachId, setCoach, () => setCoach(null));
  }, [coachId]);

  const coachNote = useMemo(
    () => readCoachNote(lastMessage, auth.currentUser?.uid ?? null),
    [lastMessage]
  );

  /** The time for today, the date for anything older. */
  const formatSentAt = (value?: string | null) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toDateString() === new Date().toDateString()
      ? date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
      : date.toLocaleDateString(locale, { month: "short", day: "numeric" });
  };

  const replyToCoach = async (text: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !coachId || !lastMessage) throw new Error("No active conversation.");
    await sendChatMessage({ threadId: lastMessage.threadId, traineeId: uid, coachId, type: "text", text });
    // Sent is sent: a badge that stays on is not a reason to say it failed.
    await markThreadRead(lastMessage.threadId).catch((error) => {
      console.error("Failed to clear unread count:", error);
    });
  };

  const formatDueDate = (value?: string | null) => {
    if (!value) return "";
    const date = toSafeDate(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString(locale, { month: "short", day: "numeric" });
  };

  const handleTaskAction = async (taskId: string, status: "completed" | "dismissed") => {
    const traineeId = auth.currentUser?.uid || profile?.uid;
    if (!traineeId) {
      ToastService.error(t("home.toast.sessionExpiredTitle"), t("home.toast.sessionExpiredMessage"));
      return;
    }

    try {
      await updateCheckInTaskStatus(traineeId, taskId, status);
      ToastService.success(
        status === "completed" ? t("home.toast.taskCompleted") : t("home.toast.taskDismissed"),
        status === "completed" ? t("home.toast.taskCompletedMessage") : t("home.toast.taskDismissedMessage")
      );
    } catch (error) {
      console.error("Failed to update task:", error);
      ToastService.error(t("home.toast.updateFailedTitle"), t("home.toast.updateFailedMessage"));
    }
  };

  /*
   * What today IS, as one value. Derived by the pure module rather than
   * inferred from which of nine cards happened to have content.
   */
  const todayState = useMemo(
    () => deriveTodayState({
      planStatus,
      loggedSessionCount: workouts.length,
      plannedWorkout: todayWorkoutPlan.sourceType === "none" ? null : {
        /*
         * For a PROGRAM session, completion comes from source-matched logs —
         * the program document is the coach's and the trainee cannot write to
         * it, so `isCompleted` inside it can never be the truth. For a daily
         * prescription the document's own flag is authoritative.
         */
        isCompleted: todayWorkoutPlan.sourceType === "program"
          ? isTodayProgramSessionCompleted
          : (todayWorkoutPlan.payload as { isCompleted?: boolean })?.isCompleted === true,
        title: (todayWorkoutPlan.payload as { title?: string })?.title || t("home.plannedSession"),
        exerciseCount: Array.isArray((todayWorkoutPlan.payload as { exercises?: unknown[] })?.exercises)
          ? ((todayWorkoutPlan.payload as { exercises: unknown[] }).exercises).length
          : null,
        sourceType: todayWorkoutPlan.sourceType,
      },
      hasProgramCoveringToday,
    }),
    [planStatus, workouts.length, todayWorkoutPlan, hasProgramCoveringToday, isTodayProgramSessionCompleted]
  );

  /*
   * The same program the My program screen will open, so the row and the
   * screen behind it can never describe two different blocks.
   */
  const programEntryState = useMemo(() => {
    const program = selectTraineeProgram(
      programs.map((item) => ({
        ...item,
        assignedAtMillis: typeof item.assignedAt?.toMillis === "function" ? item.assignedAt.toMillis() : 0,
      })),
      dateKey,
    );
    return traineeProgramState(program, dateKey);
  }, [programs, dateKey]);

  /** The client's own day, spelled out. Their calendar, not the device's. */
  const todayLabel = useMemo(() => {
    const parsed = new Date(`${dateKey}T12:00:00`);
    if (Number.isNaN(parsed.getTime())) return "";
    return parsed.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
  }, [dateKey, locale]);

  // Hidden until the history is read: an unread week is not an empty one.
  const history = useWorkoutHistory();
  const week = useMemo(
    () => (history.isLoaded ? buildWeekProgress(history.workouts, dateKey, profile?.weeklyGoal ?? null) : null),
    [history.isLoaded, history.workouts, dateKey, profile?.weeklyGoal]
  );
  const todayLine = week ? pickTodayLine(week) : null;

  /** Protein logged today. Same reduce the nutrition screen uses. */
  const proteinLogged = useMemo(
    () => meals.reduce((sum, meal) => sum + (meal.protein || 0), 0),
    [meals]
  );

  const quickActions = useMemo(() => [
    { key: "meal", label: t("home.quick.meal"), icon: "restaurant-outline" as const, onPress: () => navigation.navigate("Nutrition") },
    // Target the pane that actually holds the action: weight entry lives in
    // Metrics, capture in Photos. Landing on Progress unqualified put both a
    // tab-hunt away from what the label promised.
    { key: "weigh", label: t("home.quick.weigh"), icon: "scale-outline" as const, onPress: () => navigation.navigate("Progress", { tab: "Metrics" }) },
    { key: "photo", label: t("home.quick.photo"), icon: "camera-outline" as const, onPress: () => navigation.navigate("Progress", { tab: "Photos" }) },
  ], [navigation, t]);

  const handleTodaySessionAction = () => {
    if (todayWorkoutPlan.sourceType === "daily") {
      navigation.navigate("Workouts", { autoLoadPrescriptionId: todayWorkoutPlan.sourceId });
      return;
    }
    if (todayWorkoutPlan.sourceType === "program") {
      navigation.navigate("Workouts", {
          programSession: todayWorkoutPlan.payload as ProgramSession,
          // Carried so the saved log can prove which session it satisfied.
          programId: todayWorkoutPlan.sourceId,
          programScheduledDateKey: todayWorkoutPlan.dateKey,
        });
      return;
    }
    navigation.navigate("Workouts");
  };

  const handleLogout = () => {
    ToastService.confirm({
      title: t("home.toast.signOutTitle"),
      message: t("home.toast.signOutMessage"),
      confirmLabel: t("home.toast.signOut"),
      destructive: true,
      onConfirm: async () => {
        try {
          await logOut();
          ToastService.info(t("home.toast.signedOutTitle"), t("home.toast.signedOutMessage"));
        } catch (error) {
          ToastService.error(t("home.toast.signOutFailedTitle"), t("home.toast.signOutFailedMessage"));
        }
      },
    });
  };

  return (
    <ScreenShell
      title={t("home.title")}
      contentStyle={styles.shellContent}
      rightActionIcon={!profile?.profileImageUrl ? "person-circle-outline" : undefined}
      rightActionImageUri={profile?.profileImageUrl}
      rightActionMenu={[
        { label: t("home.menuProfile"), icon: "person-outline", onPress: () => navigation.navigate("Profile") },
        { label: t("home.menuSignOut"), icon: "log-out-outline", onPress: handleLogout, destructive: true },
      ]}
    >
      {isLoading ? (
        <View style={styles.loader}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : profileError ? (
        <ErrorState
          title={t("home.loadErrorTitle")}
          message={t("home.loadErrorMessage")}
          onRetry={retryProfile}
        />
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContainer}>
          <View style={styles.container}>

            {/* COACH ASSIGNMENT BANNER */}
            {!hasAssignedCoach && (
              <PressableScale
                accessibilityRole="button"
                style={styles.premiumBanner}
                onPress={() => {
                  if (profile?.assignmentStatus === 'pending') {
                    navigation.navigate("PendingCoach");
                  } else {
                    navigation.navigate("CoachAssignment");
                  }
                }}
              >
                <View style={styles.bannerInfo}>
                  <Ionicons 
                      name={profile?.assignmentStatus === 'pending' ? "hourglass-outline" : profile?.assignmentStatus === 'rejected' ? "refresh-circle-outline" : "sparkles"}
                      size={24} 
                      color={colors.primary} 
                  />
                  <View style={styles.grow}>
                    <Typography variant="bodyStrong">
                      {profile?.assignmentStatus === 'pending'
                        ? t("home.coachBanner.pendingTitle")
                        : profile?.assignmentStatus === 'rejected'
                          ? t("home.coachBanner.rejectedTitle")
                          : t("home.coachBanner.findTitle")}
                    </Typography>
                    <Typography variant="label" color={colors.textMuted}>
                      {profile?.assignmentStatus === 'pending'
                        ? t("home.coachBanner.pendingSubtitle", { coach: profile?.selectedCoachName ?? "" })
                        : profile?.assignmentStatus === 'rejected'
                          ? t("home.coachBanner.rejectedSubtitle")
                          : t("home.coachBanner.findSubtitle")}
                    </Typography>
                  </View>
                </View>
                <Ionicons name={I18nManager.isRTL ? "chevron-back" : "chevron-forward"} size={20} color={colors.primary} />
              </PressableScale>
            )}

            {/*
              DATE, then name. The old header put the greeting in the accent at
              800 weight and the name at 32px below it — two competing titles
              18px apart, with the brightest element on the page spent on
              "GOOD MORNING". The date carries the context; the name is the
              title; neither is yellow, because the accent belongs to the one
              action below.
            */}
            <View style={styles.todayHeader}>
              <View style={styles.grow}>
                <Typography variant="label" color={colors.textSecondary}>{todayLabel}</Typography>
                <Typography variant="h1" style={styles.todayName}>
                  {t("home.greetingLine", { greeting, name: profile?.name?.split(" ")[0] || t("home.athlete") })}
                </Typography>
                {todayLine ? (
                  <Typography variant="body" color={colors.textSecondary} style={styles.todayName}>
                    {t(`motivation.line.${todayLine.key}`, "count" in todayLine ? { count: todayLine.count } : {})}
                  </Typography>
                ) : null}
              </View>
              {isPremium && <PremiumBadge />}
            </View>

            {hasAssignedCoach ? (
              <CoachCard
                coachName={coach?.name || profile?.selectedCoachName || t("motivation.coach.yourCoach")}
                photoUrl={coach?.profileImageUrl ?? null}
                note={coachNote}
                sentLabel={formatSentAt(lastMessage?.lastMessageAt)}
                onOpenChat={onQuickAskCoach}
                onReply={replyToCoach}
              />
            ) : null}

            {/* THE one accent surface on this screen. */}
            <TodaySessionCard
              state={todayState}
              // A coach who has not accepted yet can see nothing.
              coachName={profile?.assignmentStatus === "assigned" ? profile.selectedCoachName ?? null : null}
              onStart={handleTodaySessionAction}
              onRetry={retryProfile}
            />

            {/*
              WHY TODAY'S PLAN CHANGED.
              A coach can genuinely replace a single day's plan, and until now
              the reason they typed was written to `planRevisions` and read only
              on the coach's own screen. The client saw a different plan with no
              explanation — the exact complaint that collection exists to
              answer. One line, stating the coach's own words.
            */}
            {todayPlanRevisions.length > 0 && (
              <Surface tone="muted" style={styles.card}>
                <View style={styles.cardHeader}>
                  <Ionicons name="git-compare-outline" size={18} color={colors.primary} />
                  <Typography variant="h2">{t("home.planChanged")}</Typography>
                </View>
                {todayPlanRevisions.map((revision) => (
                  <View key={revision.id} style={{ gap: 4 }}>
                    {revision.summary ? (
                      <Typography variant="body">{revision.summary}</Typography>
                    ) : null}
                    <Typography variant="label" color={colors.textSecondary}>
                      {revision.reason}
                    </Typography>
                  </View>
                ))}
              </Surface>
            )}

            <TodayQuickActions actions={quickActions} />

            {hasAssignedCoach && checkInTasks.length > 0 && (
              <Surface tone="muted" style={styles.card}>
                <View style={styles.cardHeader}>
                  <Ionicons name="clipboard" size={18} color={colors.primary} />
                  <Typography variant="h2">{t("home.checkInsTitle")}</Typography>
                  <View style={styles.taskCountPill}>
                    <Typography style={styles.taskCountText}>{t("home.openCount", { count: checkInTasks.length })}</Typography>
                  </View>
                </View>
                <View style={styles.taskList}>
                  {checkInTasks.slice(0, 3).map((task) => {
                    const dueLabel = formatDueDate(task.dueDate);
                    return (
                      <View key={task.id} style={styles.taskItem}>
                        <View style={styles.taskInfo}>
                          <Typography variant="h2" style={styles.taskTitle}>{task.title}</Typography>
                          {!!task.description && (
                            <Typography variant="label" color={colors.textFaint} style={styles.taskDesc}>{task.description}</Typography>
                          )}
                          {!!dueLabel && (
                            <Typography variant="label" color={colors.warning} style={styles.taskDue}>{t("home.due", { date: dueLabel })}</Typography>
                          )}
                        </View>
                        <View style={styles.taskActions}>
                          <Pressable
                            style={[styles.taskActionBtn, styles.taskActionComplete]}
                            onPress={() => handleTaskAction(task.id, "completed")}
                            accessibilityRole="button"
                            accessibilityLabel={t("motivation.taskDoneA11y", { task: task.title })}
                          >
                            <Ionicons name="checkmark" size={20} color={colors.primaryText} />
                          </Pressable>
                          <Pressable
                            style={[styles.taskActionBtn, styles.taskActionDismiss]}
                            onPress={() => handleTaskAction(task.id, "dismissed")}
                            accessibilityRole="button"
                            accessibilityLabel={t("motivation.taskDismissA11y", { task: task.title })}
                          >
                            <Ionicons name="close" size={20} color={colors.textSecondary} />
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </View>
                {checkInTasks.length > 3 && (
                  <Typography variant="label" color={colors.textFaint} style={styles.moreTasksText}>
                    {tCount("home.moreTasks", checkInTasks.length - 3)}
                  </Typography>
                )}
              </Surface>
            )}

            {week ? (
              <WeekCard
                week={week}
                onChooseGoal={async (goal) => {
                  const uid = auth.currentUser?.uid;
                  if (!uid) throw new Error("You must be signed in.");
                  await saveWeeklyGoal(uid, goal);
                }}
              />
            ) : null}

            {hasAssignedCoach && profile ? (
              <WeeklyReviewRow
                subtitle={t("weekly.rowClient")}
                onPress={() => navigation.navigate("WeeklyReview", { traineeId: profile.uid, traineeName: profile.name ?? "" })}
              />
            ) : null}

            <ProgramEntryRow
              state={programEntryState}
              onPress={() => navigation.navigate("MyProgram")}
            />

            {/* Profile targets have no persisted author provenance. */}
            <TodayTargets
              targets={[
                { label: t("home.calories"), current: nutritionStats.current, target: nutritionStats.target, unit: t("home.kcalUnit") },
                { label: t("home.protein"), current: proteinLogged, target: profile?.macroTargets?.protein ?? null, unit: t("home.gUnit") },
              ]}
            />
          </View>
        </ScrollView>
      )}

    </ScreenShell>
  );
}


function PremiumBadge() {
  const { t } = useLocaleFormat();
  return (
    <View style={styles.premiumBadge}>
      <Ionicons name="star" size={10} color="#000" />
      <Typography style={{ fontSize: 12, color: '#000', fontWeight: '900' }}>{t("home.premium")}</Typography>
    </View>
  );
}


const styles = StyleSheet.create({
  shellContent: { paddingBottom: 0 },
  scrollContainer: { paddingBottom: 140 },
  loader: { paddingTop: 40, alignItems: "center" },
  container: {
    gap: spacing.lg,
    marginTop: 10,
  },
  todayHeader: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  grow: { flex: 1 },
  todayName: { marginTop: 2 },
  premiumBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.bgElevated,
    padding: spacing.xl,
    borderRadius: radius["2xl"],
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  bannerInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    flex: 1,
  },
  // Geometry and surface now come from <Surface tone="muted">; this keeps only
  // the internal layout. The per-card colour overrides at the call sites are
  // left untouched here — recolouring those is P1-3, not P1-1.
  card: { gap: spacing.lg },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  

  taskCountPill: { marginStart: "auto", backgroundColor: colors.primaryMuted, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  taskCountText: { color: colors.primary, fontSize: 12, fontWeight: "900" },
  taskList: { gap: spacing.md },
  taskItem: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.bgDark, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle },
  taskInfo: { flex: 1, gap: 4 },
  taskTitle: { fontSize: 14 },
  taskDesc: { fontSize: 12 },
  taskDue: { fontSize: 12 },
  taskActions: { flexDirection: "row", gap: 8 },
  taskActionBtn: { width: touchTarget.min, height: touchTarget.min, borderRadius: radius.nested, alignItems: "center", justifyContent: "center", borderWidth: 1 },
  taskActionComplete: { backgroundColor: colors.primary, borderColor: colors.primary },
  taskActionDismiss: { backgroundColor: "transparent", borderColor: colors.borderStrong },
  moreTasksText: { alignSelf: "flex-end", fontSize: 12 },

  premiumBadge: { flexDirection: "row", alignItems: "center", backgroundColor: colors.primary, paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.xs, gap: 4, marginStart: 8 },
});
