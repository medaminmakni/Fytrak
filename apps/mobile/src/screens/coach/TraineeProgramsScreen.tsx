import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ScreenShell } from "../../components/ScreenShell";
import { Surface } from "../../components/Surface";
import { Typography } from "../../components/Typography";
import { PrimaryButton } from "../../components/Button";
import { EmptyState } from "../../components/EmptyState";
import { ErrorState } from "../../components/ErrorState";
import { colors } from "../../theme/colors";
import { radius, spacing } from "../../theme/tokens";
import { getForeignClientTodayDateKey } from "../../utils/dateKeys";
import { subscribeToTraineePrograms, type Program } from "../../services/programService";
import { subscribeToProgramLogs, type WorkoutLog } from "../../services/workoutService";
import { LOAD_TIMEOUT_MS } from "../../hooks/useTraineeDetailData";
import type { RootStackParamList } from "../../navigation/types";
import { programLevelLabel } from "../../features/programs/programSchedule";
import {
  buildProgramEntryModel,
  formatClientProgramDate,
  programDateRangeLabel,
  type ProgramEntryCard,
} from "../../features/programs/programEntry";
import type { ProgramLifecycle } from "../../features/programs/programManagement";

/**
 * What a coach lands on when they open a client's programs.
 *
 * READ-ONLY, DELIBERATELY. A published program cannot be edited in V0 — it is
 * the prescription a client has already started training against, and rewriting
 * it underneath them would change history. So there is no edit affordance
 * anywhere on this screen, not even a disabled one. The only forward action is
 * honest about being a replacement.
 *
 * WHY THIS SCREEN EXISTS AT ALL
 *
 * The Program button used to open the builder directly, which meant a coach
 * returning to a client they had already programmed was offered a blank form
 * and no way to see what was running. `programManagement.ts` had classified
 * these states correctly for some time and no screen had ever consumed it.
 *
 * EVERY DATE HERE IS THE CLIENT'S
 *
 * Lifecycle is resolved against `getForeignClientTodayDateKey(traineeTimezone)`
 * — never the coach's device. A coach in London must not see a Tunis client's
 * program flip to "completed" hours early. When the client has no captured
 * timezone there is no client calendar to classify against, and the screen says
 * so rather than substituting the coach's.
 */

type LifecycleTone = { label: string; color: string };

const LIFECYCLE_TONE: Record<ProgramLifecycle, LifecycleTone> = {
  active: { label: "Active", color: colors.success },
  upcoming: { label: "Upcoming", color: colors.info },
  completed: { label: "Completed", color: colors.textSecondary },
  // The honest word for a program a later assignment overlapped. Not "expired":
  // it did not run its course, it was replaced.
  superseded: { label: "Superseded", color: colors.warning },
  unscheduled: { label: "Not scheduled", color: colors.textTertiary },
};

/** Status is carried by a dot AND a word — never colour alone. */
function StatusPill({ lifecycle }: { lifecycle: ProgramLifecycle }) {
  const tone = LIFECYCLE_TONE[lifecycle];
  return (
    <View style={styles.pill}>
      <View style={[styles.dot, { backgroundColor: tone.color }]} />
      <Typography variant="label" color={tone.color}>{tone.label}</Typography>
    </View>
  );
}

function ProgramCard({
  card,
  showNext,
}: {
  card: ProgramEntryCard<Program> & { logsNotice?: string | null };
  showNext?: boolean;
}) {
  const range = programDateRangeLabel(card.startDateKey, card.endDateKey);
  const meta = [card.coachName?.trim() || null, programLevelLabel(card.level), range]
    .filter((part): part is string => Boolean(part))
    .join(" · ");

  return (
    <Surface style={styles.card}>
      <StatusPill lifecycle={card.lifecycle} />
      <Typography variant="h2">{card.title?.trim() || "Untitled program"}</Typography>
      <Typography variant="label" color={colors.textSecondary}>{meta}</Typography>

      {card.weekNumber !== null && card.totalWeeks > 0 ? (
        <Typography variant="bodyStrong">
          Week {card.weekNumber} of {card.totalWeeks}
        </Typography>
      ) : null}

      {/*
        Stated, not hidden. A session with no day offset can never be matched to
        a log, so it is excluded from the count above — silently dropping it
        would leave the coach unable to explain the difference.
      */}
      {card.unscheduledSessions > 0 ? (
        <Typography variant="label" color={colors.textTertiary}>
          {card.unscheduledSessions} session{card.unscheduledSessions === 1 ? "" : "s"} have no date and are not scheduled.
        </Typography>
      ) : null}

      {/*
        Only when the count is provable. Null — logs unread, failed or
        truncated — renders nothing rather than a zero or a floor.
      */}
      {card.loggedSessions !== null && card.dueSessions !== null && card.dueSessions > 0 ? (
        <Typography variant="label" color={colors.textSecondary}>
          {card.lifecycle === "active"
            ? `Logged ${card.loggedSessions} of ${card.dueSessions} session${card.dueSessions === 1 ? "" : "s"} so far · ${card.scheduledSessions} scheduled`
            : `Logged ${card.loggedSessions} of ${card.dueSessions} session${card.dueSessions === 1 ? "" : "s"}`}
        </Typography>
      ) : null}
      {card.logsNotice ? (
        <Typography variant="label" color={colors.textTertiary}>{card.logsNotice}</Typography>
      ) : null}
      {showNext && card.nextSession ? (
        <View style={styles.nextBlock}>
          <Typography variant="label" color={colors.textSecondary}>NEXT SCHEDULED</Typography>
          <Typography variant="bodyStrong">
            {formatClientProgramDate(card.nextSession.dateKey)} · {card.nextSession.title}
          </Typography>
          <Typography variant="label" color={colors.textTertiary}>
            {card.nextSession.exerciseCount} exercise{card.nextSession.exerciseCount === 1 ? "" : "s"}
            {card.nextSession.estimatedMinutes !== null
              ? ` · est. ${card.nextSession.estimatedMinutes} min`
              : ""}
          </Typography>
        </View>
      ) : null}
    </Surface>
  );
}

