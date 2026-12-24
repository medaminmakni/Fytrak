import type { UserProfile } from "../../types/domain";

/**
 * What the client told us at intake, sorted by what a coach needs first.
 *
 * Injuries, conditions, allergies and medication were collected from every
 * client and shown to nobody: a client could write "torn ACL" and still be
 * prescribed heavy lunges by a coach who had never been told.
 */
export type BackgroundField = { key: string; value: string };

/** The words the intake forms store when a field is left blank. */
const BLANK_ANSWERS = new Set(["none", "no specific preferences"]);

const written = (value: unknown): string | null => {
  const text = typeof value === "string" ? value.trim() : "";
  return text && !BLANK_ANSWERS.has(text.toLowerCase()) ? text : null;
};

const collect = (entries: [string, string | null][]): BackgroundField[] =>
  entries.flatMap(([key, value]) => (value ? [{ key, value }] : []));

export function buildClientBackground(profile: UserProfile) {
  const sleep = profile.lifestyle?.sleepHours;
  return {
    /** Read before prescribing anything. */
    health: collect([
      ["injuries", written(profile.injuries)],
      ["conditions", written(profile.healthIssues)],
      ["allergies", written(profile.medical?.allergies)],
      ["medications", written(profile.medical?.medications)],
    ]),
    context: collect([
      ["experience", written(profile.trainingExperience)],
      ["lastTrained", written(profile.lastTrainedDate)],
      ["workHours", written(profile.work?.timing)],
      ["sleep", typeof sleep === "number" && sleep > 0 ? String(sleep) : null],
      ["food", written(profile.nutrition?.specificDishes)],
      ["supplements", written(profile.nutrition?.supplements)],
    ]),
    /*
     * Whether each form was ever submitted. "No injuries" and "never asked"
     * must not look the same to someone about to load a barbell.
     */
    trainingAnswered: profile.workoutProfileCompleted === true,
    nutritionAnswered: profile.nutritionProfileCompleted === true,
  };
}
