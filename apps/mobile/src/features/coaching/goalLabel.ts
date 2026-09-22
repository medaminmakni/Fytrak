import i18n from "../../i18n";

/** The goal ids onboarding stores (see GoalStep). */
const KNOWN_GOALS = ["lose_weight", "build_muscle", "get_fit", "athletic_performance"] as const;

/**
 * A client's stored goal, as a coach should read it.
 *
 * Onboarding stores an id (`lose_weight`), and the coach screens printed it
 * as-is — "lose_weight" under a client's name. Known ids use the same label
 * the client picked from; the request default "General Fitness" and empty
 * values read as general fitness; anything else (legacy free text) is shown
 * as written.
 */
export const goalLabel = (goal: string | null | undefined): string => {
  const value = (goal ?? "").trim();
  if ((KNOWN_GOALS as readonly string[]).includes(value)) {
    return i18n.t(`onboarding.goal.${value}.title`);
  }
  if (!value || value.toLowerCase() === "general fitness" || value === "Not set") {
    return i18n.t("coachDash.generalFitness");
  }
  return value;
};
