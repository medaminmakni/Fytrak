import { openingWithName } from "../../i18n/say";
import { useLocaleFormat } from "../../i18n/useLocaleFormat";
import { forwardChevron } from "../../utils/rtl";
import { ToastService } from "../../components/Toast";
import {
    MAX_PROGRAM_WEEKS,
    MAX_SESSIONS_PER_WEEK,
    PROGRAM_LEVELS,
    programLevelLabel,
    generateScaffold,
    validateProgram,
    type ProgramIssueTarget,
    type ProgramLevel,
    type ProgramValidationIssue,
} from "../../features/programs/programSchedule";
import { SessionExerciseEditor } from "../../features/programs/components/SessionExerciseEditor";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { I18nManager, View, Text, StyleSheet, TextInput, ScrollView, Pressable, ActivityIndicator, KeyboardAvoidingView, Platform, BackHandler } from "react-native";
import { ScreenShell } from "../../components/ScreenShell";
import { colors } from "../../theme/colors";
import { iconSize, radius, spacing, touchTarget, typography } from "../../theme/tokens";
import { Ionicons } from "@expo/vector-icons";
import { saveProgram, saveCoachTemplate, updateCoachTemplate, subscribeToCoachTemplates, type CoachTemplate, ProgramWeek, ProgramSession } from "../../services/userSession";
import { TemplateLibraryModal } from "../../components/coach/TemplateLibraryModal";
import { useRoute, useNavigation } from "@react-navigation/native";
import { auth } from "../../config/firebase";
import { parseScheduleDateInput } from "../../features/plans/scheduleInput";
import {
    parseSessionProgramDate,
    programWeekDateRange,
    resolveSessionProgramDate,
} from "../../features/programs/programDateInput";
import { getClientTodayDateKey, isValidDateKey } from "../../utils/dateKeys";
import { Typography } from "../../components/Typography";
import { DateField } from "../../components/DateField";
import { PrimaryButton } from "../../components/Button";
import { Surface } from "../../components/Surface";
import { TextField } from "../../components/TextField";
import { SectionTitle } from "../../components/SectionTitle";
import { IconButton } from "../../components/IconButton";
import { MetricStepper } from "../../components/MetricStepper";
import {
    discardDraftWarning,
    draftSavedLabel,
    draftSummaryLabel,
    leaveBuilderMessage,
    type ProgramBuilderDraftV1,
} from "../../features/programs/programBuilderDraft";
import {
    clearProgramBuilderDraft,
    loadProgramBuilderDraft,
    saveProgramBuilderDraft,
} from "../../features/programs/programBuilderDraftStorage";
import { subscribeToProgramsForOverlap, type Program } from "../../services/programService";
import {
    detectProgramOverlaps,
    overlapReadWindow,
    programReviewSummary,
    reviewSessionRows,
    weeklyScheduleRows,
    type ProgramOverlap,
} from "../../features/programs/programReview";
import {
    addSessionToWeek as addSessionToWeekIn,
    builderStructureSignature,
    canAddSession,
    copyWeekInto,
    copyWeekTargets,
    programIssueScrollOffset,
    scheduleSummary,
    scaffoldParametersAreStale,
    sessionRow,
    weekRangeLabel,
    type BuilderWeek,
    type BuilderScaffoldConfig,
    type CopyWeekTarget,
} from "../../features/programs/programBuilder";
import { exerciseLabel } from "../../features/workouts/exerciseNames";

/**
 * The stepper value for a template: its fullest week. A fixed "3" beside a
 * two-session program would rebuild it into something else.
 */
const sessionsPerWeekOf = (weeks: unknown): string => {
    const counts = Array.isArray(weeks) ? weeks.map((week) => week?.sessions?.length ?? 0) : [];
    return String(Math.max(0, ...counts) || 3);
};

