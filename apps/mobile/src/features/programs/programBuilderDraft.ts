import { openingWithName, say, sayCount } from "../../i18n/say";
import type { ProgramWeek } from "../../services/programService";
import {
  MAX_PROGRAM_WEEKS,
  MAX_SESSIONS_PER_WEEK,
  PROGRAM_LEVELS,
  type ProgramLevel,
} from "./programSchedule";

/**
 * A builder draft is LOCAL. It lives on this device, it is invisible to the
 * client, and it has not been published to anyone.
 *
 * Four states a coach must never confuse, and the copy in this file exists to
 * keep them apart:
 *
 *   Local draft   — on this device, invisible to the client.
 *   Published     — live, immutable, visible to the client.
 *   Failed publish— draft intact, client plan not intentionally changed.
 *   Superseded    — published, then overlapped by a newer version.
 *
 * Every message below names which one it is talking about. "Saved" alone is the
 * dangerous word: a coach who reads it as "the client has this" will stop
 * working on a program that was never sent.
 */

export const PROGRAM_BUILDER_DRAFT_VERSION = 1 as const;

/** Complete local state required to restore the program builder faithfully. */
export type ProgramBuilderDraftV1 = {
  version: typeof PROGRAM_BUILDER_DRAFT_VERSION;
  coachId: string;
  traineeId: string;
  title: string;
  description: string;
  level: ProgramLevel;
  startDateKey: string;
  durationWeeks: number;
  sessionsPerWeek: number;
  weeks: ProgramWeek[];
  updatedAtMillis: number;
};

export const programBuilderDraftKey = (coachId: string, traineeId: string): string =>
  `programBuilderDraft:v${PROGRAM_BUILDER_DRAFT_VERSION}:${coachId}:${traineeId}`;

const isProgramLevel = (value: unknown): value is ProgramLevel =>
  PROGRAM_LEVELS.some((level) => level.value === value);

const isProgramWeeks = (value: unknown): value is ProgramWeek[] =>
  Array.isArray(value) && value.every((week) => {
    if (!week || typeof week !== "object") return false;
    const candidate = week as Partial<ProgramWeek>;
    return typeof candidate.id === "string"
      && Number.isInteger(candidate.weekNumber)
      && typeof candidate.title === "string"
      && Array.isArray(candidate.sessions)
      && candidate.sessions.every((session) => {
        if (!session || typeof session !== "object") return false;
        return typeof session.id === "string"
          && Number.isInteger(session.sessionNumber)
          && typeof session.title === "string"
          && typeof session.estimatedMinutes === "number"
          && Number.isFinite(session.estimatedMinutes)
          && session.estimatedMinutes > 0
          && (session.dayOffset == null || (Number.isInteger(session.dayOffset) && session.dayOffset >= 0))
          && Array.isArray(session.exercises)
          && session.exercises.every((exercise) =>
            !!exercise
            && typeof exercise === "object"
            && typeof exercise.name === "string"
            && Array.isArray(exercise.suggestedSets)
          );
      });
  });

/**
 * Parses untrusted AsyncStorage content and rejects another coach/client pair,
 * an unknown future version, or a shape that would crash the builder.
 */
export const parseProgramBuilderDraft = (
  raw: string | null,
  coachId: string,
  traineeId: string,
): ProgramBuilderDraftV1 | null => {
  if (!raw || !coachId || !traineeId) return null;

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;

  const draft = value as Partial<ProgramBuilderDraftV1>;
  if (draft.version !== PROGRAM_BUILDER_DRAFT_VERSION) return null;
  if (draft.coachId !== coachId || draft.traineeId !== traineeId) return null;
  if (typeof draft.title !== "string" || typeof draft.description !== "string") return null;
  if (!isProgramLevel(draft.level)) return null;
  if (typeof draft.startDateKey !== "string") return null;
  if (!Number.isInteger(draft.durationWeeks) || draft.durationWeeks! < 1 || draft.durationWeeks! > MAX_PROGRAM_WEEKS) return null;
  if (!Number.isInteger(draft.sessionsPerWeek) || draft.sessionsPerWeek! < 1 || draft.sessionsPerWeek! > MAX_SESSIONS_PER_WEEK) return null;
  if (!isProgramWeeks(draft.weeks)) return null;
  if (typeof draft.updatedAtMillis !== "number" || !Number.isFinite(draft.updatedAtMillis) || draft.updatedAtMillis <= 0) return null;

  return draft as ProgramBuilderDraftV1;
};

// ---------------------------------------------------------------------------
// Copy. Pure, so the wording is testable without a storage layer.
// ---------------------------------------------------------------------------

const two = (value: number): string => String(value).padStart(2, "0");

/**
 * "12:04 today" — the coach's own device clock, deliberately.
 *
 * Unlike everything else in this feature, an autosave time is a fact about THIS
 * device, not about the client's calendar. Rendering it in the client's
 * timezone would tell the coach their draft was saved at an hour they were not
 * working.
 */
export const draftSavedLabel = (updatedAtMillis: number, now = Date.now()): string | null => {
  if (!Number.isFinite(updatedAtMillis) || updatedAtMillis <= 0) return null;
  const saved = new Date(updatedAtMillis);
  const today = new Date(now);
  const time = `${two(saved.getHours())}:${two(saved.getMinutes())}`;

  const sameDay = saved.getFullYear() === today.getFullYear()
    && saved.getMonth() === today.getMonth()
    && saved.getDate() === today.getDate();
  if (sameDay) return say("forms.program.savedToday", { time });

  const yesterday = new Date(now - 86400000);
  const wasYesterday = saved.getFullYear() === yesterday.getFullYear()
    && saved.getMonth() === yesterday.getMonth()
    && saved.getDate() === yesterday.getDate();
  if (wasYesterday) return say("forms.program.savedYesterday", { time });

  return `${saved.getFullYear()}-${two(saved.getMonth() + 1)}-${two(saved.getDate())} ${time}`;
};

/** What a resumable draft is called, so "resume" is never a blind choice. */
export const draftSummaryLabel = (draft: ProgramBuilderDraftV1 | null, now = Date.now()): string | null => {
  if (!draft) return null;
  const sessions = (draft.weeks ?? []).reduce((sum, week) => sum + (week.sessions?.length ?? 0), 0);
  const saved = draftSavedLabel(draft.updatedAtMillis, now);
  const name = draft.title?.trim() || say("forms.program.untitled");
  const size = `${sayCount("forms.unit.weeks", draft.weeks?.length ?? 0)} · ${sayCount("forms.unit.sessions", sessions)}`;
  return saved ? openingWithName(`${name} · ${size} · ${say("forms.program.edited", { when: saved })}`) : openingWithName(`${name} · ${size}`);
};

/**
 * The destructive confirmation, which NAMES what is lost.
 *
 * Discarding is the only irreversible local action in the builder. "Are you
 * sure?" gives a coach nothing to weigh; "4 weeks and 12 sessions" does.
 */
export const discardDraftWarning = (weekCount: number, sessionCount: number): string => {
  const weeks = sayCount("forms.unit.weeks", weekCount);
  const sessions = sayCount("forms.unit.sessions", sessionCount);
  return say("forms.program.discardWarning", { weeks, sessions });
};

/**
 * Leaving is NOT destructive, and the copy says so plainly.
 *
 * The sentence a coach needs on the way out is not "your work is safe" — it is
 * that the client has not received anything. Those are different reassurances
 * and only one of them is what they are worried about.
 */
export const leaveBuilderMessage = (traineeName: string): string =>
  say("forms.program.leave", { name: traineeName || say("forms.common.yourClient") });
