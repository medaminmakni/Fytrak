import { useEffect, useMemo, useState } from "react";
import { I18nManager, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { ScreenShell } from "../../components/ScreenShell";
import { Surface } from "../../components/Surface";
import { Typography } from "../../components/Typography";
import { EmptyState } from "../../components/EmptyState";
import { ErrorState } from "../../components/ErrorState";
import { colors } from "../../theme/colors";
import { iconSize, radius, spacing } from "../../theme/tokens";
import { auth } from "../../config/firebase";
import { subscribeToTraineePrograms, type Program, type ProgramSession } from "../../services/programService";
import type { RootStackNavigation } from "../../navigation/types";
import { subscribeToWorkouts } from "../../services/workoutService";
import type { WorkoutLog } from "../../types/domain";
import { useClientDateKey } from "../../hooks/useClientDateKey";
import { useUserProfile } from "../../hooks/useUserProfile";
import { programDateRangeLabel } from "../../features/programs/programDateInput";
import {
  dayRowLabel,
  nextTraineeSession,
  programSessionOn,
  selectTraineeProgram,
  traineeProgramState,
  traineeWeekRows,
  type DayRowState,
} from "../../features/programs/traineeProgramView";

/**
 * The trainee's view of their own program.
 *
 * A SCHEDULE, NOT A REPORT CARD. There is no streak, no percentage, no
 * adherence figure and no word anywhere that grades the person following the
 * plan. A rest day is the plan working. A past session with no log is "No
 * workout logged" — a fact the trainee already knows, stated without comment.
 *
 * Rest days are rows, not gaps. An omitted Tuesday reads as a failure; a row
 * that says "Rest day" reads as what the coach actually chose.
 */

const STATE_TONE: Record<DayRowState, { color: string; icon: keyof typeof Ionicons.glyphMap }> = {
  done: { color: colors.success, icon: "checkmark-circle" },
  rest: { color: colors.textTertiary, icon: "moon-outline" },
  today: { color: colors.primary, icon: "ellipse" },
  upcoming: { color: colors.textSecondary, icon: "ellipse-outline" },
  not_logged: { color: colors.textTertiary, icon: "remove-circle-outline" },
  unknown: { color: colors.textTertiary, icon: "help-circle-outline" },
};

export function MyProgramScreen() {
  const navigation = useNavigation<RootStackNavigation>();
  const { t } = useTranslation();
  const uid = auth.currentUser?.uid ?? "";
  const { profile } = useUserProfile();
  /*
   * The trainee's own device, so the device fallback inside this hook is
   * CORRECT here — unlike the coach side, where borrowing the reader's
   * timezone would place a client's session on the wrong day.
   */
  const todayDateKey = useClientDateKey(profile?.timezone);

  const [programs, setPrograms] = useState<Program[] | null>(null);
  const [logs, setLogs] = useState<WorkoutLog[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [logsFailed, setLogsFailed] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    if (!uid) return;
    setPrograms(null);
    setLogs(null);
    setFailed(false);
    setLogsFailed(false);

    const unsubPrograms = subscribeToTraineePrograms(
      uid,
      (next) => { setFailed(false); setPrograms(next); },
      // Empty would tell a trainee their coach removed their plan.
      () => { setFailed(true); setPrograms([]); },
    );
    /*
     * The capped recent-workouts listener is sufficient HERE and not elsewhere:
     * this screen asks about seven days, which sits comfortably inside the 50
     * most recent logs, whereas a whole-program total does not.
     */
    const unsubLogs = subscribeToWorkouts(uid, (next) => { setLogsFailed(false); setLogs(next); });

    return () => { unsubPrograms(); unsubLogs(); };
  }, [uid, retryToken]);

  const program = useMemo(() => {
    if (!programs || !todayDateKey) return null;
    /*
     * Not `selectActiveProgram`: that only returns a program covering today,
     * so a block starting next week — or one that just finished — showed
     * "No program yet" and the upcoming/completed states were unreachable.
     */
    return selectTraineeProgram(
      programs.map((item) => ({
        ...item,
        assignedAtMillis: typeof item.assignedAt?.toMillis === "function" ? item.assignedAt.toMillis() : 0,
      })),
      todayDateKey,
    ) as Program | null;
  }, [programs, todayDateKey]);

  const loading = programs === null || logs === null;
  const state = traineeProgramState(program as never, todayDateKey, loading, failed);

  /* The strip starts on the Monday of the current week, not on "today". */
  const weekStart = useMemo(() => {
    if (!todayDateKey) return "";
    const day = new Date(`${todayDateKey}T00:00:00.000Z`).getUTCDay();
    const back = day === 0 ? 6 : day - 1;
    const d = new Date(`${todayDateKey}T00:00:00.000Z`);
    d.setUTCDate(d.getUTCDate() - back);
    return d.toISOString().slice(0, 10);
  }, [todayDateKey]);

  const rows = useMemo(
    () => traineeWeekRows(program as never, weekStart, todayDateKey, (logs ?? []) as never, !logsFailed && logs !== null),
    [program, weekStart, todayDateKey, logs, logsFailed],
  );
  const next = useMemo(() => nextTraineeSession(program as never, todayDateKey), [program, todayDateKey]);

  /*
   * Today's row starts the session, carrying the same three source fields Home
   * sends so the finished log matches back to this program session. Only
   * today: a past session logged now would be dated today while claiming an
   * earlier scheduled day, and a future one has not been reached yet.
   */
  const startTodaySession = () => {
    if (!program) return;
    const session = programSessionOn(program as never, todayDateKey) as ProgramSession | null;
    if (!session) return;
    navigation.navigate("TraineeTabs", {
      screen: "Workouts",
      params: {
        programSession: session,
        programId: program.id,
        programScheduledDateKey: todayDateKey,
      },
    });
  };

  const body = () => {
    if (state.kind === "loading") {
      return (
        <View style={styles.list} accessibilityLabel="Loading your program">
          {[0, 1, 2].map((key) => (
            <Surface key={key} style={styles.card}>
              <View style={[styles.skeleton, { width: "60%", height: 20 }]} />
              <View style={[styles.skeleton, { width: "40%", height: 14 }]} />
            </Surface>
          ))}
        </View>
      );
    }

    if (state.kind === "error") {
      return (
        <ErrorState
          title="Couldn't load your program"
          message="Check the connection and try again."
          onRetry={() => setRetryToken((token) => token + 1)}
        />
      );
    }

    if (state.kind === "none") {
      return (
        <EmptyState
          icon="calendar-outline"
          title="No program yet"
          message="Log your own workouts any time. When your coach assigns a program, it appears here."
        />
      );
    }

    if (state.kind === "upcoming") {
      return (
        <EmptyState
          icon="time-outline"
          title={`Starts ${state.startLabel}`}
          message={`${state.title} begins then. Nothing is scheduled for you before that.`}
        />
      );
    }

    return (
      <View style={styles.list}>
        <Surface style={styles.card}>
          <Typography variant="h2">{state.title}</Typography>
          <Typography variant="label" color={colors.textSecondary}>
            {[
              program?.coachName?.trim() || null,
              programDateRangeLabel(
                program?.startDateKey,
                rows.length > 0 ? rows[rows.length - 1].dateKey : null,
              ),
            ].filter(Boolean).join(" · ")}
          </Typography>
          {state.kind === "active" ? (
            <Typography variant="bodyStrong">
              Week {state.weekNumber} of {state.totalWeeks}
            </Typography>
          ) : (
            <Typography variant="bodyStrong">Program completed</Typography>
          )}
        </Surface>

        {logsFailed ? (
          <View style={styles.notice}>
            <Ionicons name="cloud-offline-outline" size={iconSize.sm} color={colors.warning} />
            <Typography variant="label" color={colors.textSecondary} style={styles.grow}>
              Couldn't check which sessions you've logged. The schedule below is accurate.
            </Typography>
          </View>
        ) : null}

        {rows.length > 0 ? (
          <Typography variant="label" color={colors.textSecondary}>THIS WEEK</Typography>
        ) : null}
        {rows.map((row) => {
          const tone = STATE_TONE[row.state];
          const content = (
            <Surface level="inset" style={styles.dayRow}>
              <Ionicons name={tone.icon} size={iconSize.sm} color={tone.color} />
              <View style={styles.grow}>
                {/* A rest day names itself rather than leaving a blank line. */}
                <Typography variant="bodyStrong" color={row.title ? colors.text : colors.textSecondary}>
                  {row.title ?? "Rest day"}
                </Typography>
                <Typography variant="label" color={colors.textTertiary}>
                  {row.dateLabel}
                  {row.title
                    ? ` · ${row.exerciseCount} exercise${row.exerciseCount === 1 ? "" : "s"}${
                        row.estimatedMinutes !== null ? ` · est. ${row.estimatedMinutes} min` : ""
                      }`
                    : ""}
                </Typography>
              </View>
              {/* Status carried by a word, never colour alone. */}
              <Typography variant="label" color={tone.color}>{dayRowLabel(row.state)}</Typography>
              {row.state === "today" ? (
                <Ionicons
                  name={I18nManager.isRTL ? "chevron-back" : "chevron-forward"}
                  size={iconSize.sm}
                  color={colors.primary}
                />
              ) : null}
            </Surface>
          );
          if (row.state !== "today") return <View key={row.dateKey}>{content}</View>;
          return (
            <Pressable
              key={row.dateKey}
              onPress={startTodaySession}
              accessibilityRole="button"
              accessibilityLabel={`${t("myProgram.startToday")}: ${row.title ?? ""}`}
              style={({ pressed }) => pressed && styles.pressed}
            >
              {content}
            </Pressable>
          );
        })}

        {next ? (
          <Surface style={styles.card}>
            <Typography variant="label" color={colors.textSecondary}>NEXT SESSION</Typography>
            <Typography variant="bodyStrong">{next.dateLabel} · {next.title}</Typography>
            <Typography variant="label" color={colors.textTertiary}>
              {next.exerciseCount} exercise{next.exerciseCount === 1 ? "" : "s"}
            </Typography>
          </Surface>
        ) : null}
      </View>
    );
  };

  return (
    <ScreenShell
      title="My program"
      leftActionIcon="chevron-back"
      onLeftAction={() => navigation.goBack()}
    >
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {body()}
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: spacing["4xl"] },
  list: { gap: spacing.md },
  card: { gap: spacing.xs },
  grow: { flex: 1 },
  dayRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  notice: {
    flexDirection: "row", alignItems: "center", gap: spacing.sm,
    padding: spacing.md, borderRadius: radius.nested, backgroundColor: colors.warningMuted,
  },
  skeleton: { backgroundColor: colors.surfaceInset, borderRadius: radius.nested },
  pressed: { opacity: 0.7 },
});
