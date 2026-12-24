import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, I18nManager, ScrollView, StyleSheet, View } from "react-native";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { PrimaryButton } from "../components/Button";
import { ErrorState } from "../components/ErrorState";
import { IconButton } from "../components/IconButton";
import { ScreenShell } from "../components/ScreenShell";
import { Surface } from "../components/Surface";
import { ToastService } from "../components/Toast";
import { Typography } from "../components/Typography";
import { auth } from "../config/firebase";
import { WeekFacts } from "../features/weekly/components/WeekFacts";
import { WeeklyReplyForm } from "../features/weekly/components/WeeklyReplyForm";
import { buildWeeklyReview, defaultReviewWeek, stepReviewWeek, weekEnd } from "../features/weekly/weeklyReview";
import { useLocaleFormat } from "../i18n/useLocaleFormat";
import type { RootStackNavigation, RootStackParamList } from "../navigation/types";
import { subscribeToUserProfile, type UserProfile } from "../services/profileService";
import { fetchWeek, sendWeeklyReply, subscribeToWeeklyReply, type WeeklyReply } from "../services/weeklyReviewService";
import { colors } from "../theme/colors";
import { spacing } from "../theme/tokens";
import { getClientTodayDateKey, getForeignClientTodayDateKey } from "../utils/dateKeys";

const LOAD_TIMEOUT_MS = 15000;

type Loaded<T> = { status: "loading" } | { status: "error" } | { status: "loaded"; value: T };

