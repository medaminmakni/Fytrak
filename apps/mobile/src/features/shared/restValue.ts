import { say } from "../../i18n/say";

/**
 * Rest between sets, as seconds.
 *
 * The app stored this two ways: programs kept `restTimeSec` as a number, while
 * prescriptions and templates kept `restTime` as free text — "60s", "90", "1
 * min", whatever was typed. Nothing could compare them and nothing could
 * safely add to them.
 *
 * Seconds is the only representation that survives arithmetic. The string form
 * is still written for older readers, but it is generated here rather than
 * typed, so it is always the same shape.
 */

/** Rest periods a coach actually prescribes. Anything else uses the stepper. */
export const REST_PRESETS_SEC = [30, 45, 60, 90, 120, 180] as const;

/** Steps the fine adjust moves in — 15s is the smallest rest anyone counts. */
export const REST_STEP_SEC = 15;
export const REST_MAX_SEC = 600;

/** Seconds from whatever was stored: a number, "90", "90s", or "1 min". */
export const parseRestSeconds = (value: unknown): number | undefined => {
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0 ? Math.round(value) : undefined;
  }
  const raw = String(value ?? "").trim().toLowerCase();
  if (!raw) return undefined;

  // "1 min" / "2m" are minutes, not seconds — reading 1 as one second would
  // turn a two-minute rest into a rounding error.
  const minutes = /^(\d+(?:\.\d+)?)\s*(?:m|min|mins|minutes?)$/.exec(raw);
  if (minutes) {
    const value = Math.round(Number(minutes[1]) * 60);
    return value > 0 ? value : undefined;
  }
  const match = /(\d+)/.exec(raw);
  if (!match) return undefined;
  const seconds = Number(match[1]);
  return Number.isFinite(seconds) && seconds > 0 ? seconds : undefined;
};

/** "90s" or "2 min", whichever a coach would say out loud. */
export const formatRest = (seconds: number | null | undefined): string | null => {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) return null;
  if (seconds < 60) return say("forms.unit.seconds", { value: seconds });
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return remainder === 0
    ? say("forms.unit.minutes", { value: minutes })
    : say("forms.unit.minutesSeconds", { minutes, seconds: remainder });
};

/** The canonical string for the legacy `restTime` field. Never hand-typed. */
export const restToLegacyString = (seconds: number | null | undefined): string =>
  typeof seconds === "number" && seconds > 0 ? `${seconds}s` : "";

/** Clamps a stepper move into a sane band. Zero means "no rest set". */
export const stepRest = (current: number | undefined, deltaSec: number): number | undefined => {
  const base = typeof current === "number" && current > 0 ? current : 0;
  const next = base + deltaSec;
  if (next <= 0) return undefined;
  return Math.min(next, REST_MAX_SEC);
};