export function CreateProgramScreen() {
    const { t, formatDate, tCount } = useLocaleFormat();
    const route = useRoute<any>();
    const navigation = useNavigation<any>();
    // Guarded: the app registers a `fytrak://` deep-link scheme and React
    // Navigation restores persisted state, so this screen can be entered with
    // no params — destructuring directly would throw an uncatchable TypeError.
    const {
        traineeId = "",
        traineeName = "",
        initialDateKey = "",
        templateMode = false,
        template = null,
    } = route.params ?? {};

    /*
     * TEMPLATE MODE.
     *
     * A library template has no client and no start date, so the scheduling
     * half of this screen is ABSENT rather than disabled: no date field, no
     * overlap query, no date-dependent validation. Everything above that — the
     * weeks, the sessions, the exercise editor — is identical, which is the
     * whole reason for reusing this screen instead of writing a fourth builder.
     *
     * Derived from the ABSENCE OF A TRAINEE as well as the flag, so a caller
     * cannot half-configure it into a state where it thinks it is assigning to
     * nobody.
     */
    const isTemplate = templateMode || !traineeId;
    const existingTemplate = template as { id?: string; title?: string; data?: any } | null;

    const [title, setTitle] = useState(existingTemplate?.title ?? "");
    // Programs created by this screen are dated on the client's calendar.
    // Legacy unscheduled documents remain readable; this builder no longer
    // creates more of them because they cannot drive a daily plan safely.
    /*
     * Defaults to TODAY when the caller supplied no date.
     *
     * Every session's date picker is disabled while the program has no start
     * date — session days are offsets from it, so there is nothing to anchor
     * to. That meant a builder opened without a date (a template, or "New
     * program" from anywhere that does not pass one) rendered a screen where
     * tapping a session date did nothing at all, with the reason buried in a
     * truncated placeholder.
     *
     * Today is a real date, visible in the field, editable in one tap, and
     * confirmed at the review gate before anything is written — it is a
     * starting point, not a decision made on the coach's behalf.
     */
    const [startDate, setStartDate] = useState(
        initialDateKey || getClientTodayDateKey(null)
    );
    const [description, setDescription] = useState(existingTemplate?.data?.description ?? "");
    const [level, setLevel] = useState<ProgramLevel>(existingTemplate?.data?.level ?? "INTERMEDIATE");
    const [durationWeeks, setDurationWeeks] = useState(
        existingTemplate?.data?.durationWeeks ? String(existingTemplate.data.durationWeeks) : "4"
    );
    const [sessionsPerWeek, setSessionsPerWeek] = useState(sessionsPerWeekOf(existingTemplate?.data?.weeks));
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [weeks, setWeeks] = useState<ProgramWeek[]>(
        Array.isArray(existingTemplate?.data?.weeks) ? existingTemplate!.data.weeks : []
    );
    /* A template being edited already has weeks, so the outline step is behind
       it — otherwise the coach would be asked to scaffold over their own work. */
    const [outlineReady, setOutlineReady] = useState(
        Array.isArray(existingTemplate?.data?.weeks) && existingTemplate!.data.weeks.length > 0
    );
    const [validationIssues, setValidationIssues] = useState<ProgramValidationIssue[]>([]);
    const [sessionDateDrafts, setSessionDateDrafts] = useState<Record<string, string>>({});
    const [sessionDateErrors, setSessionDateErrors] = useState<Record<string, string>>({});
    const [sessionDurationDrafts, setSessionDurationDrafts] = useState<Record<string, string>>({});
    const [sessionDurationErrors, setSessionDurationErrors] = useState<Record<string, string>>({});
    const [scaffoldConfig, setScaffoldConfig] = useState<BuilderScaffoldConfig | null>(null);
    const [scaffoldBaseline, setScaffoldBaseline] = useState("");
    /** Which session's exercises are open for editing, if any. */
    const [editing, setEditing] = useState<{ weekId: string; sessionId: string } | null>(null);

    const weeksNum = useMemo(() => parseInt(durationWeeks) || 0, [durationWeeks]);
    const sessionsNum = useMemo(() => parseInt(sessionsPerWeek) || 0, [sessionsPerWeek]);
    const scaffoldDurationWeeks = scaffoldConfig?.durationWeeks ?? weeksNum;
    const scaffoldStale = outlineReady
        && scaffoldParametersAreStale(scaffoldConfig, weeksNum, sessionsNum);
    const scaffoldDirty = outlineReady
        && scaffoldBaseline !== builderStructureSignature(weeks as unknown as BuilderWeek[]);

    /**
     * Builds the scaffold, after asking if that would destroy work.
     *
     * Regenerating used to silently replace every week — a coach who had filled
     * in three sessions and then nudged "sessions per week" lost all of it with
     * no warning. Ids also came from position (`w1-s1`), so duplicating a week
     * produced two sessions sharing an identity, and completion — which matches
     * on session id — would have credited both.
     */
    const buildScaffold = () => {
        const next = generateScaffold(weeksNum, sessionsNum);
        if (next.length === 0) {
            ToastService.error(
                t("forms.builder.numbersTitle"),
                t("forms.builder.numbers", { weeks: MAX_PROGRAM_WEEKS, sessions: MAX_SESSIONS_PER_WEEK }),
            );
            return;
        }
        setWeeks(next as unknown as ProgramWeek[]);
        setScaffoldConfig({ durationWeeks: weeksNum, sessionsPerWeek: sessionsNum });
        setScaffoldBaseline(builderStructureSignature(next as unknown as BuilderWeek[]));
        setOutlineReady(true);
        setValidationIssues([]);
        setSessionDateDrafts({});
        setSessionDateErrors({});
        setSessionDurationDrafts({});
        setSessionDurationErrors({});
    };

    const generateOutline = () => {
        if (outlineReady && (scaffoldDirty || scaffoldStale)) {
            ToastService.confirm({
                title: t("forms.builder.replaceTitle"),
                message: t("forms.builder.replaceMessage"),
                confirmLabel: t("forms.common.replace"),
                destructive: true,
                onConfirm: buildScaffold,
            });
            return;
        }
        buildScaffold();
    };

    const updateWeekTitle = (weekId: string, value: string) => {
        setWeeks((prev) => prev.map((week) => (week.id === weekId ? { ...week, title: value } : week)));
        setValidationIssues([]);
    };

    const updateSessionTitle = (weekId: string, sessionId: string, value: string) => {
        setWeeks((prev) =>
            prev.map((week) => {
                if (week.id !== weekId) return week;
                return {
                    ...week,
                    sessions: week.sessions.map((session) =>
                        session.id === sessionId ? { ...session, title: value } : session
                    ),
                };
            })
        );
        setValidationIssues([]);
    };

    /**
     * Copying names its destination instead of appending a week.
     *
     * The previous "duplicate" pushed a new week onto the array while leaving
     * `durationWeeks` untouched, so a four-week program grew a fifth week whose
     * sessions sat outside `programDayCount(4)` — valid-looking on screen and
     * rejected only at final validation. Duration is the coach's decision.
     */
    /*
     * The review gate. Assignment is the one irreversible write in this flow and
     * V0 has no edit path afterwards, so it gets a deliberate stop rather than a
     * dialog that is dismissed reflexively.
     */
    const [reviewing, setReviewing] = useState(false);
    const [overlapAcknowledged, setOverlapAcknowledged] = useState(false);
    /** The client's existing programs, read only to describe overlaps. */
    const [existingPrograms, setExistingPrograms] = useState<Program[]>([]);
    const [overlapReadStatus, setOverlapReadStatus] = useState<"loading" | "ready" | "error" | "truncated">("loading");
    const [reviewSessionOpenId, setReviewSessionOpenId] = useState<string | null>(null);
    const [assignmentOutcome, setAssignmentOutcome] = useState<
        | { kind: "success"; detail: string }
        | { kind: "failure"; detail: string }
        | null
    >(null);

    /*
     * The draft is LOCAL. Nothing here has been published, and the copy in
     * every dialog below is careful to say so — a coach who reads "saved" as
     * "the client has this" stops working on a program that was never sent.
     */
    const [resumable, setResumable] = useState<ProgramBuilderDraftV1 | null>(null);
    const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);
    const [draftDirty, setDraftDirty] = useState(false);
    const publishedRef = useRef(false);
    const coachId = auth.currentUser?.uid ?? "";

    /*
     * STARTING FROM A TEMPLATE.
     *
     * The same affordance the workout prescriber has. Without it a coach who
     * has built a library can only reach it by leaving this screen, finding
     * the template and coming back through it — so the library would exist and
     * the place that needs it would not know.
     *
     * Offered only when ASSIGNING. A template opened in template mode is
     * already the thing being edited; letting it swallow another one is a way
     * to lose work with a mis-tap.
     */
    const [programTemplates, setProgramTemplates] = useState<CoachTemplate[]>([]);
    const [libModalVisible, setLibModalVisible] = useState(false);
    const [libSearchQuery, setLibSearchQuery] = useState("");

    useEffect(() => {
        if (isTemplate || !coachId) return;
        return subscribeToCoachTemplates(coachId, "program", setProgramTemplates);
    }, [isTemplate, coachId]);

    const filteredProgramTemplates = useMemo(
        () => programTemplates.filter((item) =>
            item.title.toLowerCase().includes(libSearchQuery.trim().toLowerCase())),
        [programTemplates, libSearchQuery],
    );

    /*
     * Replaces the STRUCTURE and leaves the start date alone.
     *
     * The date is the one decision a template cannot make, and it is often
     * already chosen — the coach arrived here from a specific day in the
     * client's report.
     */
    const applyProgramTemplate = (item: CoachTemplate) => {
        const templateWeeks = Array.isArray(item.data?.weeks) ? item.data.weeks : [];
        setTitle(item.title);
        setDescription(item.data?.description ?? "");
        if (item.data?.level) setLevel(item.data.level);
        if (item.data?.durationWeeks) setDurationWeeks(String(item.data.durationWeeks));
        setSessionsPerWeek(sessionsPerWeekOf(templateWeeks));
        setWeeks(templateWeeks);
        setOutlineReady(templateWeeks.length > 0);
        setScaffoldConfig(null);
        setValidationIssues([]);
        setLibModalVisible(false);
        ToastService.success(t("forms.builder.templateApplied"), t("forms.builder.templateAppliedHelp"));
    };


    const [copySource, setCopySource] = useState<string | null>(null);
    const [pendingCopy, setPendingCopy] = useState<CopyWeekTarget | null>(null);

    /*
     * Where the scaffold, week cards, and session cards sit in their parents.
     *
     * Measured rather than computed: cards vary in height with the number
     * of sessions and whether any carry an error line, so any arithmetic guess
     * would drift further down a twelve-week program — exactly where a coach
     * most needs the jump to land.
     */
    const scrollRef = useRef<ScrollView | null>(null);
    // onLayout coordinates are parent-relative. Preserve each nesting level
    // so issue navigation can reach the exact session without height guesses.
    const scaffoldOffset = useRef(0);
    const weekOffsets = useRef<Record<string, number>>({});
    const sessionListOffsets = useRef<Record<string, number>>({});
    const sessionOffsets = useRef<Record<string, number>>({});

    /**
     * Takes the coach to the issue they tapped.
     *
     * Navigation reads the STRUCTURED target. The `where` string is prose
     * containing the coach's own titles, so parsing it back into coordinates
     * would break as soon as someone named a session with a "·".
     *
     * No imperative focus. Scrolling to the exact session and opening the editor is
     * the reliable part; hunting a specific TextInput ref across a virtualised
     * list is the fragile part, and getting it wrong strands the coach somewhere
     * they did not ask to be.
     */
    const goToIssue = (target?: ProgramIssueTarget) => {
        if (!target) return;

        if (target.kind === "program") {
            // Every program-level field lives in the setup block at the top.
            setEditing(null);
            scrollRef.current?.scrollTo({ y: 0, animated: true });
            return;
        }

        const week = weeks[target.weekIndex];
        if (!week) return;

        const session = "sessionIndex" in target
            ? week.sessions[target.sessionIndex]
            : null;

        // Exercise and set problems are only fixable inside the session editor.
        if (target.kind === "exercise" || target.kind === "set") {
            if (session) setEditing({ weekId: week.id, sessionId: session.id });
        } else {
            setEditing(null);
        }

        const y = programIssueScrollOffset({
            scaffoldY: scaffoldOffset.current,
            weekY: weekOffsets.current[week.id],
            sessionListY: session ? sessionListOffsets.current[week.id] : null,
            sessionY: session ? sessionOffsets.current[session.id] : null,
        });
        if (y !== null) {
            scrollRef.current?.scrollTo({ y, animated: true });
        }
    };

    useEffect(() => {
        /*
         * A template overlaps nothing: it has no client and no dates.
         *
         * Reported as "ready" with an empty list, NOT "error". `error` means
         * "we could not find out", which blocks the review gate — correct when
         * a real client's schedule is unknown, and wrong here, where there is
         * genuinely nothing to check.
         */
        if (isTemplate) {
            setExistingPrograms([]);
            setOverlapReadStatus("ready");
            return;
        }

        const window = overlapReadWindow({ startDateKey: startDate, durationWeeks: scaffoldDurationWeeks });
        if (!traineeId || !window) {
            setExistingPrograms([]);
            setOverlapReadStatus("error");
            return;
        }
        setOverlapReadStatus("loading");
        const unsubscribe = subscribeToProgramsForOverlap(
            traineeId,
            window.fromDateKey,
            window.toDateKey,
            (programs, truncated) => {
                setExistingPrograms(programs);
                setOverlapReadStatus(truncated ? "truncated" : "ready");
            },
            () => {
                setExistingPrograms([]);
                setOverlapReadStatus("error");
            },
        );
        return unsubscribe;
    }, [isTemplate, traineeId, startDate, scaffoldDurationWeeks]);

    const reviewSummary = useMemo(
        () => programReviewSummary(weeks as never, startDate, scaffoldDurationWeeks),
        [weeks, startDate, scaffoldDurationWeeks],
    );
    const scheduleRows = useMemo(
        () => weeklyScheduleRows(weeks as never, startDate),
        [weeks, startDate],
    );
    const reviewSessions = useMemo(
        () => reviewSessionRows(weeks as never, startDate),
        [weeks, startDate],
    );
    const overlaps: ProgramOverlap[] = useMemo(
        () => detectProgramOverlaps(
            { startDateKey: startDate, durationWeeks: scaffoldDurationWeeks },
            existingPrograms as never,
        ),
        [startDate, scaffoldDurationWeeks, existingPrograms],
    );
    /* Unticked, assign stays inert — the coach must state they understand. */
    const overlapIsUnknown = overlapReadStatus === "error" || overlapReadStatus === "truncated";
    const overlapNeedsAcknowledgment = overlaps.length > 0 || overlapIsUnknown;
    const overlapBlocks = overlapReadStatus === "loading"
        || (overlapNeedsAcknowledgment && !overlapAcknowledged);
    const overlapAckKey = `${overlapReadStatus}:${startDate}:${scaffoldDurationWeeks}:${overlaps.map((item) => item.programId).join(",")}`;
    useEffect(() => setOverlapAcknowledged(false), [overlapAckKey]);

    useEffect(() => {
        if (!assignmentOutcome) return;
        const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
            if (assignmentOutcome.kind === "success") navigation.goBack();
            else setAssignmentOutcome(null);
            return true;
        });
        return () => subscription.remove();
    }, [assignmentOutcome, navigation]);

    /*
     * Offer to resume, never resume silently.
     *
     * Restoring a draft under a coach who came to start something new would
     * replace a blank builder with a program they may have abandoned on
     * purpose. The prompt names what it would restore so the choice is informed.
     */
    /*
     * NO DRAFT IN TEMPLATE MODE, and the `!traineeId` guard is what enforces
     * it. Do not relax that to cover templates: the draft is keyed on
     * `(coachId, traineeId)`, so every template would share the single `""`
     * slot and opening template B would offer to restore template A over it.
     * Keying drafts per template is the fix if this is ever wanted.
     */
    useEffect(() => {
        let active = true;
        if (!coachId || !traineeId) return;
        loadProgramBuilderDraft(coachId, traineeId).then((draft) => {
            if (active && draft) setResumable(draft);
        });
        return () => { active = false; };
    }, [coachId, traineeId]);

    /*
     * Autosave, debounced.
     *
     * Only once a scaffold exists: persisting an empty form would produce a
     * "resume draft" prompt for a program that was never begun.
     */
    useEffect(() => {
        if (!outlineReady || !coachId || !traineeId || resumable || publishedRef.current) return;
        setDraftDirty(true);
        const timer = setTimeout(() => {
            if (publishedRef.current) return;
            saveProgramBuilderDraft({
                coachId,
                traineeId,
                title,
                description,
                level,
                startDateKey: startDate,
                durationWeeks: weeksNum,
                sessionsPerWeek: sessionsNum,
                weeks,
            }).then((ok) => {
                /*
                 * A failed write leaves the chip reading "Unsaved changes".
                 * Showing "Autosaved" over a failure is how a coach loses an
                 * evening's work and finds out on the next launch.
                 */
                if (!ok) return;
                setDraftSavedAt(Date.now());
                setDraftDirty(false);
            });
        }, 800);
        return () => clearTimeout(timer);
    }, [outlineReady, coachId, traineeId, resumable, title, description, level, startDate, weeksNum, sessionsNum, weeks]);

    const applyDraft = (draft: ProgramBuilderDraftV1) => {
        setTitle(draft.title);
        setDescription(draft.description);
        setLevel(draft.level);
        setStartDate(draft.startDateKey);
        setDurationWeeks(String(draft.durationWeeks));
        setSessionsPerWeek(String(draft.sessionsPerWeek));
        setWeeks(draft.weeks);
        // The weeks that exist, not the saved stepper: a coach who changed the
        // stepper and left could otherwise never put it back without rebuilding.
        setScaffoldConfig({ durationWeeks: draft.weeks.length, sessionsPerWeek: draft.sessionsPerWeek });
        setScaffoldBaseline(builderStructureSignature(draft.weeks as unknown as BuilderWeek[]));
        setOutlineReady(true);
        setDraftSavedAt(draft.updatedAtMillis);
        setDraftDirty(false);
        setResumable(null);
    };

    /** Discard is the only irreversible LOCAL action, so it names what is lost. */
    const discardDraft = (draft: ProgramBuilderDraftV1) => {
        const sessions = (draft.weeks ?? []).reduce((sum, week) => sum + (week.sessions?.length ?? 0), 0);
        ToastService.confirm({
            title: t("forms.builder.discardTitle"),
            message: discardDraftWarning(draft.weeks?.length ?? 0, sessions),
            confirmLabel: t("forms.common.delete"),
            destructive: true,
            onConfirm: () => {
                clearProgramBuilderDraft(coachId, traineeId);
                setResumable(null);
            },
        });
    };

    /* Confirms the typed key as a real client-local date, or says why not. */
    const START_HELPER = startDate.trim()
        ? formatDate(startDate.trim())
            ? t("forms.builder.startSet", { date: formatDate(startDate.trim()) })
            : t("forms.date.real")
        : t("forms.builder.startHelp");

    /*
     * The same field, told the truth about what it does in a template.
     *
     * A template's start date is never saved — only the day offsets are — so
     * the helper must not imply a client will start on it. Saying so here is
     * cheaper than a coach discovering it after assigning.
     */
    const TEMPLATE_START_HELPER = startDate.trim()
        ? formatDate(startDate.trim())
            ? t("forms.builder.layoutSet", { date: formatDate(startDate.trim()) })
            : t("forms.date.real")
        : t("forms.builder.layoutHelp");

    const builderSummary = useMemo(
        () => scheduleSummary(weeks as unknown as BuilderWeek[], startDate, scaffoldDurationWeeks),
        [weeks, startDate, scaffoldDurationWeeks],
    );

    const performCopy = (targetWeekId: string) => {
        if (!copySource) return;
        const replacedSessionIds = new Set(
            weeks.find((week) => week.id === targetWeekId)?.sessions.map((session) => session.id) ?? [],
        );
        const result = copyWeekInto(weeks as unknown as BuilderWeek[], copySource, targetWeekId);
        if (!result.ok) {
            ToastService.error(result.message);
            return;
        }
        setWeeks(result.weeks as unknown as ProgramWeek[]);
        const removeReplaced = (current: Record<string, string>) =>
            Object.fromEntries(Object.entries(current).filter(([sessionId]) => !replacedSessionIds.has(sessionId)));
        setSessionDateDrafts(removeReplaced);
        setSessionDateErrors(removeReplaced);
        setSessionDurationDrafts(removeReplaced);
        setSessionDurationErrors(removeReplaced);
        if (editing && replacedSessionIds.has(editing.sessionId)) setEditing(null);
        setValidationIssues([]);
        setCopySource(null);
        setPendingCopy(null);
    };

    const addSessionToWeek = (weekId: string) => {
        const result = addSessionToWeekIn(weeks as unknown as BuilderWeek[], weekId, scaffoldDurationWeeks);
        if (!result.ok) {
            // Said at the point of action, not saved up for final validation.
            ToastService.error(result.message);
            return;
        }
        setWeeks(result.weeks as unknown as ProgramWeek[]);
        setValidationIssues([]);
    };

    const commitSessionDate = (weekId: string, sessionId: string, raw: string) => {
        const week = weeks.find((candidate) => candidate.id === weekId);
        const session = week?.sessions.find((candidate) => candidate.id === sessionId);
        if (!week || !session) return;

        const occupiedOffsets = weeks
            .flatMap((candidate) => candidate.sessions)
            .filter((candidate) => candidate.id !== sessionId)
            .map((candidate) => candidate.dayOffset);
        const parsed = parseSessionProgramDate({
            startDateKey: startDate,
            selectedDateKey: raw,
            weekNumber: week.weekNumber,
            durationWeeks: scaffoldDurationWeeks,
            occupiedOffsets,
        });
        if (!parsed.ok) {
            setSessionDateErrors((current) => ({ ...current, [sessionId]: parsed.message }));
            return;
        }

        setWeeks((prev) =>
            prev.map((week) => {
                if (week.id !== weekId) return week;
                return {
                    ...week,
                    sessions: week.sessions.map((session) =>
                        session.id === sessionId ? { ...session, dayOffset: parsed.dayOffset } : session
                    ),
                };
            })
        );
        setSessionDateDrafts((current) => {
            const next = { ...current };
            delete next[sessionId];
            return next;
        });
        setSessionDateErrors((current) => {
            const next = { ...current };
            delete next[sessionId];
            return next;
        });
        setValidationIssues([]);
    };

    const commitSessionDuration = (weekId: string, sessionId: string, raw: string) => {
        const value = Number(raw.trim());
        if (!Number.isFinite(value) || value <= 0) {
            setSessionDurationErrors((current) => ({
                ...current,
                [sessionId]: t("forms.builder.minutesError"),
            }));
            return;
        }
        setWeeks((current) => current.map((week) =>
            week.id !== weekId ? week : {
                ...week,
                sessions: week.sessions.map((session) =>
                    session.id === sessionId ? { ...session, estimatedMinutes: value } : session),
            },
        ));
        setSessionDurationDrafts((current) => {
            const next = { ...current };
            delete next[sessionId];
            return next;
        });
        setSessionDurationErrors((current) => {
            const next = { ...current };
            delete next[sessionId];
            return next;
        });
        setValidationIssues([]);
    };

    const removeSessionFromWeek = (weekId: string, sessionId: string) => {
        setWeeks((prev) =>
            prev.map((week) => {
                if (week.id !== weekId) return week;
                const nextSessions = week.sessions.filter((session) => session.id !== sessionId);
                return { ...week, sessions: nextSessions };
            })
        );
        setSessionDateDrafts((current) => {
            const next = { ...current };
            delete next[sessionId];
            return next;
        });
        setSessionDateErrors((current) => {
            const next = { ...current };
            delete next[sessionId];
            return next;
        });
        setSessionDurationDrafts((current) => {
            const next = { ...current };
            delete next[sessionId];
            return next;
        });
        setSessionDurationErrors((current) => {
            const next = { ...current };
            delete next[sessionId];
            return next;
        });
        if (editing?.sessionId === sessionId) setEditing(null);
        setValidationIssues([]);
    };

    /**
     * Validates, then STOPS at the review gate.
     *
     * Nothing is written here. Every precondition the write depends on is
     * checked before the coach is shown a summary, so the gate can never
     * present a program that would then fail to save.
     */
    const handleReviewProgram = () => {
        if (
            Object.keys(sessionDateDrafts).length > 0
            || Object.keys(sessionDurationDrafts).length > 0
        ) {
            ToastService.error(
                t("forms.builder.unfinishedTitle"),
                t("forms.builder.unfinished"),
            );
            return;
        }

        if (!outlineReady || weeks.length === 0) {
            generateOutline();
            return;
        }

        if (scaffoldStale) {
            ToastService.error(
                t("forms.builder.staleTitle"),
                t("forms.builder.stale"),
            );
            return;
        }

        /*
         * A template has no start date to check.
         *
         * `validateProgram` still runs on everything else — empty sessions,
         * exercises without sets — because those are wrong in a template too,
         * and a template that cannot be assigned is worse than no template. A
         * placeholder date is passed purely to satisfy the date-shaped part of
         * the validator; it is never stored.
         */
        const schedule = parseScheduleDateInput(startDate);
        if (!schedule.ok || !schedule.scheduledDateKey) {
            ToastService.error(
                t("forms.builder.startTitle"),
                schedule.ok
                    ? (isTemplate
                        ? t("forms.builder.layoutHelp")
                        : t("forms.builder.startHelp"))
                    : schedule.message,
            );
            return;
        }

        /*
         * One validator, and it names the exact week, session, exercise and set
         * with each problem. The previous checks covered day offsets only, so a
         * program with an empty session — the normal state of a fresh scaffold —
         * saved happily and reached the client as a workout with nothing in it.
         *
         * Every issue is reported at once: a coach fixing a twelve-week program
         * one save round-trip at a time will stop using the feature.
         */
        const issues = validateProgram({
            title,
            startDateKey: schedule.scheduledDateKey,
            durationWeeks: scaffoldDurationWeeks,
            weeks: weeks.map((week) => ({
                weekNumber: week.weekNumber,
                sessions: week.sessions.map((session) => ({
                    title: session.title,
                    sessionNumber: session.sessionNumber,
                    dayOffset: session.dayOffset,
                    estimatedMinutes: session.estimatedMinutes,
                    exercises: session.exercises.map((exercise) => ({
                        name: exercise.name,
                        suggestedSets: exercise.suggestedSets,
                    })),
                })),
            })),
        });

        if (issues.length > 0) {
            const [first] = issues;
            /*
             * The toast is deliberately thin. It disappears, so it cannot be the
             * correction queue — the list below is, and it persists. Repeating
             * the full first message here just competes with the row the coach
             * is about to be scrolled to.
             */
            ToastService.error(
                t("forms.builder.toFix", { count: issues.length }),
                first.where,
            );
            setValidationIssues(issues);
            /*
             * Take them to the first problem rather than leaving them at the
             * footer they just pressed. Deferred a frame so the issue list has
             * laid out and `weekOffsets` reflects its added height.
             */
            requestAnimationFrame(() => goToIssue(first.target));
            return;
        }
        setValidationIssues([]);
        setOverlapAcknowledged(false);
        setReviewing(true);
    };

    /** The irreversible write. Reachable only from the review gate. */
    const handleAssignProgram = async () => {
        // Disabled controls are presentation. Keep the write guarded if this
        // handler is invoked while overlap information is unresolved.
        if (overlapBlocks || isSubmitting) return;

        const schedule = parseScheduleDateInput(startDate);
        if (!schedule.ok || !schedule.scheduledDateKey) return;

        const user = auth.currentUser;
        if (!user) return;

        setIsSubmitting(true);

        try {
            /*
             * A TEMPLATE is saved to the library, not assigned.
             *
             * `startDateKey` is omitted rather than set to the placeholder used
             * during validation: a stored date would make the template look
             * like a program that starts on a real day, and any reader summing
             * a schedule from it would produce sessions in the year 2000.
             */
            if (isTemplate) {
                const data = {
                    description: description.trim(),
                    level,
                    durationWeeks: scaffoldDurationWeeks,
                    weeks,
                };
                if (existingTemplate?.id) {
                    await updateCoachTemplate(user.uid, existingTemplate.id, { title: title.trim(), data });
                } else {
                    await saveCoachTemplate(user.uid, { title: title.trim(), type: "program", data });
                }
                publishedRef.current = true;
                setReviewing(false);
                setDraftDirty(false);
                setResumable(null);
                /*
                 * The same confirmation panel assigning uses, not a toast.
                 *
                 * A toast fired while the screen pops is easy to miss, and a
                 * coach who has just spent time building deserves the same
                 * unambiguous "this landed" either way.
                 */
                setAssignmentOutcome({
                    kind: "success",
                    detail: t("forms.builder.savedDetail", {
                        weeks: tCount("forms.unit.weeks", scaffoldDurationWeeks),
                        sessions: tCount("forms.unit.sessions", reviewSummary.sessionCount),
                    }),
                });
                return;
            }

            await saveProgram(user.uid, traineeId, {
                title: title.trim(),
                description: description.trim(),
                level,
                durationWeeks: scaffoldDurationWeeks,
                weeks: weeks,
                startDateKey: schedule.scheduledDateKey,
            });
            publishedRef.current = true;
            setReviewing(false);
            setDraftDirty(false);
            setResumable(null);
            // Publication has succeeded. Local cleanup is best-effort and must
            // not turn success into a retry prompt that can create a duplicate.
            const draftCleared = await clearProgramBuilderDraft(coachId, traineeId);
            /*
             * Naming the first session is what makes success unmistakable. A
             * bare confirmation does not prove the schedule landed on the day
             * the coach intended, which is the mistake this flow can least
             * afford to hide.
             */
            setAssignmentOutcome({
                kind: "success",
                detail: [
                    reviewSummary.firstSession
                        ? t("forms.builder.sentFirst", {
                            date: reviewSummary.firstSession.dateLabel,
                            title: reviewSummary.firstSession.title,
                        })
                        : t("forms.builder.sentStart", { date: formatDate(schedule.scheduledDateKey) }),
                    draftCleared ? null : t("forms.builder.draftStuck"),
                ].filter(Boolean).join(" "),
            });
        } catch (error) {
            console.error(error);
            /*
             * "Not intentionally changed" rather than "nothing was published":
             * a dropped connection cannot prove which, and claiming the stronger
             * thing would be a guess about the client's live plan. The draft is
             * left exactly as it was and the gate stays open.
             */
            setAssignmentOutcome({
                kind: "failure",
                detail: isTemplate
                    ? t("forms.builder.templateNotSavedHelp")
                    : t("forms.builder.unconfirmedHelp"),
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <ScreenShell
            keyboardAvoiding={false}
            title={isTemplate
                ? (existingTemplate?.id ? t("forms.builder.editTemplate") : t("forms.builder.newTemplate"))
                : t("forms.builder.newTitle")}
            /* Naming the client is the point of the subtitle when assigning.
               A template has none, so it says what it is for instead. */
            subtitle={isTemplate
                ? t("forms.builder.templateHelp")
                : t("forms.builder.forClient", { name: traineeName || t("forms.common.yourClient") })}
            contentStyle={styles.shellContent}
        >
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : undefined}
                style={{ flex: 1 }}
                keyboardVerticalOffset={Platform.OS === "ios" ? 100 : 0}
            >
                <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

                    {/* CORE BLUEPRINT */}
                    <Surface style={styles.card}>
                        <SectionTitle title={t("forms.builder.details")} icon="document-text-outline" />
                        <TextField
                            label={t("forms.builder.name")}
                            placeholder={t("forms.builder.nameExample")}
                            value={title}
                            onChangeText={setTitle}
                        />
                        {/* Only when there is something to start from. An
                            empty library would advertise a dead end. */}
                        {!isTemplate && programTemplates.length > 0 && (
                            <Pressable
                                style={styles.useTemplateBtn}
                                onPress={() => setLibModalVisible(true)}
                                accessibilityRole="button"
                            >
                                <Ionicons name="albums-outline" size={iconSize.sm} color={colors.primary} />
                                <Typography variant="label" color={colors.primary}>
                                    {t("forms.builder.fromTemplate")}
                                </Typography>
                            </Pressable>
                        )}

                        {/*
                          THE START DATE STAYS, EVEN FOR A TEMPLATE.

                          Hiding it was the wrong call. Session days are stored
                          as offsets FROM a start, so removing the start left
                          every session control with nothing to anchor to — the
                          date pickers went dead and their labels asked for a
                          field that was no longer on the screen.

                          A template's start date is scaffolding: it lays the
                          weeks out so a coach can see "week 2, Wednesday"
                          while building. It is NOT saved with the template —
                          only the offsets are — so assigning still asks for the
                          real one.
                        */}
                        <DateField
                            label={t("forms.builder.starts")}
                            value={startDate}
                            onChange={(value) => { setStartDate(value); setValidationIssues([]); }}
                            helperText={isTemplate ? TEMPLATE_START_HELPER : START_HELPER}
                            placeholder={t("forms.builder.startPlaceholder")}
                        />
                        <TextField
                            label={t("forms.builder.description")}
                            placeholder={t("forms.builder.descriptionExample")}
                            multiline
                            numberOfLines={3}
                            value={description}
                            onChangeText={setDescription}
                        />
                    </Surface>

                    {/* PARAMETERS */}
                    <Surface style={styles.card}>
                        <SectionTitle title={t("forms.builder.schedule")} icon="calendar-outline" />
                        <View style={styles.row}>
                            <MetricStepper
                                label={t("forms.builder.weeks")}
                                value={durationWeeks}
                                onAdjust={(delta) => {
                                    setDurationWeeks(String(Math.min(Math.max(weeksNum + delta, 1), MAX_PROGRAM_WEEKS)));
                                    setValidationIssues([]);
                                }}
                            />
                            <MetricStepper
                                label={t("forms.builder.perWeek")}
                                value={sessionsPerWeek}
                                onAdjust={(delta) => {
                                    setSessionsPerWeek(String(Math.min(Math.max(sessionsNum + delta, 1), MAX_SESSIONS_PER_WEEK)));
                                    setValidationIssues([]);
                                }}
                            />
                        </View>

                        {/*
                          Full words. `l[0]` rendered "B", "I", "A" — three
                          letters a coach had to decode, and the same glyph a
                          grading scale uses. Level is a label the trainee reads,
                          so it says what it means.
                        */}
                        <View style={styles.levelRow}>
                            {PROGRAM_LEVELS.map(({ value }) => (
                                <Pressable
                                    key={value}
                                    style={[styles.levelPill, level === value && styles.levelPillActive]}
                                    accessibilityRole="radio"
                                    accessibilityState={{ checked: level === value }}
                                    accessibilityLabel={programLevelLabel(value)}
                                    onPress={() => setLevel(value)}
                                >
                                    <Text style={[styles.levelText, level === value && styles.levelTextActive]}>{programLevelLabel(value)}</Text>
                                </Pressable>
                            ))}
                        </View>
                        {/*
                          Says what the field does, and what it does not.
                          Without this a coach reasonably expects picking
                          "Advanced" to change the scaffold — it changes nothing.
                        */}
                        <Typography variant="label" color={colors.textSecondary}>
                            {t("forms.builder.levelHelp")}
                        </Typography>

                        <PrimaryButton
                            title={outlineReady ? t("forms.builder.rebuild") : t("forms.builder.build")}
                            onPress={generateOutline}
                            variant="secondary"
                            icon="construct-outline"
                        />
                        {scaffoldStale ? (
                            <Typography variant="label" color={colors.warning}>
                                {t("forms.builder.stale")}
                            </Typography>
                        ) : null}
                    </Surface>

                    {/* SCAFFOLDING */}
                    {outlineReady && (
                        <View
                            style={styles.list}
                            onLayout={(event) => {
                                scaffoldOffset.current = event.nativeEvent.layout.y;
                            }}
                        >
                            {/*
                              What the coach is looking at, before the weeks. Counts are
                              derived from the scaffold in hand — nothing is estimated.
                            */}
                            <View style={{ marginStart: 4 }}>
                                <Typography variant="label" color={colors.textDim}>
                                    {`${tCount("forms.unit.weeks", builderSummary.weekCount)} · ${tCount("forms.unit.sessions", builderSummary.sessionCount)}`}
                                    {builderSummary.rangeLabel ? ` · ${builderSummary.rangeLabel}` : ""}
                                </Typography>
                                {/*
                                  Yellow while a write is pending, neutral once
                                  the LOCAL write lands. It never says "saved"
                                  unqualified — that word reads as "the client
                                  has this", which is the confusion this whole
                                  draft model exists to prevent.
                                */}
                                <Typography
                                    variant="label"
                                    color={draftDirty ? colors.warning : colors.textTertiary}
                                >
                                    {draftDirty
                                        ? t("forms.builder.unsaved")
                                        : draftSavedAt
                                            ? t("forms.builder.autosaved", { when: draftSavedLabel(draftSavedAt) ?? "" })
                                            : t("forms.builder.notSavedYet")}
                                </Typography>
                                {builderSummary.incompleteCount > 0 || builderSummary.undatedCount > 0 ? (
                                    /*
                                      Missing exercises and missing dates are different fixes, so
                                      they are counted separately rather than merged into one
                                      "N problems" figure the coach would have to open to decode.
                                    */
                                    <Typography variant="label" color={colors.warning}>
                                        {[
                                            builderSummary.incompleteCount > 0
                                                ? t("forms.builder.needExercises", { count: builderSummary.incompleteCount })
                                                : null,
                                            builderSummary.undatedCount > 0
                                                ? t("forms.builder.needDates", { count: builderSummary.undatedCount })
                                                : null,
                                        ].filter(Boolean).join(" · ")}
                                    </Typography>
                                ) : null}
                            </View>
                            {weeks.map((week) => (
                                <View
                                    key={week.id}
                                    style={styles.weekCard}
                                    onLayout={(event) => {
                                        weekOffsets.current[week.id] = event.nativeEvent.layout.y;
                                    }}
                                >
                                    <View style={styles.weekHeader}>
                                        <TextInput accessibilityLabel={t("forms.builder.weekName")} style={styles.weekTitleInput} value={week.title} onChangeText={(v) => updateWeekTitle(week.id, v)} />
                                        {/*
                                          "Copy week to…" names its destination. The old icon-only
                                          Duplicate never said where the copy would land, and it
                                          landed on a new week the coach had not asked for.
                                        */}
                                        <Pressable
                                            style={styles.weekAction}
                                            onPress={() => setCopySource(week.id)}
                                            disabled={weeks.length < 2}
                                            accessibilityRole="button"
                                            accessibilityLabel={t("forms.builder.copyWeekA11y", { name: week.title })}
                                        >
                                            <Ionicons
                                                name="copy-outline"
                                                size={16}
                                                color={weeks.length < 2 ? colors.textTertiary : colors.primary}
                                            />
                                        </Pressable>
                                    </View>
                                    {weekRangeLabel(startDate, week.weekNumber, scaffoldDurationWeeks) ? (
                                        <Typography variant="label" color={colors.textTertiary}>
                                            {weekRangeLabel(startDate, week.weekNumber, scaffoldDurationWeeks)}
                                            {` · ${tCount("forms.unit.sessions", week.sessions.length)}`}
                                        </Typography>
                                    ) : null}
                                    {!isValidDateKey(startDate) ? (
                                        <Typography variant="label" color={colors.warning}>
                                            {t("forms.program.startFirst")}
                                        </Typography>
                                    ) : null}
                                    <View
                                        style={styles.sessionList}
                                        onLayout={(event) => {
                                            sessionListOffsets.current[week.id] = event.nativeEvent.layout.y;
                                        }}
                                    >
                                        {week.sessions.map((session) => {
                                            const resolved = resolveSessionProgramDate(startDate, session.dayOffset);
                                            const range = programWeekDateRange(startDate, week.weekNumber, scaffoldDurationWeeks);
                                            const dateValue = sessionDateDrafts[session.id] ?? resolved?.dateKey ?? "";
                                            const durationValue = sessionDurationDrafts[session.id]
                                                ?? String(session.estimatedMinutes);
                                            const dateDisabled = !isValidDateKey(startDate);
                                            const row = sessionRow(session as unknown as BuilderWeek["sessions"][number], startDate);
                                            return (
                                                <View
                                                    key={session.id}
                                                    style={[styles.sessionCard, row.missing ? styles.sessionCardIncomplete : null]}
                                                    onLayout={(event) => {
                                                        sessionOffsets.current[session.id] = event.nativeEvent.layout.y;
                                                    }}
                                                >
                                                    <View style={styles.sessionHeaderRow}>
                                                        <TextInput accessibilityLabel={t("forms.builder.sessionName")}
                                                            style={styles.sessionInput}
                                                            value={session.title}
                                                            onChangeText={(value) => {
                                                                updateSessionTitle(week.id, session.id, value);
                                                                setValidationIssues([]);
                                                            }}
                                                        />
                                                        <Pressable
                                                            style={styles.sessionRemove}
                                                            onPress={() => removeSessionFromWeek(week.id, session.id)}
                                                            disabled={week.sessions.length <= 1}
                                                            accessibilityRole="button"
                                                            accessibilityLabel={t("a11y.deleteItem", { name: session.title })}
                                                        >
                                                            <Ionicons
                                                                name="close-circle"
                                                                size={20}
                                                                color={week.sessions.length <= 1 ? colors.textTertiary : colors.danger}
                                                            />
                                                        </Pressable>
                                                    </View>
                                                    <View style={styles.sessionFieldsRow}>
                                                        {/* The coach edits a client date; dayOffset remains internal. */}
                                                        <DateField
                                                            containerStyle={styles.sessionDateField}
                                                            value={dateValue}
                                                            onChange={(value) => commitSessionDate(week.id, session.id, value)}
                                                            disabled={dateDisabled}
                                                            /*
                                                             * Bounded to the week being built, so a date
                                                             * outside it cannot be produced by tapping —
                                                             * the typed field could, and every one of
                                                             * those had to be caught and explained.
                                                             */
                                                            minDateKey={range?.firstDateKey}
                                                            maxDateKey={range?.lastDateKey}
                                                            placeholder={dateDisabled ? t("forms.builder.dayNeedsStart") : t("forms.builder.chooseDay")}
                                                            /* Answered on tap rather than swallowed. */
                                                            disabledReason={t("forms.builder.dayNeedsStartWhy")}
                                                        />
                                                        <View style={styles.durationField}>
                                                            <TextInput
                                                                style={styles.sessionDurationInput}
                                                                value={durationValue}
                                                                onChangeText={(value) => {
                                                                    setSessionDurationDrafts((current) => ({ ...current, [session.id]: value }));
                                                                    setSessionDurationErrors((current) => {
                                                                        const next = { ...current };
                                                                        delete next[session.id];
                                                                        return next;
                                                                    });
                                                                }}
                                                                onEndEditing={(event) =>
                                                                    commitSessionDuration(week.id, session.id, event.nativeEvent.text)}
                                                                keyboardType="decimal-pad"
                                                                placeholder="60"
                                                                placeholderTextColor={colors.textDim}
                                                                accessibilityLabel={t("forms.builder.minutesA11y", { name: session.title })}
                                                            />
                                                            <Typography variant="label" color={colors.textSecondary}>{t("forms.builder.min")}</Typography>
                                                        </View>
                                                    </View>
                                                    {sessionDateErrors[session.id] ? (
                                                        <Typography variant="label" color={colors.danger}>
                                                            {sessionDateErrors[session.id]}
                                                        </Typography>
                                                    ) : null}
                                                    {sessionDurationErrors[session.id] ? (
                                                        <Typography variant="label" color={colors.danger}>
                                                            {sessionDurationErrors[session.id]}
                                                        </Typography>
                                                    ) : null}
                                                    <Pressable
                                                        style={styles.sessionExerciseAction}
                                                        onPress={() => setEditing({ weekId: week.id, sessionId: session.id })}
                                                        accessibilityRole="button"
                                                        accessibilityLabel={t("forms.builder.editA11y", {
                                                            name: row.title,
                                                            detail: row.missing ?? tCount("forms.unit.exercises", row.exerciseCount),
                                                        })}
                                                    >
                                                        <Ionicons name="barbell-outline" size={18} color={colors.primary} />
                                                        <View style={{ flex: 1 }}>
                                                            <Typography
                                                                variant="label"
                                                                color={row.missing ? colors.warning : colors.textTertiary}
                                                            >
                                                                {row.missing
                                                                    ?? tCount("forms.unit.exercises", row.exerciseCount)}
                                                            </Typography>
                                                        </View>
                                                        <Ionicons name={forwardChevron} size={18} color={colors.textSecondary} />
                                                    </Pressable>
                                                </View>
                                            );
                                        })}
                                        {/*
                                          Add is disabled at the cap rather than failing at final
                                          validation, which is where the coach finds out only after
                                          building the rest of the program.
                                        */}
                                        {canAddSession(week as unknown as BuilderWeek) ? (
                                            <PrimaryButton
                                                title={t("forms.builder.addSession")}
                                                onPress={() => addSessionToWeek(week.id)}
                                                variant="ghost"
                                                icon="add"
                                            />
                                        ) : (
                                            <View style={styles.addSessionBtn}>
                                                <Typography variant="label" color={colors.textTertiary}>
                                                    {t("forms.program.weekMax", { max: MAX_SESSIONS_PER_WEEK })}
                                                </Typography>
                                            </View>
                                        )}
                                    </View>
                                </View>
                            ))}
                        </View>
                    )}

                    {validationIssues.length > 0 && (
                        <View style={styles.issueBox}>
                            <Typography variant="label" color={colors.warning}>
                                {t("forms.builder.toFix", { count: validationIssues.length })}
                            </Typography>
                            {/*
                              THE WHOLE LIST, not the first six. This is the
                              coach's correction queue: truncating it left the
                              seventh problem onward with no route to it at all,
                              on the one screen where a twelve-week program can
                              easily raise more than six.
                            */}
                            <Typography variant="label" color={colors.textTertiary}>
                                {t("forms.builder.tapToFix")}
                            </Typography>
                            {validationIssues.map((issue, index) => (
                                <Pressable
                                    key={index}
                                    onPress={() => goToIssue(issue.target)}
                                    disabled={!issue.target}
                                    style={styles.issueRow}
                                    accessibilityRole={issue.target ? "button" : undefined}
                                    accessibilityLabel={`${issue.where}. ${issue.message}`}
                                >
                                    <View style={{ flex: 1 }}>
                                        {/* Eyebrow says where, headline says what. */}
                                        <Typography variant="label" color={colors.textTertiary}>
                                            {issue.where}
                                        </Typography>
                                        <Typography variant="label" color={colors.textSecondary}>
                                            {issue.message}
                                        </Typography>
                                    </View>
                                    {issue.target ? (
                                        <Ionicons name={forwardChevron} size={16} color={colors.textSecondary} />
                                    ) : null}
                                </Pressable>
                            ))}
                        </View>
                    )}

                    {/* FOOTER */}
                    <View style={styles.footer}>
                        <PrimaryButton
                            title={isTemplate ? t("forms.builder.reviewTemplate") : t("forms.builder.review")}
                            onPress={handleReviewProgram}
                            loading={isSubmitting}
                            icon="checkmark-circle-outline"
                            iconPosition="trailing"
                        />
                    </View>

                </ScrollView>
            </KeyboardAvoidingView>

            {/*
              The session editor. Reuses the app's exercise search and set types
              so a program session and a daily prescription describe work the
              same way — and the logger can open either.
            */}
            {/*
              Offered, never applied silently. A coach who came to start
              something new must not find an abandoned program already loaded.
            */}
            {resumable ? (
                <View style={styles.sheetBackdrop}>
                    <View style={styles.sheet}>
                        <Typography variant="h2">{t("forms.builder.draftTitle")}</Typography>
                        <Typography variant="label" color={colors.textSecondary}>
                            {draftSummaryLabel(resumable) ?? t("forms.builder.draftFallback")}
                        </Typography>
                        {/* The one fact that decides the choice. */}
                        <Typography variant="label" color={colors.textTertiary}>
                            {t("forms.builder.draftNote", { name: traineeName || t("forms.common.yourClient") })}
                        </Typography>
                        <Pressable
                            style={styles.sheetConfirm}
                            onPress={() => applyDraft(resumable)}
                            accessibilityRole="button"
                        >
                            <Typography variant="label" color={colors.primaryText}>{t("forms.builder.resume")}</Typography>
                        </Pressable>
                        <Pressable
                            style={styles.sheetCancel}
                            onPress={() => discardDraft(resumable)}
                            accessibilityRole="button"
                        >
                            <Typography variant="label" color={colors.danger}>{t("forms.builder.startFresh")}</Typography>
                        </Pressable>
                    </View>
                </View>
            ) : null}

            {/*
              THE GATE. Assignment publishes a version a client trains against
              and V0 has no edit path afterwards, so this is a deliberate stop
              rather than a dialog that gets dismissed reflexively.
            */}
            {reviewing ? (
                <View style={styles.sheetBackdrop}>
                    <View style={[styles.sheet, { maxHeight: "88%" }]}>
                        <Typography variant="h2">{isTemplate ? t("forms.builder.reviewTemplate") : t("forms.builder.review")}</Typography>
                        <Typography variant="label" color={colors.textSecondary}>
                            {openingWithName(`${title.trim() || t("forms.builder.untitled")} · ${isTemplate
                                ? t("forms.builder.toLibrary")
                                : t("forms.builder.toClient", { name: traineeName || t("forms.common.thisClient") })}`)}
                        </Typography>

                        <ScrollView style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled">
                            <View style={styles.reviewGrid}>
                                {[
                                    [t("forms.builder.weeks"), String(reviewSummary.weekCount)],
                                    [t("forms.builder.sessions"), String(reviewSummary.sessionCount)],
                                    [t("forms.common.exercises"), String(reviewSummary.exerciseCount)],
                                    [t("forms.builder.length"), reviewSummary.dayCount > 0 ? t("forms.unit.days", { count: reviewSummary.dayCount }) : "—"],
                                ].map(([label, value]) => (
                                    <View key={label} style={styles.reviewCell}>
                                        <Typography variant="label" color={colors.textTertiary}>{label}</Typography>
                                        <Typography variant="bodyStrong">{value}</Typography>
                                    </View>
                                ))}
                            </View>

                            {/* A template's dates are the layout it was built
                                against, not a schedule anyone will train on. */}
                            {reviewSummary.rangeLabel && !isTemplate ? (
                                <Typography variant="label" color={colors.textSecondary}>
                                    {reviewSummary.rangeLabel}
                                </Typography>
                            ) : null}

                            {/*
                              The sanity check. Counts cannot tell a coach they
                              mistyped the start date; a named weekday can.
                            */}
                            {reviewSummary.firstSession ? (
                                <View style={styles.reviewFirst}>
                                    <Typography variant="label" color={colors.textSecondary}>
                                        {t("forms.builder.firstDay")}
                                    </Typography>
                                    <Typography variant="bodyStrong">
                                        {reviewSummary.firstSession.dateLabel} · {reviewSummary.firstSession.title}
                                    </Typography>
                                    <Typography variant="label" color={colors.textTertiary}>
                                        {tCount("forms.unit.exercises", reviewSummary.firstSession.exerciseCount)}
                                        {reviewSummary.firstSession.estimatedMinutes !== null
                                            ? ` · ${t("forms.unit.minutes", { value: reviewSummary.firstSession.estimatedMinutes })}`
                                            : ""}
                                    </Typography>
                                </View>
                            ) : null}

                            <Typography variant="label" color={colors.textSecondary}>{t("forms.builder.weekly")}</Typography>
                            {scheduleRows.map((row) => (
                                <View key={row.weekNumber} style={styles.reviewWeekRow}>
                                    <Typography variant="label" style={{ flex: 1 }}>{row.title}</Typography>
                                    <Typography variant="label" color={colors.textSecondary}>
                                        {row.dayLabels.length > 0 ? row.dayLabels.join(" · ") : t("forms.builder.noDated")}
                                    </Typography>
                                </View>
                            ))}

                            <Typography variant="label" color={colors.textSecondary}>{t("forms.builder.sessionDetails")}</Typography>
                            {reviewSessions.map((session) => {
                                const open = reviewSessionOpenId === session.id;
                                return (
                                    <View key={session.id} style={styles.reviewSessionCard}>
                                        <Pressable
                                            style={styles.reviewSessionHeader}
                                            onPress={() => setReviewSessionOpenId(open ? null : session.id)}
                                            accessibilityRole="button"
                                            accessibilityState={{ expanded: open }}
                                            accessibilityLabel={`${session.heading}. ${session.title}`}
                                        >
                                            <View style={{ flex: 1 }}>
                                                <Typography variant="label" color={colors.textTertiary}>{session.heading}</Typography>
                                                <Typography variant="bodyStrong">{session.title}</Typography>
                                                <Typography variant="label" color={colors.textSecondary}>
                                                    {tCount("forms.unit.exercises", session.exerciseCount)}
                                                    {session.estimatedMinutes !== null ? ` · ${t("forms.unit.minutes", { value: session.estimatedMinutes })}` : ""}
                                                </Typography>
                                            </View>
                                            <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={colors.textSecondary} />
                                        </Pressable>
                                        {open ? session.exercises.map((exercise) => (
                                            <View key={exercise.id} style={styles.reviewExerciseRow}>
                                                <Typography variant="label" style={{ flex: 1 }}>{exerciseLabel(exercise.name)}</Typography>
                                                <Typography variant="label" color={colors.textSecondary} style={{ flex: 2, textAlign: I18nManager.isRTL ? "left" : "right" }}>
                                                    {exercise.prescription}
                                                </Typography>
                                            </View>
                                        )) : null}
                                    </View>
                                );
                            })}

                            {overlapReadStatus === "loading" ? (
                                <View style={styles.confirmBox}>
                                    <ActivityIndicator size="small" color={colors.primary} />
                                    <Typography variant="label" color={colors.textSecondary}>
                                        {t("forms.builder.checkingOverlap")}
                                    </Typography>
                                </View>
                            ) : null}

                            {overlapIsUnknown ? (
                                /*
                                 * Silence here would read as "no overlap", which is
                                 * the one wrong answer that matters at this point.
                                 */
                                <View style={styles.confirmBox}>
                                    <Typography variant="label" color={colors.textSecondary}>
                                        {overlapReadStatus === "truncated"
                                            ? t("forms.builder.overlapTooMany")
                                            : t("forms.builder.overlapUnknown")}
                                    </Typography>
                                </View>
                            ) : null}

                            {overlaps.map((overlap) => (
                                <View key={overlap.programId} style={styles.confirmBox}>
                                    <Typography variant="label" color={colors.warning}>
                                        {t("forms.builder.overlapTitle")}
                                    </Typography>
                                    {/*
                                      Describes exactly what selectActiveProgram
                                      already does — no new field, no change to
                                      plan resolution.
                                    */}
                                    <Typography variant="label" color={colors.textSecondary}>
                                        {t("forms.builder.overlapDetail", { title: overlap.title, from: overlap.fromLabel, to: overlap.toLabel })}
                                    </Typography>
                                    <Typography variant="label" color={colors.textTertiary}>
                                        {t("forms.builder.overlapCount", { count: overlap.supersededSessions, total: overlap.totalSessions })}
                                    </Typography>
                                </View>
                            ))}

                            {overlapNeedsAcknowledgment && overlapReadStatus !== "loading" ? (
                                <Pressable
                                    onPress={() => setOverlapAcknowledged((value) => !value)}
                                    style={styles.ackRow}
                                    accessibilityRole="checkbox"
                                    accessibilityState={{ checked: overlapAcknowledged }}
                                    accessibilityLabel={overlapIsUnknown
                                        ? t("forms.builder.ackUnknown")
                                        : t("forms.builder.ackOverlap")}
                                >
                                    <Ionicons
                                        name={overlapAcknowledged ? "checkbox" : "square-outline"}
                                        size={22}
                                        color={overlapAcknowledged ? colors.primary : colors.textSecondary}
                                    />
                                    <Typography variant="label" color={colors.textSecondary} style={{ flex: 1 }}>
                                        {overlapIsUnknown
                                            ? t("forms.builder.ackUnknown")
                                            : t("forms.builder.ackOverlap")}
                                    </Typography>
                                </Pressable>
                            ) : null}
                        </ScrollView>

                        {/* Directly above the button, not in a dismissable dialog. */}
                        <Typography variant="label" color={colors.textTertiary}>
                            {isTemplate
                                ? t("forms.builder.finalTemplate")
                                : t("forms.builder.finalClient")}
                        </Typography>

                        <Pressable
                            style={[styles.sheetConfirm, (overlapBlocks || isSubmitting) && { opacity: 0.5 }]}
                            onPress={handleAssignProgram}
                            disabled={overlapBlocks || isSubmitting}
                            accessibilityRole="button"
                            accessibilityLabel={isTemplate ? t("forms.builder.saveTemplate") : t("forms.builder.send")}
                        >
                            {isSubmitting
                                ? <ActivityIndicator color={colors.primaryText} />
                                : (
                                    <Typography variant="label" color={colors.primaryText}>
                                        {isTemplate
                                            ? (existingTemplate?.id ? t("forms.builder.updateTemplate") : t("forms.builder.saveTemplate"))
                                            : overlapReadStatus === "loading"
                                                ? t("forms.builder.checking")
                                                : overlapBlocks ? t("forms.builder.tick") : t("forms.builder.send")}
                                    </Typography>
                                )}
                        </Pressable>
                        <Pressable accessibilityRole="button"
                            style={styles.sheetCancel}
                            onPress={() => setReviewing(false)}
                            disabled={isSubmitting}
                        >
                            <Typography variant="label" color={colors.textSecondary}>{t("forms.builder.keepEditing")}</Typography>
                        </Pressable>
                    </View>
                </View>
            ) : null}

            {assignmentOutcome ? (
                <View style={styles.outcomeBackdrop} accessibilityViewIsModal>
                    <View style={styles.outcomePanel}>
                        <View style={[
                            styles.outcomeIcon,
                            assignmentOutcome.kind === "failure" && styles.outcomeIconFailure,
                        ]}>
                            <Ionicons
                                name={assignmentOutcome.kind === "success" ? "checkmark" : "alert"}
                                size={34}
                                color={assignmentOutcome.kind === "success" ? colors.primary : colors.danger}
                            />
                        </View>
                        <Typography variant="h1">
                            {assignmentOutcome.kind === "success"
                                ? (isTemplate
                                    ? t("forms.builder.savedTemplate")
                                    : t("forms.builder.sent"))
                                : (isTemplate ? t("forms.builder.templateNotSaved") : t("forms.builder.unconfirmed"))}
                        </Typography>
                        <Typography variant="body" color={colors.textSecondary} style={styles.outcomeDetail}>
                            {assignmentOutcome.detail}
                        </Typography>

                        {assignmentOutcome.kind === "success" ? (
                            <Pressable
                                style={styles.outcomePrimary}
                                onPress={() => navigation.goBack()}
                                accessibilityRole="button"
                                accessibilityLabel={isTemplate ? t("forms.builder.toLibraryScreen") : t("forms.builder.toPrograms")}
                            >
                                <Typography variant="label" color={colors.primaryText}>
                                    {isTemplate ? t("forms.builder.toLibraryScreen") : t("forms.builder.toPrograms")}
                                </Typography>
                            </Pressable>
                        ) : (
                            <>
                                <Pressable
                                    style={styles.outcomePrimary}
                                    onPress={() => setAssignmentOutcome(null)}
                                    accessibilityRole="button"
                                >
                                    <Typography variant="label" color={colors.primaryText}>{t("forms.builder.backToReview")}</Typography>
                                </Pressable>
                                <Pressable
                                    style={styles.sheetCancel}
                                    onPress={() => {
                                        setAssignmentOutcome(null);
                                        setReviewing(false);
                                    }}
                                    accessibilityRole="button"
                                >
                                    <Typography variant="label" color={colors.textSecondary}>{t("forms.builder.keepEditing")}</Typography>
                                </Pressable>
                            </>
                        )}
                    </View>
                </View>
            ) : null}

            {/*
              Copy week to… — the destination is chosen and named, and an
              occupied week is confirmed before anything is overwritten.
            */}
            {copySource ? (
                <View style={styles.sheetBackdrop}>
                    <View style={styles.sheet}>
                        <Typography variant="h2">
                            {t("forms.builder.copyTitle", { name: weeks.find((w) => w.id === copySource)?.title ?? "" })}
                        </Typography>

                        {(() => {
                            const targets = copyWeekTargets(
                                weeks as unknown as BuilderWeek[], copySource, startDate, scaffoldDurationWeeks,
                            );
                            if (targets.length === 0) {
                                // Says why instead of offering a dead control.
                                return (
                                    <Typography variant="label" color={colors.textSecondary}>
                                        {t("forms.builder.copyNone")}
                                    </Typography>
                                );
                            }
                            return targets.map((target) => (
                                <Pressable
                                    key={target.weekId}
                                    style={styles.copyTarget}
                                    onPress={() => (target.willReplace ? setPendingCopy(target) : performCopy(target.weekId))}
                                    accessibilityRole="button"
                                    accessibilityLabel={`${t("forms.program.week", { number: target.weekNumber })}. ${target.willReplace ? t("forms.builder.willReplace") : t("forms.builder.empty")}`}
                                >
                                    <View style={{ flex: 1 }}>
                                        <Typography variant="bodyStrong">{t("forms.program.week", { number: target.weekNumber })}</Typography>
                                        <Typography variant="label" color={colors.textSecondary}>
                                            {target.sessionCount === 0
                                                ? t("forms.builder.empty")
                                                : tCount("forms.unit.sessions", target.sessionCount)}
                                            {target.rangeLabel ? ` · ${target.rangeLabel}` : ""}
                                        </Typography>
                                    </View>
                                    <Typography
                                        variant="label"
                                        color={target.willReplace ? colors.warning : colors.success}
                                    >
                                        {target.willReplace ? t("forms.builder.willReplace") : t("forms.builder.ready")}
                                    </Typography>
                                </Pressable>
                            ));
                        })()}

                        {pendingCopy ? (
                            <View style={styles.confirmBox}>
                                <Typography variant="label" color={colors.warning}>
                                    {t("forms.builder.copyReplace", {
                                        week: t("forms.program.week", { number: pendingCopy.weekNumber }),
                                        sessions: tCount("forms.unit.sessions", pendingCopy.sessionCount),
                                    })}
                                </Typography>
                                <View style={styles.confirmRow}>
                                    <Pressable accessibilityRole="button" style={styles.sheetCancel} onPress={() => setPendingCopy(null)}>
                                        <Typography variant="label" color={colors.textSecondary}>{t("forms.common.cancel")}</Typography>
                                    </Pressable>
                                    <Pressable accessibilityRole="button" style={styles.sheetConfirm} onPress={() => performCopy(pendingCopy.weekId)}>
                                        <Typography variant="label" color={colors.primaryText}>{t("forms.common.replace")}</Typography>
                                    </Pressable>
                                </View>
                            </View>
                        ) : null}

                        <Pressable accessibilityRole="button"
                            style={styles.sheetCancel}
                            onPress={() => { setCopySource(null); setPendingCopy(null); }}
                        >
                            <Typography variant="label" color={colors.textSecondary}>{t("forms.common.close")}</Typography>
                        </Pressable>
                    </View>
                </View>
            ) : null}

            {editing ? (() => {
                const week = weeks.find((w) => w.id === editing.weekId);
                const session = week?.sessions.find((sess) => sess.id === editing.sessionId);
                if (!session) return null;
                return (
                    <SessionExerciseEditor
                        visible
                        sessionTitle={session.title}
                        dateLabel={resolveSessionProgramDate(startDate, session.dayOffset)?.label ?? null}
                        exercises={session.exercises}
                        onChange={(nextExercises) => {
                            setWeeks((current) => current.map((w) =>
                                w.id !== editing.weekId ? w : {
                                    ...w,
                                    sessions: w.sessions.map((sess) =>
                                        sess.id === editing.sessionId ? { ...sess, exercises: nextExercises } : sess),
                                }));
                            setValidationIssues([]);
                        }}
                        onClose={() => setEditing(null)}
                    />
                );
            })() : null}

            <TemplateLibraryModal
                visible={libModalVisible}
                onClose={() => setLibModalVisible(false)}
                searchQuery={libSearchQuery}
                onSearchChange={setLibSearchQuery}
                filteredTemplates={filteredProgramTemplates}
                onApplyTemplate={applyProgramTemplate}
            />
        </ScreenShell>
    );
}

const styles = StyleSheet.create({
    /* Quiet: starting from a template is a shortcut, not the main path. */
    useTemplateBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: spacing.sm,
        minHeight: touchTarget.min,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
        backgroundColor: colors.surfaceInset,
    },
    sessionDateField: { flex: 1 },
    outcomeBackdrop: {
        ...StyleSheet.absoluteFillObject,
        zIndex: 100,
        backgroundColor: colors.bg,
        justifyContent: "center",
        padding: spacing["2xl"],
    },
    outcomePanel: { alignItems: "center", gap: spacing.lg },
    outcomeIcon: {
        width: 76,
        height: 76,
        borderRadius: 38,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: colors.primary,
        backgroundColor: colors.primaryMuted,
    },
    outcomeIconFailure: {
        borderColor: colors.danger,
        backgroundColor: colors.dangerMuted,
    },
    outcomeDetail: { textAlign: "center", maxWidth: 420 },
    outcomePrimary: {
        width: "100%",
        minHeight: 52,
        borderRadius: radius.nested,
        backgroundColor: colors.primary,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: spacing.lg,
        marginTop: spacing.sm,
    },
    reviewGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
    reviewCell: { minWidth: 70, gap: 2 },
    reviewFirst: {
        gap: 2, padding: spacing.md, borderRadius: radius.nested, backgroundColor: colors.surfaceInset,
    },
    reviewWeekRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.xs },
    reviewSessionCard: {
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.borderSubtle,
        paddingVertical: spacing.sm,
        gap: spacing.sm,
    },
    reviewSessionHeader: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 52 },
    reviewExerciseRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md, paddingVertical: spacing.xs },
    ackRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm },
    issueRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        paddingVertical: spacing.sm,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.borderSubtle,
    },
    /*
     * Incompleteness is carried by the row's own words, not by outlining the
     * card. On a fresh scaffold EVERY session is incomplete, so a warning
     * border fired twelve times at once and became wallpaper.
     */
    sessionCardIncomplete: {
        borderColor: colors.borderSubtle,
    },
    sheetBackdrop: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "rgba(0,0,0,0.6)",
        justifyContent: "flex-end",
    },
    sheet: {
        backgroundColor: colors.surface,
        borderTopLeftRadius: radius.card,
        borderTopRightRadius: radius.card,
        padding: spacing.xl,
        gap: spacing.md,
    },
    copyTarget: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        paddingVertical: spacing.md,
        paddingHorizontal: spacing.md,
        borderRadius: radius.nested,
        backgroundColor: colors.surfaceInset,
    },
    confirmBox: {
        gap: spacing.sm,
        padding: spacing.md,
        borderRadius: radius.nested,
        backgroundColor: colors.warningMuted,
    },
    confirmRow: { flexDirection: "row", gap: spacing.sm, justifyContent: "flex-end" },
    sheetCancel: { paddingVertical: spacing.md, paddingHorizontal: spacing.lg, alignItems: "center" },
    /*
     * Centred, like every other primary button in the app.
     *
     * Without `alignItems` the label — a Text inside a full-width View —
     * stretches the whole pill and falls back to left alignment, so "Assign
     * program", "Save template" and "Resume draft" all sat against the left
     * edge of a wide yellow button. `outcomePrimary` a few lines up already
     * had this; these three were simply missing it.
     */
    sheetConfirm: {
        paddingVertical: spacing.md,
        paddingHorizontal: spacing.lg,
        borderRadius: radius.nested,
        backgroundColor: colors.primary,
        minHeight: touchTarget.min,
        alignItems: "center",
        justifyContent: "center",
    },
    shellContent: { paddingBottom: 0 },
    scroll: { paddingBottom: 100, gap: spacing.lg, marginTop: spacing.sm },

    card: { backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing.lg, borderWidth: 1, borderColor: colors.borderSubtle, gap: spacing.md },
    cardHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm },

    inputGroup: { gap: spacing.xs },
    textInput: { backgroundColor: colors.bg, borderRadius: radius.nested, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, minHeight: touchTarget.min, color: colors.text, ...typography.body, borderWidth: 1, borderColor: colors.surfaceInset },

    row: { flexDirection: 'row', gap: spacing.md },
    flex1: { flex: 1, gap: spacing.xs },
    miniInput: { backgroundColor: colors.bg, borderRadius: radius.nested, paddingVertical: spacing.md, textAlign: 'center', color: colors.primary, ...typography.body, borderWidth: 1, borderColor: colors.surfaceInset },

    levelRow: { flexDirection: 'row', gap: spacing.sm },
    levelPill: { flex: 1, minHeight: touchTarget.min, borderRadius: radius.nested, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.surfaceInset, alignItems: 'center', justifyContent: 'center' },
    // Selection state.
    levelPillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    levelText: { color: colors.textSecondary, ...typography.label },
    levelTextActive: { color: colors.primaryText },

    // An intermediate step, not the commit — 'Assign program' is the accent.
    generateBtn: { backgroundColor: colors.surfaceInset, height: 50, borderRadius: radius.nested, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, marginTop: spacing.xs },

    list: { gap: spacing.md },
    weekCard: { backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing.lg, borderWidth: 1, borderColor: colors.borderSubtle, gap: spacing.md },
    weekHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.surfaceInset, paddingBottom: spacing.sm },
    weekTitleInput: { flex: 1, color: colors.text, ...typography.body },
    weekAction: { width: 32, height: 32, borderRadius: radius.nested, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.surfaceInset },

    sessionList: { gap: spacing.sm },
    sessionCard: {
        gap: spacing.sm,
        backgroundColor: colors.bg,
        padding: spacing.md,
        borderRadius: radius.nested,
        borderWidth: 1,
        borderColor: colors.surfaceInset,
    },
    sessionHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    sessionFieldsRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    sessionInput: { flex: 1, color: colors.text, ...typography.body },
    sessionRemove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    sessionDateInput: {
        flex: 1,
        minHeight: 44,
        paddingHorizontal: spacing.sm,
        color: colors.text,
        fontSize: 14,
        fontWeight: '700',
        textAlign: 'center',
        backgroundColor: colors.bgDark,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
    },
    sessionDateInputDisabled: { opacity: 0.55 },
    durationField: {
        width: 86,
        minHeight: 44,
        paddingHorizontal: spacing.sm,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        backgroundColor: colors.bgDark,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
    },
    sessionDurationInput: {
        flex: 1,
        color: colors.text,
        fontSize: 14,
        fontWeight: '700',
        textAlign: 'center',
    },
    sessionExerciseAction: {
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingTop: spacing.sm,
        borderTopWidth: 1,
        borderTopColor: colors.surfaceInset,
    },
    addSessionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.sm, gap: spacing.sm, borderStyle: 'dashed', borderWidth: 1, borderColor: colors.surfaceInset, borderRadius: radius.nested },

    footer: { marginTop: spacing.sm },
    issueBox: {
        backgroundColor: colors.surface, borderRadius: radius.nested, padding: spacing.lg, gap: spacing.xs,
    },
    primaryAction: { backgroundColor: colors.primary, height: 60, borderRadius: radius.card, alignItems: 'center', justifyContent: 'center' },
});