export function TraineeProgramsScreen() {
  const route = useRoute<RouteProp<RootStackParamList, "TraineePrograms">>();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList, "TraineePrograms">>();
  const traineeId: string = route.params?.traineeId || "";
  const traineeName: string = route.params?.traineeName || "This client";
  const traineeTimezone: string | null = route.params?.traineeTimezone ?? null;

  /*
   * `null` is "not read yet" and `[]` is "read, and there are none". Collapsing
   * them into one empty array is what makes a loading screen render as an empty
   * state for a frame.
   */
  const [programs, setPrograms] = useState<Program[] | null>(null);
  const [programsFailed, setProgramsFailed] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    if (!traineeId) return;

    setPrograms(null);
    setProgramsFailed(false);

    let mounted = true;
    let initialSettled = false;
    let loadTimer: ReturnType<typeof setTimeout> | null = null;
    const settleInitialLoad = () => {
      initialSettled = true;
      if (loadTimer !== null) {
        clearTimeout(loadTimer);
        loadTimer = null;
      }
    };

    const unsubPrograms = subscribeToTraineePrograms(
      traineeId,
      (next) => {
        if (!mounted) return;
        settleInitialLoad();
        setProgramsFailed(false);
        setPrograms(next);
      },
      () => {
        if (!mounted) return;
        settleInitialLoad();
        // Empty would read as "this client has never had a program".
        setProgramsFailed(true);
        setPrograms([]);
      },
    );

    if (!initialSettled) {
      loadTimer = setTimeout(() => {
        if (!mounted || initialSettled) return;
        initialSettled = true;
        loadTimer = null;
        setProgramsFailed(true);
        setPrograms([]);
      }, LOAD_TIMEOUT_MS);
    }

    return () => {
      mounted = false;
      settleInitialLoad();
      unsubPrograms();
    };
  }, [traineeId, retryToken]);

  /** Empty string when the client never captured a zone — never the coach's. */
  const clientDateKey = getForeignClientTodayDateKey(traineeTimezone);

  /*
   * `assignedAtMillis` is not a stored field. The resolver's tiebreak reads
   * it, so a raw Firestore document would silently lose the tiebreak and fall
   * through to comparing document ids. Mapped here, as `planAdapters` already
   * does at the other resolution sites.
   */
  const withMillis = useMemo(
    () => (programs ?? []).map((program) => ({
      ...program,
      assignedAtMillis:
        program.assignedAt && typeof program.assignedAt?.toMillis === "function"
          ? program.assignedAt.toMillis()
          : 0,
    })),
    [programs],
  );

  /*
   * Which program is running, decided WITHOUT logs — so the log read below can
   * key off it without a loop between the two.
   */
  const activeProgram = useMemo(() => {
    if (!programs || !clientDateKey) return null;
    return buildProgramEntryModel(withMillis, clientDateKey, [], false).active;
  }, [programs, withMillis, clientDateKey]);
  const activeProgramId = activeProgram?.id ?? null;
  const activeSessionCount = activeProgram?.scheduledSessions ?? 0;

  /*
   * The bounded, complete read of the running program's logs. Only the active
   * program: it is the one a coach is deciding about, and one listener per
   * history card would multiply reads for figures nobody acts on.
   */
  const [programLogs, setProgramLogs] = useState<{
    programId: string;
    logs: WorkoutLog[];
    status: "loaded" | "truncated" | "error";
  } | null>(null);
  useEffect(() => {
    setProgramLogs(null);
    if (!traineeId || !activeProgramId) return;
    // A session can carry more than one log (a retried save, a second go), so
    // the ceiling sits well above one per session.
    const maxDocs = activeSessionCount * 3 + 10;
    return subscribeToProgramLogs(
      traineeId,
      activeProgramId,
      maxDocs,
      (logs, truncated) =>
        setProgramLogs({ programId: activeProgramId, logs, status: truncated ? "truncated" : "loaded" }),
      () => setProgramLogs({ programId: activeProgramId, logs: [], status: "error" }),
    );
  }, [traineeId, activeProgramId, activeSessionCount, retryToken]);

  const model = useMemo(() => {
    if (!programs || !clientDateKey) return null;
    // Available only for the program whose logs were read completely.
    const logsReady = programLogs?.status === "loaded";
    const built = buildProgramEntryModel(
      withMillis,
      clientDateKey,
      logsReady ? programLogs.logs : [],
      (programId) => logsReady && programLogs.programId === programId,
    );
    if (built.active && programLogs?.programId === built.active.id && programLogs.status !== "loaded") {
      return {
        ...built,
        active: {
          ...built.active,
          logsNotice: programLogs.status === "error"
            ? "Couldn't check which sessions were logged."
            : "Too many logs to count reliably here.",
        },
      };
    }
    return built;
  }, [programs, withMillis, clientDateKey, programLogs]);

  const openBuilder = () =>
    navigation.navigate("CreateProgram", { traineeId, traineeName, initialDateKey: clientDateKey });

  const loading = programs === null;

  const body = () => {
    if (!traineeId) {
      return <ErrorState title="This client could not be identified." message="Go back and open the client again." />;
    }

    if (!clientDateKey) {
      /*
       * Not an error and not empty. Without the client's timezone there is no
       * client calendar, so nothing can be called active or completed without
       * borrowing the coach's — which is the bug this whole date discipline
       * exists to prevent.
       */
      return (
        <EmptyState
          icon="globe-outline"
          title="No timezone for this client yet"
          message={`Programs are placed on ${traineeName}'s calendar, so their timezone has to be known first. Ask them to open Fytrak once, then reopen this screen.`}
          actionLabel="Go back"
          onAction={() => navigation.goBack()}
        />
      );
    }

    if (loading) {
      // Three shapes matching the real card geometry, so nothing jumps when data lands.
      return (
        <View style={styles.list} accessibilityLabel="Loading programs">
          {[0, 1, 2].map((key) => (
            <Surface key={key} style={styles.card}>
              <View style={[styles.skeleton, styles.skeletonPill]} />
              <View style={[styles.skeleton, styles.skeletonTitle]} />
              <View style={[styles.skeleton, styles.skeletonLine]} />
            </Surface>
          ))}
        </View>
      );
    }

    if (programsFailed) {
      return (
        <ErrorState
          title="Couldn't load programs"
          message="Check the connection and try again."
          onRetry={() => setRetryToken((token) => token + 1)}
        />
      );
    }

    if (!model || model.isEmpty) {
      return (
        <EmptyState
          icon="calendar-outline"
          title="No program yet"
          message={`${traineeName} is logging single workouts. Build a multi-week program to set the schedule in advance.`}
          actionLabel="Create program"
          onAction={openBuilder}
        />
      );
    }

    return (
      <View style={styles.list}>
        {model.active ? <ProgramCard card={model.active} showNext /> : null}

        {model.upcoming.length > 0 ? (
          <View style={styles.section}>
            <Typography variant="label" color={colors.textSecondary}>UPCOMING</Typography>
            {model.upcoming.map((card) => (
              <ProgramCard key={card.id} card={card} showNext />
            ))}
          </View>
        ) : null}

        {model.history.length > 0 ? (
          <View style={styles.section}>
            <Typography variant="label" color={colors.textSecondary}>PROGRAM HISTORY</Typography>
            {/*
              Not "· 2 earlier". The programs query is capped, so any total
              stated here would be a floor presented as a count.
            */}
            <Typography variant="label" color={colors.textTertiary}>
              Read-only. Showing the {model.history.length === 1 ? "one" : `${model.history.length}`} most recent.
            </Typography>
            {model.history.map((card) => (
              <ProgramCard key={card.id} card={card} />
            ))}
          </View>
        ) : null}

        {/*
          The immutability fact sits at the fork, before the coach commits —
          not as a surprise at assignment time.
        */}
        <Surface level="inset" style={styles.card}>
          <Typography variant="label" color={colors.textSecondary}>
            {model.active
              ? "A published program can't be edited. Assigning a replacement supersedes it from its own start date; this one stays in history with everything already logged against it."
              : "Once assigned, a program can't be edited. To change it you assign a new one, and the old version stays on record."}
          </Typography>
        </Surface>

        <PrimaryButton
          title={model.active ? "Assign replacement" : "Create program"}
          onPress={openBuilder}
          icon="add"
        />
      </View>
    );
  };

  return (
    <ScreenShell
      title={`${traineeName}'s programs`}
      subtitle={traineeTimezone ?? undefined}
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
  list: { gap: spacing.lg },
  section: { gap: spacing.md },
  card: { gap: spacing.sm },

  pill: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: radius.pill },

  nextBlock: {
    gap: 2,
    marginTop: spacing.xs,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },

  skeleton: { backgroundColor: colors.surfaceInset, borderRadius: radius.nested },
  skeletonPill: { width: 72, height: 14 },
  skeletonTitle: { width: "70%", height: 22 },
  skeletonLine: { width: "45%", height: 14 },
});