/** One client week on one page. The coach answers it, the client reads the answer. */
export function WeeklyReviewScreen() {
  const navigation = useNavigation<RootStackNavigation>();
  const { traineeId, traineeName } = useRoute<RouteProp<RootStackParamList, "WeeklyReview">>().params;
  const { t, formatRange } = useLocaleFormat();
  const isCoach = auth.currentUser?.uid !== traineeId;

  const [retryToken, setRetryToken] = useState(0);
  const [profile, setProfile] = useState<Loaded<UserProfile>>({ status: "loading" });
  const [chosenWeek, setChosenWeek] = useState<string | null>(null);
  const [week, setWeek] = useState<Loaded<Awaited<ReturnType<typeof fetchWeek>>>>({ status: "loading" });
  const [reply, setReply] = useState<Loaded<WeeklyReply | null>>({ status: "loading" });
  // One draft per week, so stepping to another week neither loses nor moves it.
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const person = profile.status === "loaded" ? profile.value : null;
  // Never the coach's own date in place of the client's.
  const todayKey = !person ? ""
    : isCoach ? getForeignClientTodayDateKey(person.timezone) : getClientTodayDateKey(person.timezone);
  const monday = chosenWeek ?? (todayKey ? defaultReviewWeek(todayKey) : null);

  useEffect(() => {
    setProfile({ status: "loading" });
    const timer = setTimeout(
      () => setProfile((current) => (current.status === "loading" ? { status: "error" } : current)),
      LOAD_TIMEOUT_MS,
    );
    const stop = subscribeToUserProfile(
      traineeId,
      (value) => setProfile({ status: "loaded", value }),
      () => setProfile({ status: "error" }),
    );
    return () => { clearTimeout(timer); stop(); };
  }, [traineeId, retryToken]);

  useEffect(() => {
    if (!monday) return;
    let active = true;
    setWeek({ status: "loading" });
    const settle = (next: typeof week) => {
      if (!active) return;
      active = false;
      setWeek(next);
    };
    const timer = setTimeout(() => settle({ status: "error" }), LOAD_TIMEOUT_MS);
    // Firebase refuses for a few seconds after a connection comes back, so a
    // first refusal is not yet an answer.
    const load = async (): ReturnType<typeof fetchWeek> => {
      try {
        return await fetchWeek(traineeId, monday);
      } catch (error) {
        if (!active || (error as { code?: string }).code !== "unavailable") throw error;
        await new Promise((resolve) => setTimeout(resolve, 2000));
        return load();
      }
    };
    load().then(
      (value) => settle({ status: "loaded", value }),
      (error) => {
        console.warn("[WeeklyReview] Week not loaded:", error);
        settle({ status: "error" });
      },
    ).finally(() => clearTimeout(timer));
    return () => { active = false; clearTimeout(timer); };
  }, [traineeId, monday, retryToken]);

  useEffect(() => {
    if (!monday) return;
    setReply({ status: "loading" });
    const timer = setTimeout(
      () => setReply((current) => (current.status === "loading" ? { status: "error" } : current)),
      LOAD_TIMEOUT_MS,
    );
    const stop = subscribeToWeeklyReply(
      traineeId,
      monday,
      (value) => setReply({ status: "loaded", value }),
      () => setReply({ status: "error" }),
    );
    return () => { clearTimeout(timer); stop(); };
  }, [traineeId, monday, retryToken]);

  const review = useMemo(
    () => (week.status === "loaded" && monday && todayKey
      ? buildWeeklyReview({ monday, todayKey, ...week.value })
      : null),
    [week, monday, todayKey],
  );

  const retry = () => setRetryToken((token) => token + 1);
  const range = monday ? formatRange(monday, weekEnd(monday)) ?? "" : "";
  const isRunning = monday !== null && weekEnd(monday) >= todayKey;
  const canReplyNow = monday !== null && weekEnd(monday) <= todayKey;

  const send = async () => {
    if (!monday || !person?.activeAssignmentId) throw new Error("No active coaching.");
    await sendWeeklyReply({
      traineeId, assignmentId: person.activeAssignmentId, monday, weekLabel: range, reply: drafts[monday] ?? "",
    });
    ToastService.success(t("weekly.reply.sentTitle"));
  };

  const step = (direction: 1 | -1) => {
    const target = monday && todayKey ? stepReviewWeek(monday, direction, todayKey) : null;
    return (
      <IconButton
        icon={(direction === -1) !== I18nManager.isRTL ? "chevron-back" : "chevron-forward"}
        accessibilityLabel={t(direction === -1 ? "weekly.previousWeek" : "weekly.nextWeek")}
        disabled={!target}
        onPress={() => { if (target) setChosenWeek(target); }}
      />
    );
  };

  const replySection = () => {
    if (!monday || reply.status === "loading") return null;
    if (reply.status === "error") {
      return (
        <Surface style={styles.card}>
          <Typography variant="body" color={colors.danger}>{t("weekly.reply.loadError")}</Typography>
          <PrimaryButton title={t("weekly.reply.retry")} variant="secondary" onPress={retry} />
        </Surface>
      );
    }
    if (reply.value) {
      return (
        <Surface style={styles.card}>
          <Typography variant="h2">{t("weekly.reply.title")}</Typography>
          <Typography variant="body">{reply.value.reply}</Typography>
        </Surface>
      );
    }
    if (isCoach && canReplyNow) {
      return (
        <WeeklyReplyForm
          key={monday}
          clientName={traineeName.split(" ")[0]}
          hasPain={(review?.pains.length ?? 0) > 0}
          draft={drafts[monday] ?? ""}
          onChangeDraft={(draft) => setDrafts((current) => ({ ...current, [monday]: draft }))}
          onSend={send}
        />
      );
    }
    return (
      <Typography variant="label" color={colors.textSecondary}>
        {t(isCoach ? "weekly.reply.wait" : "weekly.reply.none")}
      </Typography>
    );
  };

  const hasFailed = profile.status === "error" || week.status === "error";

  return (
    <ScreenShell
      title={t("weekly.title")}
      subtitle={isCoach ? traineeName : undefined}
      leftActionIcon="chevron-back"
      onLeftAction={() => navigation.goBack()}
      contentStyle={styles.shell}
    >
      {person && !monday ? (
        <Typography variant="body" color={colors.textSecondary}>{t("weekly.noTimezone")}</Typography>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {monday ? (
            <View style={styles.stepper}>
              {step(-1)}
              <View style={styles.range} accessibilityLiveRegion="polite">
                <Typography variant="h2">{range}</Typography>
                <Typography variant="label" color={colors.textSecondary}>
                  {t(isRunning ? "weekly.running" : "weekly.finished")}
                </Typography>
              </View>
              {step(1)}
            </View>
          ) : null}

          {hasFailed ? (
            <ErrorState
              title={t("weekly.loadErrorTitle")}
              message={t("weekly.loadErrorMessage")}
              retryLabel={t("weekly.reply.retry")}
              onRetry={retry}
            />
          ) : review ? (
            <>
              {/* The client came for the reply. The coach reads before answering. */}
              {isCoach ? null : replySection()}
              <WeekFacts review={review} targets={person?.macroTargets ?? null} />
              {isCoach ? replySection() : null}
            </>
          ) : (
            <ActivityIndicator color={colors.textSecondary} style={styles.loader} />
          )}
        </ScrollView>
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  shell: { paddingBottom: 0 },
  scroll: { gap: spacing.lg, paddingBottom: spacing["2xl"] },
  stepper: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  range: { flex: 1, alignItems: "center", gap: spacing.xxs },
  card: { gap: spacing.md },
  loader: { marginTop: spacing["2xl"] },
});
