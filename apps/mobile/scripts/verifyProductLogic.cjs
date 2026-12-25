const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

require.extensions[".ts"] = function compileTypeScript(module, filename) {
  const source = fs.readFileSync(filename, "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
      jsx: ts.JsxEmit.ReactJSX,
    },
    fileName: filename,
  }).outputText;

  module._compile(output, filename);
};

const src = path.join(__dirname, "..", "src");

// Plain functions look their sentences up in i18next. English is loaded here so
// the wording below stays checked; the app itself starts it in src/i18n/index.ts.
const i18n = require("i18next").default ?? require("i18next");
const { resources } = require(path.join(src, "i18n", "resources.ts"));
i18n.init({ resources, lng: "en", fallbackLng: "en", initImmediate: false, interpolation: { escapeValue: false } });

// Every language must keep the same placeholders, or a name or date vanishes.
const placeholdersOf = (text) => [...new Set(text.match(/{{\w+}}/g) ?? [])].sort().join();
const comparePlaceholders = (english, other, at) => {
  for (const key of Object.keys(english)) {
    const where = `${at}.${key}`;
    if (typeof english[key] === "object") comparePlaceholders(english[key], other[key], where);
    // Arabic writes "one" out as a word, so `.one` may drop the number.
    else if (key !== "one") assert.equal(placeholdersOf(other[key]), placeholdersOf(english[key]), where);
  }
};
for (const language of ["fr", "ar"]) {
  comparePlaceholders(resources.en.translation, resources[language].translation, language);
}

const { buildTodayMission } = require(path.join(src, "features", "retention", "todayMission.ts"));
const {
  describeClientActivity,
  describeSignalActivity,
} = require(path.join(src, "features", "coaching", "coachIntelligence.ts"));
const {
  buildPainActionId,
  hasUniqueActionIds,
  totalWaitingCount,
} = require(path.join(src, "features", "coach", "dashboard", "coachActions.ts"));
const {
  isPainPending,
  selectPendingPainReports,
  shouldAcknowledgePainOnReview,
  toMillis: painToMillis,
} = require(path.join(src, "features", "coaching", "painQueue.ts"));
const {
  deriveReviewStatus,
} = require(path.join(src, "features", "coaching", "reviewStatus.ts"));
const { combineDimensionStatus } = require(path.join(src, "features", "coaching", "dimensionStatus.ts"));
const { nextMondayDateKey } = require(path.join(src, "utils", "dateKeys.ts"));
const {
  deriveTodayState,
  stateHasPrimaryAction,
} = require(path.join(src, "features", "today", "todayState.ts"));
const {
  validateAdjustment,
  validateEffectiveDate,
} = require(path.join(src, "features", "plans", "adjustmentRules.ts"));
const { isDatedCandidateFor } = require(path.join(src, "features", "plans", "planResolution.ts"));
const {
  buildFortnight,
  countFortnightStates,
} = require(path.join(src, "features", "coaching", "fortnight.ts"));
const {
  buildSessionReview,
  resolveWorkoutReviewPlan,
} = require(path.join(src, "features", "coaching", "sessionReview.ts"));
const {
  cmToFeetInches, formatHeight, formatWeight, kgToPounds,
  clampHeightCm, clampWeightKg, figureScaleForHeight, figureWidthForWeight,
  HEIGHT_RANGE_CM, WEIGHT_RANGE_KG,
} = require(path.join(src, "features", "onboarding", "units.ts"));
const {
  MAX_PROGRAM_WEEKS, MAX_SESSIONS_PER_WEEK, PROGRAM_LEVELS, programLevelLabel, sessionDateKey,
  isOffsetInProgram, generateScaffold, duplicateWeek,
  firstFreeOffset, validateSuggestedSet, validateProgram, selectActiveProgram,
} = require(path.join(src, "features", "programs", "programSchedule.ts"));
const {
  classifyProgramsForDate,
  programEndDateKey,
} = require(path.join(src, "features", "programs", "programManagement.ts"));
const {
  buildProgramEntryModel,
  programWeekNumber,
  countLoggedSessions,
  countDueSessions,
  nextScheduledSession,
  scheduledSessionsOf,
  unscheduledSessionCount,
} = require(path.join(src, "features", "programs", "programEntry.ts"));
const {
  formatClientProgramDate,
  programDateRangeLabel,
  parseSessionProgramDate,
  programWeekDateRange,
  resolveSessionProgramDate,
} = require(path.join(src, "features", "programs", "programDateInput.ts"));
const {
  makeBuilderId,
  builderStructureSignature,
  scaffoldParametersAreStale,
  occupiedOffsets,
  canAddSession,
  nextSessionNumber,
  nextSessionOffset,
  addSessionToWeek,
  copyWeekTargets,
  copyWeekInto,
  programIssueScrollOffset,
  scheduleSummary,
  sessionRow,
  weekRangeLabel,
} = require(path.join(src, "features", "programs", "programBuilder.ts"));
const {
  PROGRAM_BUILDER_DRAFT_VERSION,
  parseProgramBuilderDraft,
  programBuilderDraftKey,
} = require(path.join(src, "features", "programs", "programBuilderDraft.ts"));
const {
  ACTIVE_WORKOUT_DRAFT_VERSION,
  migrateWorkoutDraft,
} = require(path.join(src, "features", "workouts", "activeWorkoutDraft.ts"));
const {
  prefillWorkoutFromSession, sessionIsReady,
  findSessionCompletions, isSessionCompleted, canonicalCompletion,
} = require(path.join(src, "features", "programs", "programWorkout.ts"));
const {
  isRetryBusy,
  isRetrySettled,
  selectRetryTargets,
} = require(path.join(src, "features", "coaching", "retryState.ts"));
const {
  canStepBack,
  canStepForward,
  stepClientDay,
} = require(path.join(src, "features", "coaching", "dayNavigation.ts"));
const {
  emptyCheckInDraft,
  hasAnyAnswer,
  hasPainReport,
  readCheckIn,
  toStoredCheckIn,
  validateCheckInDraft,
} = require(path.join(src, "features", "workouts", "checkIn.ts"));
const {
  detectWorkoutPersonalRecords,
  duplicateSetForNextEntry,
  getCompletedWorkoutExercises,
  parseRpeInput,
  getBestEstimatedOneRepMaxForExercise,
  getLatestExercisePerformance,
} = require(path.join(src, "features", "workouts", "workoutPerformance.ts"));
const { getExerciseVideoLink } = require(path.join(src, "utils", "videoLinks.ts"));
const { calculateAge, calculateNutritionPlan } = require(path.join(src, "utils", "calculators.ts"));
const {
  calculateMacroAdherence,
  calculateNutritionProgress,
} = require(path.join(src, "features", "nutrition", "nutritionTargets.ts"));
const {
  clearSubscriptionCache,
  subscribeWithCache,
} = require(path.join(src, "data", "subscriptions", "subscriptionCache.ts"));

const mission = buildTodayMission({
  hasWorkoutToday: false,
  caloriesLogged: 1200,
  calorieTarget: 2000,
  hasCoachAssigned: true,
  hasPendingWorkoutPlan: true,
  hasPendingMealPlan: false,
  hasBodyMetricToday: false,
});

assert.equal(mission.completionPercent, 25);
assert.equal(mission.items[0].id, "workout");

/*
 * The `scoreCoachClient` / `buildCoachDashboardIntelligence` assertions were
 * removed with the functions themselves in Phase 5. They tested a compliance
 * score and a HIGH/MEDIUM/LOW risk band that no screen reads any more.
 */
const prs = detectWorkoutPersonalRecords(
  [{ name: "Bench Press", sets: [{ type: "weighted", reps: 5, weight: 100, isCompleted: true }] }],
  [{ exercises: [{ name: "Bench Press", sets: [{ type: "weighted", reps: 5, weight: 90, isCompleted: true }] }] }]
);

assert.equal(prs.length, 1);
assert.equal(prs[0].exerciseName, "Bench Press");

assert.deepEqual(duplicateSetForNextEntry({ type: "weighted", reps: 8, weight: 50, isCompleted: true }, "weighted"), {
  type: "weighted",
  reps: 8,
  weight: 50,
  durationSec: undefined,
  rpe: undefined,
  isCompleted: false,
});

const previousPerformance = getLatestExercisePerformance("Bench Press", [
  {
    name: "Push Day",
    exercises: [
      {
        name: "Bench Press",
        sets: [
          { type: "WEIGHT_REPS", reps: 8, weight: 80, isCompleted: true },
          { type: "WEIGHT_REPS", reps: 6, weight: 85, isCompleted: true },
        ],
      },
    ],
  },
]);

assert.equal(previousPerformance.workoutName, "Push Day");
assert.equal(previousPerformance.sets.length, 2);
assert.ok(getBestEstimatedOneRepMaxForExercise("Bench Press", [
  {
    exercises: [
      {
        name: "Bench Press",
        sets: [{ type: "WEIGHT_REPS", reps: 5, weight: 100, isCompleted: true }],
      },
    ],
  },
]) > 110);

const youtubeUrl = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
const videoLink = getExerciseVideoLink(youtubeUrl);
assert.equal(videoLink?.isYouTube, true);
assert.equal(videoLink?.watchUrl, "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
assert.ok(videoLink?.thumbnailUrl?.includes("img.youtube.com"));

// --- calculateAge ---
const today = new Date();
const twentyFiveYearsAgo = new Date(today.getFullYear() - 25, today.getMonth(), today.getDate());
const twentyFiveYearsAgoStr = twentyFiveYearsAgo.toISOString().slice(0, 10);
assert.equal(calculateAge(twentyFiveYearsAgoStr), 25);

// --- calculateNutritionPlan: normal case ---
const normalPlan = calculateNutritionPlan({
  gender: "male",
  height: 180,
  weight: 80,
  birthday: twentyFiveYearsAgoStr,
  goal: "get_fit",
  level: "intermediate",
});
assert.equal(normalPlan.protein, Math.round(80 * 2.2));
assert.ok(normalPlan.calories > 0);
assert.ok(normalPlan.carbs > 0);
assert.ok(normalPlan.fats > 0);

// --- calculateNutritionPlan: boundary case (regression for negative-macro bug) ---
// Oldest reachable age, lowest reachable height/weight, and an aggressive
// deficit goal — this combination used to drive targetCalories and carbGrams
// negative before the MIN_TARGET_CALORIES floor was added.
const hundredYearsAgo = new Date(today.getFullYear() - 100, today.getMonth(), today.getDate());
const hundredYearsAgoStr = hundredYearsAgo.toISOString().slice(0, 10);
const boundaryPlan = calculateNutritionPlan({
  gender: "female",
  height: 100,
  weight: 30,
  birthday: hundredYearsAgoStr,
  goal: "lose_weight",
  level: "beginner",
});
assert.ok(boundaryPlan.calories >= 1200, "targetCalories must never fall below the safety floor");
assert.ok(boundaryPlan.protein >= 0, "protein grams must never be negative");
assert.ok(boundaryPlan.carbs >= 0, "carb grams must never be negative");
assert.ok(boundaryPlan.fats >= 0, "fat grams must never be negative");

// --- Phase A: client-timezone date keys ---
const {
  addDaysToDateKey,
  toZonedDateKey,
  resolveClientDateContext,
  clientDateFields,
  getClientTodayDateKey,
  getForeignClientTodayDateKey,
  isValidTimeZone,
  toLocalDateKey,
} = require(path.join(src, "utils", "dateKeys.ts"));

// A moment that is a DIFFERENT calendar day depending on the observer's zone.
// 2026-08-03T23:30:00Z is still Aug 3 in UTC and New York, but already Aug 4
// in Tunis, Tokyo, and London — London is on BST (UTC+1) in August, which is
// exactly the kind of detail a fixed offset would get wrong.
const crossMidnight = new Date("2026-08-03T23:30:00Z");
assert.equal(toZonedDateKey("UTC", crossMidnight), "2026-08-03");
assert.equal(toZonedDateKey("America/New_York", crossMidnight), "2026-08-03");
assert.equal(toZonedDateKey("Africa/Tunis", crossMidnight), "2026-08-04");
assert.equal(toZonedDateKey("Asia/Tokyo", crossMidnight), "2026-08-04");
assert.equal(toZonedDateKey("Europe/London", crossMidnight), "2026-08-04");

// UTC midnight boundary: the instant itself.
const utcMidnight = new Date("2026-08-04T00:00:00Z");
assert.equal(toZonedDateKey("UTC", utcMidnight), "2026-08-04");
assert.equal(toZonedDateKey("America/New_York", utcMidnight), "2026-08-03");

// Daylight-saving boundary. US DST ended 2026-11-01 at 06:00 UTC; 05:30 UTC is
// still 01:30 EDT on Nov 1, so the date key must not slip to Oct 31.
const dstBoundary = new Date("2026-11-01T05:30:00Z");
assert.equal(toZonedDateKey("America/New_York", dstBoundary), "2026-11-01");

// A southern-hemisphere zone with the opposite DST phase must still agree on
// the calendar day for a mid-afternoon UTC instant.
const midday = new Date("2026-08-03T12:00:00Z");
assert.equal(toZonedDateKey("Australia/Sydney", midday), "2026-08-03");
assert.equal(toZonedDateKey("Pacific/Auckland", midday), "2026-08-04");

// Zone validation.
assert.equal(isValidTimeZone("Africa/Tunis"), true);
assert.equal(isValidTimeZone("Not/AZone"), false);
assert.equal(isValidTimeZone(null), false);
assert.equal(isValidTimeZone(undefined), false);
assert.equal(isValidTimeZone(""), false);

// Provenance: a stored zone is trusted and labelled; a missing or invalid zone
// falls back to the device and is labelled inferred, never silently trusted.
const captured = resolveClientDateContext("Africa/Tunis", crossMidnight);
assert.equal(captured.provenance, "client_timezone");
assert.equal(captured.timezone, "Africa/Tunis");
assert.equal(captured.dateKey, "2026-08-04");

const inferred = resolveClientDateContext(null, crossMidnight);
assert.equal(inferred.provenance, "device_inferred");

const invalidZone = resolveClientDateContext("Not/AZone", crossMidnight);
assert.equal(invalidZone.provenance, "device_inferred", "an unresolvable zone must not be trusted");

// No country default is ever fabricated: an absent zone must not silently
// become Africa/Tunis.
assert.notEqual(
  resolveClientDateContext(null, crossMidnight).provenance,
  "client_timezone",
  "missing timezone must never be reported as captured"
);

// Dual-write: `date` and `clientDateKey` must always be identical, because
// Firestore cannot express `clientDateKey ?? date` in a query and `date`
// remains the field every existing index is built on.
const fields = clientDateFields(captured);
assert.equal(fields.date, fields.clientDateKey);
assert.equal(fields.date, "2026-08-04");
assert.equal(fields.timezone, "Africa/Tunis");
assert.equal(fields.dateKeyProvenance, "client_timezone");

// A travelling client's read key must stay aligned with the stored timezone
// used for writes, not the timezone of the device currently running the app.
const tunisWriteContext = resolveClientDateContext("Africa/Tunis", crossMidnight);
const tunisReadKey = getClientTodayDateKey("Africa/Tunis", crossMidnight);
const newYorkDeviceKey = toZonedDateKey("America/New_York", crossMidnight);
assert.equal(tunisReadKey, tunisWriteContext.dateKey);
assert.notEqual(tunisReadKey, newYorkDeviceKey);

// An empty zone is stored as null rather than an empty string.
assert.equal(
  clientDateFields({ dateKey: "2026-08-04", timezone: "", provenance: "device_inferred" }).timezone,
  null
);

// Legacy key generator must remain intact — historical documents are compared
// against it and are never rewritten.
assert.match(toLocalDateKey(crossMidnight), /^\d{4}-\d{2}-\d{2}$/);

// Deleting a historical meal must still rebuild the summary for the client's
// current seven-day window, not for the seven days ending on the deleted meal.
const deletionNow = new Date("2026-08-04T00:30:00Z");
const deletionToday = getClientTodayDateKey("Africa/Tunis", deletionNow);
assert.equal(deletionToday, "2026-08-04");
assert.equal(addDaysToDateKey(deletionToday, -6), "2026-07-29");
assert.notEqual(addDaysToDateKey("2026-01-10", -6), "2026-07-29");
assert.equal(addDaysToDateKey("2024-03-01", -1), "2024-02-29");

// --- Phase D: dated plan resolution ---------------------------------------
const {
  resolvePlanDimension,
  findProgramSessionForDate,
  isUnscheduledCandidate,
  isScheduledProgram,
} = require(path.join(src, "features", "plans", "planResolution.ts"));
const { daysBetweenDateKeys, isValidDateKey } = require(path.join(src, "utils", "dateKeys.ts"));

const D = "2026-08-05";
const dailyWorkout = { id: "dw1", scheduledDateKey: D, payload: { kind: "daily-workout" } };
const dailyMeal = { id: "dm1", scheduledDateKey: D, payload: { kind: "daily-nutrition" } };
const program = {
  id: "prog1",
  startDateKey: "2026-08-03",
  sessions: [
    { id: "s0", dayOffset: 0, payload: { kind: "program-day0" } },
    { id: "s2", dayOffset: 2, payload: { kind: "program-day2" } }, // == 2026-08-05
    { id: "s5", dayOffset: 5, payload: { kind: "program-day5" } },
  ],
};
const asProgramPayload = (session) => session.payload;

// 1. daily workout overrides program workout
const w1 = resolvePlanDimension({
  dateKey: D,
  dailyCandidates: [dailyWorkout],
  programs: [program],
  toProgramPayload: asProgramPayload,
});
assert.equal(w1.sourceType, "daily");
assert.equal(w1.sourceId, "dw1");
assert.deepEqual(w1.payload, { kind: "daily-workout" });

// 2. daily nutrition overrides program nutrition
const n1 = resolvePlanDimension({
  dateKey: D,
  dailyCandidates: [dailyMeal],
  programs: [program],
  toProgramPayload: asProgramPayload,
});
assert.equal(n1.sourceType, "daily");
assert.equal(n1.sourceId, "dm1");

// 3. the two dimensions resolve INDEPENDENTLY: a daily workout must not drag
//    nutrition away from the program, and vice versa.
const wFromDaily = resolvePlanDimension({
  dateKey: D, dailyCandidates: [dailyWorkout], programs: [program], toProgramPayload: asProgramPayload,
});
const nFromProgram = resolvePlanDimension({
  dateKey: D, dailyCandidates: [], programs: [program], toProgramPayload: asProgramPayload,
});
assert.equal(wFromDaily.sourceType, "daily");
assert.equal(nFromProgram.sourceType, "program");
assert.equal(nFromProgram.sessionId, "s2");
// ...and the mirror case.
const wFromProgram = resolvePlanDimension({
  dateKey: D, dailyCandidates: [], programs: [program], toProgramPayload: asProgramPayload,
});
const nFromDaily = resolvePlanDimension({
  dateKey: D, dailyCandidates: [dailyMeal], programs: [program], toProgramPayload: asProgramPayload,
});
assert.equal(wFromProgram.sourceType, "program");
assert.equal(nFromDaily.sourceType, "daily");

// 4. program session resolves via startDateKey + dayOffset only
assert.equal(findProgramSessionForDate(program, "2026-08-03").id, "s0");
assert.equal(findProgramSessionForDate(program, "2026-08-05").id, "s2");
assert.equal(findProgramSessionForDate(program, "2026-08-08").id, "s5");
// Placement must NOT come from array order: s2 is second in the array but is
// day 2, and s5 is third but is day 5.
assert.equal(findProgramSessionForDate(program, "2026-08-04"), null);
// A date before the program starts is not covered.
assert.equal(findProgramSessionForDate(program, "2026-08-02"), null);

// 5. a rest day (no matching offset) resolves to none, not an error
const rest = resolvePlanDimension({
  dateKey: "2026-08-04", dailyCandidates: [], programs: [program], toProgramPayload: asProgramPayload,
});
assert.equal(rest.sourceType, "none");
assert.equal(rest.dateKey, "2026-08-04");

// 6. legacy unscheduled content is excluded from dated resolution
const legacyDaily = { id: "legacy1", payload: { kind: "legacy" } };
const legacyProgram = { id: "legacyProg", sessions: [{ id: "ls", dayOffset: 0, payload: {} }] };
assert.equal(isUnscheduledCandidate(legacyDaily), true);
assert.equal(isScheduledProgram(legacyProgram), false);
const legacyResolved = resolvePlanDimension({
  dateKey: D, dailyCandidates: [legacyDaily], programs: [legacyProgram], toProgramPayload: asProgramPayload,
});
assert.equal(legacyResolved.sourceType, "none", "unscheduled content must never be claimed as a dated plan");
// A program with a start date but sessions lacking dayOffset is also excluded.
const halfScheduled = { id: "half", startDateKey: "2026-08-03", sessions: [{ id: "x", payload: {} }] };
assert.equal(findProgramSessionForDate(halfScheduled, "2026-08-03"), null);

// 7. date arithmetic across month, year and leap-day boundaries
assert.equal(daysBetweenDateKeys("2026-08-31", "2026-09-01"), 1);
assert.equal(daysBetweenDateKeys("2026-12-31", "2027-01-01"), 1);
assert.equal(daysBetweenDateKeys("2028-02-28", "2028-02-29"), 1, "2028 is a leap year");
assert.equal(daysBetweenDateKeys("2027-02-28", "2027-03-01"), 1, "2027 is not");
assert.equal(daysBetweenDateKeys("2026-08-05", "2026-08-05"), 0);
assert.equal(daysBetweenDateKeys("2026-08-05", "2026-08-01"), -4);
const leapProgram = {
  id: "leap", startDateKey: "2028-02-27",
  sessions: [{ id: "leapDay", dayOffset: 2, payload: { kind: "leap" } }],
};
assert.equal(findProgramSessionForDate(leapProgram, "2028-02-29").id, "leapDay");

// 8. resolution is a pure function of the date STRING, so a coach device in
//    another timezone cannot shift a Tunis client's day.
const tunisResolved = resolvePlanDimension({
  dateKey: D, dailyCandidates: [], programs: [program], toProgramPayload: asProgramPayload,
});
const originalTZ = process.env.TZ;
process.env.TZ = "Pacific/Auckland";
const otherDeviceResolved = resolvePlanDimension({
  dateKey: D, dailyCandidates: [], programs: [program], toProgramPayload: asProgramPayload,
});
process.env.TZ = originalTZ;
assert.deepEqual(otherDeviceResolved, tunisResolved, "the coach's device must not change the client's day");

// 9. missing optional fields must not crash
assert.doesNotThrow(() => resolvePlanDimension({ dateKey: D }));
assert.equal(resolvePlanDimension({ dateKey: D }).sourceType, "none");
assert.equal(resolvePlanDimension({ dateKey: "not-a-date" }).sourceType, "none");
assert.equal(resolvePlanDimension({ dateKey: "2026-02-30" }).sourceType, "none", "impossible dates are rejected");
assert.doesNotThrow(() => findProgramSessionForDate({ id: "p", startDateKey: D, sessions: [] }, D));
assert.equal(isValidDateKey("2026-13-01"), false);
assert.equal(isValidDateKey(undefined), false);

// 10. duplicates resolve deterministically, never by array order
const dupA = { id: "aaa", scheduledDateKey: D, planVersion: 1, payload: { pick: "a" } };
const dupB = { id: "bbb", scheduledDateKey: D, planVersion: 2, payload: { pick: "b" } };
assert.equal(resolvePlanDimension({ dateKey: D, dailyCandidates: [dupA, dupB] }).payload.pick, "b");
assert.equal(resolvePlanDimension({ dateKey: D, dailyCandidates: [dupB, dupA] }).payload.pick, "b",
  "input order must not change the winner");
// Same version: later publishedAt wins.
const pubOld = { id: "aaa", scheduledDateKey: D, publishedAtMillis: 100, payload: { pick: "old" } };
const pubNew = { id: "bbb", scheduledDateKey: D, publishedAtMillis: 200, payload: { pick: "new" } };
assert.equal(resolvePlanDimension({ dateKey: D, dailyCandidates: [pubNew, pubOld] }).payload.pick, "new");
assert.equal(resolvePlanDimension({ dateKey: D, dailyCandidates: [pubOld, pubNew] }).payload.pick, "new");
// Fully tied: document id breaks it, so there is always exactly one winner.
const tieA = { id: "aaa", scheduledDateKey: D, payload: { pick: "a" } };
const tieB = { id: "zzz", scheduledDateKey: D, payload: { pick: "z" } };
assert.equal(resolvePlanDimension({ dateKey: D, dailyCandidates: [tieA, tieB] }).payload.pick, "z");
assert.equal(resolvePlanDimension({ dateKey: D, dailyCandidates: [tieB, tieA] }).payload.pick, "z");

// Drafts are withheld; an absent status means published (legacy compatibility).
const draft = { id: "d", scheduledDateKey: D, status: "draft", payload: { pick: "draft" } };
assert.equal(resolvePlanDimension({ dateKey: D, dailyCandidates: [draft] }).sourceType, "none");
assert.equal(
  resolvePlanDimension({ dateKey: D, dailyCandidates: [{ id: "p", scheduledDateKey: D, payload: {} }] }).sourceType,
  "daily"
);

// Completion/application state must not erase a past plan from coach review.
// Historical subscriptions include these documents; resolution remains based
// on their explicit date rather than their current action state.
const completedPlan = {
  id: "completed",
  scheduledDateKey: D,
  payload: { isCompleted: true, title: "Completed plan" },
};
assert.equal(
  resolvePlanDimension({ dateKey: D, dailyCandidates: [completedPlan] }).sourceType,
  "daily"
);

// ---------------------------------------------------------------------------
// POST-SESSION CHECK-IN
//
// The whole point of this module is that an unanswered question must never be
// stored as a number. A coach changes a plan on these values.
// ---------------------------------------------------------------------------

// A skipped check-in writes NOTHING. Not an empty object, not defaults.
assert.equal(toStoredCheckIn(emptyCheckInDraft()), undefined);
assert.equal(hasAnyAnswer(emptyCheckInDraft()), false);

// Answering one question stores exactly that question.
const oneAnswer = { ...emptyCheckInDraft(), energy: 4 };
assert.deepEqual(toStoredCheckIn(oneAnswer), { energy: 4 });
assert.equal("sleepHours" in toStoredCheckIn(oneAnswer), false, "unanswered keys must be absent");
assert.equal("mood" in toStoredCheckIn(oneAnswer), false);

// "Nothing hurt" is an answer and is stored; it is not the same as silence.
const noPain = { ...emptyCheckInDraft(), painFlagged: false };
assert.deepEqual(toStoredCheckIn(noPain), { painFlagged: false });
assert.equal(readCheckIn(toStoredCheckIn(noPain)).painFlagged, false);
assert.equal(readCheckIn(undefined).painFlagged, null, "no check-in is not 'no pain'");

// Pain requires a usable description before it can be submitted.
const painNoNote = { ...emptyCheckInDraft(), painFlagged: true, painNote: "" };
assert.equal(validateCheckInDraft(painNoNote).ok, false);
assert.equal(validateCheckInDraft({ ...painNoNote, painNote: "ow" }).ok, false, "too short to act on");
assert.equal(validateCheckInDraft({ ...painNoNote, painNote: "left knee, sharp" }).ok, true);
// Everything else stays optional.
assert.equal(validateCheckInDraft(emptyCheckInDraft()).ok, true);
assert.equal(validateCheckInDraft({ ...emptyCheckInDraft(), painFlagged: false }).ok, true);

// Values are clamped, not trusted.
assert.deepEqual(toStoredCheckIn({ ...emptyCheckInDraft(), energy: 9 }), { energy: 5 });
assert.deepEqual(toStoredCheckIn({ ...emptyCheckInDraft(), sleepHours: 99 }), { sleepHours: 12 });
assert.deepEqual(toStoredCheckIn({ ...emptyCheckInDraft(), sleepHours: 0 }), { sleepHours: 3 });

// Sore areas are de-duplicated and canonically ordered, so two clients
// reporting the same areas produce comparable documents.
const sore = { ...emptyCheckInDraft(), soreAreas: ["quads", "neck", "quads"] };
assert.deepEqual(toStoredCheckIn(sore).soreAreas, ["neck", "quads"]);
// Unknown areas from a future/tampered client are dropped rather than stored.
assert.deepEqual(
  toStoredCheckIn({ ...emptyCheckInDraft(), soreAreas: ["quads", "tail"] }).soreAreas,
  ["quads"]
);

// BACKWARD COMPATIBILITY: documents written before body areas existed carry a
// 1-5 `soreness`. They must still read as answered, and must not be mistaken
// for a body-area report.
const legacy = { energy: 3, mood: 4, soreness: 2, sleepHours: 7 };
const legacyRead = readCheckIn(legacy);
assert.equal(legacyRead.answered, true);
assert.equal(legacyRead.legacySoreness, 2);
assert.deepEqual(legacyRead.soreAreas, []);
assert.equal(legacyRead.painFlagged, null, "old docs never answered the pain question");

// A missing check-in reads as unanswered across the board.
const none = readCheckIn(undefined);
assert.equal(none.answered, false);
assert.equal(none.energy, null);
assert.equal(none.sleepHours, null);
assert.deepEqual(none.soreAreas, []);

// Pain detection drives the coach's priority queue.
assert.equal(hasPainReport({ painFlagged: true, painNote: "left knee" }), true);
assert.equal(hasPainReport({ painFlagged: false }), false);
assert.equal(hasPainReport(undefined), false);
assert.equal(hasPainReport({ energy: 5 }), false, "silence is not a pain report");

// ---------------------------------------------------------------------------
// CLIENT-LOCAL CALENDAR
//
// "Logged today" is a statement about the CLIENT's calendar day, never about
// elapsed hours and never about the coach's device.
// ---------------------------------------------------------------------------

// The bug this replaced: a session at 23:00 read at 01:00 is two hours old but
// belongs to YESTERDAY. Elapsed-time maths called it "today".
assert.deepEqual(
  describeClientActivity("2026-08-04", "2026-08-05"),
  { kind: "logged_recently", daysAgo: 1 },
  "a 23:00 session read at 01:00 next day is yesterday, not today"
);

// Same key = same day, regardless of how many hours apart.
assert.deepEqual(describeClientActivity("2026-08-05", "2026-08-05"), { kind: "logged_today" });

// Thresholds are exact and on calendar days.
assert.deepEqual(describeClientActivity("2026-08-03", "2026-08-05"), { kind: "logged_recently", daysAgo: 2 });
assert.deepEqual(describeClientActivity("2026-08-02", "2026-08-05"), { kind: "silent", daysAgo: 3 });
assert.deepEqual(describeClientActivity("2026-07-29", "2026-08-05"), { kind: "silent", daysAgo: 7 });

// A client who has never logged is not silent — they have not started.
assert.deepEqual(describeClientActivity(null, "2026-08-05"), { kind: "never_logged" });

// No client timezone means no client calendar. Reporting "silent 9 days" from
// the coach's own clock would be inventing a fact about someone else's week.
assert.deepEqual(describeClientActivity("2026-08-01", null), { kind: "unknown" });

// A future key (clock skew, or a client who flew east) must not read as silence.
assert.deepEqual(describeClientActivity("2026-08-06", "2026-08-05"), { kind: "logged_today" });

// --- Africa/Tunis, the project's reference zone (UTC+1, no DST) -------------
// 22:30 UTC on 4 Aug is 23:30 local on 4 Aug.
assert.equal(toZonedDateKey("Africa/Tunis", new Date("2026-08-04T22:30:00Z")), "2026-08-04");
// 23:30 UTC on 4 Aug has already become 5 Aug locally.
assert.equal(toZonedDateKey("Africa/Tunis", new Date("2026-08-04T23:30:00Z")), "2026-08-05");

// --- Coach and client in different zones see the SAME client day -----------
// One instant; the client's day is fixed by the CLIENT's zone alone.
const instant = new Date("2026-08-04T23:30:00Z");
const clientDay = toZonedDateKey("Africa/Tunis", instant);      // client in Tunis
const coachDeviceDay = toZonedDateKey("America/New_York", instant); // coach in NY
assert.equal(clientDay, "2026-08-05");
assert.equal(coachDeviceDay, "2026-08-04", "the coach's own device is on another day");
// The coach must be shown the CLIENT's day. Using their own would be a day out.
assert.deepEqual(describeClientActivity(clientDay, clientDay), { kind: "logged_today" });
assert.deepEqual(
  describeClientActivity(clientDay, coachDeviceDay),
  { kind: "logged_today" },
  "future-key guard stops the coach's earlier day reporting false silence"
);

// A client in Auckland is a day ahead of a coach in London.
const nz = toZonedDateKey("Pacific/Auckland", new Date("2026-08-04T20:00:00Z"));
const uk = toZonedDateKey("Europe/London", new Date("2026-08-04T20:00:00Z"));
assert.equal(nz, "2026-08-05");
assert.equal(uk, "2026-08-04");

// --- Midnight boundary ------------------------------------------------------
assert.equal(toZonedDateKey("Africa/Tunis", new Date("2026-08-04T22:59:59Z")), "2026-08-04");
assert.equal(toZonedDateKey("Africa/Tunis", new Date("2026-08-04T23:00:00Z")), "2026-08-05");

// --- Daylight saving --------------------------------------------------------
// London: BST (UTC+1) in summer, GMT (UTC+0) in winter. The same wall clock
// instant lands on different days either side of the transition.
assert.equal(toZonedDateKey("Europe/London", new Date("2026-08-04T23:30:00Z")), "2026-08-05", "BST = UTC+1");
assert.equal(toZonedDateKey("Europe/London", new Date("2026-12-04T23:30:00Z")), "2026-12-04", "GMT = UTC+0");
// Spring forward 2026: 01:00 UTC on 29 Mar, clocks go 01:00 -> 02:00 local.
assert.equal(toZonedDateKey("Europe/London", new Date("2026-03-29T00:30:00Z")), "2026-03-29");
assert.equal(toZonedDateKey("Europe/London", new Date("2026-03-29T01:30:00Z")), "2026-03-29");

// Day arithmetic across a DST boundary must still count calendar days, not
// 24-hour blocks — the 29th is a 23-hour day in London.
assert.equal(daysBetweenDateKeys("2026-03-28", "2026-03-30"), 2);

// COACH SIDE: an unknown or invalid client zone must NOT fall back to the
// coach's device. A coach in London must never be shown a client in Auckland's
// day computed from London's calendar.
assert.equal(getForeignClientTodayDateKey(null), "");
assert.equal(getForeignClientTodayDateKey(undefined), "");
assert.equal(getForeignClientTodayDateKey("Not/AZone"), "");
assert.equal(
  getForeignClientTodayDateKey("Africa/Tunis", new Date("2026-08-04T23:30:00Z")),
  "2026-08-05"
);

// TRAINEE SIDE: on the client's own device the fallback is correct, because
// "my today" and "this phone's today" are the same question.
assert.notEqual(getClientTodayDateKey(null), "", "trainee screens keep the device fallback");

// ---------------------------------------------------------------------------
// DAILY REPORT REVIEW STATUS
//
// A coach must classify a client-day using the client's timezone. Missing or
// invalid client timezone data is unknown, never a cue to borrow the coach's
// device calendar.
// ---------------------------------------------------------------------------

const reviewNow = new Date("2026-08-05T10:00:00Z");

assert.equal(
  deriveReviewStatus("2026-08-04", "Africa/Tunis", null, new Date("2026-08-04T18:00:00Z"), reviewNow),
  "pending_review",
  "a closed Tunis client-day is pending review",
);
assert.equal(
  deriveReviewStatus("2026-08-05", "Africa/Tunis", null, new Date("2026-08-05T08:00:00Z"), reviewNow),
  "live",
  "the current Tunis client-day remains live",
);
assert.equal(
  deriveReviewStatus("2026-08-04", null, null, new Date("2026-08-04T18:00:00Z"), reviewNow),
  "unknown",
  "a missing trainee timezone must not fall back to the coach device",
);
assert.equal(
  deriveReviewStatus("2026-08-04", "Not/AZone", null, new Date("2026-08-04T18:00:00Z"), reviewNow),
  "unknown",
  "an invalid trainee timezone must not fall back to the coach device",
);

// Changing the process/device timezone cannot alter a result whose calendar is
// explicitly anchored to the trainee. Restore the environment for later tests.
const originalProcessTimezone = process.env.TZ;
try {
  process.env.TZ = "America/Los_Angeles";
  const westCoachResult = deriveReviewStatus(
    "2026-08-04",
    "Africa/Tunis",
    null,
    new Date("2026-08-04T18:00:00Z"),
    reviewNow,
  );
  process.env.TZ = "Pacific/Auckland";
  const eastCoachResult = deriveReviewStatus(
    "2026-08-04",
    "Africa/Tunis",
    null,
    new Date("2026-08-04T18:00:00Z"),
    reviewNow,
  );
  assert.equal(westCoachResult, "pending_review");
  assert.equal(eastCoachResult, westCoachResult);
} finally {
  if (originalProcessTimezone === undefined) delete process.env.TZ;
  else process.env.TZ = originalProcessTimezone;
}

// Timestamp-established states remain valid even when timezone data is absent.
assert.equal(
  deriveReviewStatus("2026-08-04", null, new Date(2000), new Date(1000), reviewNow),
  "reviewed",
);
assert.equal(
  deriveReviewStatus("2026-08-04", null, new Date(1000), new Date(2000), reviewNow),
  "reopened",
);

// A FUTURE client-day is not pending either. The rule is "before their today",
// not "not today" — a day that has not started cannot have been missed.
assert.equal(deriveReviewStatus("2026-08-06", "Africa/Tunis", null, null, reviewNow), "live");
// Days further back are pending too, not just yesterday.
assert.equal(deriveReviewStatus("2026-07-28", "Africa/Tunis", null, null, reviewNow), "pending_review");
// An empty-string zone is the same absence of information as a missing one.
assert.equal(deriveReviewStatus("2026-08-04", "", null, null, reviewNow), "unknown");

// The reviewed/reopened boundary is `>=`, so a review recorded at the same
// instant as the last activity is NOT stale. Firestore writes both with
// `serverTimestamp()`, and equal values are common enough to matter.
assert.equal(
  deriveReviewStatus("2026-08-04", "Africa/Tunis", new Date(5000), new Date(5000), reviewNow),
  "reviewed",
);
// Reviewed with no recorded activity at all is still reviewed.
assert.equal(deriveReviewStatus("2026-08-04", "Africa/Tunis", new Date(5000), null, reviewNow), "reviewed");

// Firestore Timestamps, not just Dates. This is the shape the service actually
// receives from a snapshot.
assert.equal(
  deriveReviewStatus("2026-08-04", "Africa/Tunis", { toMillis: () => 5000 }, { toMillis: () => 9000 }, reviewNow),
  "reopened",
);

// `unknown` must not swallow the timestamp-established states when the zone is
// invalid rather than merely absent — the existing cases above cover `null`.
assert.equal(
  deriveReviewStatus("2026-08-04", "Not/AZone", new Date(5000), new Date(1000), reviewNow),
  "reviewed",
);
assert.equal(
  deriveReviewStatus("2026-08-04", "Not/AZone", new Date(5000), new Date(9000), reviewNow),
  "reopened",
);
// And an ABSENT review (millis 0) does fall through to the calendar question.
assert.equal(deriveReviewStatus("2026-08-04", null, null, null, reviewNow), "unknown");

// ---------------------------------------------------------------------------
// PAIN QUEUE
//
// Pain is PENDING until a coach explicitly acknowledges it. Reading about an
// injury is not the same as deciding what to do about it, so opening a screen
// must never clear one.
// ---------------------------------------------------------------------------

const painTs = (millis) => ({ toMillis: () => millis });
const client = (id, summary, name) => ({ id, name: name || id, clientSummary: summary });

// No pain anywhere gives no action.
assert.deepEqual(selectPendingPainReports([]), []);
assert.deepEqual(selectPendingPainReports([client("a", {}), client("b", null)]), []);
assert.equal(isPainPending(undefined), false);
assert.equal(isPainPending({}), false);

// One pending report.
const single = selectPendingPainReports([
  client("a", { lastPainAt: painTs(1000), lastPainNote: "left knee", lastPainDateKey: "2026-08-04" }, "Karim"),
]);
assert.equal(single.length, 1);
assert.equal(single[0].traineeId, "a");
assert.equal(single[0].traineeName, "Karim");
assert.equal(single[0].note, "left knee");
assert.equal(single[0].dateKey, "2026-08-04");

// SEVERAL clients, newest first. The old code took an arbitrary `find`, always
// counted 1, and hid the rest.
const many = selectPendingPainReports([
  client("older", { lastPainAt: painTs(1000) }),
  client("newest", { lastPainAt: painTs(9000) }),
  client("middle", { lastPainAt: painTs(5000) }),
]);
assert.deepEqual(many.map((r) => r.traineeId), ["newest", "middle", "older"]);
assert.equal(many.length, 3, "count reflects EVERY pending client, not 1");

// Acknowledged pain is excluded — this is what stops one old report owning the
// top action forever.
assert.equal(
  isPainPending({ lastPainAt: painTs(1000), lastPainAcknowledgedAt: painTs(2000) }),
  false
);
assert.deepEqual(
  selectPendingPainReports([
    client("acked", { lastPainAt: painTs(1000), lastPainAcknowledgedAt: painTs(2000) }),
  ]),
  []
);

// A LATER report after an acknowledgement becomes pending again, with no extra
// bookkeeping — it falls out of the timestamp comparison.
assert.equal(
  isPainPending({ lastPainAt: painTs(3000), lastPainAcknowledgedAt: painTs(2000) }),
  true
);

// An acknowledgement at exactly the same millisecond counts as acknowledged.
assert.equal(
  isPainPending({ lastPainAt: painTs(2000), lastPainAcknowledgedAt: painTs(2000) }),
  false
);

// Missing/!unreadable timestamps are handled safely: an unreadable
// acknowledgement must NOT clear a real report.
assert.equal(painToMillis(undefined), 0);
assert.equal(painToMillis(null), 0);
assert.equal(painToMillis({}), 0);
assert.equal(painToMillis({ seconds: 5 }), 5000, "cache-shaped timestamps");
assert.equal(painToMillis(new Date(4242)), 4242);
assert.equal(
  isPainPending({ lastPainAt: painTs(1000), lastPainAcknowledgedAt: null }),
  true,
  "a pending serverTimestamp must not dismiss the report"
);
// A report with no readable timestamp cannot be ordered or acknowledged, so it
// is not surfaced rather than being pinned to the top with millis 0.
assert.equal(isPainPending({ lastPainAt: {} }), false);

// Ties are broken deterministically so the card does not swap between renders.
const tied = selectPendingPainReports([
  client("zoe", { lastPainAt: painTs(7000) }),
  client("adam", { lastPainAt: painTs(7000) }),
]);
assert.deepEqual(tied.map((r) => r.traineeId), ["adam", "zoe"]);

// ACKNOWLEDGEMENT IS NARROW: only the day the pain was reported on clears it.
// Reviewing an unrelated Tuesday must not dismiss a Thursday injury.
const painOnThu = { lastPainAt: painTs(1000), lastPainDateKey: "2026-08-06" };
assert.equal(shouldAcknowledgePainOnReview(painOnThu, "2026-08-06"), true);
assert.equal(shouldAcknowledgePainOnReview(painOnThu, "2026-08-04"), false);
// Nothing to acknowledge when there is no pending pain.
assert.equal(shouldAcknowledgePainOnReview({}, "2026-08-06"), false);
assert.equal(
  shouldAcknowledgePainOnReview(
    { lastPainAt: painTs(1000), lastPainDateKey: "2026-08-06", lastPainAcknowledgedAt: painTs(2000) },
    "2026-08-06"
  ),
  false
);
// A report with no date key cannot be matched to a reviewed day.
assert.equal(shouldAcknowledgePainOnReview({ lastPainAt: painTs(1000) }, "2026-08-06"), false);

// ---------------------------------------------------------------------------
// COACH ACTION IDENTITY AND COUNTING
//
// Two bugs that a rendered screen would have shown as "9 waiting" and a React
// key warning, and that no amount of reading the component would have made
// obvious.
// ---------------------------------------------------------------------------

// Build the pain slice of the queue exactly as CoachHomeScreen does.
const painActionsFor = (clients) =>
  selectPendingPainReports(clients).map((report) => ({
    id: buildPainActionId(report.traineeId, report.dateKey, report.reportedAtMillis),
    count: 1,
  }));

// ZERO pain reports.
const zeroPain = painActionsFor([client("a", {}), client("b", {})]);
assert.equal(zeroPain.length, 0);
assert.equal(totalWaitingCount(zeroPain), 0);
assert.equal(hasUniqueActionIds(zeroPain), true);

// ONE pain report contributes exactly one to the total.
const onePain = painActionsFor([
  client("a", { lastPainAt: painTs(1000), lastPainDateKey: "2026-08-04" }),
  client("b", {}),
]);
assert.equal(onePain.length, 1);
assert.equal(totalWaitingCount(onePain), 1);
assert.equal(hasUniqueActionIds(onePain), true);

// THREE pain reports contribute exactly three — not nine.
//
// The old code set `count: pendingPain.length` on EVERY pain action and then
// summed `count` across the queue, so each of the three reports claimed all
// three. The priority card read "9 waiting" for three injured clients.
const threePain = painActionsFor([
  client("a", { lastPainAt: painTs(1000), lastPainDateKey: "2026-08-04" }),
  client("b", { lastPainAt: painTs(2000), lastPainDateKey: "2026-08-04" }),
  client("c", { lastPainAt: painTs(3000), lastPainDateKey: "2026-08-05" }),
]);
assert.equal(threePain.length, 3);
assert.equal(totalWaitingCount(threePain), 3, "three reports must not multiply into nine");
assert.equal(hasUniqueActionIds(threePain), true, "three clients must not share the id \"pain\"");

// Same day, different clients: still distinct. This is the collision the old
// `id: action.type` produced — every pain row was keyed the literal "pain".
assert.equal(
  buildPainActionId("a", "2026-08-04", 1000) === buildPainActionId("b", "2026-08-04", 1000),
  false
);
// Same client, different day: a new report gets a new id, so the row remounts
// rather than animating yesterday's content into today's.
assert.equal(
  buildPainActionId("a", "2026-08-04", 1000) === buildPainActionId("a", "2026-08-05", 2000),
  false
);
// Legacy summaries with no date key fall back to the timestamp.
assert.equal(buildPainActionId("a", null, 1000), "pain:a:1000");
assert.equal(buildPainActionId("a", undefined, 1000), "pain:a:1000");

// Aggregate rows legitimately carry a count above one: a single "3 unread
// messages" row stands for three things waiting.
assert.equal(totalWaitingCount([...threePain, { id: "message", count: 3 }]), 6);
assert.equal(hasUniqueActionIds([...threePain, { id: "message", count: 3 }]), true);
// The invariant must actually fail when it is violated.
assert.equal(hasUniqueActionIds([{ id: "pain", count: 1 }, { id: "pain", count: 1 }]), false);

// ---------------------------------------------------------------------------
// A PERSISTED WORKOUT DAY DOES NOT MOVE WHEN THE CLIENT MOVES
//
// `describeSignalActivity` used to derive the workout's day by re-resolving
// `lastWorkoutAt` against the client's CURRENT timezone. A client who trained
// in Tunis and then flew to Auckland would have every historical session
// silently re-dated, because the same instant lands on a different calendar day
// in a zone 11 hours ahead. `lastWorkoutDateKey` pins the day at write time.
// ---------------------------------------------------------------------------

// 22:30 in Tunis on the 4th. In Auckland that same instant is already the 5th.
const lateSession = new Date("2026-08-04T21:30:00Z");
const nowUtc = new Date("2026-08-06T09:00:00Z");

const storedInTunis = {
  lastWorkoutAt: lateSession,
  lastWorkoutDateKey: "2026-08-04",
  timezone: "Africa/Tunis",
};
// Same stored key, client has since moved to Auckland.
const movedToAuckland = { ...storedInTunis, timezone: "Pacific/Auckland" };

// `nowUtc` is deliberately an instant that falls on 2026-08-06 in BOTH zones
// (10:00 in Tunis, 21:00 in Auckland), so "today" is held constant and the only
// thing under test is which day the WORKOUT is attributed to.

// Without a stored key, the derived day disagrees across the move: the same
// instant is 22:30 on the 4th in Tunis and 09:30 on the 5th in Auckland.
const derivedTunis = describeSignalActivity(
  { lastWorkoutAt: lateSession, timezone: "Africa/Tunis" },
  nowUtc
);
const derivedAuckland = describeSignalActivity(
  { lastWorkoutAt: lateSession, timezone: "Pacific/Auckland" },
  nowUtc
);
assert.deepEqual(derivedTunis, { kind: "logged_recently", daysAgo: 2 });
assert.deepEqual(derivedAuckland, { kind: "logged_recently", daysAgo: 1 });
assert.notDeepEqual(
  derivedTunis,
  derivedAuckland,
  "derivation is exactly the drift the stored key exists to prevent"
);

// With a stored key, the answer is identical before and after the move. The
// session happened on the 4th because that is the day the client lived through
// when they did it, and no later profile edit can restate it.
assert.deepEqual(describeSignalActivity(storedInTunis, nowUtc), { kind: "logged_recently", daysAgo: 2 });
assert.deepEqual(
  describeSignalActivity(movedToAuckland, nowUtc),
  { kind: "logged_recently", daysAgo: 2 }
);
assert.deepEqual(
  describeSignalActivity(storedInTunis, nowUtc),
  describeSignalActivity(movedToAuckland, nowUtc),
  "a timezone change must not re-date a persisted historical workout day"
);
assert.equal(storedInTunis.lastWorkoutDateKey, movedToAuckland.lastWorkoutDateKey);

// The stored key WINS over the timestamp, even when they contradict.
assert.deepEqual(
  describeSignalActivity(
    { lastWorkoutAt: new Date("2026-08-06T08:00:00Z"), lastWorkoutDateKey: "2026-08-01", timezone: "Africa/Tunis" },
    nowUtc
  ),
  { kind: "silent", daysAgo: 5 }
);

// LEGACY: no stored key, but an interpretable timestamp and zone.
assert.deepEqual(
  describeSignalActivity({ lastWorkoutAt: new Date("2026-08-06T08:00:00Z"), timezone: "Africa/Tunis" }, nowUtc),
  { kind: "logged_today" }
);

// Never logged: neither a key nor a timestamp.
assert.deepEqual(describeSignalActivity({ lastWorkoutAt: null, timezone: "Africa/Tunis" }, nowUtc), { kind: "never_logged" });
assert.deepEqual(describeSignalActivity({ lastWorkoutAt: null, lastWorkoutDateKey: null, timezone: "Africa/Tunis" }, nowUtc), { kind: "never_logged" });
// An empty string is not a day.
assert.deepEqual(describeSignalActivity({ lastWorkoutAt: null, lastWorkoutDateKey: "", timezone: "Africa/Tunis" }, nowUtc), { kind: "never_logged" });

// UNKNOWN, not a guess: a stored day with no client zone cannot be turned into
// "silent 5 days" without borrowing the coach's clock.
assert.deepEqual(describeSignalActivity({ lastWorkoutAt: lateSession, lastWorkoutDateKey: "2026-08-04", timezone: null }, nowUtc), { kind: "unknown" });
assert.deepEqual(describeSignalActivity({ lastWorkoutAt: lateSession, timezone: "Not/AZone" }, nowUtc), { kind: "unknown" });

// ---------------------------------------------------------------------------
// CLIENT-DAY NAVIGATION
//
// The screen stepped days like this:
//
//   const parsed = new Date(`${selectedDate}T12:00:00`);
//   parsed.setDate(parsed.getDate() + deltaDays);
//   const next = toLocalDateKey(parsed);
//
// A date string with no zone suffix parses in the DEVICE zone, `setDate` rolls
// over in the device calendar, and `toLocalDateKey` formats back in the device
// zone. The noon anchor hid it for most coaches, which is worse than an obvious
// bug: it worked until it did not. This is string arithmetic with no clock.
// ---------------------------------------------------------------------------

const CLIENT_TODAY = "2026-08-10";

// Ordinary steps.
assert.equal(stepClientDay("2026-08-05", 1, CLIENT_TODAY), "2026-08-06");
assert.equal(stepClientDay("2026-08-05", -1, CLIENT_TODAY), "2026-08-04");
assert.equal(stepClientDay("2026-08-05", -7, CLIENT_TODAY), "2026-07-29");

// MONTH boundary, both directions.
assert.equal(stepClientDay("2026-07-31", 1, CLIENT_TODAY), "2026-08-01");
assert.equal(stepClientDay("2026-08-01", -1, CLIENT_TODAY), "2026-07-31");
// A 30-day month.
assert.equal(stepClientDay("2026-06-30", 1, CLIENT_TODAY), "2026-07-01");
assert.equal(stepClientDay("2026-07-01", -1, CLIENT_TODAY), "2026-06-30");

// YEAR boundary.
assert.equal(stepClientDay("2025-12-31", 1, CLIENT_TODAY), "2026-01-01");
assert.equal(stepClientDay("2026-01-01", -1, CLIENT_TODAY), "2025-12-31");

// LEAP DAY. 2028 is a leap year, 2027 is not.
assert.equal(stepClientDay("2028-02-28", 1, "2028-12-31"), "2028-02-29");
assert.equal(stepClientDay("2028-02-29", 1, "2028-12-31"), "2028-03-01");
assert.equal(stepClientDay("2028-03-01", -1, "2028-12-31"), "2028-02-29");
// A non-leap year skips straight from the 28th to March.
assert.equal(stepClientDay("2027-02-28", 1, "2027-12-31"), "2027-03-01");
assert.equal(stepClientDay("2027-03-01", -1, "2027-12-31"), "2027-02-28");
// Century rule: 2100 is NOT a leap year.
assert.equal(stepClientDay("2100-02-28", 1, "2100-12-31"), "2100-03-01");
// ...but 2000 was.
assert.equal(stepClientDay("2000-02-28", 1, "2000-12-31"), "2000-02-29");

// FUTURE PREVENTION. The client's today is reachable; the day after is not.
assert.equal(stepClientDay("2026-08-09", 1, CLIENT_TODAY), CLIENT_TODAY);
assert.equal(stepClientDay(CLIENT_TODAY, 1, CLIENT_TODAY), null);
// Nor by a longer jump.
assert.equal(stepClientDay("2026-08-09", 5, CLIENT_TODAY), null);
// Stepping BACK from today is always allowed.
assert.equal(stepClientDay(CLIENT_TODAY, -1, CLIENT_TODAY), "2026-08-09");

// NO CLIENT CALENDAR, NO NAVIGATION. Bounding against the coach's today would
// be exactly the device fallback this phase removes, so the step is refused.
assert.equal(stepClientDay("2026-08-05", 1, ""), null);
assert.equal(stepClientDay("2026-08-05", -1, ""), null);
assert.equal(stepClientDay("2026-08-05", -1, "Not/AZone"), null);

// Malformed input never throws and never guesses.
assert.equal(stepClientDay("", 1, CLIENT_TODAY), null);
assert.equal(stepClientDay("05-08-2026", 1, CLIENT_TODAY), null);
assert.equal(stepClientDay("2026-02-30", 1, CLIENT_TODAY), null, "a date that does not exist");
assert.equal(stepClientDay("2026-13-01", -1, CLIENT_TODAY), null);
assert.equal(stepClientDay("2026-08-05", 1.5, CLIENT_TODAY), null);
assert.equal(stepClientDay("2026-08-05", 0, CLIENT_TODAY), null);

// `isValidDateKey` rejects real-looking impossibilities.
assert.equal(isValidDateKey("2026-08-05"), true);
assert.equal(isValidDateKey("2028-02-29"), true);
assert.equal(isValidDateKey("2027-02-29"), false, "not a leap year");
assert.equal(isValidDateKey("2026-04-31"), false, "April has 30 days");
assert.equal(isValidDateKey(null), false);
assert.equal(isValidDateKey(20260805), false);

// THE CONTROLS AND THE STEP AGREE.
//
// These were two independent conditions: the button was disabled on `isToday`
// (client calendar) while the guard inside stepDay compared a device-derived
// key. On any day those disagreed the control was enabled and did nothing.
assert.equal(canStepForward("2026-08-09", CLIENT_TODAY), true);
assert.equal(canStepForward(CLIENT_TODAY, CLIENT_TODAY), false);
assert.equal(canStepBack(CLIENT_TODAY, CLIENT_TODAY), true);
// Both controls are dead without a client calendar, matching the screen's
// existing "client date unavailable" state.
assert.equal(canStepForward("2026-08-05", ""), false);
assert.equal(canStepBack("2026-08-05", ""), false);

// THE COACH'S DEVICE TIMEZONE CANNOT CHANGE ANY OF IT.
const originalNavTimezone = process.env.TZ;
try {
  const results = [];
  for (const zone of ["Africa/Tunis", "Pacific/Auckland", "America/Los_Angeles", "UTC"]) {
    process.env.TZ = zone;
    results.push([
      stepClientDay("2026-07-31", 1, CLIENT_TODAY),
      stepClientDay("2026-01-01", -1, CLIENT_TODAY),
      stepClientDay("2028-02-28", 1, "2028-12-31"),
      stepClientDay(CLIENT_TODAY, 1, CLIENT_TODAY),
      canStepForward("2026-08-09", CLIENT_TODAY),
    ]);
  }
  const [first, ...rest] = results;
  assert.deepEqual(first, ["2026-08-01", "2025-12-31", "2028-02-29", null, true]);
  rest.forEach((result) => {
    assert.deepEqual(result, first, "day navigation must not depend on the coach device zone");
  });
} finally {
  if (originalNavTimezone === undefined) delete process.env.TZ;
  else process.env.TZ = originalNavTimezone;
}

// ---------------------------------------------------------------------------
// MULTI-READ SECTION STATUS
//
// A card assembled from two reads must not report the healthier of them.
// ---------------------------------------------------------------------------

assert.equal(combineDimensionStatus(["loaded", "loaded"]), "loaded");
// Error wins over everything, including a fully loaded partner.
assert.equal(combineDimensionStatus(["loaded", "error"]), "error");
assert.equal(combineDimensionStatus(["error", "loaded"]), "error");
// Error also wins over loading — a section built partly from a failed read is
// not "still coming".
assert.equal(combineDimensionStatus(["loading", "error"]), "error");
// Loading beats loaded: a section is finished only when all its inputs are.
assert.equal(combineDimensionStatus(["loaded", "loading"]), "loading");
assert.equal(combineDimensionStatus(["loading", "loading"]), "loading");
// Single input passes straight through.
assert.equal(combineDimensionStatus(["loaded"]), "loaded");
assert.equal(combineDimensionStatus(["error"]), "error");
// No inputs cannot be "loaded" — nothing has loaded.
assert.equal(combineDimensionStatus([]), "loading");

// ---------------------------------------------------------------------------
// RETRY LIFECYCLE
//
// The client-day report loads through TWO mechanisms: six listeners inside
// useTraineeDetailData, and the daily-report listener on the screen. Retry
// state used to belong to the hook alone, which broke in both directions.
// ---------------------------------------------------------------------------

const allLoaded = {
  meals: "loaded",
  workouts: "loaded",
  water: "loaded",
  metrics: "loaded",
  profile: "loaded",
  plannedWorkout: "loaded",
  plannedNutrition: "loaded",
  report: "loaded",
};

// Nothing to retry when everything is loaded.
assert.deepEqual(selectRetryTargets(allLoaded), []);
assert.equal(isRetryBusy([], allLoaded), false);

// Targets are everything NOT loaded — errors and stalls alike. A coach tapping
// Retry at ten seconds should not have a still-loading listener excluded.
assert.deepEqual(
  selectRetryTargets({ ...allLoaded, meals: "error", water: "loading" }),
  ["meals", "water"]
);

// THE REPORT-ONLY FAILURE. This is the case the hook could not express: all six
// of its dimensions are loaded, so `isRetrying` was set true and then cleared
// by the very next settling pass, before the report had answered.
const reportOnlyTargets = selectRetryTargets({ ...allLoaded, report: "error" });
assert.deepEqual(reportOnlyTargets, ["report"]);
// Immediately after the tap the report is loading, so the control is busy...
assert.equal(isRetryBusy(reportOnlyTargets, { ...allLoaded, report: "loading" }), true);
// ...and the six loaded hook dimensions cannot end it early.
assert.equal(
  isRetrySettled(reportOnlyTargets, { ...allLoaded, report: "loading" }),
  false,
  "a fully loaded hook must not settle a report-only retry"
);
// It ends when the report itself answers — either way.
assert.equal(isRetryBusy(reportOnlyTargets, allLoaded), false);
assert.equal(
  isRetryBusy(reportOnlyTargets, { ...allLoaded, report: "error" }),
  false,
  "a retry that failed again is finished; the coach must be able to tap once more"
);

// AN UNRELATED SOURCE CANNOT HOLD THE BUTTON BUSY.
//
// Busy depends only on the recorded targets. A dimension that starts loading
// for its own reasons mid-retry is not part of this lifecycle.
assert.equal(
  isRetryBusy(reportOnlyTargets, { ...allLoaded, report: "loaded", metrics: "loading" }),
  false
);

// A LOADED REPORT IS NEVER A TARGET, so an unrelated retry leaves it alone —
// which is what keeps the review bar and photo card on screen.
const mealsOnlyTargets = selectRetryTargets({ ...allLoaded, meals: "error" });
assert.deepEqual(mealsOnlyTargets, ["meals"]);
assert.equal(mealsOnlyTargets.includes("report"), false);
// It stays busy while meals reloads, with the report untouched throughout.
assert.equal(isRetryBusy(mealsOnlyTargets, { ...allLoaded, meals: "loading" }), true);
assert.equal(isRetryBusy(mealsOnlyTargets, allLoaded), false);

// REPEATED TAPS: busy holds for the WHOLE retry, so the control stays disabled
// until the last target settles rather than the first.
const manyTargets = selectRetryTargets({
  ...allLoaded,
  meals: "error",
  water: "error",
  report: "error",
});
assert.deepEqual(manyTargets, ["meals", "report", "water"]);
assert.equal(
  isRetryBusy(manyTargets, { ...allLoaded, meals: "loaded", water: "loading", report: "loading" }),
  true,
  "one target finishing must not re-enable the button"
);
assert.equal(
  isRetryBusy(manyTargets, { ...allLoaded, meals: "loaded", water: "loaded", report: "loading" }),
  true
);
assert.equal(isRetryBusy(manyTargets, allLoaded), false);

// A source that vanishes mid-retry settles rather than stranding the control.
assert.equal(isRetrySettled(["gone"], allLoaded), true);

// ---------------------------------------------------------------------------
// NUTRITION MISSION WITHOUT INVENTED TARGETS
//
// `input.calorieTarget || 2100` printed "0/2100 kcal logged" to a trainee who
// had never been given a target — a denominator nobody set, shown as their
// goal. And `nutritionComplete = caloriesLogged > 0` produced the subtitle
// "Nutrition is on track", so a single 40 kcal coffee reported the day as on
// track against a target that did not exist.
// ---------------------------------------------------------------------------

const missionBase = {
  hasWorkoutToday: false,
  caloriesLogged: 0,
  calorieTarget: null,
  nutritionTargetStatus: "absent",
  hasCoachAssigned: false,
  hasMessagedToday: false,
  hasPendingWorkoutPlan: false,
  hasPendingMealPlan: false,
  hasBodyMetricToday: false,
};
const nutritionItem = (overrides) =>
  buildTodayMission({ ...missionBase, ...overrides }).items.find((item) => item.id === "nutrition");

// NO PROFILE TARGETS, NO LOGS. States the absence; invents nothing.
const noTargetNoLogs = nutritionItem({});
assert.equal(noTargetNoLogs.subtitle, "No nutrition targets set");
assert.equal(noTargetNoLogs.isComplete, false);
// Undefined is treated the same as null — legacy profiles simply omit the field.
assert.equal(nutritionItem({ calorieTarget: undefined }).subtitle, "No nutrition targets set");
assert.equal(
  nutritionItem({ nutritionTargetStatus: "unknown" }).subtitle,
  "Nutrition target unavailable"
);
assert.equal(nutritionItem({}).title, "Log nutrition");

// ZERO CALORIES WITH NO TARGET. Must not read "0/2100" or "0/0".
const zeroNoTarget = nutritionItem({ caloriesLogged: 0 });
assert.equal(zeroNoTarget.subtitle, "No nutrition targets set");
assert.equal(zeroNoTarget.subtitle.includes("/"), false, "no denominator without a target");
assert.equal(zeroNoTarget.subtitle.includes("2100"), false);

// LOGGED CALORIES WITH NO TARGET. States what is known and nothing more.
const loggedNoTarget = nutritionItem({ caloriesLogged: 1450 });
assert.equal(loggedNoTarget.subtitle, "1450 kcal logged");
assert.equal(loggedNoTarget.subtitle.includes("/"), false);
// Complete, because the mission is to LOG — but the wording claims no adherence.
assert.equal(loggedNoTarget.isComplete, true);
assert.equal(loggedNoTarget.subtitle.includes("on track"), false, "logging is not compliance");

// A VALID EXPLICIT TARGET keeps the ratio.
const withTarget = nutritionItem({ caloriesLogged: 1450, calorieTarget: 2200 });
assert.equal(withTarget.subtitle, "1450/2200 kcal logged");
assert.equal(withTarget.isComplete, true);
// Still never "on track" — that sentence is gone entirely.
assert.equal(withTarget.subtitle.includes("on track"), false);
// Zero logged against a real target is a real ratio.
assert.equal(nutritionItem({ caloriesLogged: 0, calorieTarget: 2200 }).subtitle, "0/2200 kcal logged");

// A PENDING COACH MEAL PLAN WITHOUT TARGETS keeps the required title.
const pendingPlan = nutritionItem({ hasPendingMealPlan: true });
assert.equal(pendingPlan.title, "Review nutrition plan");
assert.equal(pendingPlan.subtitle, "No nutrition targets set");
// And with logs but still no targets.
assert.equal(
  nutritionItem({ hasPendingMealPlan: true, caloriesLogged: 900 }).subtitle,
  "900 kcal logged"
);

// NO NaN, Infinity, DIVIDE-BY-ZERO OR FAKE DENOMINATOR anywhere in the copy.
const hostileInputs = [
  { caloriesLogged: 0, calorieTarget: 0 },
  { caloriesLogged: 500, calorieTarget: 0 },
  { caloriesLogged: 500, calorieTarget: -2000 },
  { caloriesLogged: -500, calorieTarget: 2000 },
  { caloriesLogged: Number.NaN, calorieTarget: 2000 },
  { caloriesLogged: Number.POSITIVE_INFINITY, calorieTarget: 2000 },
  { caloriesLogged: 500, calorieTarget: Number.NaN },
  { caloriesLogged: 500, calorieTarget: Number.POSITIVE_INFINITY },
];
hostileInputs.forEach((overrides) => {
  const item = nutritionItem(overrides);
  const label = JSON.stringify(overrides);
  assert.equal(item.subtitle.includes("NaN"), false, `NaN leaked for ${label}`);
  assert.equal(item.subtitle.includes("Infinity"), false, `Infinity leaked for ${label}`);
  assert.equal(item.subtitle.includes("/0"), false, `zero denominator for ${label}`);
  assert.equal(item.subtitle.includes("2100"), false, `fabricated target for ${label}`);
  assert.equal(item.subtitle.includes("-"), false, `negative value for ${label}`);
  const mission = buildTodayMission({ ...missionBase, ...overrides });
  assert.equal(Number.isFinite(mission.completionPercent), true, `completion NaN for ${label}`);
});
// A zero or negative target is not a target: it falls back to the honest copy,
// never to "X/0 kcal".
assert.equal(nutritionItem({ caloriesLogged: 500, calorieTarget: 0 }).subtitle, "500 kcal logged");
assert.equal(nutritionItem({ caloriesLogged: 0, calorieTarget: 0 }).subtitle, "No nutrition targets set");

// Missing targets are unknown ratios, never a fabricated 0% against 2,000 kcal.
assert.deepEqual(calculateNutritionProgress(500, null), { progress: 0, percent: null });
assert.equal(calculateMacroAdherence(500, undefined), null);
assert.deepEqual(calculateNutritionProgress(500, 2000), { progress: 0.25, percent: 25 });
assert.deepEqual(calculateNutritionProgress(2500, 2000), { progress: 1, percent: 100 });
assert.deepEqual(calculateNutritionProgress(Number.NaN, 2000), { progress: 0, percent: 0 });

// A cached listener failure reaches its subscriber and is evicted, allowing a
// later subscription to establish a fresh source instead of inheriting null.
clearSubscriptionCache();
const cacheFailure = new Error("offline");
let receivedCacheError = null;
let receivedCacheValue = null;
subscribeWithCache(
  "profile:test",
  (_emit, onError) => {
    onError(cacheFailure);
    return () => {};
  },
  (value) => { receivedCacheValue = value; },
  (error) => { receivedCacheError = error; }
);
assert.equal(receivedCacheError, cacheFailure);
assert.equal(receivedCacheValue, null);

let recreatedSubscriptions = 0;
const releaseRecovered = subscribeWithCache(
  "profile:test",
  (emit) => {
    recreatedSubscriptions += 1;
    emit({ uid: "test" });
    return () => {};
  },
  (value) => { receivedCacheValue = value; }
);
assert.equal(recreatedSubscriptions, 1);
assert.deepEqual(receivedCacheValue, { uid: "test" });
releaseRecovered();
clearSubscriptionCache();

// ---------------------------------------------------------------------------
// PLAN ADJUSTMENT
//
// AdjustPlanScreen used to call `createPlanRevision`, which wrote ONE
// planRevisions document and nothing else, then reported "Change recorded". No
// workout, meal plan or program changed anywhere. These assertions cover the
// rules that now stand between a coach and that silent success.
// ---------------------------------------------------------------------------

// The suite runs at an arbitrary real time, so "today" is taken from the same
// helper the service uses rather than hard-coded.
const { getForeignClientTodayDateKey: foreignToday } = require(path.join(src, "utils", "dateKeys.ts"));
const TUNIS = "Africa/Tunis";
const clientToday = foreignToday(TUNIS);
const clientTomorrow = addDaysToDateKey(clientToday, 1);
const clientYesterday = addDaysToDateKey(clientToday, -1);

// TODAY IS REJECTED. The client may already have opened or started it.
assert.equal(validateEffectiveDate(clientToday, TUNIS).ok, false, "today must be rejected");
assert.match(
  validateEffectiveDate(clientToday, TUNIS).message,
  /earliest replacement is tomorrow/i
);
// YESTERDAY, and anything older.
assert.equal(validateEffectiveDate(clientYesterday, TUNIS).ok, false);
assert.equal(validateEffectiveDate(addDaysToDateKey(clientToday, -30), TUNIS).ok, false);
// TOMORROW is the earliest legal day, and later days are fine.
assert.equal(validateEffectiveDate(clientTomorrow, TUNIS).ok, true);
assert.equal(validateEffectiveDate(addDaysToDateKey(clientToday, 14), TUNIS).ok, true);

// UNKNOWN TIMEZONE blocks the write rather than borrowing the coach's calendar.
assert.equal(validateEffectiveDate(clientTomorrow, null).ok, false);
assert.equal(validateEffectiveDate(clientTomorrow, "").ok, false);
assert.equal(validateEffectiveDate(clientTomorrow, "Not/AZone").ok, false);
assert.match(validateEffectiveDate(clientTomorrow, null).message, /timezone is unknown/i);

// MALFORMED DATES.
["", "not-a-date", "05-08-2026", "2026-13-01", "2026-02-30", "2027-02-29"].forEach((bad) => {
  assert.equal(validateEffectiveDate(bad, TUNIS).ok, false, `${bad} must be rejected`);
});

// ---- NEXT MONDAY, FROM EVERY WEEKDAY --------------------------------------
//
// "In a week" was `clientToday + 7`: asked on a Friday it landed on a Friday.
// 2026-08-10 is a Monday, so this walks a known week.
assert.equal(nextMondayDateKey("2026-08-09"), "2026-08-10", "Sunday -> the following day");
assert.equal(nextMondayDateKey("2026-08-10"), "2026-08-17", "Monday -> seven days later");
assert.equal(nextMondayDateKey("2026-08-11"), "2026-08-17", "Tuesday -> the following Monday");
assert.equal(nextMondayDateKey("2026-08-12"), "2026-08-17", "Wednesday");
assert.equal(nextMondayDateKey("2026-08-13"), "2026-08-17", "Thursday");
assert.equal(nextMondayDateKey("2026-08-14"), "2026-08-17", "Friday");
assert.equal(nextMondayDateKey("2026-08-15"), "2026-08-17", "Saturday");
// Never returns its own argument, and always lands on a Monday.
for (let offset = 0; offset < 21; offset += 1) {
  const from = addDaysToDateKey("2026-08-09", offset);
  const monday = nextMondayDateKey(from);
  assert.equal(monday > from, true, `${from} must move forward`);
  assert.equal(new Date(`${monday}T00:00:00.000Z`).getUTCDay(), 1, `${monday} must be a Monday`);
  assert.equal(daysBetweenDateKeys(from, monday) <= 7, true, "never more than a week away");
}
// Month, year and leap boundaries.
assert.equal(nextMondayDateKey("2026-08-30"), "2026-08-31", "Sunday crossing into a new month");
assert.equal(nextMondayDateKey("2026-12-29"), "2027-01-04", "crossing the year");
assert.equal(nextMondayDateKey("2028-02-28"), "2028-03-06", "leap year, Monday the 28th");
assert.equal(nextMondayDateKey("2028-02-27"), "2028-02-28", "the Sunday before a leap day");
// Malformed input throws rather than guessing a Monday.
assert.throws(() => nextMondayDateKey("2026-02-30"));
assert.throws(() => nextMondayDateKey(""));

// ---- ADJUSTMENT VALIDATION ------------------------------------------------
const adjustmentBase = {
  traineeId: "trainee_1",
  kind: "workout",
  effectiveFromDateKey: clientTomorrow,
  reason: "He has missed the Saturday session four weeks running.",
  summary: "Four sessions down to three",
  traineeTimezone: TUNIS,
};
const adjust = (overrides, scheduled) =>
  validateAdjustment({ ...adjustmentBase, ...overrides }, scheduled === undefined ? clientTomorrow : scheduled);

assert.equal(adjust({}).ok, true);
assert.equal(adjust({ kind: "nutrition" }).ok, true);

// A REASON IS REQUIRED, and whitespace is not a reason.
assert.equal(adjust({ reason: "" }).ok, false);
assert.equal(adjust({ reason: "   " }).ok, false);
assert.match(adjust({ reason: "" }).message, /why this is changing/i);
assert.equal(adjust({ reason: "x".repeat(501) }).ok, false, "reason is bounded");
assert.equal(adjust({ summary: "x".repeat(501) }).ok, false, "summary is bounded");
// Summary is optional.
assert.equal(adjust({ summary: "" }).ok, true);

// THE REVISION DATE MUST EQUAL THE PRESCRIPTION'S scheduledDateKey.
// Two documents describing different days is a record that lies about itself,
// and nothing downstream could detect it afterwards.
assert.equal(adjust({}, addDaysToDateKey(clientToday, 2)).ok, false);
assert.equal(adjust({}, null).ok, false, "an unscheduled prescription cannot be an adjustment");
assert.match(adjust({}, null).message, /must match the day being adjusted/i);

// PROGRAM CANNOT BE SUBMITTED, with the exact copy the screen shows.
const programAttempt = adjust({ kind: "program" });
assert.equal(programAttempt.ok, false);
assert.match(programAttempt.message, /Program changes require assigning a new program/);
assert.match(programAttempt.message, /not rewritten/);
// Nor any other unexpected kind arriving through an untyped route param.
assert.equal(adjust({ kind: "" }).ok, false);
assert.equal(adjust({ kind: "diet" }).ok, false);

// Missing trainee id.
assert.equal(adjust({ traineeId: "" }).ok, false);
// The date rules still apply through the combined validator.
assert.equal(adjust({ effectiveFromDateKey: clientToday }, clientToday).ok, false);
assert.equal(adjust({ traineeTimezone: null }).ok, false);

// ---- DETERMINISTIC WINNER, AND NO FABRICATED planVersion ------------------
//
// Adjustments append rather than edit, so a day legitimately ends up with more
// than one dated prescription. The newest must win, on every device.
const DAY = "2026-09-01";
const datedCandidate = (id, publishedAtMillis, planVersion) => ({
  id,
  scheduledDateKey: DAY,
  status: "published",
  ...(planVersion === undefined ? {} : { planVersion }),
  publishedAtMillis,
  payload: { id },
});

// Later publishedAt wins when no version is present anywhere — which is the
// real state of the data, since `planVersion` is not written.
const byPublished = resolvePlanDimension({
  dateKey: DAY,
  dailyCandidates: [datedCandidate("original", 1000), datedCandidate("replacement", 5000)],
});
assert.equal(byPublished.sourceType, "daily");
assert.equal(byPublished.sourceId, "replacement");

// Order of the input array must not change the answer.
const reversedOrder = resolvePlanDimension({
  dateKey: DAY,
  dailyCandidates: [datedCandidate("replacement", 5000), datedCandidate("original", 1000)],
});
assert.equal(reversedOrder.sourceId, "replacement");
assert.equal(reversedOrder.sourceId, byPublished.sourceId);

// Identical timestamps still produce exactly one winner, by document id.
const tiedByDocId = resolvePlanDimension({
  dateKey: DAY,
  dailyCandidates: [datedCandidate("aaa", 5000), datedCandidate("zzz", 5000)],
});
assert.equal(tiedByDocId.sourceType, "daily");
assert.equal(tiedByDocId.sourceId, "zzz");
assert.equal(
  resolvePlanDimension({ dateKey: DAY, dailyCandidates: [datedCandidate("zzz", 5000), datedCandidate("aaa", 5000)] }).sourceId,
  "zzz",
  "the tie-break must not depend on query order"
);

// Missing publishedAt on legacy documents does not break resolution.
const legacyMix = resolvePlanDimension({
  dateKey: DAY,
  dailyCandidates: [datedCandidate("legacy", null), datedCandidate("adjusted", 9000)],
});
assert.equal(legacyMix.sourceId, "adjusted");

// A prescription for a DIFFERENT day is never the winner — this is what keeps
// an adjustment confined to the one day it names.
assert.equal(isDatedCandidateFor(datedCandidate("other", 9000), "2026-09-02"), false);
assert.equal(
  resolvePlanDimension({ dateKey: "2026-09-02", dailyCandidates: [datedCandidate("adjusted", 9000)] }).sourceType,
  "none",
  "an adjustment must not leak onto later days"
);

// Draft prescriptions are withheld regardless of how new they are.
assert.equal(
  resolvePlanDimension({
    dateKey: DAY,
    dailyCandidates: [datedCandidate("published", 1000), { ...datedCandidate("draft", 9000), status: "draft" }],
  }).sourceId,
  "published"
);

// ---------------------------------------------------------------------------
// TRAINEE TODAY STATE
//
// The screen used to answer "what is today?" implicitly, by rendering nine
// cards and letting the trainee work it out. One value, one answer.
// ---------------------------------------------------------------------------

const todayBase = {
  planStatus: "loaded",
  loggedSessionCount: 0,
  plannedWorkout: null,
  hasProgramCoveringToday: false,
};
const todayIs = (overrides) => deriveTodayState({ ...todayBase, ...overrides });
const plannedWorkoutOf = (sourceType, title = "Upper Push A", exerciseCount = 6, isCompleted = false) => ({
  title, exerciseCount, sourceType, isCompleted,
});

// FAILURE OUTRANKS EVERYTHING. A failed plan read must never render as a blank
// start — that is the same client-day confusion Phase 3 removed, on the other
// side of the relationship.
assert.deepEqual(todayIs({ planStatus: "error" }), { kind: "unavailable" });
assert.deepEqual(
  todayIs({ planStatus: "error", plannedWorkout: plannedWorkoutOf("daily") }),
  { kind: "unavailable" },
  "a stale plan must not be shown as today's plan when the read failed"
);
assert.deepEqual(todayIs({ planStatus: "loading" }), { kind: "loading" });

// An open plan stays actionable after another session was logged.
assert.deepEqual(
  todayIs({ loggedSessionCount: 1, plannedWorkout: plannedWorkoutOf("daily") }),
  { kind: "session_planned", title: "Upper Push A", exerciseCount: 6, loggedSessions: 1, fromCoach: true }
);
assert.deepEqual(
  todayIs({ plannedWorkout: plannedWorkoutOf("daily", "Upper Push A", 6, true) }),
  { kind: "session_logged", sessions: 1 }
);
// Two sessions in a day is legitimate and the count survives.
assert.deepEqual(todayIs({ loggedSessionCount: 2 }), { kind: "session_logged", sessions: 2 });

// PLANNED, and the source decides whether the copy names the coach.
assert.deepEqual(todayIs({ plannedWorkout: plannedWorkoutOf("daily") }), {
  kind: "session_planned", title: "Upper Push A", exerciseCount: 6, loggedSessions: 0, fromCoach: true,
});
assert.deepEqual(todayIs({ plannedWorkout: plannedWorkoutOf("program") }), {
  kind: "session_planned", title: "Upper Push A", exerciseCount: 6, loggedSessions: 0, fromCoach: false,
});
// An unknown exercise count is carried as null, never as 0.
assert.equal(todayIs({ plannedWorkout: plannedWorkoutOf("daily", "Push", null) }).exerciseCount, null);
// `sourceType: "none"` is not a plan.
assert.deepEqual(todayIs({ plannedWorkout: plannedWorkoutOf("none") }), { kind: "no_plan" });

// REST DAY vs NO PLAN — the distinction the resolver cannot make on its own,
// because it returns "none" for both. A trainee shown "nothing planned" on a
// programmed rest day reads it as the app having lost their plan.
assert.deepEqual(todayIs({ hasProgramCoveringToday: true }), { kind: "rest_day" });
assert.deepEqual(todayIs({ hasProgramCoveringToday: false }), { kind: "no_plan" });
// A rest day with a session logged on it is still a logged session — there is
// no open prescription to outrank it.
assert.deepEqual(
  todayIs({ hasProgramCoveringToday: true, loggedSessionCount: 1 }),
  { kind: "session_logged", sessions: 1 }
);
// Two sessions on a day with no open prescription keep their count.
assert.deepEqual(todayIs({ loggedSessionCount: 2 }), { kind: "session_logged", sessions: 2 });
// A program covering today does not override an explicit daily prescription.
assert.equal(
  todayIs({ hasProgramCoveringToday: true, plannedWorkout: plannedWorkoutOf("daily") }).kind,
  "session_planned"
);

// ONE ACCENT SURFACE, and only where there is a next action to take.
assert.equal(stateHasPrimaryAction(todayIs({ plannedWorkout: plannedWorkoutOf("daily") })), true);
assert.equal(stateHasPrimaryAction(todayIs({})), true, "no plan still offers logging one");
assert.equal(stateHasPrimaryAction(todayIs({ loggedSessionCount: 1 })), false);
assert.equal(stateHasPrimaryAction(todayIs({ hasProgramCoveringToday: true })), false);
assert.equal(stateHasPrimaryAction(todayIs({ planStatus: "error" })), false);
assert.equal(stateHasPrimaryAction(todayIs({ planStatus: "loading" })), false);

// ---------------------------------------------------------------------------
// RPE CAPTURE
//
// `rpe` has been on `WorkoutSet` since the type was written and NOTHING ever
// wrote it — no field on the set row, and no way for a coach to prescribe one.
// It is the value that later tells a coach the load was wrong, so the whole
// "RPE against what you asked" half of the coach's session review had no data.
// ---------------------------------------------------------------------------

// The scale, and only the scale.
[1, 2, 5, 8, 9, 10].forEach((n) => {
  assert.deepEqual(parseRpeInput(String(n)), { ok: true, rpe: String(n) }, `RPE ${n}`);
});
// Whitespace is tolerated; the stored value is normalised.
assert.deepEqual(parseRpeInput("  8  "), { ok: true, rpe: "8" });
assert.deepEqual(parseRpeInput("08"), { ok: true, rpe: "8" }, "leading zero normalises");

// CLEARING stores nothing. Firestore runs with `ignoreUndefinedProperties`, so
// an unrated set carries no `rpe` field and reads back as genuinely absent —
// not as a zero, which would be a rating nobody gave.
assert.deepEqual(parseRpeInput(""), { ok: true, rpe: undefined });
assert.deepEqual(parseRpeInput("   "), { ok: true, rpe: undefined });

// OFF-SCALE INPUT IS REFUSED rather than clamped. Clamping 11 to 10 would
// store a rating the trainee did not give.
["0", "11", "99", "-1", "-5"].forEach((bad) => {
  assert.deepEqual(parseRpeInput(bad), { ok: false }, `${bad} is not an RPE`);
});
// Non-numeric, decimals and junk are refused, never coerced.
["abc", "8.5", "8,5", "1e1", "NaN", "Infinity", "٨"].forEach((bad) => {
  assert.deepEqual(parseRpeInput(bad), { ok: false }, `${bad} must not be stored`);
});
// A refusal never yields a value, so the row can safely ignore the keystroke.
assert.equal("rpe" in parseRpeInput("11"), false);

// Duplicate means duplicate: the RPE carries across with the load and reps, as
// a starting value the trainee edits.
const dupWithRpe = duplicateSetForNextEntry(
  { type: "weighted", reps: 8, weight: 60, rpe: "7", isCompleted: true },
  "weighted"
);
assert.equal(dupWithRpe.rpe, "7");
// The copy is never pre-completed, so nothing counts until the trainee ticks it.
assert.equal(dupWithRpe.isCompleted, false);
// An unrated set still duplicates to an unrated set — nothing is invented.
assert.equal(
  duplicateSetForNextEntry({ type: "weighted", reps: 8, weight: 60, isCompleted: true }, "weighted").rpe,
  undefined
);

// RPE SURVIVES THE SAVE PATH. `getCompletedWorkoutExercises` filters sets but
// must not strip fields — if it did, the column would look like it worked while
// writing nothing.
const withRpe = getCompletedWorkoutExercises([
  {
    name: "Incline DB press",
    type: "weighted",
    sets: [
      { type: "weighted", reps: 10, weight: 26, rpe: "7", isCompleted: true },
      { type: "weighted", reps: 10, weight: 28, isCompleted: true },
      { type: "weighted", reps: 8, weight: 28, rpe: "9", isCompleted: false },
    ],
  },
]);
assert.equal(withRpe.length, 1);
assert.equal(withRpe[0].sets.length, 2, "incomplete sets are still excluded");
assert.equal(withRpe[0].sets[0].rpe, "7", "a rating must reach the write");
assert.equal(withRpe[0].sets[1].rpe, undefined, "an unrated set stays unrated");

// ---------------------------------------------------------------------------
// THE FORTNIGHT STRIP
//
// Fourteen facts, and no score. The design is explicit that nothing is derived
// from these cells: a percentage averages away the one thing a strip is for —
// three misses in a row, or every Saturday blank.
// ---------------------------------------------------------------------------

const FN_TODAY = "2026-08-14";           // a Friday
const emptySet = new Set();
const fortnightOf = (overrides = {}) => buildFortnight({
  clientTodayDateKey: FN_TODAY,
  loggedDateKeys: emptySet,
  plannedDateKeys: emptySet,
  programDateKeys: emptySet,
  ...overrides,
});
const stateOn = (days, dateKey) => days.find((d) => d.dateKey === dateKey)?.state;

// Fourteen cells, oldest first, ending on the client's today.
const plainFortnight = fortnightOf();
assert.equal(plainFortnight.length, 14);
assert.equal(plainFortnight[0].dateKey, "2026-08-01");
assert.equal(plainFortnight[13].dateKey, FN_TODAY);
// Strictly ascending, no gaps and no repeats.
plainFortnight.forEach((day, i) => {
  if (i > 0) assert.equal(daysBetweenDateKeys(plainFortnight[i - 1].dateKey, day.dateKey), 1);
});

// NO CLIENT CALENDAR, NO STRIP. Fourteen cells against the coach's calendar
// would be fourteen wrong facts, so it refuses rather than falling back.
assert.deepEqual(buildFortnight({
  clientTodayDateKey: "", loggedDateKeys: emptySet, plannedDateKeys: emptySet, programDateKeys: emptySet,
}), []);
assert.deepEqual(buildFortnight({
  clientTodayDateKey: "2026-02-30", loggedDateKeys: emptySet, plannedDateKeys: emptySet, programDateKeys: emptySet,
}), []);

// A LOGGED SESSION OUTRANKS EVERYTHING — it is the only state backed by a
// document the client actually wrote.
const logged = fortnightOf({
  loggedDateKeys: new Set(["2026-08-10"]),
  plannedDateKeys: new Set(["2026-08-10"]),
  programDateKeys: new Set(["2026-08-10"]),
});
assert.equal(stateOn(logged, "2026-08-10"), "logged");

// PLANNED AND NOT LOGGED, on a day that has closed.
assert.equal(stateOn(fortnightOf({ plannedDateKeys: new Set(["2026-08-10"]) }), "2026-08-10"), "planned_not_logged");
// REST: a program covered the day and placed nothing on it.
assert.equal(stateOn(fortnightOf({ programDateKeys: new Set(["2026-08-10"]) }), "2026-08-10"), "rest");
// NO PLAN: nothing was ever asked. Not a miss.
assert.equal(stateOn(fortnightOf(), "2026-08-10"), "no_plan");

// TODAY IS NOT A MISS. The client's day has not closed — they may train
// tonight. Calling it missed is the same premature judgement the review status
// refuses to make.
assert.equal(stateOn(fortnightOf({ plannedDateKeys: new Set([FN_TODAY]) }), FN_TODAY), "planned_not_logged");
assert.equal(stateOn(fortnightOf({ loggedDateKeys: new Set([FN_TODAY]) }), FN_TODAY), "logged");
assert.equal(stateOn(fortnightOf({ programDateKeys: new Set([FN_TODAY]) }), FN_TODAY), "rest");

// A FAILED READ IS NOT AN EMPTY DAY.
const withUnknown = fortnightOf({
  plannedDateKeys: new Set(["2026-08-05"]),
  unreadableDateKeys: new Set(["2026-08-05"]),
});
assert.equal(stateOn(withUnknown, "2026-08-05"), "unknown", "a failed read must not read as a miss");

// FUTURE never appears in a window ending today, but the rule holds if the
// window is widened.
const wide = buildFortnight({
  clientTodayDateKey: FN_TODAY, days: 14,
  loggedDateKeys: emptySet, plannedDateKeys: emptySet, programDateKeys: emptySet,
});
assert.equal(wide.some((d) => d.state === "future"), false);

// COUNTS ARE TALLIES, NOT A RATIO. Nothing here divides.
const counted = countFortnightStates(fortnightOf({
  loggedDateKeys: new Set(["2026-08-10", "2026-08-12"]),
  plannedDateKeys: new Set(["2026-08-11"]),
}));
assert.equal(counted.logged, 2);
assert.equal(counted.planned_not_logged, 1);
assert.equal(counted.no_plan, 11);
// Every cell is accounted for exactly once.
assert.equal(Object.values(counted).reduce((a, b) => a + b, 0), 14);

// A custom window size is honoured, and month boundaries are crossed correctly.
const shortWindow = buildFortnight({
  clientTodayDateKey: "2026-03-02", days: 4,
  loggedDateKeys: emptySet, plannedDateKeys: emptySet, programDateKeys: emptySet,
});
assert.deepEqual(shortWindow.map((d) => d.dateKey), ["2026-02-27", "2026-02-28", "2026-03-01", "2026-03-02"]);
// ...including a leap day.
assert.deepEqual(
  buildFortnight({ clientTodayDateKey: "2028-03-01", days: 3, loggedDateKeys: emptySet, plannedDateKeys: emptySet, programDateKeys: emptySet })
    .map((d) => d.dateKey),
  ["2028-02-28", "2028-02-29", "2028-03-01"]
);

// ---------------------------------------------------------------------------
// SESSION REVIEW — PLANNED AGAINST PERFORMED
//
// The coach's question is not "what did they lift" but "did this go the way I
// planned, and if not, where". That is a comparison, and it only means anything
// when both halves keep their gaps.
// ---------------------------------------------------------------------------

const doneSet = (weight, reps, rpe) => ({ type: "weighted", weight, reps, rpe, isCompleted: true });

const review = buildSessionReview(
  [
    { name: "Incline DB press", sets: [doneSet(26, 10, "7"), doneSet(28, 10, "8"), doneSet(28, 8)] },
    { name: "Cable fly", sets: [doneSet(15, 12, "9")] },
  ],
  [
    { name: "incline db press", targetSets: 3, targetReps: "8-10" },
    { name: "Overhead press", targetSets: 4, targetReps: "6" },
  ]
);

// Matching is case- and whitespace-insensitive: a coach typing "incline db
// press" and a trainee picking "Incline DB press" are the same exercise.
assert.equal(review.rows[0].plannedSets, 3);
assert.equal(review.rows[0].plannedReps, "8-10");
assert.equal(review.rows[0].completedSets, 3);
assert.equal(review.rows[0].topWeight, 28);

// AVERAGE RPE COUNTS ONLY RATED SETS, and says how many were rated so the
// figure can be read in context. Two of three rated: (7+8)/2 = 7.5.
assert.equal(review.rows[0].averageRpe, 7.5);
assert.equal(review.rows[0].ratedSets, 2);

// An exercise nobody planned is named, not faulted — often it is a good sign.
assert.deepEqual(review.unplanned, ["Cable fly"]);
assert.equal(review.rows[1].plannedSets, null, "no plan means null, never 0");
assert.equal(review.rows[1].plannedReps, null);

// A planned exercise with no log is NAMED. "One exercise missed" tells a coach
// nothing; "Overhead press" tells them what to ask about.
assert.deepEqual(review.notDone, ["Overhead press"]);

// Session totals.
assert.equal(review.totalCompletedSets, 4);
assert.equal(review.totalPlannedSets, 7, "3 + 4 asked");
assert.equal(review.averageRpe, 8, "(7+8+9)/3 across the whole session");
assert.equal(review.ratedSets, 3);

// ---- ABSENCE IS NOT ZERO --------------------------------------------------
const unrated = buildSessionReview(
  [{ name: "Squat", sets: [doneSet(100, 5), doneSet(100, 5)] }],
  [{ name: "Squat", targetSets: 2, targetReps: "5" }]
);
assert.equal(unrated.rows[0].averageRpe, null, "an unrated session is null, never 0");
assert.equal(unrated.rows[0].ratedSets, 0);
assert.equal(unrated.averageRpe, null);

// Nothing planned at all: totals stay null rather than becoming "18 of 0".
const noPlan = buildSessionReview([{ name: "Row", sets: [doneSet(60, 10, "6")] }]);
assert.equal(noPlan.totalPlannedSets, null);
assert.deepEqual(noPlan.notDone, []);
assert.deepEqual(noPlan.unplanned, ["Row"]);

// ---- ONLY COMPLETED SETS COUNT -------------------------------------------
// A row typed into and never ticked is not work performed. Counting it would
// overstate the session to the one person using this to plan the next one.
const partial = buildSessionReview(
  [{
    name: "Bench",
    sets: [
      doneSet(80, 5, "8"),
      { type: "weighted", weight: 80, reps: 5, rpe: "10", isCompleted: false },
    ],
  }],
  [{ name: "Bench", targetSets: 2, targetReps: "5" }]
);
assert.equal(partial.rows[0].completedSets, 1);
assert.equal(partial.rows[0].averageRpe, 8, "the abandoned set's RPE must not count");
assert.equal(partial.totalCompletedSets, 1);

// ---- HOSTILE INPUT --------------------------------------------------------
const hostile = buildSessionReview(
  [{
    name: "Deadlift",
    sets: [
      { type: "weighted", weight: 140, reps: 3, rpe: "11", isCompleted: true },   // off-scale
      { type: "weighted", weight: 140, reps: 3, rpe: "abc", isCompleted: true },  // junk
      { type: "weighted", weight: 140, reps: 3, rpe: "9", isCompleted: true },
    ],
  }],
  []
);
assert.equal(hostile.rows[0].averageRpe, 9, "off-scale and junk ratings are ignored, not coerced");
assert.equal(hostile.rows[0].ratedSets, 1);
assert.equal(Number.isFinite(hostile.rows[0].averageRpe), true);

// Bodyweight and timed work have no top weight — null, not 0.
const bodyweight = buildSessionReview(
  [{ name: "Pull-up", sets: [{ type: "bodyweight", reps: 8, isCompleted: true }] }],
  []
);
assert.equal(bodyweight.rows[0].topWeight, null);

// Empty and malformed input never throws.
assert.deepEqual(buildSessionReview([], []).rows, []);
assert.deepEqual(buildSessionReview([]).notDone, []);
assert.equal(buildSessionReview([{ name: "X", sets: [] }], []).rows[0].completedSets, 0);

// ===========================================================================
// MULTI-WEEK PROGRAMS
// ===========================================================================

// ---- Level is a label, never a generator ---------------------------------
assert.deepEqual(PROGRAM_LEVELS.map((l) => l.value), ["BEGINNER", "INTERMEDIATE", "ADVANCED"]);
assert.deepEqual(PROGRAM_LEVELS.map((l) => programLevelLabel(l.value)), ["Beginner", "Intermediate", "Advanced"]);
// `EXPERT` sat in the type while the picker offered three options — a value no
// coach could choose and no screen could render. It is gone, not exposed.
assert.equal(PROGRAM_LEVELS.some((l) => l.value === "EXPERT"), false);
assert.equal(programLevelLabel("BEGINNER"), "Beginner");
assert.equal(programLevelLabel("EXPERT"), "Level not set", "a legacy EXPERT reads honestly, not as a rung");
assert.equal(programLevelLabel(undefined), "Level not set");
assert.equal(programLevelLabel(null), "Level not set");

// ---- startDateKey + dayOffset, across every boundary ----------------------
assert.equal(sessionDateKey("2026-08-16", 0), "2026-08-16");
assert.equal(sessionDateKey("2026-08-16", 2), "2026-08-18");
assert.equal(sessionDateKey("2026-08-16", 4), "2026-08-20");
// Month, year and leap boundaries.
assert.equal(sessionDateKey("2026-08-30", 2), "2026-09-01");
assert.equal(sessionDateKey("2026-12-30", 3), "2027-01-02");
assert.equal(sessionDateKey("2028-02-27", 2), "2028-02-29", "leap day is reachable");
assert.equal(sessionDateKey("2028-02-28", 2), "2028-03-01");
assert.equal(sessionDateKey("2027-02-27", 2), "2027-03-01", "non-leap year skips the 29th");
// Unplaceable input yields null rather than an invented date.
assert.equal(sessionDateKey(null, 0), null);
assert.equal(sessionDateKey("", 3), null);
assert.equal(sessionDateKey("2026-02-30", 1), null);
assert.equal(sessionDateKey("2026-08-16", null), null);
assert.equal(sessionDateKey("2026-08-16", -1), null, "a negative offset is not a day");
assert.equal(sessionDateKey("2026-08-16", 1.5), null);

// CLIENT TIMEZONE INDEPENDENCE: the reader's device must not shift the weekday.
const programTz = process.env.TZ;
try {
  const results = [];
  for (const zone of ["Africa/Tunis", "Pacific/Auckland", "America/Los_Angeles", "UTC"]) {
    process.env.TZ = zone;
    results.push([
      sessionDateKey("2026-08-16", 2),
      formatClientProgramDate("2026-08-18"),
    ]);
  }
  results.forEach((r) => assert.deepEqual(r, ["2026-08-18", "Tue, 18 Aug"]));
} finally {
  if (programTz === undefined) delete process.env.TZ; else process.env.TZ = programTz;
}

// ---- Offsets stay inside the program -------------------------------------
assert.equal(isOffsetInProgram(0, 4), true);
assert.equal(isOffsetInProgram(27, 4), true, "last day of a 4-week program");
assert.equal(isOffsetInProgram(28, 4), false, "one past the end");
assert.equal(isOffsetInProgram(-1, 4), false);
assert.equal(isOffsetInProgram(1.5, 4), false);

// ---- Scaffold -------------------------------------------------------------
const scaffold = generateScaffold(3, 3);
assert.equal(MAX_PROGRAM_WEEKS, 12, "V0 programs are capped at twelve weeks");
assert.equal(scaffold.length, 3);
assert.equal(scaffold[0].sessions.length, 3);
assert.deepEqual(scaffold[0].sessions.map((s) => s.dayOffset), [0, 2, 4]);
assert.deepEqual(scaffold[1].sessions.map((s) => s.dayOffset), [7, 9, 11]);
// EVERY id is unique across the whole program. The old scaffold rebuilt ids
// from position (`w1-s1`), so duplicating a week produced two sessions with the
// same identity — and completion, which matches on session id, credited both.
const scaffoldIds = scaffold.flatMap((w) => [w.id, ...w.sessions.map((s) => s.id)]);
assert.equal(new Set(scaffoldIds).size, scaffoldIds.length, "ids must be unique");
// Every generated offset is inside the program.
scaffold.flatMap((w) => w.sessions).forEach((s) => {
  assert.equal(isOffsetInProgram(s.dayOffset, 3), true);
});
// Out-of-range requests produce nothing rather than a broken program.
assert.deepEqual(generateScaffold(0, 3), []);
assert.deepEqual(generateScaffold(13, 3), []);
assert.deepEqual(generateScaffold(4, 0), []);
assert.deepEqual(generateScaffold(4, 8), []);

// ---- Week duplication -----------------------------------------------------
const sourceWeek = { id: "w1", weekNumber: 1, title: "Week 1", sessions: scaffold[0].sessions };
const copied = duplicateWeek(sourceWeek, 3);
assert.equal(copied.weekNumber, 3);
assert.deepEqual(copied.sessions.map((s) => s.dayOffset), [14, 16, 18], "offsets shift by whole weeks");
// Fresh ids, or two sessions share an identity and completion cannot tell them apart.
copied.sessions.forEach((session, i) => {
  assert.notEqual(session.id, sourceWeek.sessions[i].id);
});
assert.notEqual(copied.id, sourceWeek.id);
assert.equal(new Set(copied.sessions.map((s) => s.id)).size, copied.sessions.length);

// ---- Adding a session picks a free day -----------------------------------
assert.equal(firstFreeOffset([0, 2, 4], 1), 1);
assert.equal(firstFreeOffset([0, 1, 2, 3, 4, 5, 6], 1), null, "a full week offers nothing");
assert.equal(firstFreeOffset([], 2), 0);
assert.equal(firstFreeOffset([0, 1], 1), 2);

// ---- Set validation, per type --------------------------------------------
assert.equal(validateSuggestedSet({ type: "WEIGHT_REPS", targetReps: 8, targetWeight: 60 }), null);
assert.match(validateSuggestedSet({ type: "WEIGHT_REPS", targetReps: 8 }), /target weight/);
assert.match(validateSuggestedSet({ type: "WEIGHT_REPS", targetWeight: 60 }), /target reps/);
assert.equal(validateSuggestedSet({ type: "TIME", targetDurationSec: 45 }), null);
assert.match(validateSuggestedSet({ type: "TIME" }), /duration/);
assert.equal(validateSuggestedSet({ type: "BODYWEIGHT", targetReps: 12 }), null);
assert.equal(validateSuggestedSet({ type: "REPS_ONLY", targetReps: 12 }), null);
assert.match(validateSuggestedSet({ type: "NONSENSE", targetReps: 5 }), /unknown set type/);
// No NaN, zero or negative values pass.
[0, -5, Number.NaN, Number.POSITIVE_INFINITY].forEach((bad) => {
  assert.notEqual(validateSuggestedSet({ type: "WEIGHT_REPS", targetReps: bad, targetWeight: 60 }), null, `reps ${bad}`);
  assert.notEqual(validateSuggestedSet({ type: "TIME", targetDurationSec: bad }), null, `duration ${bad}`);
});

// ---- Whole-program validation --------------------------------------------
const goodSet = { type: "WEIGHT_REPS", targetReps: 8, targetWeight: 60 };
const goodExercise = { name: "Bench press", suggestedSets: [goodSet] };
const validProgram = {
  title: "Hypertrophy block",
  startDateKey: "2026-08-16",
  durationWeeks: 2,
  weeks: [
    { weekNumber: 1, sessions: [{ title: "Push", sessionNumber: 1, dayOffset: 0, estimatedMinutes: 60, exercises: [goodExercise] }] },
    { weekNumber: 2, sessions: [{ title: "Pull", sessionNumber: 1, dayOffset: 7, estimatedMinutes: 60, exercises: [goodExercise] }] },
  ],
};
assert.deepEqual(validateProgram(validProgram), []);

// Missing name, missing/invalid start date, bad duration.
assert.equal(validateProgram({ ...validProgram, title: "  " }).some((i) => /name/.test(i.message)), true);
assert.equal(validateProgram({ ...validProgram, startDateKey: null }).some((i) => /start date/.test(i.message)), true);
assert.equal(validateProgram({ ...validProgram, startDateKey: "2026-02-30" }).some((i) => /start date/.test(i.message)), true);
assert.equal(validateProgram({ ...validProgram, durationWeeks: 0 }).some((i) => /1.*12/.test(i.message)), true);
assert.equal(validateProgram({ ...validProgram, durationWeeks: 13 }).some((i) => /1.*12/.test(i.message)), true);
assert.equal(validateProgram({ ...validProgram, weeks: [] }).some((i) => /at least one week/.test(i.message)), true);

// TWO SESSIONS ON ONE DAY, across different weeks — the collision a per-week
// check would miss entirely.
const collision = validateProgram({
  ...validProgram,
  weeks: [
    { weekNumber: 1, sessions: [{ title: "Push", sessionNumber: 1, dayOffset: 3, exercises: [goodExercise] }] },
    { weekNumber: 2, sessions: [{ title: "Pull", sessionNumber: 1, dayOffset: 3, exercises: [goodExercise] }] },
  ],
});
assert.equal(collision.length, 1);
assert.match(collision[0].message, /One session per day/);
assert.match(collision[0].where, /Week 2 · Pull/, "the message names the exact session");

// An offset outside the program.
const outOfRange = validateProgram({
  ...validProgram,
  durationWeeks: 1,
  weeks: [{ weekNumber: 1, sessions: [{ title: "Push", sessionNumber: 1, dayOffset: 9, exercises: [goodExercise] }] }],
});
// The internal offset is not quoted back — the coach picked a date, not a day number.
assert.match(outOfRange[0].message, /This date falls outside the 1-week program\./);
assert.equal(/Day \d/.test(outOfRange[0].message), false, "raw offset leaked into copy");

// Empty session, empty exercise, invalid set — each names its location.
const emptySession = validateProgram({
  ...validProgram,
  weeks: [{ weekNumber: 1, sessions: [{ title: "Push", sessionNumber: 1, dayOffset: 0, exercises: [] }] }],
});
assert.match(emptySession[0].where, /Week 1 · Push/);
assert.match(emptySession[0].message, /at least one exercise/);

const emptyExercise = validateProgram({
  ...validProgram,
  weeks: [{ weekNumber: 1, sessions: [{ title: "Push", sessionNumber: 1, dayOffset: 0, exercises: [{ name: "Bench press", suggestedSets: [] }] }] }],
});
assert.match(emptyExercise[0].where, /Bench press/);
assert.match(emptyExercise[0].message, /at least one set/);

const badSet = validateProgram({
  ...validProgram,
  weeks: [{ weekNumber: 1, sessions: [{ title: "Push", sessionNumber: 1, dayOffset: 0, exercises: [{ name: "Bench press", suggestedSets: [{ type: "WEIGHT_REPS", targetReps: 8 }] }] }] }],
});
assert.match(badSet[0].where, /Bench press · Set 1/);

// EVERY issue is returned, not just the first — a coach fixing a twelve-week
// program one save at a time will stop using the feature.
const manyIssues = validateProgram({
  title: "", startDateKey: null, durationWeeks: 2,
  weeks: [{ weekNumber: 1, sessions: [{ title: "Push", sessionNumber: 1, dayOffset: 0, exercises: [] }] }],
});
assert.ok(manyIssues.length >= 3);

// ---- Which program is active when several overlap -------------------------
const progA = { id: "a", startDateKey: "2026-08-01", durationWeeks: 4, status: "published", assignedAtMillis: 1000 };
const progB = { id: "b", startDateKey: "2026-08-10", durationWeeks: 4, status: "published", assignedAtMillis: 5000 };
assert.equal(selectActiveProgram([progA, progB], "2026-08-12").id, "b", "newest assigned wins");
assert.equal(selectActiveProgram([progA, progB], "2026-08-05").id, "a", "only A covers this date");
assert.equal(selectActiveProgram([progA, progB], "2026-07-31"), null, "before both");
assert.equal(selectActiveProgram([progA, progB], "2026-09-20"), null, "after both");
// Order of the input array must not change the answer.
assert.equal(selectActiveProgram([progB, progA], "2026-08-12").id, "b");
// Drafts never win. Unscheduled legacy programs never win.
assert.equal(selectActiveProgram([{ ...progB, status: "draft" }, progA], "2026-08-12").id, "a");
assert.equal(selectActiveProgram([{ id: "legacy", durationWeeks: 4 }], "2026-08-12"), null);
assert.equal(selectActiveProgram([], "2026-08-12"), null);
// Ties break totally, so two devices agree.
const progTieA = { id: "aaa", startDateKey: "2026-08-01", durationWeeks: 4, assignedAtMillis: 100 };
const progTieZ = { id: "zzz", startDateKey: "2026-08-01", durationWeeks: 4, assignedAtMillis: 100 };
assert.equal(selectActiveProgram([progTieA, progTieZ], "2026-08-02").id, "zzz");
assert.equal(selectActiveProgram([progTieZ, progTieA], "2026-08-02").id, "zzz");

// ---- Program management lifecycle ---------------------------------------
assert.equal(programEndDateKey("2026-08-01", 4), "2026-08-28");
assert.equal(programEndDateKey("2026-02-30", 4), null);
assert.equal(programEndDateKey("2026-08-01", 0), null);

const managedPrograms = classifyProgramsForDate([
  progA,
  progB,
  { id: "future", startDateKey: "2026-09-01", durationWeeks: 2, status: "published" },
  { id: "past", startDateKey: "2026-06-01", durationWeeks: 2, status: "published" },
  { id: "legacy", durationWeeks: 2, status: "published" },
  { id: "hidden", startDateKey: "2026-08-01", durationWeeks: 2, status: "draft" },
], "2026-08-12");
const lifecycleById = Object.fromEntries(managedPrograms.map((program) => [program.id, program.lifecycle]));
assert.equal(lifecycleById.b, "active");
assert.equal(lifecycleById.a, "superseded");
assert.equal(lifecycleById.future, "upcoming");
assert.equal(lifecycleById.past, "completed");
assert.equal(lifecycleById.legacy, "unscheduled");
assert.equal(lifecycleById.hidden, undefined, "draft programs stay out of client management states");
assert.deepEqual(classifyProgramsForDate([progA], "not-a-date"), []);

// ---- Versioned program-builder draft ------------------------------------
const builderDraft = {
  version: PROGRAM_BUILDER_DRAFT_VERSION,
  coachId: "coach-1",
  traineeId: "client-1",
  title: "Hypertrophy block",
  description: "Upper/lower progression",
  level: "INTERMEDIATE",
  startDateKey: "2026-08-17",
  durationWeeks: 2,
  sessionsPerWeek: 1,
  weeks: [{
    id: "week-1",
    weekNumber: 1,
    title: "Week 1",
    sessions: [{
      id: "session-1",
      sessionNumber: 1,
      dayOffset: 0,
      title: "Lower",
      estimatedMinutes: 55,
      exercises: [{ name: "Back squat", suggestedSets: [goodSet] }],
      isCompleted: false,
    }],
  }],
  updatedAtMillis: 1000,
};
assert.equal(programBuilderDraftKey("coach-1", "client-1"), "programBuilderDraft:v1:coach-1:client-1");
assert.deepEqual(
  parseProgramBuilderDraft(JSON.stringify(builderDraft), "coach-1", "client-1"),
  builderDraft,
);
assert.equal(parseProgramBuilderDraft(JSON.stringify(builderDraft), "another-coach", "client-1"), null);
assert.equal(parseProgramBuilderDraft(JSON.stringify({ ...builderDraft, version: 2 }), "coach-1", "client-1"), null);
assert.equal(parseProgramBuilderDraft(JSON.stringify({ ...builderDraft, level: "EXPERT" }), "coach-1", "client-1"), null);
assert.equal(parseProgramBuilderDraft(JSON.stringify({ ...builderDraft, description: undefined }), "coach-1", "client-1"), null);
assert.equal(parseProgramBuilderDraft(JSON.stringify({ ...builderDraft, durationWeeks: 13 }), "coach-1", "client-1"), null);
assert.equal(parseProgramBuilderDraft("{broken", "coach-1", "client-1"), null);

// ---- Client-calendar session date input ---------------------------------
assert.deepEqual(resolveSessionProgramDate("2026-08-17", 9), {
  dateKey: "2026-08-26",
  label: "Wed, 26 Aug",
});
assert.equal(resolveSessionProgramDate("2026-02-30", 0), null);
assert.equal(formatClientProgramDate("2028-02-29"), "Tue, 29 Feb");
assert.equal(formatClientProgramDate("2026-13-01"), null);
assert.deepEqual(programWeekDateRange("2026-12-28", 1, 2), {
  firstDateKey: "2026-12-28",
  lastDateKey: "2027-01-03",
});
assert.deepEqual(programWeekDateRange("2026-12-28", 2, 2), {
  firstDateKey: "2027-01-04",
  lastDateKey: "2027-01-10",
});
assert.equal(programWeekDateRange("2026-12-28", 3, 2), null);

const parseProgramDate = (selectedDateKey, over = {}) => parseSessionProgramDate({
  startDateKey: "2026-08-17",
  selectedDateKey,
  weekNumber: 1,
  durationWeeks: 2,
  occupiedOffsets: [],
  ...over,
});
assert.deepEqual(parseProgramDate("2026-08-17"), { ok: true, dayOffset: 0 });
assert.deepEqual(parseProgramDate("2026-08-23"), { ok: true, dayOffset: 6 });
assert.deepEqual(parseProgramDate(""), { ok: true, dayOffset: null });
assert.equal(parseProgramDate("2026-08-24").ok, false, "week 2 cannot be placed inside week 1");
assert.equal(parseProgramDate("2026-08-16").ok, false, "a date before the program is rejected");
assert.equal(parseProgramDate("2026-08-31").ok, false, "a date after the program is rejected");
assert.equal(parseProgramDate("2026-02-30").ok, false, "impossible calendar dates are rejected");
assert.equal(parseProgramDate("2026-08-19", { occupiedOffsets: [2] }).ok, false, "duplicate dates are rejected");
assert.deepEqual(
  parseProgramDate("2026-08-24", { weekNumber: 2 }),
  { ok: true, dayOffset: 7 },
);
assert.equal(
  parseProgramDate("2026-08-17", { startDateKey: "" }).ok,
  false,
  "a missing start date cannot borrow the device calendar",
);

// ---- Session -> prefilled workout ----------------------------------------
const prescribed = {
  id: "sess-1",
  title: "Upper Push A",
  exercises: [
    {
      name: "Incline DB press",
      instructions: "Neutral grip if the shoulder complains.",
      restTimeSec: 90,
      suggestedSets: [
        { type: "WEIGHT_REPS", targetReps: 10, targetWeight: 26 },
        { type: "WEIGHT_REPS", targetReps: 8, targetWeight: 28 },
      ],
    },
    { name: "Plank", suggestedSets: [{ type: "TIME", targetDurationSec: 45 }] },
  ],
};
const prefilled = prefillWorkoutFromSession(prescribed, "prog-1", "2026-08-18");
assert.equal(prefilled.name, "Upper Push A");
assert.equal(prefilled.exercises.length, 2);

// INSTRUCTIONS AND REST SURVIVE. Both were silently dropped, so a coach writing
// "neutral grip if the shoulder complains" watched it never reach the client.
assert.equal(prefilled.exercises[0].instructions, "Neutral grip if the shoulder complains.");
assert.equal(prefilled.exercises[0].restTimeSec, 90);

// THE SESSION OPENS LOADED, AND THE ASK IS STILL SEPARATE.
// The client's fields are seeded with the coach's numbers so they lift instead
// of typing — but `target*` is kept beside them, because once the client edits
// a value the ask is the only remaining record of what was planned.
assert.equal(prefilled.exercises[0].sets[0].targetReps, 10);
assert.equal(prefilled.exercises[0].sets[0].targetWeight, 26);
assert.equal(prefilled.exercises[0].sets[0].reps, 10, "opens loaded with the ask");
assert.equal(prefilled.exercises[0].sets[0].weight, 26);
// Seeded, never completed. Nothing is recorded until the client ticks the set.
assert.equal(prefilled.exercises[0].sets[0].isCompleted, false);
assert.equal(prefilled.exercises[1].type, "TIME", "type follows the first prescribed set");
assert.equal(prefilled.exercises[1].sets[0].targetDurationSec, 45);

// Source metadata rides along, so completion can be proven later.
assert.deepEqual(prefilled.source, {
  sourceType: "program",
  sourceProgramId: "prog-1",
  sourceProgramSessionId: "sess-1",
  sourceScheduledDateKey: "2026-08-18",
});

// An exercise with no prescribed sets still gets one row to log into.
const sparse = prefillWorkoutFromSession(
  { id: "s", title: "T", exercises: [{ name: "Row", suggestedSets: [] }] }, "p", "2026-08-18"
);
assert.equal(sparse.exercises[0].sets.length, 1);
assert.equal(sparse.exercises[0].sets[0].type, "WEIGHT_REPS");
// Zero and negative targets are not carried as targets.
const zeroTargets = prefillWorkoutFromSession(
  { id: "s", title: "T", exercises: [{ name: "Row", restTimeSec: 0, suggestedSets: [{ type: "WEIGHT_REPS", targetReps: 0, targetWeight: -5 }] }] },
  "p", "2026-08-18"
);
assert.equal(zeroTargets.exercises[0].sets[0].targetReps, undefined);
assert.equal(zeroTargets.exercises[0].sets[0].targetWeight, undefined);
assert.equal(zeroTargets.exercises[0].restTimeSec, undefined);

// A session with no exercises is never offered as ready.
assert.equal(sessionIsReady({ exercises: [{ name: "x" }] }), true);
assert.equal(sessionIsReady({ exercises: [] }), false);
assert.equal(sessionIsReady(null), false);
assert.equal(sessionIsReady(undefined), false);

// ---- Completion, and what must NOT complete ------------------------------
const programLog = {
  id: "log-1", sourceType: "program", sourceProgramId: "prog-1",
  sourceProgramSessionId: "sess-1", sourceScheduledDateKey: "2026-08-18",
};
assert.equal(isSessionCompleted([programLog], "prog-1", "sess-1", "2026-08-18"), true);

// AN UNRELATED WORKOUT ON THE SAME DAY MUST NOT COMPLETE THE SESSION. A client
// doing their own cardio has not done the prescribed pushing session, and
// crediting it would lie in the one place a coach plans from.
assert.equal(isSessionCompleted([{ id: "log-2" }], "prog-1", "sess-1", "2026-08-18"), false);
assert.equal(isSessionCompleted([{ id: "log-3", sourceType: "daily" }], "prog-1", "sess-1", "2026-08-18"), false);
// Every part of the identity must match.
assert.equal(isSessionCompleted([{ ...programLog, sourceProgramId: "other" }], "prog-1", "sess-1", "2026-08-18"), false);
assert.equal(isSessionCompleted([{ ...programLog, sourceProgramSessionId: "other" }], "prog-1", "sess-1", "2026-08-18"), false);
assert.equal(isSessionCompleted([{ ...programLog, sourceScheduledDateKey: "2026-08-19" }], "prog-1", "sess-1", "2026-08-18"), false,
  "the same session logged on a different date is not that day's completion");
// Missing identity never matches.
assert.equal(isSessionCompleted([programLog], "", "sess-1", "2026-08-18"), false);
assert.equal(isSessionCompleted([], "prog-1", "sess-1", "2026-08-18"), false);

// Repeated submissions: history is kept, but exactly one log is canonical.
const duplicates = [
  { ...programLog, id: "log-b" },
  { ...programLog, id: "log-a" },
];
assert.equal(findSessionCompletions(duplicates, "prog-1", "sess-1", "2026-08-18").length, 2);
assert.equal(canonicalCompletion(duplicates, "prog-1", "sess-1", "2026-08-18").id, "log-a");
assert.equal(canonicalCompletion([...duplicates].reverse(), "prog-1", "sess-1", "2026-08-18").id, "log-a",
  "the canonical log must not depend on query order");
assert.equal(canonicalCompletion([], "prog-1", "sess-1", "2026-08-18"), null);

// ---- Coach readback resolves the plan from the log source ----------------
const reviewPrograms = [{
  id: "prog-1",
  weeks: [{
    sessions: [
      {
        id: "sess-1",
        title: "Upper Push A",
        exercises: [{
          name: "Bench Press",
          restTimeSec: 90,
          suggestedSets: [
            { targetReps: 8 },
            { targetReps: 8 },
            { targetReps: 6 },
          ],
        }],
      },
      {
        id: "sess-2",
        title: "Lower B",
        exercises: [{ name: "Squat", suggestedSets: [{ targetReps: 5 }] }],
      },
    ],
  }],
}, {
  id: "prog-2",
  weeks: [{ sessions: [{
    id: "sess-x",
    title: "Conditioning",
    exercises: [{ name: "Bike", suggestedSets: [{}, {}] }],
  }] }],
}];

const exactReviewPlan = resolveWorkoutReviewPlan(
  programLog,
  reviewPrograms,
  "2026-08-18",
  { programId: "prog-1", sessionId: "sess-1" },
);
assert.equal(exactReviewPlan.sourceStatus, "exact");
assert.deepEqual([exactReviewPlan.source, exactReviewPlan.sourceTitle], ["prescribed", "Upper Push A"]);
assert.equal(exactReviewPlan.plannedExercises[0].targetSets, 3,
  "program suggested sets become the review's planned set count");
// The ask now carries its unit, so "8 / 8 / 6" cannot be misread as kilos.
assert.equal(exactReviewPlan.plannedExercises[0].targetReps, "8 / 8 / 6 reps");
assert.equal(exactReviewPlan.plannedExercises[0].restTime, "90s");

const otherProgramReview = resolveWorkoutReviewPlan(
  {
    ...programLog,
    sourceProgramId: "prog-2",
    sourceProgramSessionId: "sess-x",
  },
  reviewPrograms,
  "2026-08-18",
  { programId: "prog-1", sessionId: "sess-1" },
);
assert.equal(otherProgramReview.sourceStatus, "exact");
assert.deepEqual([otherProgramReview.source, otherProgramReview.sourceTitle], ["program", "Conditioning"]);
assert.equal(otherProgramReview.plannedExercises[0].name, "Bike",
  "another program is compared to its own session, not today's selected plan");

const manualReview = resolveWorkoutReviewPlan(
  { id: "manual" },
  reviewPrograms,
  "2026-08-18",
  { programId: "prog-1", sessionId: "sess-1" },
);
assert.equal(manualReview.sourceStatus, "unlinked");
assert.deepEqual([manualReview.source, manualReview.sourceTitle], ["logged", null]);
assert.deepEqual(manualReview.plannedExercises, [],
  "manual work is actual-only and cannot inherit a program's missed exercises");

// A workout prescribed for a day is compared with that prescription.
const dailyPrescriptions = [{
  id: "rx-1",
  title: "Leg day A",
  exercises: [{ name: "Squat", type: "WEIGHT_REPS", restTime: "90s",
    suggestedSets: [{ type: "WEIGHT_REPS", targetReps: 8, targetWeight: 42.5 }, { type: "WEIGHT_REPS", targetReps: 8, targetWeight: 42.5 }] }],
}];
const dailyReview = resolveWorkoutReviewPlan({ sourcePrescriptionId: "rx-1" }, [], "2026-08-18", null, dailyPrescriptions);
assert.equal(dailyReview.sourceStatus, "exact");
assert.deepEqual([dailyReview.source, dailyReview.sourceTitle], ["prescribed", "Leg day A"]);
assert.equal(dailyReview.plannedExercises[0].targetSets, 2);
assert.equal(dailyReview.plannedExercises[0].restTime, "90s");
assert.equal(
  resolveWorkoutReviewPlan({ sourcePrescriptionId: "gone" }, [], "2026-08-18", null, dailyPrescriptions).sourceStatus,
  "unavailable",
);

for (const unavailableSource of [
  { ...programLog, sourceProgramId: "missing" },
  { ...programLog, sourceProgramSessionId: "missing" },
  { ...programLog, sourceScheduledDateKey: "2026-08-19" },
]) {
  const unavailableReview = resolveWorkoutReviewPlan(
    unavailableSource,
    reviewPrograms,
    "2026-08-18",
    { programId: "prog-1", sessionId: "sess-1" },
  );
  assert.equal(unavailableReview.sourceStatus, "unavailable");
  assert.deepEqual([unavailableReview.source, unavailableReview.sourceTitle], ["unavailable", null]);
  assert.deepEqual(unavailableReview.plannedExercises, [],
    "an unresolved source must never borrow another session's plan");
}

// ---------------------------------------------------------------------------
// WORKOUT DRAFT MIGRATION — program identity survives a resume
//
// A client who started a program session, backgrounded the app and resumed came
// back to a workout that had forgotten which session it was, so the log it
// produced could never be matched to the prescription.
// ---------------------------------------------------------------------------

const draftSource = {
  sourceType: "program",
  sourceProgramId: "prog-1",
  sourceProgramSessionId: "sess-1",
  sourceScheduledDateKey: "2026-08-18",
};
const v1Draft = {
  version: 1, userId: "u1", workoutName: "Upper Push A", activePrescriptionId: null,
  exercises: [], startedAt: "2026-08-18T08:00:00.000Z", updatedAt: "2026-08-18T08:10:00.000Z",
};

// LEGACY v1 DRAFTS REMAIN READABLE, with a null source — the honest answer,
// since they never recorded one. Discarding them would lose a client's
// half-finished workout to a schema change they never saw.
const migratedV1 = migrateWorkoutDraft(v1Draft, "u1");
assert.equal(migratedV1.version, ACTIVE_WORKOUT_DRAFT_VERSION);
assert.equal(migratedV1.programSource, null);
assert.equal(migratedV1.workoutName, "Upper Push A", "the rest of the draft survives");

// A v2 draft round-trips its source intact — save then resume.
const v2Draft = { ...v1Draft, version: 2, programSource: draftSource };
const resumed = migrateWorkoutDraft(JSON.parse(JSON.stringify(v2Draft)), "u1");
assert.deepEqual(resumed.programSource, draftSource, "program source survives save/resume");

// A draft explicitly carrying null stays null — that is how a manual workout
// records "not a program session".
assert.equal(migrateWorkoutDraft({ ...v2Draft, programSource: null }, "u1").programSource, null);

// A HALF-POPULATED SOURCE IS NOT TRUSTED. A partial link points at nothing, and
// treating it as real would complete a session that was never performed.
[
  { sourceType: "program" },
  { ...draftSource, sourceProgramId: "" },
  { ...draftSource, sourceProgramSessionId: undefined },
  { ...draftSource, sourceScheduledDateKey: "" },
  { ...draftSource, sourceType: "daily" },
  "not-an-object",
  42,
].forEach((bad) => {
  assert.equal(
    migrateWorkoutDraft({ ...v2Draft, programSource: bad }, "u1").programSource,
    null,
    `malformed source ${JSON.stringify(bad)} must not be trusted`
  );
});

// Another user's draft, a malformed one, or a version from the future is
// rejected outright rather than partially loaded.
assert.equal(migrateWorkoutDraft(v2Draft, "someone-else"), null);
assert.equal(migrateWorkoutDraft({ ...v2Draft, exercises: "nope" }, "u1"), null);
assert.equal(migrateWorkoutDraft({ ...v2Draft, version: 99 }, "u1"), null);
assert.equal(migrateWorkoutDraft({ ...v2Draft, version: undefined }, "u1"), null);
assert.equal(migrateWorkoutDraft(null, "u1"), null);
assert.equal(migrateWorkoutDraft(undefined, "u1"), null);

// ONE PROGRAM SESSION MUST NOT CONTAMINATE THE NEXT WORKOUT.
//
// The state machine the hook implements: a fresh workout, a prescription, a
// discard and a successful submit all set the source back to null. Modelled
// here as the transition the draft records, so the contract is pinned even
// though the effects live in React.
const afterProgramSession = migrateWorkoutDraft({ ...v2Draft, programSource: draftSource }, "u1");
assert.deepEqual(afterProgramSession.programSource, draftSource);
const afterSwitchingAway = migrateWorkoutDraft({ ...v2Draft, programSource: null }, "u1");
assert.equal(afterSwitchingAway.programSource, null,
  "switching to a prescribed or manual workout clears the stale source");
// And a cleared source can never complete the session it used to point at.
assert.equal(
  isSessionCompleted(
    [{ id: "log-x", ...(afterSwitchingAway.programSource ?? {}) }],
    "prog-1", "sess-1", "2026-08-18"
  ),
  false
);

// ---------------------------------------------------------------------------
// THE FIRESTORE DATE PATTERN, CHECKED AGAINST THE CLIENT VALIDATOR
//
// Six rules validated client-local date keys with `^[0-9]{4}-[0-9]{2}-[0-9]{2}$`,
// which accepts `2026-13-01` and `2026-01-99`. The rules suite caught it only
// once it was actually executed. This asserts the replacement pattern here too,
// so the hole cannot reopen without a logic-test failure — the emulator is not
// always available, but this always is.
// ---------------------------------------------------------------------------

const RULES_DATE_PATTERN = /^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;
const rulesFile = fs.readFileSync(path.join(__dirname, "..", "..", "..", "firestore.rules"), "utf8");

// The pattern in the rules file must BE the bounded one, everywhere.
assert.equal(
  rulesFile.includes('value.matches("^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$")'),
  true,
  "firestore.rules must use the bounded date matcher"
);
assert.equal(
  rulesFile.includes('matches("^[0-9]{4}-[0-9]{2}-[0-9]{2}$")'),
  false,
  "no unbounded date matcher may remain in firestore.rules"
);

// The values the old pattern wrongly accepted.
["2026-13-01", "2026-00-01", "2026-01-00", "2026-01-32", "2026-99-99"].forEach((bad) => {
  assert.equal(RULES_DATE_PATTERN.test(bad), false, `${bad} must be rejected by the rules pattern`);
  assert.equal(isValidDateKey(bad), false, `${bad} must also be rejected by the client`);
});

// Real dates pass both.
["2026-01-01", "2026-08-18", "2026-12-31", "2028-02-29"].forEach((good) => {
  assert.equal(RULES_DATE_PATTERN.test(good), true, `${good} must pass the rules pattern`);
  assert.equal(isValidDateKey(good), true, `${good} must pass the client validator`);
});

/*
 * The one gap, stated rather than hidden: rules cannot do calendar arithmetic,
 * so 31 February passes the pattern. The client rejects it — `isValidDateKey`
 * parses and round-trips — and every write goes through the client first.
 */
assert.equal(RULES_DATE_PATTERN.test("2026-02-31"), true, "rules cannot catch this");
assert.equal(isValidDateKey("2026-02-31"), false, "the client does");

// ---------------------------------------------------------------------------
// ONBOARDING UNITS
//
// Height is always stored in centimetres and weight in kilograms. These decide
// only how the number is spelled — converting into storage would lose a little
// precision on every toggle, and a profile that drifts a centimetre per visit
// is worse than one that never offered feet.
// ---------------------------------------------------------------------------

assert.deepEqual(cmToFeetInches(178), { feet: 5, inches: 10 });
assert.deepEqual(cmToFeetInches(152.4), { feet: 5, inches: 0 });
assert.deepEqual(cmToFeetInches(183), { feet: 6, inches: 0 });
// The rounding boundary: 12 inches must roll into a foot, never render as 5'12".
assert.equal(cmToFeetInches(182.9).inches < 12, true);
for (let cm = HEIGHT_RANGE_CM.min; cm <= HEIGHT_RANGE_CM.max; cm += 1) {
  const { inches } = cmToFeetInches(cm);
  assert.equal(inches >= 0 && inches <= 11, true, `${cm}cm gave ${inches} inches`);
}

// Spelled for the reader, with no decimal feet — nobody says "5.83 feet".
assert.equal(formatHeight(178, "metric"), "178");
assert.equal(formatHeight(178, "imperial"), `5'10"`);
assert.equal(formatWeight(76, "metric"), "76");
assert.equal(formatWeight(76, "imperial"), "168");
assert.equal(kgToPounds(100), 220);

// Absent or nonsensical input renders as an em dash, never as 0 — a zero here
// would flow into the calorie calculation this screen feeds.
[0, -5, Number.NaN, Number.POSITIVE_INFINITY].forEach((bad) => {
  assert.equal(formatHeight(bad, "metric"), "—", `height ${bad}`);
  assert.equal(formatWeight(bad, "metric"), "—", `weight ${bad}`);
  assert.deepEqual(cmToFeetInches(bad), { feet: 0, inches: 0 });
});

// Bounded. A slider reaching 0 or 400cm produces a calorie budget that is
// arithmetically valid and physically nonsense.
assert.equal(clampHeightCm(50), HEIGHT_RANGE_CM.min);
assert.equal(clampHeightCm(400), HEIGHT_RANGE_CM.max);
assert.equal(clampHeightCm(178.4), 178, "stored as a whole centimetre");
assert.equal(clampWeightKg(0), WEIGHT_RANGE_KG.min);
assert.equal(clampWeightKg(999), WEIGHT_RANGE_KG.max);

// The figure is a proportion, kept in a narrow band so the shortest person is
// not drawn as a third of the frame.
assert.equal(figureScaleForHeight(HEIGHT_RANGE_CM.min), 0.82);
assert.equal(Math.round(figureScaleForHeight(HEIGHT_RANGE_CM.max) * 100) / 100, 1);
assert.equal(figureScaleForHeight(50), 0.82, "out-of-range input is clamped, not extrapolated");
assert.equal(figureWidthForWeight(WEIGHT_RANGE_KG.min), 0.9);
assert.equal(Math.round(figureWidthForWeight(WEIGHT_RANGE_KG.max) * 100) / 100, 1.1);
// Monotonic: taller always draws taller, never smaller.
for (let cm = HEIGHT_RANGE_CM.min; cm < HEIGHT_RANGE_CM.max; cm += 7) {
  assert.equal(figureScaleForHeight(cm + 1) >= figureScaleForHeight(cm), true);
}

// ---------------------------------------------------------------------------
// Program entry — the coach's read-only program screen
// ---------------------------------------------------------------------------

// Two sessions a week, offsets 0 and 3, over two weeks.
const entryProgram = (over = {}) => ({
  id: "p1",
  title: "Hypertrophy Block A",
  startDateKey: "2026-08-17",
  durationWeeks: 2,
  status: "published",
  assignedAtMillis: 1000,
  weeks: [
    {
      sessions: [
        { id: "s1", title: "Upper", dayOffset: 0, estimatedMinutes: 60, exercises: [1, 2, 3] },
        { id: "s2", title: "Lower", dayOffset: 3, estimatedMinutes: 45, exercises: [1, 2] },
      ],
    },
    {
      sessions: [
        { id: "s3", title: "Upper", dayOffset: 7, estimatedMinutes: 60, exercises: [1] },
        { id: "s4", title: "Lower", dayOffset: 10, exercises: [] },
      ],
    },
  ],
  ...over,
});

const sourceLog = (sessionId, dateKey) => ({
  id: `log-${sessionId}`,
  sourceType: "program",
  sourceProgramId: "p1",
  sourceProgramSessionId: sessionId,
  sourceScheduledDateKey: dateKey,
});

// Sessions come out ordered by their RESOLVED date, not by week/session number,
// so a coach who reorders a week still reads the schedule chronologically.
const entrySessions = scheduledSessionsOf(entryProgram());
assert.deepEqual(
  entrySessions.map((s) => s.dateKey),
  ["2026-08-17", "2026-08-20", "2026-08-24", "2026-08-27"],
);
// No raw offset escapes the module.
entrySessions.forEach((session) => {
  assert.equal("dayOffset" in session, false, "dayOffset must not reach the view");
});
// A coach who left the estimate unset gets null, never a default 60.
assert.equal(entrySessions[3].estimatedMinutes, null);
assert.equal(entrySessions[0].estimatedMinutes, 60);
assert.equal(entrySessions[3].exerciseCount, 0);

// A session with no offset cannot be dated, so it is excluded and counted apart.
const partlyScheduled = entryProgram({
  weeks: [{ sessions: [
    { id: "s1", title: "Upper", dayOffset: 0, exercises: [] },
    { id: "s2", title: "Floating", dayOffset: null, exercises: [] },
  ] }],
});
assert.equal(scheduledSessionsOf(partlyScheduled).length, 1);
assert.equal(unscheduledSessionCount(partlyScheduled), 1);

// Week number is 1-based and refuses to be nonsense outside the program.
assert.equal(programWeekNumber("2026-08-17", "2026-08-17", 2), 1, "start day is week 1");
assert.equal(programWeekNumber("2026-08-17", "2026-08-23", 2), 1, "day 6 is still week 1");
assert.equal(programWeekNumber("2026-08-17", "2026-08-24", 2), 2);
assert.equal(programWeekNumber("2026-08-17", "2026-08-31", 2), null, "past the end is not week 3");
assert.equal(programWeekNumber("2026-08-17", "2026-08-16", 2), null, "before the start is not week 0");
assert.equal(programWeekNumber(null, "2026-08-17", 2), null);
assert.equal(programWeekNumber("2026-08-17", "2026-13-01", 2), null, "impossible date is rejected");

// Completion is source-matched on all four fields.
const goodLogs = [sourceLog("s1", "2026-08-17"), sourceLog("s3", "2026-08-24")];
assert.equal(countLoggedSessions(entryProgram(), goodLogs), 2);
// Right day, wrong session — a client's own cardio is not the prescribed session.
assert.equal(countLoggedSessions(entryProgram(), [sourceLog("s9", "2026-08-17")]), 0);
// Right session, wrong day.
assert.equal(countLoggedSessions(entryProgram(), [sourceLog("s1", "2026-08-18")]), 0);
// A manual log carries no program source at all.
assert.equal(
  countLoggedSessions(entryProgram(), [{ id: "m", sourceType: null }]),
  0,
);

// Next scheduled is the earliest session dated on or after the client's today.
assert.equal(nextScheduledSession(entryProgram(), "2026-08-18").dateKey, "2026-08-20");
assert.equal(nextScheduledSession(entryProgram(), "2026-08-20").dateKey, "2026-08-20", "today counts");
assert.equal(nextScheduledSession(entryProgram(), "2026-09-01"), null, "schedule exhausted");
assert.equal(nextScheduledSession(entryProgram(), ""), null);

// Labels are UTC-anchored, so a coach one zone west does not see a Sunday
// session shift onto Saturday.
assert.equal(formatClientProgramDate("2026-08-17"), "Mon, 17 Aug");
assert.equal(formatClientProgramDate("2026-13-01"), null);
assert.equal(formatClientProgramDate(null), null);
assert.equal(programDateRangeLabel("2026-08-17", "2026-08-30"), "17 Aug – 30 Aug");
// Half a range is not a range.
assert.equal(programDateRangeLabel("2026-08-17", null), null);

// --- The whole model ---

const supersededProgram = entryProgram({
  id: "p0",
  title: "Summer Cut",
  assignedAtMillis: 500,
});
const upcomingProgram = entryProgram({
  id: "p2",
  title: "Strength Base B",
  startDateKey: "2026-09-21",
  assignedAtMillis: 2000,
});

const model = buildProgramEntryModel(
  [entryProgram(), supersededProgram, upcomingProgram],
  "2026-08-18",
  goodLogs,
  true,
);
// Two published programs cover today. Exactly one is active; the other is
// named superseded rather than presented as a second active plan.
assert.equal(model.active.id, "p1", "later assignment wins");
assert.equal(model.upcoming.length, 1);
assert.equal(model.upcoming[0].id, "p2");
assert.equal(model.history.length, 1);
assert.equal(model.history[0].id, "p0");
assert.equal(model.history[0].lifecycle, "superseded");
assert.equal(model.isEmpty, false);
assert.equal(model.active.weekNumber, 1);
assert.equal(model.active.totalWeeks, 2);
assert.equal(model.active.loggedSessions, 2);
assert.equal(model.active.scheduledSessions, 4);
assert.equal(model.active.nextSession.title, "Lower");

// THE ONE THAT MATTERS MOST: a failed log read is unknown, not zero. "0 of 4
// sessions logged" off a broken query tells a coach their client has stopped
// training, in the exact place they decide what to prescribe next.
const blindModel = buildProgramEntryModel([entryProgram()], "2026-08-18", [], false);
assert.equal(blindModel.active.loggedSessions, null);
assert.equal(blindModel.active.scheduledSessions, 4, "the schedule is still known");
assert.notEqual(blindModel.active.loggedSessions, 0);

// Drafts never appear on a screen about what the client is training.
assert.equal(
  buildProgramEntryModel([entryProgram({ status: "draft" })], "2026-08-18", [], true).isEmpty,
  true,
);

// No client timezone means no client calendar, so nothing is classified at all
// rather than classified against the coach's device.
assert.equal(buildProgramEntryModel([entryProgram()], "", [], true).isEmpty, true);
assert.equal(buildProgramEntryModel([], "2026-08-18", [], true).isEmpty, true);

// A program with no start date is readable history, never active.
const undatedModel = buildProgramEntryModel(
  [entryProgram({ id: "p9", startDateKey: null })],
  "2026-08-18",
  [],
  true,
);
assert.equal(undatedModel.active, null);
assert.equal(undatedModel.history[0].lifecycle, "unscheduled");
assert.equal(undatedModel.history[0].weekNumber, null);
assert.equal(undatedModel.history[0].scheduledSessions, 0);
assert.equal(undatedModel.history[0].unscheduledSessions, 4, "all four are unplaceable");

// Once the span has passed the program is completed, not still active.
const doneModel = buildProgramEntryModel([entryProgram()], "2026-08-31", goodLogs, true);
assert.equal(doneModel.active, null);
assert.equal(doneModel.history[0].lifecycle, "completed");
assert.equal(doneModel.history[0].loggedSessions, 2, "history keeps what was logged");
assert.equal(doneModel.history[0].dueSessions, 4, "every session came due");

// --- Sessions due so far: the denominator a coach reads "logged X of Y" against ---
// Past days are due; today's session is pending until logged, never owed.
assert.equal(countDueSessions(entryProgram(), "2026-08-17", []), 0, "today, unlogged: not yet due");
assert.equal(countDueSessions(entryProgram(), "2026-08-17", [sourceLog("s1", "2026-08-17")]), 1);
assert.equal(countDueSessions(entryProgram(), "2026-08-18", []), 1, "yesterday's session is due");
assert.equal(countDueSessions(entryProgram(), "2026-08-25", []), 3);
assert.equal(countDueSessions(entryProgram(), "2026-08-16", []), 0, "before the start");
assert.equal(countDueSessions(entryProgram(), "", []), 0);
// Due is null exactly when logged is: unknown logs give no denominator either.
assert.equal(blindModel.active.dueSessions, null);

// Logs are read ONE PROGRAM AT A TIME, so availability is per program. The
// active program's complete read must not lend a count to a program whose
// logs were never fetched — that one stays unknown.
const perProgram = buildProgramEntryModel(
  [entryProgram(), supersededProgram],
  "2026-08-25",
  [sourceLog("s1", "2026-08-17")],
  (programId) => programId === "p1",
);
assert.equal(perProgram.active.id, "p1");
assert.equal(perProgram.active.loggedSessions, 1);
assert.equal(perProgram.active.dueSessions, 3);
assert.equal(perProgram.history[0].id, "p0");
assert.equal(perProgram.history[0].loggedSessions, null, "never read, so unknown");
assert.equal(perProgram.history[0].dueSessions, null);

// ---------------------------------------------------------------------------
// Schedule builder — weeks, sessions, copy week
// ---------------------------------------------------------------------------

const bSession = (id, offset, exercises = 1) => ({
  id,
  sessionNumber: 1,
  title: `Session ${id}`,
  estimatedMinutes: 60,
  exercises: Array.from({ length: exercises }, (_, i) => i),
  isCompleted: false,
  dayOffset: offset,
});
const bWeek = (n, sessions) => ({ id: `w${n}`, weekNumber: n, title: `Week ${n}`, sessions });
// Four weeks; week 1 has two sessions, week 2 one, weeks 3 and 4 empty.
const builderWeeks = () => [
  bWeek(1, [bSession("a", 0), bSession("b", 2)]),
  bWeek(2, [bSession("c", 7)]),
  bWeek(3, []),
  bWeek(4, []),
];

// The generated parameter controls and scaffold cannot silently drift apart.
const scaffoldConfig = { durationWeeks: 4, sessionsPerWeek: 3 };
assert.equal(scaffoldParametersAreStale(null, 4, 3), false, "nothing is stale before generation");
assert.equal(scaffoldParametersAreStale(scaffoldConfig, 4, 3), false);
assert.equal(scaffoldParametersAreStale(scaffoldConfig, 5, 3), true, "duration changed after generation");
assert.equal(scaffoldParametersAreStale(scaffoldConfig, 4, 4), true, "frequency changed after generation");

// React Native onLayout values are parent-relative. Week navigation includes
// the scaffold container; session navigation also includes the nested list and
// card offsets. The 12px subtraction leaves context above the destination.
assert.equal(programIssueScrollOffset({ scaffoldY: 400, weekY: 250 }), 638);
assert.equal(programIssueScrollOffset({
  scaffoldY: 400,
  weekY: 250,
  sessionListY: 120,
  sessionY: 300,
}), 1058);
assert.equal(programIssueScrollOffset({ scaffoldY: 5, weekY: 3 }), 0, "scroll positions clamp at zero");
assert.equal(programIssueScrollOffset({ scaffoldY: 400, weekY: undefined }), null);
assert.equal(programIssueScrollOffset({ scaffoldY: Number.NaN, weekY: 20 }), null);

// Regeneration confirmation protects every kind of coach-authored structure,
// not only exercises and session titles.
const signatureSource = builderWeeks();
const baselineSignature = builderStructureSignature(signatureSource);
assert.equal(builderStructureSignature(JSON.parse(JSON.stringify(signatureSource))), baselineSignature);
for (const mutate of [
  (weeks) => { weeks[0].title = "Foundation"; },
  (weeks) => { weeks[0].sessions[0].title = "Upper strength"; },
  (weeks) => { weeks[0].sessions[0].dayOffset = 1; },
  (weeks) => { weeks[0].sessions[0].estimatedMinutes = 75; },
  (weeks) => { weeks[0].sessions[0].exercises = [{ name: "Bench press" }]; },
  (weeks) => { weeks[0].sessions.pop(); },
  (weeks) => { weeks[0].sessions.push(bSession("new", 4)); },
]) {
  const changed = JSON.parse(JSON.stringify(signatureSource));
  mutate(changed);
  assert.notEqual(builderStructureSignature(changed), baselineSignature, "a destructive edit escaped the signature");
}

// Ids are unique and NOT derived from position — a collision would credit one
// session's logged workout to another, because completion matches on id.
const builderIds = new Set(Array.from({ length: 500 }, () => makeBuilderId("session")));
assert.equal(builderIds.size, 500, "builder ids collided");

assert.deepEqual(occupiedOffsets(builderWeeks()).sort((x, y) => x - y), [0, 2, 7]);

// A week caps at MAX_SESSIONS_PER_WEEK rather than failing at final validation.
const fullWeek = bWeek(1, Array.from({ length: MAX_SESSIONS_PER_WEEK }, (_, i) => bSession(`f${i}`, i)));
assert.equal(canAddSession(fullWeek), false);
assert.equal(canAddSession(bWeek(1, [])), true);
assert.equal(nextSessionOffset(fullWeek, [fullWeek], 4), null, "a full week has no free day");

// The first free day INSIDE the week, skipping days already taken.
assert.equal(nextSessionOffset(builderWeeks()[0], builderWeeks(), 4), 1, "0 and 2 taken, so 1");
assert.equal(nextSessionOffset(builderWeeks()[1], builderWeeks(), 4), 8, "week 2 starts at 7, taken");

// Adding never produces a dateless session — it refuses instead.
const sessionAdded = addSessionToWeek(builderWeeks(), "w1", 4);
assert.equal(sessionAdded.ok, true);
assert.equal(sessionAdded.weeks[0].sessions.length, 3);
assert.equal(sessionAdded.weeks[0].sessions[2].dayOffset, 1);
assert.equal(sessionAdded.weeks.length, 4, "adding a session must not add a week");
// Removing and adding again fills the first free display ordinal instead of
// producing a second "Session 3" from array length.
const numberingGap = bWeek(1, [
  { ...bSession("one", 0), sessionNumber: 1, title: "Session 1" },
  { ...bSession("three", 2), sessionNumber: 3, title: "Session 3" },
]);
assert.equal(nextSessionNumber(numberingGap), 2);
const gapFilled = addSessionToWeek([numberingGap], "w1", 1);
assert.equal(gapFilled.ok, true);
assert.equal(gapFilled.weeks[0].sessions[2].sessionNumber, 2);
assert.equal(gapFilled.weeks[0].sessions[2].title, "Session 2");
const addRefused = addSessionToWeek([fullWeek], "w1", 4);
assert.equal(addRefused.ok, false);
assert.equal(/at most/.test(addRefused.message), true);

// --- Copy week ---

// Only EXISTING weeks are offered. The old Duplicate appended a week while
// leaving durationWeeks alone, so sessions landed outside programDayCount.
const copyTargets = copyWeekTargets(builderWeeks(), "w1", "2026-08-17", 4);
assert.equal(copyTargets.length, 3, "the source week is not a target");
assert.equal(copyTargets.every((t) => t.weekId !== "w1"), true);
assert.deepEqual(copyTargets.map((t) => t.weekNumber), [2, 3, 4]);
// An occupied destination must be confirmed before anything is overwritten.
assert.equal(copyTargets[0].willReplace, true, "week 2 has a session");
assert.equal(copyTargets[1].willReplace, false, "week 3 is empty");
assert.equal(copyTargets[0].rangeLabel, "24 Aug – 30 Aug");
assert.equal(copyTargets[2].rangeLabel, "7 Sep – 13 Sep");
// Without a start date the range is unknown, not guessed.
assert.equal(copyWeekTargets(builderWeeks(), "w1", null, 4)[0].rangeLabel, null);

const weekCopied = copyWeekInto(builderWeeks(), "w1", "w3");
assert.equal(weekCopied.ok, true);
assert.equal(weekCopied.weeks.length, 4, "DURATION MUST NOT CHANGE");
// Rebased onto the destination week: offsets 0 and 2 become 14 and 16.
assert.deepEqual(weekCopied.weeks[2].sessions.map((s) => s.dayOffset), [14, 16]);
// New ids, so completion cannot confuse the copy with its source.
assert.equal(weekCopied.weeks[2].sessions[0].id === "a", false);
assert.equal(weekCopied.weeks[2].sessions[1].id === "b", false);
// 2 (week 1) + 1 (week 2) + 2 (the copy in week 3), every id distinct.
assert.equal(new Set(weekCopied.weeks.flatMap((w) => w.sessions.map((s) => s.id))).size, 5);
// The source is untouched.
assert.deepEqual(weekCopied.weeks[0].sessions.map((s) => s.dayOffset), [0, 2]);
// Copying backwards rebases just as correctly.
assert.deepEqual(copyWeekInto(builderWeeks(), "w2", "w1").weeks[0].sessions.map((s) => s.dayOffset), [0]);
// A copied session carries no completion of its own.
assert.equal(weekCopied.weeks[2].sessions.every((s) => s.isCompleted === false), true);
assert.equal(copyWeekInto(builderWeeks(), "w1", "w1").ok, false, "cannot copy onto itself");
assert.equal(copyWeekInto(builderWeeks(), "w1", "nope").ok, false);

// Copies do not share mutable exercise/set references with their source.
const nestedSource = builderWeeks();
nestedSource[0].sessions[0].exercises = [{
  name: "Bench press",
  suggestedSets: [{ type: "WEIGHT_REPS", targetReps: 8, targetWeight: 60 }],
}];
const nestedCopy = copyWeekInto(nestedSource, "w1", "w3");
assert.equal(nestedCopy.ok, true);
const sourceExercise = nestedSource[0].sessions[0].exercises[0];
const copiedExercise = nestedCopy.weeks[2].sessions[0].exercises[0];
assert.notEqual(copiedExercise, sourceExercise);
assert.notEqual(copiedExercise.suggestedSets, sourceExercise.suggestedSets);
assert.notEqual(copiedExercise.suggestedSets[0], sourceExercise.suggestedSets[0]);
copiedExercise.suggestedSets[0].targetReps = 12;
assert.equal(sourceExercise.suggestedSets[0].targetReps, 8, "editing a copy mutated its source");

// --- Header summary and rows ---

const builderSummary = scheduleSummary(builderWeeks(), "2026-08-17", 4);
assert.equal(builderSummary.weekCount, 4);
assert.equal(builderSummary.sessionCount, 3);
assert.equal(builderSummary.rangeLabel, "17 Aug – 13 Sep", "four weeks is 28 days inclusive");
assert.equal(builderSummary.incompleteCount, 0);
assert.equal(builderSummary.undatedCount, 0);
// Sessions missing exercises and sessions missing dates are different problems.
const messyWeeks = [bWeek(1, [bSession("a", 0, 0), bSession("b", null, 3)])];
const messy = scheduleSummary(messyWeeks, "2026-08-17", 4);
assert.equal(messy.incompleteCount, 1);
assert.equal(messy.undatedCount, 1);
assert.equal(scheduleSummary(builderWeeks(), null, 4).rangeLabel, null);

// Rows carry a resolved date and say what is missing in words.
const builderRow = sessionRow(bSession("a", 0, 5), "2026-08-17");
assert.equal(builderRow.dateLabel, "Mon, 17 Aug");
assert.equal(builderRow.exerciseCount, 5);
assert.equal(builderRow.missing, null);
assert.equal("dayOffset" in builderRow, false, "no raw offset reaches the view");
assert.equal(sessionRow(bSession("a", 0, 0), "2026-08-17").missing, "No exercises yet");
assert.equal(sessionRow(bSession("a", null, 3), "2026-08-17").missing, "Pick a date");
assert.equal(sessionRow(bSession("a", null, 3), "2026-08-17").dateLabel, null);

assert.equal(weekRangeLabel("2026-08-17", 1, 4), "17 Aug – 23 Aug");
assert.equal(weekRangeLabel("2026-08-17", 5, 4), null, "week 5 of a 4-week program");

// Validation copy never quotes the internal offset back at the coach.
const outsideIssues = validateProgram({
  title: "T",
  durationWeeks: 1,
  startDateKey: "2026-08-17",
  weeks: [bWeek(1, [bSession("a", 30)])],
});
assert.equal(outsideIssues.some((i) => /falls outside the 1-week program/.test(i.message)), true);
assert.equal(outsideIssues.some((i) => /Day 30/.test(i.message)), false, "raw offset leaked into copy");
const driftIssues = validateProgram({
  title: "T",
  durationWeeks: 2,
  startDateKey: "2026-08-17",
  weeks: [bWeek(1, [bSession("a", 0)])],
});
assert.equal(driftIssues.some((issue) => /schedule has 1 week/.test(issue.message)), true);
assert.equal(driftIssues.some((issue) => /duration is 2/.test(issue.message)), true);

// ---------------------------------------------------------------------------
// Validation targets — how the correction queue navigates
// ---------------------------------------------------------------------------

const tgtSet = { type: "WEIGHT_REPS", targetReps: 8, targetWeight: 60 };
const tgtExercise = (name = "Bench press", sets = [tgtSet]) => ({ name, suggestedSets: sets });
const tgtSession = (n, offset, exercises = [tgtExercise()]) => ({
  title: `Session ${n}`,
  sessionNumber: n,
  dayOffset: offset,
  estimatedMinutes: 60,
  exercises,
});
const tgtProgram = (over = {}) => ({
  title: "Hypertrophy",
  startDateKey: "2026-08-17",
  durationWeeks: 2,
  weeks: [
    { weekNumber: 1, sessions: [tgtSession(1, 0), tgtSession(2, 2)] },
    { weekNumber: 2, sessions: [tgtSession(1, 7)] },
  ],
  ...over,
});

// A well-formed program raises nothing at all.
assert.deepEqual(validateProgram(tgtProgram()), []);

// --- Program-level targets carry the field to jump to ---
const tgtMissingTitle = validateProgram(tgtProgram({ title: "  " }));
assert.deepEqual(tgtMissingTitle[0].target, { kind: "program", field: "title" });
assert.equal(tgtMissingTitle[0].message, "Give the program a name.");
assert.deepEqual(
  validateProgram(tgtProgram({ startDateKey: "nope" }))[0].target,
  { kind: "program", field: "startDate" },
);
assert.deepEqual(
  validateProgram(tgtProgram({ durationWeeks: 99 })).find((i) => /Duration must be/.test(i.message)).target,
  { kind: "program", field: "duration" },
);
const tgtNoWeeks = validateProgram(tgtProgram({ weeks: [] }));
assert.deepEqual(tgtNoWeeks[0].target, { kind: "program", field: "scaffold" });
assert.equal(tgtNoWeeks[0].message, "Add at least one week.");
// It returns early, so nothing downstream is reported against a missing scaffold.
assert.equal(tgtNoWeeks.length, 1);

// --- Week target ---
const tgtOverfullWeek = validateProgram(tgtProgram({
  weeks: [
    { weekNumber: 1, sessions: Array.from({ length: MAX_SESSIONS_PER_WEEK + 1 }, (_, i) => tgtSession(i + 1, i)) },
    { weekNumber: 2, sessions: [tgtSession(1, 7)] },
  ],
}));
const tgtWeekIssue = tgtOverfullWeek.find((i) => /at most/.test(i.message));
assert.deepEqual(tgtWeekIssue.target, { kind: "week", weekIndex: 0, weekNumber: 1 });

// --- Session targets name the exact session AND which field is wrong ---
const tgtNoDate = validateProgram(tgtProgram({
  weeks: [
    { weekNumber: 1, sessions: [tgtSession(1, 0), tgtSession(2, null)] },
    { weekNumber: 2, sessions: [tgtSession(1, 7)] },
  ],
}));
assert.deepEqual(
  tgtNoDate.find((i) => i.message === "Needs a day.").target,
  { kind: "session", weekIndex: 0, weekNumber: 1, sessionIndex: 1, field: "date" },
);

// A tgtCollision points at the SECOND session — the one the coach must move.
const tgtCollision = validateProgram(tgtProgram({
  weeks: [
    { weekNumber: 1, sessions: [tgtSession(1, 0), tgtSession(2, 0)] },
    { weekNumber: 2, sessions: [tgtSession(1, 7)] },
  ],
}));
assert.deepEqual(
  tgtCollision.find((i) => /Same day as/.test(i.message)).target,
  { kind: "session", weekIndex: 0, weekNumber: 1, sessionIndex: 1, field: "date" },
);

const tgtEmptySession = validateProgram(tgtProgram({
  weeks: [
    { weekNumber: 1, sessions: [tgtSession(1, 0, [])] },
    { weekNumber: 2, sessions: [tgtSession(1, 7)] },
  ],
}));
assert.deepEqual(
  tgtEmptySession.find((i) => i.message === "Add at least one exercise.").target,
  { kind: "session", weekIndex: 0, weekNumber: 1, sessionIndex: 0, field: "exercises" },
);

const tgtBadMinutes = validateProgram(tgtProgram({
  weeks: [
    { weekNumber: 1, sessions: [{ ...tgtSession(1, 0), estimatedMinutes: 0 }] },
    { weekNumber: 2, sessions: [tgtSession(1, 7)] },
  ],
}));
assert.deepEqual(
  tgtBadMinutes.find((i) => /positive number/.test(i.message)).target,
  { kind: "session", weekIndex: 0, weekNumber: 1, sessionIndex: 0, field: "duration" },
);

// --- Exercise and set targets reach into the session editor ---
const tgtUnnamed = validateProgram(tgtProgram({
  weeks: [
    { weekNumber: 1, sessions: [tgtSession(1, 0, [tgtExercise("Squat"), tgtExercise("")])] },
    { weekNumber: 2, sessions: [tgtSession(1, 7)] },
  ],
}));
assert.deepEqual(
  tgtUnnamed.find((i) => i.message === "Needs a name.").target,
  { kind: "exercise", weekIndex: 0, weekNumber: 1, sessionIndex: 0, exerciseIndex: 1 },
);

const tgtBadSet = validateProgram(tgtProgram({
  weeks: [
    {
      weekNumber: 1,
      sessions: [tgtSession(1, 0, [tgtExercise("Bench", [tgtSet, tgtSet, { type: "WEIGHT_REPS", targetReps: 8 }])])],
    },
    { weekNumber: 2, sessions: [tgtSession(1, 7)] },
  ],
}));
const tgtSetIssue = tgtBadSet.find((i) => /Set needs a target weight/.test(i.message));
assert.deepEqual(tgtSetIssue.target, {
  kind: "set", weekIndex: 0, weekNumber: 1, sessionIndex: 0, exerciseIndex: 0, setIndex: 2,
});
// setIndex is zero-based; the PROSE stays one-based, because coaches count from 1.
assert.match(tgtSetIssue.where, /Set 3$/);

// --- Ordering is deterministic, and precise issues stay ahead of scaffold drift ---
const tgtMany = validateProgram(tgtProgram({
  title: "",
  durationWeeks: 3,
  weeks: [
    { weekNumber: 1, sessions: [tgtSession(1, 0, []), tgtSession(2, null)] },
    { weekNumber: 2, sessions: [tgtSession(1, 7, [tgtExercise("")])] },
  ],
}));
assert.deepEqual(validateProgram(tgtProgram({
  title: "",
  durationWeeks: 3,
  weeks: [
    { weekNumber: 1, sessions: [tgtSession(1, 0, []), tgtSession(2, null)] },
    { weekNumber: 2, sessions: [tgtSession(1, 7, [tgtExercise("")])] },
  ],
})), tgtMany, "validation must be deterministic across runs");
assert.equal(tgtMany[0].target.field, "title", "program title first");
const tgtDriftIndex = tgtMany.findIndex((i) => /Create the schedule again/.test(i.message));
const tgtLastSessionIssue = tgtMany.map((i) => i.target.kind).lastIndexOf("session");
assert.equal(tgtDriftIndex > tgtLastSessionIssue, true, "scaffold drift must sort after session issues");
assert.deepEqual(tgtMany[tgtDriftIndex].target, { kind: "program", field: "scaffold" });
// The duration/week-count mismatch is still detected.
assert.equal(/The schedule has 2 weeks, but the duration is 3/.test(tgtMany[tgtDriftIndex].message), true);

// --- Metadata is purely additive: the prose is byte-identical ---
const tgtWithTargets = validateProgram(tgtProgram({ title: "" }));
assert.deepEqual(
  tgtWithTargets.map((i) => ({ where: i.where, message: i.message })),
  [{ where: "Program", message: "Give the program a name." }],
  "adding targets must not alter a single human-readable string",
);
// Every issue this validator raises carries one.
assert.equal(tgtMany.every((i) => i.target && typeof i.target.kind === "string"), true);

// --- Malformed input does not throw ---
[
  {},
  { title: null, weeks: null, durationWeeks: null },
  { title: "x", startDateKey: "2026-08-17", durationWeeks: 1, weeks: [{ weekNumber: 1 }] },
  { title: "x", startDateKey: "2026-08-17", durationWeeks: 1, weeks: [{ weekNumber: 1, sessions: [{}] }] },
  { title: "x", startDateKey: "2026-08-17", durationWeeks: 1, weeks: [{ weekNumber: 1, sessions: [{ exercises: [{}] }] }] },
].forEach((bad, index) => {
  assert.doesNotThrow(() => validateProgram(bad), `malformed program ${index} threw`);
  assert.equal(Array.isArray(validateProgram(bad)), true);
});

// ---------------------------------------------------------------------------
// Session editor — set types, copying, collapsed summaries
// ---------------------------------------------------------------------------

const {
  normalizeSetForType,
  applySetType,
  nextSetFrom,
  makeExerciseId,
  withExerciseIds,
  openIndexAfterMove,
  openIndexAfterRemoval,
  exerciseSummary,
  setColumnsFor,
} = require(path.join(src, "features", "programs", "sessionEditor.ts"));

// Switching type DROPS the fields the new type cannot use. Keeping them meant a
// timed plank saved carrying an 80kg weight prescription, invisible because
// validateSuggestedSet only checks the current type's own field.
const loaded = { type: "WEIGHT_REPS", targetReps: 8, targetWeight: 80 };
assert.deepEqual(normalizeSetForType(loaded, "TIME"), { type: "TIME" });
assert.deepEqual(normalizeSetForType(loaded, "BODYWEIGHT"), { type: "BODYWEIGHT", targetReps: 8 });
assert.deepEqual(normalizeSetForType(loaded, "REPS_ONLY"), { type: "REPS_ONLY", targetReps: 8 });
assert.deepEqual(normalizeSetForType(loaded, "WEIGHT_REPS"), loaded, "its own type is preserved");
// Round trip must NOT resurrect the weight.
assert.deepEqual(
  normalizeSetForType(normalizeSetForType(loaded, "TIME"), "WEIGHT_REPS"),
  { type: "WEIGHT_REPS" },
  "stale values must not reappear when the coach switches back",
);
// Zero and negative are not prescriptions; they are dropped, never stored.
assert.deepEqual(normalizeSetForType({ type: "WEIGHT_REPS", targetReps: 0, targetWeight: -5 }, "WEIGHT_REPS"), { type: "WEIGHT_REPS" });
assert.deepEqual(normalizeSetForType({}, "WEIGHT_REPS"), { type: "WEIGHT_REPS" });

assert.deepEqual(
  applySetType([loaded, { type: "WEIGHT_REPS", targetReps: 6, targetWeight: 90 }], "REPS_ONLY"),
  [{ type: "REPS_ONLY", targetReps: 8 }, { type: "REPS_ONLY", targetReps: 6 }],
);
assert.deepEqual(applySetType([], "TIME"), []);

// "Add set · copies the last one" — but never invents numbers from nothing.
assert.deepEqual(nextSetFrom([loaded]), loaded);
assert.deepEqual(nextSetFrom([loaded, { type: "WEIGHT_REPS", targetReps: 6, targetWeight: 90 }]), { type: "WEIGHT_REPS", targetReps: 6, targetWeight: 90 }, "copies the LAST, not the first");
assert.deepEqual(nextSetFrom([], "TIME"), { type: "TIME" }, "nothing to copy means a bare set");
assert.deepEqual(nextSetFrom([]), { type: "WEIGHT_REPS" });
assert.deepEqual(nextSetFrom([{ type: "TIME", targetDurationSec: 45 }]), { type: "TIME", targetDurationSec: 45 });

// Exercise ids are stable and unique. `move` reorders exercises, so identity
// derived from array position would re-label them on every reorder.
assert.equal(new Set(Array.from({ length: 500 }, makeExerciseId)).size, 500);
const backfilled = withExerciseIds([{ name: "A", suggestedSets: [] }, { id: "keep", name: "B", suggestedSets: [] }]);
assert.equal(typeof backfilled[0].id, "string");
assert.equal(backfilled[0].id.length > 0, true);
assert.equal(backfilled[1].id, "keep", "an existing id is never reassigned");
assert.equal(withExerciseIds([]).length, 0);
assert.doesNotThrow(() => withExerciseIds(null));

// Expanded state follows exercise identity through reorder/removal.
assert.equal(openIndexAfterMove(0, 0, 1), 1);
assert.equal(openIndexAfterMove(1, 0, 1), 0);
assert.equal(openIndexAfterMove(2, 0, 1), 2);
assert.equal(openIndexAfterMove(null, 0, 1), null);
assert.equal(openIndexAfterRemoval(2, 0), 1);
assert.equal(openIndexAfterRemoval(1, 1), null);
assert.equal(openIndexAfterRemoval(0, 2), 0);

// --- Collapsed summaries. Built only from entered values, never averaged. ---
const sum = (ex) => exerciseSummary(ex).text;
assert.equal(
  sum({ name: "Squat", restTimeSec: 90, suggestedSets: [
    { type: "WEIGHT_REPS", targetReps: 8, targetWeight: 80 },
    { type: "WEIGHT_REPS", targetReps: 8, targetWeight: 80 },
    { type: "WEIGHT_REPS", targetReps: 8, targetWeight: 80 },
  ] }),
  "3 sets · 8 × 80 kg · rest 90s",
);
// Varied sets are SPELLED OUT rather than reduced to a mean the coach never wrote.
assert.equal(
  sum({ name: "Squat", suggestedSets: [
    { type: "WEIGHT_REPS", targetReps: 8, targetWeight: 80 },
    { type: "WEIGHT_REPS", targetReps: 6, targetWeight: 90 },
  ] }),
  "2 sets · 8/6 × 80/90 kg",
);
assert.equal(sum({ name: "Plank", suggestedSets: [{ type: "TIME", targetDurationSec: 45 }] }), "1 set · 45s");
assert.equal(sum({ name: "Pull-up", suggestedSets: [{ type: "BODYWEIGHT", targetReps: 10 }] }), "1 set · 10 reps");
assert.equal(sum({ name: "X", suggestedSets: [] }), "No sets yet");
// Rest is omitted entirely when unset — never "rest 0s".
assert.equal(/rest/.test(sum({ name: "X", suggestedSets: [{ type: "BODYWEIGHT", targetReps: 5 }] })), false);

// COLLAPSING MUST NOT HIDE AN INCOMPLETE SET.
assert.equal(exerciseSummary({ name: "X", suggestedSets: [] }).hasIssue, true);
assert.equal(
  exerciseSummary({ name: "X", suggestedSets: [{ type: "WEIGHT_REPS", targetReps: 8 }] }).hasIssue,
  true,
  "a set with no target weight must surface on a folded card",
);
assert.equal(
  exerciseSummary({ name: "X", suggestedSets: [{ type: "WEIGHT_REPS", targetReps: 8, targetWeight: 80 }] }).hasIssue,
  false,
);
// The summary agrees with the validator that gates assignment.
[
  { type: "TIME", targetDurationSec: 30 },
  { type: "REPS_ONLY", targetReps: 12 },
  { type: "BODYWEIGHT", targetReps: 12 },
].forEach((set) => {
  assert.equal(validateSuggestedSet(set), null);
  assert.equal(exerciseSummary({ name: "X", suggestedSets: [set] }).hasIssue, false);
});

// Columns match exactly the fields the type shows.
assert.deepEqual(setColumnsFor("WEIGHT_REPS"), ["Set", "Weight", "Reps"]);
assert.deepEqual(setColumnsFor("TIME"), ["Set", "Duration"]);
assert.deepEqual(setColumnsFor("BODYWEIGHT"), ["Set", "Reps"]);
assert.deepEqual(setColumnsFor("REPS_ONLY"), ["Set", "Reps"]);

// ---------------------------------------------------------------------------
// Exercise search — telling an outage apart from "no matches"
// ---------------------------------------------------------------------------

const {
  mergeExerciseSources,
  resolveSearchStatus,
  searchFailureMessage,
  groupByMuscleGroup,
  addExerciseLabel,
  createCustomLabel,
} = require(path.join(src, "features", "workouts", "exerciseSearchState.ts"));

// Independent sources are merged even when one fails; duplicate ids appear
// once, preserving first-source relevance order.
assert.deepEqual(
  mergeExerciseSources([
    { ok: true, results: [{ id: "a" }, { id: "shared" }] },
    { ok: true, results: [{ id: "shared" }, { id: "b" }] },
  ]),
  { results: [{ id: "a" }, { id: "shared" }, { id: "b" }], failure: null },
);
assert.deepEqual(
  mergeExerciseSources([{ ok: false }, { ok: true, results: [{ id: "b" }] }]),
  { results: [{ id: "b" }], failure: "partial" },
);
assert.deepEqual(
  mergeExerciseSources([{ ok: false }, { ok: false }]),
  { results: [], failure: "all" },
);

const searchState = (over = {}) => resolveSearchStatus({
  query: "squat", minQueryLength: 2, isSearching: false, resultCount: 4, failure: null, ...over,
});

assert.equal(searchState(), "results");
assert.equal(searchState({ isSearching: true }), "searching");
assert.equal(searchState({ query: "s" }), "idle", "too short to have searched");
assert.equal(searchState({ query: "  ", resultCount: 0 }), "idle");
assert.equal(searchState({ resultCount: 0 }), "empty");

// THE POINT OF THE WHOLE CHECKPOINT: an outage is not an empty result set.
// Both look like "nothing here", and only one of them means "try again".
assert.equal(searchState({ resultCount: 0, failure: "all" }), "error");
assert.notEqual(searchState({ resultCount: 0, failure: "all" }), searchState({ resultCount: 0 }));
// A total failure is reported even when stale rows are still on screen: what is
// shown is wrong, not merely incomplete.
assert.equal(searchState({ resultCount: 9, failure: "all" }), "error");
// Searching still wins, so a retry in flight never flashes the error body.
assert.equal(searchState({ isSearching: true, failure: "all" }), "searching");
// A partial failure WITH results keeps the list — it is short, not absent.
assert.equal(searchState({ resultCount: 4, failure: "partial" }), "results");
assert.equal(searchState({ resultCount: 0, failure: "partial" }), "error");

// Messages match what actually happened. A partial failure must not claim
// nothing loaded while four results sit underneath it.
assert.equal(searchFailureMessage(null), null);
assert.match(searchFailureMessage("all"), /Couldn't load exercises/);
assert.match(searchFailureMessage("all"), /draft is safe/);
assert.match(searchFailureMessage("partial", 4), /may be incomplete/);
assert.equal(/may be incomplete/.test(searchFailureMessage("all")), false);
// Partial with nothing to show reads as a plain failure.
assert.match(searchFailureMessage("partial", 0), /Couldn't load exercises/);

// --- Grouping. No "Recent" row: that data does not exist anywhere. ---
const lib = [
  { id: "a", muscleGroup: "Legs" },
  { id: "b", muscleGroup: "Chest" },
  { id: "c", muscleGroup: "Legs" },
  { id: "d" },
  { id: "e", muscleGroup: "   " },
];
const grouped = groupByMuscleGroup(lib);
assert.deepEqual(grouped.map((g) => g.title), ["Legs", "Chest", "Other"]);
assert.deepEqual(grouped[0].exercises.map((e) => e.id), ["a", "c"]);
assert.deepEqual(grouped[2].exercises.map((e) => e.id), ["d", "e"], "blank group is not its own heading");
// First-seen, not alphabetical: the relevance ordering search produced survives.
assert.equal(grouped[0].title, "Legs", "Chest would come first if this sorted");
// Every input row survives grouping — none may be silently dropped.
assert.equal(grouped.reduce((n, g) => n + g.exercises.length, 0), lib.length);
assert.deepEqual(groupByMuscleGroup([]), []);
assert.doesNotThrow(() => groupByMuscleGroup(null));

// The confirm button names its exercise, so a coach who scrolled after tapping
// cannot add a different one from the one they meant.
assert.equal(addExerciseLabel("Front squat"), "Add Front squat");
assert.equal(addExerciseLabel("  Back squat  "), "Add Back squat");
assert.equal(addExerciseLabel(""), "Add exercise");
assert.equal(addExerciseLabel(null), "Add exercise");

assert.equal(createCustomLabel("zercher"), 'Create "zercher"');
assert.equal(createCustomLabel("  "), null, "nothing typed means nothing to create");
assert.equal(createCustomLabel(null), null);

// ---------------------------------------------------------------------------
// Review gate and overlap — the last screen before an irreversible write
// ---------------------------------------------------------------------------

const {
  programReviewSummary,
  weeklyScheduleRows,
  detectProgramOverlaps,
  overlapReadWindow,
  prescriptionLine,
  reviewSessionRows,
} = require(path.join(src, "features", "programs", "programReview.ts"));

const rvSession = (id, offset, exCount = 2, minutes = 55) => ({
  id,
  title: `S${id}`,
  dayOffset: offset,
  estimatedMinutes: minutes,
  exercises: Array.from({ length: exCount }, (_, i) => ({ name: `E${i}`, suggestedSets: [] })),
});
// 2 weeks, Mon/Wed/Fri from Mon 17 Aug 2026.
const rvWeeks = () => [
  { id: "w1", weekNumber: 1, title: "Base", sessions: [rvSession("a", 0), rvSession("b", 2), rvSession("c", 4)] },
  { id: "w2", weekNumber: 2, title: "Week 2", sessions: [rvSession("d", 7), rvSession("e", 9), rvSession("f", 11)] },
];

const rvSummary = programReviewSummary(rvWeeks(), "2026-08-17", 2);
assert.equal(rvSummary.weekCount, 2);
assert.equal(rvSummary.sessionCount, 6);
assert.equal(rvSummary.exerciseCount, 12);
assert.equal(rvSummary.dayCount, 14);
assert.equal(rvSummary.rangeLabel, "17 Aug – 30 Aug");

// THE SANITY CHECK. A coach who mistyped the start date catches it here and
// nowhere else, so the first training day is named in full, not abbreviated.
assert.deepEqual(rvSummary.firstSession, {
  dateLabel: "Mon, 17 Aug", title: "Sa", exerciseCount: 2, estimatedMinutes: 55,
});
// It is the EARLIEST dated session, not the first in array order.
const shuffled = [{ weekNumber: 1, sessions: [rvSession("late", 4), rvSession("early", 0)] }];
assert.equal(programReviewSummary(shuffled, "2026-08-17", 1).firstSession.title, "Searly");
// Nothing datable means nothing to confirm — null, never a guess.
assert.equal(programReviewSummary(rvWeeks(), null, 2).firstSession, null);
assert.equal(programReviewSummary(rvWeeks(), "2026-08-17", 0).rangeLabel, null);
assert.equal(programReviewSummary([], "2026-08-17", 2).firstSession, null);
assert.doesNotThrow(() => programReviewSummary(null, null, 0));

// Weekday shape, in date order.
const rows = weeklyScheduleRows(rvWeeks(), "2026-08-17");
assert.deepEqual(rows.map((r) => r.title), ["Base", "Week 2"]);
assert.deepEqual(rows[0].dayLabels, ["Mon", "Wed", "Fri"]);
assert.deepEqual(rows[1].dayLabels, ["Mon", "Wed", "Fri"]);
assert.deepEqual(weeklyScheduleRows(rvWeeks(), null)[0].dayLabels, [], "no start date, no weekdays");

// --- Overlap: computed from the two fields both programs already carry ---

const existingProgram = {
  id: "p-old",
  title: "Hypertrophy Block A",
  startDateKey: "2026-08-17",
  durationWeeks: 4,
  status: "published",
  weeks: rvWeeks(),
};

// The query reaches far enough back to include a legacy 16-week program that
// starts before, but can still overlap, the proposed range.
assert.deepEqual(
  overlapReadWindow({ startDateKey: "2026-08-24", durationWeeks: 4 }),
  { fromDateKey: "2026-05-05", toDateKey: "2026-09-20" },
);
assert.equal(overlapReadWindow({ startDateKey: null, durationWeeks: 4 }), null);
assert.equal(overlapReadWindow({ startDateKey: "2026-08-24", durationWeeks: 0 }), null);
assert.equal(overlapReadWindow({ startDateKey: "2026-08-24", durationWeeks: 4 }, 0), null);

// Proposed starts inside the existing program's range.
const overlaps = detectProgramOverlaps({ startDateKey: "2026-08-24", durationWeeks: 4 }, [existingProgram]);
assert.equal(overlaps.length, 1);
assert.equal(overlaps[0].programId, "p-old");
assert.equal(overlaps[0].title, "Hypertrophy Block A");
// The window is the INTERSECTION, not either program's own range.
assert.equal(overlaps[0].fromDateKey, "2026-08-24");
assert.equal(overlaps[0].toDateKey, "2026-09-13", "the existing program's last day");
assert.equal(overlaps[0].fromLabel, "Mon, 24 Aug");
// Sessions of the EXISTING program inside that window.
assert.equal(overlaps[0].totalSessions, 6);
assert.equal(overlaps[0].supersededSessions, 3, "week 2's three sessions fall inside");

// No overlap when the proposal starts the day after the existing one ends.
assert.deepEqual(detectProgramOverlaps({ startDateKey: "2026-09-14", durationWeeks: 4 }, [existingProgram]), []);
// Touching by a single day IS an overlap.
assert.equal(detectProgramOverlaps({ startDateKey: "2026-09-13", durationWeeks: 1 }, [existingProgram]).length, 1);
// A draft cannot supersede anything.
assert.deepEqual(
  detectProgramOverlaps({ startDateKey: "2026-08-24", durationWeeks: 4 }, [{ ...existingProgram, status: "draft" }]),
  [],
);
// Unscheduled and malformed programs are skipped, never crashed on.
assert.deepEqual(detectProgramOverlaps({ startDateKey: "2026-08-24", durationWeeks: 4 }, [{ ...existingProgram, startDateKey: null }]), []);
assert.deepEqual(detectProgramOverlaps({ startDateKey: null, durationWeeks: 4 }, [existingProgram]), []);
assert.deepEqual(detectProgramOverlaps({ startDateKey: "2026-08-24", durationWeeks: 0 }, [existingProgram]), []);
assert.doesNotThrow(() => detectProgramOverlaps({ startDateKey: "2026-08-24", durationWeeks: 4 }, null));
assert.doesNotThrow(() => detectProgramOverlaps(null, [existingProgram]));
// Multiple overlaps come back earliest-first, so the coach reads them in order.
const twoOverlaps = detectProgramOverlaps({ startDateKey: "2026-08-01", durationWeeks: 12 }, [
  existingProgram,
  { ...existingProgram, id: "p-older", startDateKey: "2026-08-03", durationWeeks: 1 },
]);
assert.deepEqual(twoOverlaps.map((o) => o.fromDateKey), ["2026-08-03", "2026-08-17"]);

// NO FABRICATED "logged" COUNT. The design shows "4 logged · unchanged"; the
// only workout listener is capped at 50 documents and cannot prove a total, and
// this sits directly above the one irreversible button in the product.
assert.equal("loggedSessions" in overlaps[0], false);

// --- Read-only prescriptions, each type in its own idiom ---
assert.equal(
  prescriptionLine({ name: "Back squat", restTimeSec: 120, suggestedSets: [
    { type: "WEIGHT_REPS", targetReps: 8, targetWeight: 80 },
    { type: "WEIGHT_REPS", targetReps: 8, targetWeight: 80 },
    { type: "WEIGHT_REPS", targetReps: 6, targetWeight: 90 },
  ] }),
  "8×80 · 8×80 · 6×90 kg · rest 120s",
);
// Every set listed, never collapsed to "3 sets of 8" — that hides the heavier six.
assert.equal(
  prescriptionLine({ name: "Lunge", restTimeSec: 60, suggestedSets: [
    { type: "REPS_ONLY", targetReps: 12 }, { type: "REPS_ONLY", targetReps: 12 },
  ] }),
  "12 · 12 reps · rest 60s",
);
assert.equal(
  prescriptionLine({ name: "Plank", suggestedSets: [{ type: "TIME", targetDurationSec: 45 }] }),
  "45s",
);
assert.equal(
  prescriptionLine({ name: "Pull-up", suggestedSets: [{ type: "BODYWEIGHT", targetReps: 10 }] }),
  "10 reps",
);
// A missing target renders as a dash, never as a plausible number.
assert.equal(
  prescriptionLine({ name: "X", suggestedSets: [{ type: "WEIGHT_REPS", targetReps: 8 }] }),
  "— kg",
);
assert.equal(prescriptionLine({ name: "X", suggestedSets: [] }), "No sets");
assert.doesNotThrow(() => prescriptionLine({}));

const inspectRows = reviewSessionRows(rvWeeks(), "2026-08-17");
assert.equal(inspectRows.length, 6);
assert.equal(inspectRows[0].heading, "Week 1 · Mon, 17 Aug");
assert.equal(inspectRows[3].heading, "Week 2 · Mon, 24 Aug");
assert.equal(reviewSessionRows(rvWeeks(), null)[0].heading, "Week 1 · No date");
assert.equal(inspectRows.every((r) => !("dayOffset" in r)), true, "no raw offset reaches the view");
assert.equal(inspectRows[0].exercises.length, 2, "every exercise is available for final inspection");
assert.deepEqual(inspectRows[0].exercises[0], {
  id: "a-exercise-0",
  name: "E0",
  prescription: "No sets",
});

// ---------------------------------------------------------------------------
// Builder draft copy — keeping "local draft" and "published" apart
// ---------------------------------------------------------------------------

const {
  draftSavedLabel,
  draftSummaryLabel,
  discardDraftWarning,
  leaveBuilderMessage,
} = require(path.join(src, "features", "programs", "programBuilderDraft.ts"));

// An autosave time is a fact about THIS device, so it uses the device clock —
// the one place in this feature where that is correct rather than a bug.
const draftNow = new Date(2026, 7, 18, 15, 30, 0).getTime();
assert.equal(draftSavedLabel(new Date(2026, 7, 18, 12, 4, 0).getTime(), draftNow), "12:04 today");
assert.equal(draftSavedLabel(new Date(2026, 7, 18, 9, 7, 0).getTime(), draftNow), "09:07 today", "zero-padded");
assert.equal(draftSavedLabel(new Date(2026, 7, 17, 22, 45, 0).getTime(), draftNow), "22:45 yesterday");
assert.equal(draftSavedLabel(new Date(2026, 7, 10, 8, 0, 0).getTime(), draftNow), "2026-08-10 08:00");
// Never a fabricated timestamp for a draft that carries none.
assert.equal(draftSavedLabel(0, draftNow), null);
assert.equal(draftSavedLabel(Number.NaN, draftNow), null);
assert.equal(draftSavedLabel(-1, draftNow), null);

// A resume prompt must name what it would resume, so it is never a blind choice.
const storedDraft = {
  title: "Hypertrophy Block A",
  updatedAtMillis: new Date(2026, 7, 18, 12, 4, 0).getTime(),
  weeks: [
    { sessions: [{}, {}, {}] },
    { sessions: [{}, {}, {}] },
  ],
};
assert.equal(
  draftSummaryLabel(storedDraft, draftNow),
  "Hypertrophy Block A · 2 weeks · 6 sessions · edited 12:04 today",
);
assert.equal(draftSummaryLabel(null), null);
assert.match(draftSummaryLabel({ title: "  ", updatedAtMillis: 0, weeks: [] }, draftNow), /^Untitled program · 0 weeks · 0 sessions$/);
assert.doesNotThrow(() => draftSummaryLabel({ weeks: null, updatedAtMillis: 1 }, draftNow));

// Discarding NAMES what is lost. "Are you sure?" gives a coach nothing to weigh.
assert.equal(
  discardDraftWarning(4, 12),
  "4 weeks and 12 sessions will be deleted from this device. This can't be undone.",
);
assert.equal(
  discardDraftWarning(1, 1),
  "1 week and 1 session will be deleted from this device. This can't be undone.",
);
// It says "from this device" — the client never had it, and the copy must not
// imply otherwise.
assert.match(discardDraftWarning(2, 6), /from this device/);

// Leaving is not destructive, and the reassurance a coach actually needs is
// that nothing reached the client — not that their work is safe.
assert.equal(
  leaveBuilderMessage("Sarah"),
  "Your draft stays on this device. It hasn't been published to Sarah.",
);
assert.match(leaveBuilderMessage(""), /hasn't been published to your client/);
assert.match(leaveBuilderMessage("Sarah"), /stays on this device/);
// The four states stay distinct: leaving never uses the word "saved" alone,
// which a coach can read as "the client has this".
assert.equal(/\bsaved\b/i.test(leaveBuilderMessage("Sarah")), false);

// ---------------------------------------------------------------------------
// Trainee program view — a schedule, not a report card
// ---------------------------------------------------------------------------

const {
  traineeWeekRows,
  dayRowLabel,
  traineeProgramState,
  nextTraineeSession,
  selectTraineeProgram,
  programSessionOn,
  COMPLETED_PROGRAM_VISIBLE_DAYS,
} = require(path.join(src, "features", "programs", "traineeProgramView.ts"));

// 2 weeks from Mon 17 Aug 2026. Sessions Mon/Wed/Fri.
const tvProgram = (over = {}) => ({
  id: "p1",
  title: "Hypertrophy Block A",
  coachName: "Coach Amine",
  startDateKey: "2026-08-17",
  durationWeeks: 2,
  status: "published",
  weeks: [
    { sessions: [
      { id: "s1", title: "Lower", dayOffset: 0, estimatedMinutes: 55, exercises: [1, 2, 3, 4, 5] },
      { id: "s2", title: "Upper", dayOffset: 2, estimatedMinutes: 60, exercises: [1, 2] },
      { id: "s3", title: "Full body", dayOffset: 4, exercises: [1] },
    ] },
    { sessions: [{ id: "s4", title: "Lower", dayOffset: 7, exercises: [1] }] },
  ],
  ...over,
});
const tvLog = (sessionId, dateKey) => ({
  id: `l-${sessionId}`, sourceType: "program", sourceProgramId: "p1",
  sourceProgramSessionId: sessionId, sourceScheduledDateKey: dateKey,
});

// Wednesday 19 Aug is "today". Monday was done, Friday is upcoming.
const week = traineeWeekRows(tvProgram(), "2026-08-17", "2026-08-19", [tvLog("s1", "2026-08-17")], true);
assert.equal(week.length, 7, "every day of the window is present");
assert.deepEqual(week.map((r) => r.dateKey), [
  "2026-08-17", "2026-08-18", "2026-08-19", "2026-08-20", "2026-08-21", "2026-08-22", "2026-08-23",
]);

// REST IS A FIRST-CLASS ROW, never a gap. An omitted Tuesday reads as a missed
// workout; a row that says "Rest day" reads as what the coach chose.
assert.deepEqual(week.map((r) => r.state), [
  "done", "rest", "today", "rest", "upcoming", "rest", "rest",
]);
assert.equal(week[1].sessionId, null, "a rest day names no session");
assert.equal(week[1].title, null);
assert.equal(week[0].title, "Lower");
assert.equal(week[0].exerciseCount, 5);
assert.equal(week[0].estimatedMinutes, 55);
// Unset duration stays null rather than defaulting to 60.
assert.equal(week[4].estimatedMinutes, null);

// A PAST SESSION WITH NO LOG IS NOT "MISSED". The app records; it does not grade.
const later = traineeWeekRows(tvProgram(), "2026-08-17", "2026-08-21", [], true);
assert.equal(later[0].state, "not_logged", "Monday passed unlogged");
assert.equal(later[2].state, "not_logged");
assert.equal(dayRowLabel("not_logged"), "No workout logged");
// No word in any label grades the person following the plan.
["done", "rest", "today", "upcoming", "not_logged", "unknown"].forEach((state) => {
  assert.equal(/miss|fail|behind|streak|complian|adheren/i.test(dayRowLabel(state)), false, state);
});

// Unreadable logs mean UNKNOWN, not "not done" — the difference between
// "you haven't trained" and "we couldn't check".
const blind = traineeWeekRows(tvProgram(), "2026-08-17", "2026-08-19", [], false);
assert.equal(blind[0].state, "unknown");
assert.equal(blind.some((r) => r.state === "not_logged"), false);
assert.equal(blind[1].state, "rest", "a rest day needs no log to be known");

// Days outside the program are not this program's business.
const tail = traineeWeekRows(tvProgram(), "2026-08-28", "2026-08-31", [], true);
assert.equal(tail.every((r) => r.dateKey <= "2026-08-30"), true, "2 weeks ends 30 Aug");
assert.deepEqual(traineeWeekRows(tvProgram(), "2026-09-10", "2026-09-10", [], true), []);
assert.deepEqual(traineeWeekRows(null, "2026-08-17", "2026-08-19"), []);
assert.deepEqual(traineeWeekRows(tvProgram({ startDateKey: null }), "2026-08-17", "2026-08-19"), []);
assert.doesNotThrow(() => traineeWeekRows(tvProgram(), "nope", "2026-08-19"));

// --- The seven trainee states ---
assert.deepEqual(traineeProgramState(tvProgram(), "2026-08-19", true), { kind: "loading" });
// A FAILED READ IS NOT "NO PROGRAM". Telling a trainee their plan is gone
// because a query failed is the worst available lie on this screen.
assert.deepEqual(traineeProgramState(tvProgram(), "2026-08-19", false, true), { kind: "error" });
assert.notDeepEqual(
  traineeProgramState(tvProgram(), "2026-08-19", false, true),
  traineeProgramState(null, "2026-08-19"),
);
assert.deepEqual(traineeProgramState(null, "2026-08-19"), { kind: "none" });
assert.deepEqual(traineeProgramState(tvProgram({ status: "draft" }), "2026-08-19"), { kind: "none" });

const activeState = traineeProgramState(tvProgram(), "2026-08-19");
assert.equal(activeState.kind, "active");
assert.equal(activeState.weekNumber, 1);
assert.equal(activeState.totalWeeks, 2);
assert.equal(traineeProgramState(tvProgram(), "2026-08-24").weekNumber, 2);

const futureState = traineeProgramState(tvProgram(), "2026-08-10");
assert.equal(futureState.kind, "upcoming");
assert.equal(futureState.startLabel, "Mon, 17 Aug");
assert.equal(traineeProgramState(tvProgram(), "2026-09-01").kind, "completed");
// Boundary days belong to the program, not outside it.
assert.equal(traineeProgramState(tvProgram(), "2026-08-17").kind, "active");
assert.equal(traineeProgramState(tvProgram(), "2026-08-30").kind, "active");
assert.equal(traineeProgramState(tvProgram(), "2026-08-31").kind, "completed");

// A rest day can name what comes next, so "nothing today" is not "nothing".
assert.deepEqual(nextTraineeSession(tvProgram(), "2026-08-18"), {
  dateKey: "2026-08-19", dateLabel: "Wed, 19 Aug", title: "Upper", exerciseCount: 2,
});
assert.equal(nextTraineeSession(tvProgram(), "2026-08-30"), null, "schedule exhausted");
assert.equal(nextTraineeSession(null, "2026-08-18"), null);

// --- Which program the trainee's view is about ---
// The program covering today wins.
assert.equal(selectTraineeProgram([tvProgram()], "2026-08-19").id, "p1");
// A program that has not started yet is still THEIR program. Selecting only
// what covers today made "Starts Mon 17 Aug" unreachable: it read as none.
const notYet = selectTraineeProgram([tvProgram()], "2026-08-10");
assert.equal(notYet.id, "p1");
assert.equal(traineeProgramState(notYet, "2026-08-10").kind, "upcoming");
// Active beats upcoming, even when the upcoming one was assigned later.
const nextBlock = tvProgram({ id: "p2", startDateKey: "2026-08-31", assignedAtMillis: 99 });
assert.equal(selectTraineeProgram([nextBlock, tvProgram({ assignedAtMillis: 1 })], "2026-08-19").id, "p1");
// With nothing active, the NEAREST upcoming start wins, not the newest assignment.
const farBlock = tvProgram({ id: "p3", startDateKey: "2026-10-05", assignedAtMillis: 500 });
assert.equal(selectTraineeProgram([farBlock, nextBlock], "2026-08-10").id, "p2");
// Upcoming beats a finished block.
assert.equal(selectTraineeProgram([tvProgram(), farBlock], "2026-09-01").id, "p3");
// A finished block stays visible briefly, then stops being "your program".
assert.equal(selectTraineeProgram([tvProgram()], "2026-08-31").id, "p1");
assert.equal(traineeProgramState(selectTraineeProgram([tvProgram()], "2026-08-31"), "2026-08-31").kind, "completed");
assert.equal(COMPLETED_PROGRAM_VISIBLE_DAYS, 14);
assert.equal(selectTraineeProgram([tvProgram()], "2026-09-13").id, "p1", "14 days after the 30 Aug end");
assert.equal(selectTraineeProgram([tvProgram()], "2026-09-14"), null, "15 days after: history");
// Drafts, undated and zero-length programs are never selected.
assert.equal(selectTraineeProgram([tvProgram({ status: "draft", startDateKey: "2026-08-31" })], "2026-08-19"), null);
assert.equal(selectTraineeProgram([tvProgram({ startDateKey: null })], "2026-08-19"), null);
assert.equal(selectTraineeProgram([tvProgram({ durationWeeks: 0 })], "2026-08-10"), null);
assert.equal(selectTraineeProgram([], "2026-08-19"), null);
assert.equal(selectTraineeProgram([tvProgram()], "nope"), null);

// The session a date holds — what the "start today" row opens.
assert.equal(programSessionOn(tvProgram(), "2026-08-19").id, "s2");
assert.equal(programSessionOn(tvProgram(), "2026-08-24").id, "s4", "week two, by dayOffset");
assert.equal(programSessionOn(tvProgram(), "2026-08-18"), null, "a rest day holds none");
assert.equal(programSessionOn(null, "2026-08-19"), null);
assert.equal(programSessionOn(tvProgram(), "bad"), null);

// Target RPE survives every set-type switch. Effort is effort — a coach who
// asked for an 8 on a timed plank must not lose it by retyping the set.
["WEIGHT_REPS", "BODYWEIGHT", "REPS_ONLY", "TIME"].forEach((type) => {
  const kept = normalizeSetForType({ type: "WEIGHT_REPS", targetReps: 8, targetWeight: 80, targetRpe: 8 }, type);
  assert.equal(kept.targetRpe, 8, `targetRpe dropped switching to ${type}`);
});
// Still dropped when absent or nonsensical, like every other target.
assert.equal("targetRpe" in normalizeSetForType({ type: "TIME", targetDurationSec: 45 }, "TIME"), false);
assert.equal("targetRpe" in normalizeSetForType({ type: "TIME", targetRpe: 0 }, "TIME"), false);
// An RPE alone does not make a set valid — the type's own fields still gate it.
assert.equal(validateSuggestedSet({ type: "WEIGHT_REPS", targetRpe: 8 }), "needs target reps");
assert.equal(validateSuggestedSet({ type: "TIME", targetDurationSec: 45, targetRpe: 8 }), null);

// ---------------------------------------------------------------------------
// Prescriptions: one set shape, old documents still readable
// ---------------------------------------------------------------------------

const {
  prescriptionSets, isLegacyPrescription, legacySummaryFor,
  parseLegacyReps, parseLegacyRest,
} = require(path.join(src, "features", "workouts", "prescriptionSets.ts"));

// Per-set targets win whenever they exist.
const rxModern = { suggestedSets: [{ type: "WEIGHT_REPS", targetReps: 8, targetWeight: 80, targetRpe: 8 }] };
assert.deepEqual(prescriptionSets(rxModern), rxModern.suggestedSets);
assert.equal(isLegacyPrescription(rxModern), false);

// "4 sets of 10-12" expands to four readable sets. The count and the number
// both came from the coach — this reads what they wrote, it does not invent.
const rxLegacy = { type: "WEIGHT_REPS", targetSets: 4, targetReps: "10-12", restTime: "60s" };
const rxExpanded = prescriptionSets(rxLegacy);
assert.equal(rxExpanded.length, 4);
assert.equal(rxExpanded[0].targetReps, 10);
assert.equal(isLegacyPrescription(rxLegacy), true);
// A legacy prescription never recorded load or effort, so neither is fabricated.
assert.equal("targetWeight" in rxExpanded[0], false);
assert.equal("targetRpe" in rxExpanded[0], false);
// A timed legacy exercise puts its number where a timed set carries it.
assert.equal(prescriptionSets({ type: "TIME", targetSets: 3, targetReps: "45" })[0].targetDurationSec, 45);
// Nothing to read is an empty list, never a placeholder set.
assert.deepEqual(prescriptionSets({}), []);
assert.deepEqual(prescriptionSets({ targetSets: 0, targetReps: "10" }), []);
assert.doesNotThrow(() => prescriptionSets(null));

assert.equal(parseLegacyReps("10-12"), 10);
assert.equal(parseLegacyReps("8 reps"), 8);
assert.equal(parseLegacyReps("AMRAP"), undefined, "no number means no claim");
assert.equal(parseLegacyReps(null), undefined);
assert.equal(parseLegacyRest("60s"), 60);
assert.equal(parseLegacyRest(""), undefined);

// Writing keeps the legacy pair in sync so older clients still read it, and
// reports the real range rather than flattening it to one number.
assert.deepEqual(
  legacySummaryFor([
    { type: "WEIGHT_REPS", targetReps: 8 }, { type: "WEIGHT_REPS", targetReps: 8 },
    { type: "WEIGHT_REPS", targetReps: 6 },
  ]),
  { targetSets: 3, targetReps: "6-8" },
);
assert.deepEqual(
  legacySummaryFor([{ type: "WEIGHT_REPS", targetReps: 10 }, { type: "WEIGHT_REPS", targetReps: 10 }]),
  { targetSets: 2, targetReps: "10" },
);
assert.deepEqual(legacySummaryFor([]), { targetSets: 0, targetReps: "" });

// A coach may leave "Week 1" and "Session 1" exactly as generated. Only the
// PROGRAM needs a name — nothing validates a week or session title, and a
// blank one must never block assignment.
const unnamedParts = validateProgram({
  title: "Hypertrophy",
  startDateKey: "2026-08-17",
  durationWeeks: 1,
  weeks: [{
    weekNumber: 1,
    title: "",
    sessions: [{
      title: "", sessionNumber: 1, dayOffset: 0, estimatedMinutes: 60,
      exercises: [{ name: "Squat", suggestedSets: [{ type: "WEIGHT_REPS", targetReps: 8, targetWeight: 80 }] }],
    }],
  }],
});
assert.deepEqual(unnamedParts, [], "blank week/session titles must not block assignment");

// An assigned session opens LOADED with the coach's numbers, so the client
// lifts rather than types. Targets are kept beside them for the coach's review.
const loadedSession = prefillWorkoutFromSession(
  {
    id: "s1", title: "Upper",
    exercises: [{
      name: "Bench press",
      restTimeSec: 120,
      suggestedSets: [{ type: "WEIGHT_REPS", targetReps: 8, targetWeight: 60, targetRpe: 8 }],
    }],
  },
  "p1", "2026-08-19",
);
const loadedSet = loadedSession.exercises[0].sets[0];
assert.equal(loadedSet.reps, 8, "reps must open loaded");
assert.equal(loadedSet.weight, 60, "weight must open loaded");
assert.equal(loadedSet.rpe, "8", "asked RPE must open loaded");
// The ask survives beside the value, or the coach's comparison loses its left side.
assert.equal(loadedSet.targetReps, 8);
assert.equal(loadedSet.targetWeight, 60);
assert.equal(loadedSet.targetRpe, 8);
// NOTHING IS COMPLETE. A seeded value is a starting point, not a claim the
// work was done — it counts only once the client ticks the set.
assert.equal(loadedSet.isCompleted, false);

// A target the coach never set seeds nothing. No invented load, no invented effort.
const sparseLoaded = prefillWorkoutFromSession(
  { id: "s2", title: "X", exercises: [{ name: "Plank", suggestedSets: [{ type: "TIME", targetDurationSec: 45 }] }] },
  "p1", "2026-08-19",
).exercises[0].sets[0];
assert.equal(sparseLoaded.durationSec, 45);
assert.equal("weight" in sparseLoaded, false);
assert.equal("rpe" in sparseLoaded, false);

// THE ASK STATES ITS UNIT. A bare "asked 28" does not say reps, seconds or
// kilos — which is how a wrong value survives a coach looking straight at it.
const askOf = (exercises) =>
  resolveWorkoutReviewPlan(
    { sourceType: "program", sourceProgramId: "p", sourceProgramSessionId: "s", sourceScheduledDateKey: "2026-08-18" },
    [{ id: "p", weeks: [{ sessions: [{ id: "s", title: "S", exercises }] }] }],
    "2026-08-18",
  ).plannedExercises[0].targetReps;

assert.equal(askOf([{ name: "Bench", suggestedSets: [{ type: "WEIGHT_REPS", targetReps: 8 }] }]), "8 reps");
// The load is part of the ask, so the coach reads it on the same line.
assert.equal(
  askOf([{ name: "Bench", suggestedSets: [
    { type: "WEIGHT_REPS", targetReps: 8, targetWeight: 60 },
    { type: "WEIGHT_REPS", targetReps: 8, targetWeight: 60 },
  ] }]),
  "8 reps × 60kg",
);
// A TIMED set keeps its ask in targetDurationSec, and used to show nothing.
assert.equal(askOf([{ name: "Plank", suggestedSets: [{ type: "TIME", targetDurationSec: 45 }] }]), "45s");
// Varied sets are spelled out rather than averaged.
assert.equal(
  askOf([{ name: "Squat", suggestedSets: [
    { type: "WEIGHT_REPS", targetReps: 8 }, { type: "WEIGHT_REPS", targetReps: 6 },
  ] }]),
  "8 / 6 reps",
);
// Nothing prescribed states no ask at all, rather than a zero.
assert.equal(askOf([{ name: "X", suggestedSets: [] }]), null);
assert.equal(askOf([{ name: "X", suggestedSets: [{ type: "WEIGHT_REPS" }] }]), null);

// A coach opens an exercise to ask "did the third set hold up?" — a question
// no aggregate answers. `topWeight` and an average hide exactly the set that
// went wrong, so the review carries the pairing set by set.
const setDetail = buildSessionReview(
  [{ name: "Bench", sets: [
    { reps: 8, weight: 60, rpe: "7", isCompleted: true },
    { reps: 8, weight: 60, rpe: "8", isCompleted: true },
    { reps: 5, weight: 60, rpe: "10", isCompleted: true },
  ] }],
  [{ name: "Bench", targetSets: 4, plannedSets: [
    { targetReps: 8, targetWeight: 60, targetRpe: 8 },
    { targetReps: 8, targetWeight: 60, targetRpe: 8 },
    { targetReps: 8, targetWeight: 60, targetRpe: 8 },
    { targetReps: 8, targetWeight: 60, targetRpe: 8 },
  ] }],
).rows[0];

assert.equal(setDetail.sets.length, 4, "every asked set has a row, done or not");
// The set that went wrong is visible instead of averaged away.
assert.equal(setDetail.sets[2].plannedReps, 8);
assert.equal(setDetail.sets[2].loggedReps, 5);
assert.equal(setDetail.sets[2].loggedRpe, 10);
assert.equal(setDetail.sets[2].plannedRpe, 8);
// A prescribed set with no log is named, not dropped.
assert.equal(setDetail.sets[3].missed, true);
assert.equal(setDetail.sets[3].loggedReps, null);
assert.equal(setDetail.sets[0].missed, false);

// Work the client added beyond the plan is marked as theirs, not as a deviation.
const extraSets = buildSessionReview(
  [{ name: "Curl", sets: [
    { reps: 12, weight: 15, isCompleted: true },
    { reps: 12, weight: 15, isCompleted: true },
  ] }],
  [{ name: "Curl", targetSets: 1, plannedSets: [{ targetReps: 12, targetWeight: 15 }] }],
).rows[0];
assert.equal(extraSets.sets.length, 2);
assert.equal(extraSets.sets[1].extra, true);
assert.equal(extraSets.sets[1].plannedReps, null);

// An unplanned exercise still opens — every logged set gets a row.
const unplannedDetail = buildSessionReview(
  [{ name: "Face pull", sets: [{ reps: 15, weight: 15, isCompleted: true }] }],
  [],
).rows[0];
assert.equal(unplannedDetail.sets.length, 1);
assert.equal(unplannedDetail.sets[0].extra, true);

// Sets the client typed into but never ticked are not performance.
const untickedDetail = buildSessionReview(
  [{ name: "Row", sets: [{ reps: 10, weight: 40, isCompleted: false }] }],
  [{ name: "Row", targetSets: 1, plannedSets: [{ targetReps: 10 }] }],
).rows[0];
assert.equal(untickedDetail.sets[0].missed, true, "typed but not ticked is not done");

// Onboarding must survive stepping back. The stored `YYYY-MM-DD` has to make
// the round trip through three number pickers unchanged.
const { parseBirthday, formatBirthday } = require(path.join(src, "features", "onboarding", "birthday.ts"));

assert.deepEqual(parseBirthday("1994-03-07"), { day: 7, month: 3, year: 1994 });
assert.equal(formatBirthday({ day: 7, month: 3, year: 1994 }), "1994-03-07", "zero-padded");
assert.equal(formatBirthday(parseBirthday("2000-01-01")), "2000-01-01", "round trip is lossless");

// Unreadable input yields null so the caller falls back, rather than applying a
// half-parsed date that silently changes the user's answer.
["", null, undefined, "1994-3-7", "07/03/1994", "not a date"].forEach((bad) => {
  assert.equal(parseBirthday(bad), null, `accepted ${String(bad)}`);
});
// An impossible day is rejected, not rolled forward into March.
assert.equal(parseBirthday("2001-02-30"), null);
assert.equal(parseBirthday("1994-13-01"), null);
assert.equal(parseBirthday("1994-00-10"), null);

// A picker returns a Date at LOCAL midnight. `toISOString()` would convert to
// UTC first and hand back the previous day for anyone west of Greenwich — the
// same timezone bug the read side was fixed for, re-entering through writes.
const {
  dateToKey, keyToDate, initialPickerDate, checkDateBounds,
} = require(path.join(src, "features", "shared", "dateFieldValue.ts"));

assert.equal(dateToKey(new Date(2026, 7, 18)), "2026-08-18");
assert.equal(dateToKey(new Date(2026, 0, 5)), "2026-01-05", "zero-padded");
// Local midnight on the 18th must never report the 17th, whatever the offset.
assert.equal(dateToKey(new Date(2026, 7, 18, 0, 0, 0)), "2026-08-18");
assert.equal(dateToKey(new Date(2026, 7, 18, 23, 59, 59)), "2026-08-18", "late in the day is the same day");
assert.equal(dateToKey(null), null);
assert.equal(dateToKey(new Date("nonsense")), null);

// And back, at local midnight so the picker opens on the day it displays.
const round = keyToDate("2026-08-18");
assert.equal(round.getFullYear(), 2026);
assert.equal(round.getMonth(), 7);
assert.equal(round.getDate(), 18);
assert.equal(dateToKey(keyToDate("2026-08-18")), "2026-08-18", "round trip is lossless");
assert.equal(keyToDate("2026-13-40"), null);
assert.equal(keyToDate(""), null);

// Seeding: current value wins, then the fallback, then today.
assert.equal(dateToKey(initialPickerDate("2026-08-18", "2026-01-01")), "2026-08-18");
assert.equal(dateToKey(initialPickerDate("", "2026-01-01")), "2026-01-01");
assert.equal(dateToKey(initialPickerDate("", null, new Date(2026, 4, 9))), "2026-05-09");

// Out-of-range is REFUSED WITH A REASON, never clamped. Silently moving a date
// puts a session on a day the coach never chose.
assert.deepEqual(checkDateBounds("2026-08-18", "2026-08-17", "2026-08-23"), { ok: true });
assert.equal(checkDateBounds("2026-08-16", "2026-08-17", "2026-08-23").ok, false);
assert.match(checkDateBounds("2026-08-16", "2026-08-17", null).message, /from Mon, 17 Aug onwards/);
assert.match(checkDateBounds("2026-08-24", null, "2026-08-23").message, /up to Sun, 23 Aug/);
// Boundaries are inside the window.
assert.deepEqual(checkDateBounds("2026-08-17", "2026-08-17", "2026-08-23"), { ok: true });
assert.deepEqual(checkDateBounds("2026-08-23", "2026-08-17", "2026-08-23"), { ok: true });
// No bounds means anything real is allowed; an impossible date never is.
assert.deepEqual(checkDateBounds("2026-08-18"), { ok: true });
assert.equal(checkDateBounds("2026-02-30").ok, false);

// Rest was stored two ways: `restTimeSec` as a number on programs, `restTime`
// as free text on prescriptions. Seconds is the only form that survives
// arithmetic, and the string is now generated rather than typed.
const {
  parseRestSeconds, formatRest, restToLegacyString, stepRest, REST_MAX_SEC,
} = require(path.join(src, "features", "shared", "restValue.ts"));

assert.equal(parseRestSeconds(90), 90);
assert.equal(parseRestSeconds("90"), 90);
assert.equal(parseRestSeconds("90s"), 90);
assert.equal(parseRestSeconds("  120s "), 120);
// "1 min" is sixty seconds. Reading the 1 as one second turned a two-minute
// rest into a rounding error, and the old free-text field accepted it happily.
assert.equal(parseRestSeconds("1 min"), 60);
assert.equal(parseRestSeconds("2m"), 120);
assert.equal(parseRestSeconds("1.5 min"), 90);
// Nothing usable is undefined, never zero — zero is a prescription of no rest.
[null, undefined, "", "   ", "a bit", 0, -30, Number.NaN].forEach((bad) => {
  assert.equal(parseRestSeconds(bad), undefined, `accepted ${String(bad)}`);
});

// Spoken the way a coach says it.
assert.equal(formatRest(45), "45s");
assert.equal(formatRest(60), "1 min");
assert.equal(formatRest(90), "1 min 30s");
assert.equal(formatRest(180), "3 min");
assert.equal(formatRest(0), null);
assert.equal(formatRest(undefined), null);

// The legacy string is generated, so it is always the same shape.
assert.equal(restToLegacyString(90), "90s");
assert.equal(restToLegacyString(undefined), "");
assert.equal(parseRestSeconds(restToLegacyString(90)), 90, "round trip is lossless");

// Stepping stays in a sane band and can clear back to unset.
assert.equal(stepRest(60, 15), 75);
assert.equal(stepRest(undefined, 15), 15);
assert.equal(stepRest(15, -15), undefined, "stepping to zero clears it");
assert.equal(stepRest(undefined, -15), undefined);
assert.equal(stepRest(REST_MAX_SEC, 15), REST_MAX_SEC, "capped");

// REPS_ONLY is no longer OFFERED, but must stay READABLE: documents already in
// the field carry it, and dropping support would blank their sets.
assert.equal(validateSuggestedSet({ type: "REPS_ONLY", targetReps: 12 }), null);
assert.equal(validateSuggestedSet({ type: "REPS_ONLY" }), "needs target reps");
// It required exactly the same field as BODYWEIGHT — the same rule under two
// names, which is why the picker was asking coaches to choose between them.
assert.equal(
  validateSuggestedSet({ type: "REPS_ONLY", targetReps: 12 }),
  validateSuggestedSet({ type: "BODYWEIGHT", targetReps: 12 }),
);
// Retyping a legacy set keeps its reps rather than discarding them.
assert.deepEqual(
  normalizeSetForType({ type: "REPS_ONLY", targetReps: 12, targetRpe: 7 }, "BODYWEIGHT"),
  { type: "BODYWEIGHT", targetReps: 12, targetRpe: 7 },
);
// And it still renders, so an old exercise is not blank in a review.
assert.equal(
  exerciseSummary({ name: "Pull-up", suggestedSets: [{ type: "REPS_ONLY", targetReps: 10 }] }).hasIssue,
  false,
);

// ---------------------------------------------------------------------------
// volumeFormat
//
// The live stat card is a fixed third of the row. The exact figure stopped
// fitting at four digits and rendered as "30…" — a truncated number that still
// looks like a number, which is worse than a rounded one.
// ---------------------------------------------------------------------------
const { formatVolume: vfFormatVolume } = require(path.join(src, "features", "workouts", "volumeFormat.ts"));

// Exact below a thousand: at that scale the precision is still readable.
assert.equal(vfFormatVolume(300), "300");
assert.equal(vfFormatVolume(999), "999");

// Compact above it, one decimal while that decimal still means something.
assert.equal(vfFormatVolume(1000), "1k");
assert.equal(vfFormatVolume(4500), "4.5k");
assert.equal(vfFormatVolume(4560), "4.6k");

// No decimal past 10k — "24.3k" is noise in a glanceable stat, and the extra
// glyph is exactly what costs the fit.
assert.equal(vfFormatVolume(12345), "12k");
assert.equal(vfFormatVolume(150000), "150k");

// Rounded BEFORE the threshold test. Testing first sends 999.6 down the exact
// branch, which rounds to "1000" — the four-digit string this exists to avoid.
assert.equal(vfFormatVolume(999.6), "1k");

// `4.0k` reads as false precision.
assert.equal(vfFormatVolume(4000), "4k");
assert.equal(vfFormatVolume(9999), "10k");

// Absent or nonsensical input is zero, never "NaN" on a card.
[0, -5, null, undefined, NaN, "x"].forEach((bad) => {
  assert.equal(vfFormatVolume(bad), "0", `formatVolume(${String(bad)})`);
});

// The whole point: it must fit. Five characters is the budget at 30pt in a
// third of a 360dp screen.
[0, 1, 999, 1000, 4500, 9999, 12345, 99999, 150000, 999999].forEach((value) => {
  assert.ok(
    vfFormatVolume(value).length <= 5,
    `formatVolume(${value}) = "${vfFormatVolume(value)}" is wider than 5 chars`
  );
});

// ---------------------------------------------------------------------------
// sessionRow
//
// `requireDate` exists, but templates no longer use it: a template is laid out
// against a real start date like any program, and only the day offsets are
// saved. Both arms are asserted so the flag cannot rot unnoticed.
// ---------------------------------------------------------------------------
{
  const bare = { id: "s1", sessionNumber: 1, title: "", dayOffset: 0, estimatedMinutes: 60, exercises: [] };
  const withWork = { ...bare, exercises: [{ name: "Squat", suggestedSets: [{ type: "WEIGHT_REPS", targetReps: 5 }] }] };

  // No date, and one is required: that is the first thing to fix.
  assert.equal(sessionRow(bare, "").missing, "Pick a date");
  // Dated but empty: the real gap is reported.
  assert.equal(sessionRow(bare, "2026-08-20").missing, "No exercises yet");
  // Dated and filled: complete.
  assert.equal(sessionRow(withWork, "2026-08-20").missing, null);
  // The opt-out still works for any caller that has no dates at all.
  assert.equal(sessionRow(bare, "", false).missing, "No exercises yet");
}

// ---------------------------------------------------------------------------
// templateSummary
//
// Every template list assumed the WORKOUT shape — a flat `data.exercises`
// array — so a program template, whose exercises live three levels down in
// weeks[].sessions[].exercises[], reported "0 exercises" while plainly having
// some.
// ---------------------------------------------------------------------------
const { templateSummary: tsSummary } = require(path.join(src, "features", "plans", "templateSummary.ts"));

{
  const session = (n) => ({ exercises: Array.from({ length: n }, () => ({ name: "Squat" })) });

  // The reported bug: a program with one exercise, counted through the tree.
  assert.equal(
    tsSummary({ type: "program", data: { weeks: [{ sessions: [session(1)] }] } }),
    "1 week · 1 session · 1 exercise",
  );

  // Plurals, and exercises summed across every session of every week.
  assert.equal(
    tsSummary({ type: "program", data: { weeks: [{ sessions: [session(3), session(2)] }, { sessions: [session(4)] }] } }),
    "2 weeks · 3 sessions · 9 exercises",
  );

  // Counted from the stored weeks, NOT from `durationWeeks` — the two disagree
  // when a coach shortens a program after building it.
  assert.equal(
    tsSummary({ type: "program", data: { durationWeeks: 12, weeks: [{ sessions: [session(1)] }] } }),
    "1 week · 1 session · 1 exercise",
  );

  // Empty and malformed programs say so rather than counting nothing as zero.
  assert.equal(tsSummary({ type: "program", data: { weeks: [] } }), "Empty program");
  assert.equal(tsSummary({ type: "program", data: {} }), "Empty program");
  assert.equal(tsSummary({ type: "program" }), "Empty program");

  // Workouts keep their existing shape.
  assert.equal(tsSummary({ type: "workout", data: { exercises: [1, 2, 3] } }), "3 exercises");
  assert.equal(tsSummary({ type: "workout", data: { exercises: [1] } }), "1 exercise");
  assert.equal(tsSummary({ type: "workout", data: {} }), "No exercises yet");

  // A meal with no macros is not "0 kcal" — that would state a measurement.
  assert.equal(tsSummary({ type: "meal", data: { macros: { calories: 480, protein: 40 } } }), "480 kcal · 40g protein");
  assert.equal(tsSummary({ type: "meal", data: { macros: {} } }), "No macros set");
  assert.equal(tsSummary({ type: "meal", data: {} }), "No macros set");
}

// ---------------------------------------------------------------------------
// toSafeDate — a date key is a calendar day, never UTC midnight
// ---------------------------------------------------------------------------
{
  const { toSafeDate } = require(path.join(src, "utils", "chartFilters.ts"));
  const due = toSafeDate("2026-09-25");
  // Whatever zone this runs in, the local calendar day is the one named.
  assert.equal(due.getFullYear(), 2026);
  assert.equal(due.getMonth(), 8);
  assert.equal(due.getDate(), 25);
  // Instants are untouched.
  assert.equal(toSafeDate("2026-09-25T10:00:00.000Z").toISOString(), "2026-09-25T10:00:00.000Z");
  assert.equal(toSafeDate({ toDate: () => new Date(5) }).getTime(), 5);
  assert.equal(toSafeDate(null).getTime(), 0);
}

// ---------------------------------------------------------------------------
// Translations — every key any screen asks for exists in EN/FR/AR
// ---------------------------------------------------------------------------
{
  const i18nDir = path.join(src, "i18n");
  // Every feature string table, found rather than listed, so a new one is
  // checked the day it is added.
  const tables = fs.readdirSync(i18nDir)
    .filter((file) => /Strings\.ts$/.test(file))
    .map((file) => Object.values(require(path.join(i18nDir, file)))[0]);
  assert.ok(tables.length >= 6, "string tables were not found");
  // What the app actually loads: resources.ts, which spreads every table.
  const { resources } = require(path.join(i18nDir, "resources.ts"));
  // The tables share one namespace at runtime, so they must never collide —
  // with each other OR with the flat keys written directly in resources.ts
  // (`language`, `sets`, …), which a spread would silently overwrite.
  const tableKeys = new Set(tables.flatMap((table) => Object.keys(table.en)));
  const baseKeys = Object.keys(resources.en.translation).filter((key) => !tableKeys.has(key));
  const seenKeys = new Set(baseKeys);
  tables.forEach((table) => Object.keys(table.en).forEach((key) => {
    assert.equal(seenKeys.has(key), false, `duplicate top-level i18n key: ${key}`);
    seenKeys.add(key);
  }));
  const resourcesSource = fs.readFileSync(path.join(i18nDir, "resources.ts"), "utf8");
  tables.forEach((table) => Object.keys(table.en).forEach((key) =>
    assert.equal(new RegExp(`^\\s+${key}:`, "m").test(resourcesSource), false,
      `i18n key "${key}" is written directly in resources.ts and also in a string table`)));
  const strings = Object.fromEntries(
    ["en", "fr", "ar"].map((lang) => [lang, resources[lang].translation]),
  );
  tables.forEach((table) => Object.keys(table.en).forEach((key) =>
    ["en", "fr", "ar"].forEach((lang) =>
      assert.ok(key in strings[lang], `${key} is not merged into resources.ts for ${lang}`))));
  const {
    formatClientProgramDate: fmtDate,
    programDateRangeLabel: fmtRange,
  } = require(path.join(src, "features", "programs", "programDateInput.ts"));
  const lookup = (obj, key) => key.split(".").reduce((acc, part) => (acc ? acc[part] : undefined), obj);

  const sourceFiles = [];
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(ts|tsx)$/.test(entry.name) && !full.startsWith(i18nDir)) sourceFiles.push(full);
  });
  walk(src);

  // TypeScript types the string tables, but not the key passed to t(). A typo
  // there renders the raw key on screen, in every language, with no error.
  // Only files that actually use i18next are scanned: constants/exercises.ts
  // has its own unrelated `t()`.
  let checkedKeys = 0;
  sourceFiles.forEach((file) => {
    const source = fs.readFileSync(file, "utf8");
    if (!/react-i18next|useLocaleFormat|from "\.\.\/i18n"|from "\.\.\/\.\.\/i18n"/.test(source)) return;
    const rel = path.relative(src, file);
    for (const match of source.matchAll(/\b(?:t|tr)\("([^"]+)"/g)) {
      checkedKeys += 1;
      ["en", "fr", "ar"].forEach((lang) =>
        assert.equal(typeof lookup(strings[lang], match[1]), "string", `${lang}: ${match[1]} (${rel})`));
    }
    for (const match of source.matchAll(/tCount\(\s*"([^"]+)"/g)) {
      checkedKeys += 1;
      ["en", "fr", "ar"].forEach((lang) => ["one", "other"].forEach((form) =>
        assert.equal(typeof lookup(strings[lang], `${match[1]}.${form}`), "string", `${lang}: ${match[1]}.${form} (${rel})`)));
    }
  });
  assert.ok(checkedKeys > 300, `only ${checkedKeys} translation keys were found — is the scan broken?`);

  // Auth errors name their key indirectly: `new AuthError("x")` and the
  // Firebase code map both resolve to `auth.errors.x`.
  const authSource = fs.readFileSync(path.join(src, "services", "auth.ts"), "utf8");
  const authKeys = [
    ...[...authSource.matchAll(/new AuthError\("(\w+)"\)/g)].map((m) => m[1]),
    ...[...authSource.matchAll(/"auth\/[a-z-]+":\s*"(\w+)"/g)].map((m) => m[1]),
    "generic",
  ];
  assert.ok(authKeys.length > 15, "auth error keys were not found");
  authKeys.forEach((key) => ["en", "fr", "ar"].forEach((lang) =>
    assert.equal(typeof strings[lang].auth.errors[key], "string", `${lang}: auth.errors.${key}`)));

  // Dynamic keys: every value a template-literal key can be built from.
  const dynamic = {
    programDay: ["done", "rest", "today", "upcoming", "not_logged", "unknown"],
    "coachPrograms.lifecycle": ["active", "upcoming", "completed", "superseded", "unscheduled"],
    "checkIn.area": ["neck", "shoulders", "chest", "upper_back", "lower_back", "arms", "core", "glutes", "quads", "hamstrings", "calves"],
    "exerciseCard.type": ["WEIGHT_REPS", "TIME", "BODYWEIGHT", "REPS_ONLY"],
    "intake.level": ["Beginner", "Intermediate", "Advanced"],
    "nutritionIntake.activity": ["Sedentary", "Moderate", "Active"],
    "progress.tab": ["Daily", "Insights", "Metrics", "Photos"],
    programLevel: ["BEGINNER", "INTERMEDIATE", "ADVANCED"],
    tabs: ["Home", "Workouts", "Nutrition", "Progress", "Chat", "CoachHome", "CoachClients", "CoachLibrary", "CoachInbox", "CoachProfile"],
    "coachDash.fortnight": ["logged", "plannedNotLogged", "rest", "noPlan", "unknown"],
    // goalLabel(): every goal id onboarding can store.
    "onboarding.goal": ["lose_weight.title", "build_muscle.title", "get_fit.title", "athletic_performance.title"],
    // specialtyKey(): every specialty a coach can pick has a label.
    specialty: require(path.join(src, "features", "coaching", "specialties.ts")).COACH_SPECIALTIES
      .map((value) => value.replace(/\s+/g, "_")),
  };
  Object.entries(dynamic).forEach(([base, values]) => values.forEach((value) =>
    ["en", "fr", "ar"].forEach((lang) =>
      assert.equal(typeof lookup(strings[lang], `${base}.${value}`), "string", `${lang}: ${base}.${value}`))));

  // English dates are unchanged by the locale parameter.
  assert.equal(fmtDate("2026-08-17"), "Mon, 17 Aug");
  assert.equal(fmtDate("2026-08-17", "en"), "Mon, 17 Aug");
  assert.equal(fmtRange("2026-08-17", "2026-08-30", "en"), "17 Aug – 30 Aug");
  // Other languages localise, and stay on the date key's own day.
  assert.match(fmtDate("2026-08-17", "fr-FR"), /17/);
  assert.match(fmtDate("2026-08-17", "fr-FR"), /lun/i);
  // Arabic keeps Western digits (Tunisian usage), never ١٧.
  assert.match(fmtDate("2026-08-17", "ar-TN-u-nu-latn"), /17/);
  assert.doesNotMatch(fmtDate("2026-08-17", "ar-TN-u-nu-latn"), /[٠-٩]/);
  assert.equal(fmtDate("bad", "fr-FR"), null);
}

// Deleting a photo must also withdraw it from the coach.
{
  const { photoRemovalEffect } = require(path.join(src, "features", "progress", "photoRemoval.ts"));
  const base = { photoId: "p1", photoUrl: "https://x/1.jpg" };
  // The shared photo, while others remain that day: the case that leaked.
  assert.deepEqual(
    photoRemovalEffect({ ...base, othersRemain: true, sharedPhotoId: "p1", sharedPhotoUrl: "https://x/1.jpg" }),
    { clearPresence: false, clearShared: true });
  // The shared photo, and the last one.
  assert.deepEqual(
    photoRemovalEffect({ ...base, othersRemain: false, sharedPhotoId: "p1", sharedPhotoUrl: "https://x/1.jpg" }),
    { clearPresence: true, clearShared: true });
  // A different photo is shared: deleting this one must not withdraw it.
  assert.deepEqual(
    photoRemovalEffect({ ...base, othersRemain: true, sharedPhotoId: "p2", sharedPhotoUrl: "https://x/2.jpg" }),
    { clearPresence: false, clearShared: false });
  // Matched by link when the id is missing.
  assert.equal(photoRemovalEffect({ ...base, othersRemain: true, sharedPhotoUrl: "https://x/1.jpg" }).clearShared, true);
  // Nothing shared.
  assert.deepEqual(photoRemovalEffect({ ...base, othersRemain: false }), { clearPresence: true, clearShared: false });
}

// Weekly weight averages, on the client's calendar.
{
  const { buildWeightTrend } = require(path.join(src, "features", "coaching", "weightTrend.ts"));
  const today = "2026-09-14";
  const trend = buildWeightTrend([
    { date: "2026-09-14", weight: 80 }, { date: "2026-09-08", weight: 81 },
    { date: "2026-09-07", weight: 82 }, { date: "2026-09-01", weight: 81.4 },
    { date: "2026-08-31", weight: 120 },   // 14 days back: outside both weeks
    { date: "2026-09-14", weight: 99 },    // older duplicate of the same day
    { date: "2026-09-10" }, { date: "bad", weight: 50 },
  ], today);
  assert.deepEqual(trend, {
    currentAverage: 80.5, currentCount: 2, previousAverage: 81.7, previousCount: 2, changeKg: -1.2,
  });
  // One reading a week is not an average, so no change is stated.
  assert.equal(buildWeightTrend([{ date: today, weight: 80 }, { date: "2026-09-05", weight: 82 }], today).changeKg, null);
  assert.equal(buildWeightTrend([], today).currentAverage, null);
  assert.equal(buildWeightTrend([], ""), null);
}

// The coach sees what the client reported, and can tell "none" from "not asked".
{
  const { buildClientBackground } = require(path.join(src, "features", "coaching", "clientBackground.ts"));
  const answered = buildClientBackground({
    injuries: "Torn ACL", healthIssues: "None", workoutProfileCompleted: true, nutritionProfileCompleted: true,
    medical: { allergies: "Peanuts", medications: "None" },
    nutrition: { specificDishes: "No specific preferences", supplements: "Creatine" },
  });
  assert.deepEqual(answered.health, [{ key: "injuries", value: "Torn ACL" }, { key: "allergies", value: "Peanuts" }]);
  assert.deepEqual(answered.context, [{ key: "supplements", value: "Creatine" }]);
  const blank = buildClientBackground({});
  assert.deepEqual([blank.health.length, blank.trainingAnswered, blank.nutritionAnswered], [0, false, false]);
  for (const lang of ["en", "fr", "ar"]) {
    const { resources } = require(path.join(src, "i18n", "resources.ts"));
    for (const key of ["injuries", "conditions", "allergies", "medications", "experience", "lastTrained", "workHours", "sleep", "food", "supplements"]) {
      assert.equal(typeof resources[lang].translation.clientBackground[key], "string", `${lang}: ${key}`);
    }
  }
}

// A PR has to beat something, and 1RM is not estimated from high-rep sets.
{
  const perf = require(path.join(src, "features", "workouts", "workoutPerformance.ts"));
  const log = (reps, weight) => [{ name: "Squat", sets: [{ type: "WEIGHT_REPS", reps, weight, isCompleted: true }] }];
  assert.equal(perf.detectWorkoutPersonalRecords(log(5, 100), []).length, 0);
  assert.equal(perf.detectWorkoutPersonalRecords(log(30, 60), [{ exercises: log(5, 100) }]).length, 0);
  assert.equal(perf.detectWorkoutPersonalRecords(log(5, 110), [{ exercises: log(5, 100) }]).length, 1);
  assert.equal(perf.estimateOneRepMax({ reps: 37, weight: 50 }), 0);
  assert.equal(Math.round(perf.estimateOneRepMax({ reps: 1, weight: 100 })), 100);
}

// An exercise is the same exercise in every language it can be saved in.
{
  const names = require(path.join(src, "features", "workouts", "exerciseNames.ts"));
  const perf = require(path.join(src, "features", "workouts", "workoutPerformance.ts"));
  const { buildSessionReview: review } = require(path.join(src, "features", "coaching", "sessionReview.ts"));
  const { EXERCISE_LIBRARY: library } = require(path.join(src, "constants", "exercises.ts"));
  const owner = new Map();
  for (const exercise of library) {
    for (const lang of ["en", "fr", "ar"]) {
      const name = exercise.name[lang];
      assert.ok(name, `${exercise.id} has no ${lang} name`);
      assert.equal(names.exerciseKey(name), `library:${exercise.id}`, `${name} must belong to one exercise`);
      assert.ok(!owner.has(name) || owner.get(name) === exercise.id);
      owner.set(name, exercise.id);
    }
  }
  const bench = library.find((exercise) => exercise.id === "e1").name;
  const done = (name, weight) => [{ name, sets: [{ type: "WEIGHT_REPS", reps: 5, weight, isCompleted: true }] }];
  for (const saved of [bench.fr, bench.ar, `  ${bench.en.toUpperCase()} `]) {
    const history = [{ name: "Push", exercises: done(saved, 90) }];
    assert.equal(perf.getLatestExercisePerformance(bench.en, history)?.sets[0].weight, 90);
    assert.ok(perf.getBestEstimatedOneRepMaxForExercise(bench.en, history) > 90);
    assert.equal(perf.detectWorkoutPersonalRecords(done(bench.en, 100), history).length, 1);
    const compared = review(done(saved, 90), [{ name: bench.en, targetSets: 1, targetReps: "5" }]);
    assert.deepEqual([compared.notDone.length, compared.rows[0].plannedSets], [0, 1]);
    assert.equal(names.exerciseLabel(saved), bench.en);
  }
  // Typed names stay as written, and are not mistaken for a library exercise.
  assert.equal(names.exerciseLabel("My bench press"), "My bench press");
  assert.notEqual(names.exerciseKey("My bench press"), names.exerciseKey(bench.en));
  assert.equal(names.exerciseLabel(undefined), "");
}

// One meal must never become a whole day's target.
{
  const { isDailyTarget, nutritionPlanKind } = require(path.join(src, "features", "nutrition", "dailyTargets.ts"));
  assert.equal(nutritionPlanKind({ calories: 550, protein: 35, carbs: 60, fats: 15 }), "single_meal");
  assert.equal(nutritionPlanKind({ calories: 0 }), "guidelines");
  assert.equal(nutritionPlanKind(undefined), "guidelines");
  assert.equal(nutritionPlanKind({ calories: 2100 }), "daily_targets");
  assert.equal(isDailyTarget({ calories: 999 }), false);
  // Everything Fytrak calculates itself must still count as a daily target.
  assert.equal(isDailyTarget(boundaryPlan), true);
  const { resources } = require(path.join(src, "i18n", "resources.ts"));
  for (const lang of ["en", "fr", "ar"]) for (const kind of ["daily_targets", "single_meal", "guidelines"]) {
    const strings = resources[lang].translation;
    assert.equal(typeof strings.nutrition.planAction[kind].todo, "string", `${lang}: ${kind}`);
    assert.equal(typeof strings.nutrition.planAction[kind].done, "string", `${lang}: ${kind}`);
    assert.equal(typeof strings.coachNutrition.planKind[kind], "string", `${lang}: ${kind}`);
  }
}

/* Numbers typed on French and Arabic keyboards, and food amounts. */
{
  const { parseDecimal } = require(path.join(src, "utils", "decimal.ts"));
  assert.equal(parseDecimal("62.5"), 62.5);
  assert.equal(parseDecimal("62,5"), 62.5, "a French decimal comma is a decimal point");
  assert.equal(parseDecimal("\u0666\u0662\u066B\u0665"), 62.5, "Arabic digits are digits");
  assert.equal(parseDecimal("62."), 62, "mid-typing is still a number");
  for (const bad of ["", " ", "-300", "1,2,3", "abc", "."]) assert.equal(parseDecimal(bad), null, `"${bad}" is not an amount`);

  const { baseAmount, macrosForAmount } = require(path.join(src, "features", "nutrition", "foodPortion.ts"));
  const couscous = { calories: 361, protein: 12, carbs: 72, fats: 1.5 };
  assert.deepEqual(macrosForAmount(couscous, "100g", baseAmount("100g")), { calories: 361, protein: 12, carbs: 72, fats: 2 });
  assert.equal(macrosForAmount(couscous, "100g", 250).calories, 903, "250 g is two and a half times the label");
  assert.equal(macrosForAmount({ ...couscous, calories: 420 }, "serving", 2).calories, 840);
}

// A day has several meals: a later one must not hide the earlier ones.
{
  const { selectNutritionItems } = require(path.join(src, "features", "plans", "planAdapters.ts"));
  const item = (id, calories, at, extra = {}) => ({ id, macros: { calories }, publishedAt: at, ...extra });
  const ids = (items) => selectNutritionItems(items).map((entry) => entry.id);
  const day = [item("lunch", 550, 4), item("old targets", 1800, 1), item("breakfast", 400, 3), item("targets", 2000, 2), item("note", 0, 5)];
  assert.deepEqual(ids(day), ["targets", "note", "breakfast", "lunch"]);
  assert.deepEqual(ids([...day, item("adjusted", 500, 6, { replacesDay: true })]), ["adjusted"], "Adjust plan replaces the day");
  assert.deepEqual(ids([item("adjusted", 500, 1, { replacesDay: true }), item("later", 300, 2)]), ["adjusted", "later"]);
  assert.deepEqual(ids([item("draft", 500, 1, { status: "draft" })]), []);
}

// ---------------------------------------------------------------------------
// ACCOUNT DELETION - every collection under a user has a decided fate
// ---------------------------------------------------------------------------
{
  const {
    OWNED_SUBCOLLECTIONS, MANUAL_SUBCOLLECTIONS, collectUploadedImages, reauthMethodFor,
  } = require(path.join(src, "features", "account", "accountData.ts"));
  const rulesText = fs.readFileSync(path.resolve(__dirname, "../../../firestore.rules"), "utf8");
  const userBlock = rulesText.slice(rulesText.indexOf("match /users/{userId}"), rulesText.indexOf("match /coachRequests/"));
  const inRules = [...userBlock.matchAll(/^      match \/(\w+)\/\{/gm)].map((match) => match[1]).sort();
  assert.deepEqual([...OWNED_SUBCOLLECTIONS, ...MANUAL_SUBCOLLECTIONS].sort(), inRules,
    "a collection under users/ must be listed in accountData.ts, or deleting an account leaves it behind");

  const photo = "https://res.cloudinary.com/demo/image/upload/v1/fytrak/progress/a.jpg";
  assert.deepEqual(collectUploadedImages([{ a: { b: [photo, photo] } }, { c: "https://images.openfoodfacts.org/x.jpg" }, undefined]), [photo]);
  assert.equal(reauthMethodFor(["google.com", "password"]), "password");
  assert.equal(reauthMethodFor(["google.com"]), "google");
  assert.equal(reauthMethodFor(["facebook.com"]), "facebook");
  assert.equal(reauthMethodFor([]), null);
}

// ---------------------------------------------------------------------------
// YOUR WEEK - only true statements, and rest never breaks anything
// ---------------------------------------------------------------------------
{
  const { buildWeekProgress, mondayOf, pickTodayLine, readWeeklyGoal } =
    require(path.join(src, "features", "motivation", "weekProgress.ts"));
  // 2026-12-24 is a Thursday.
  const today = "2026-12-24";
  const week = (keys, goal = null) => buildWeekProgress(keys.map((date) => ({ date })), today, goal);

  assert.equal(mondayOf(today), "2026-12-21");
  assert.equal(mondayOf("2026-12-21"), "2026-12-21");
  assert.equal(mondayOf("2026-12-27"), "2026-12-21", "Sunday closes the week");

  const busy = week(["2026-12-21", "2026-12-21", "2026-12-23", "2026-12-20"], 3);
  assert.equal(busy.trainedDays, 2, "two sessions in one day are one day; last Sunday is last week");
  assert.equal(busy.goalReached, false);
  assert.equal(busy.weeksInARow, 2);
  assert.deepEqual(pickTodayLine(busy), { key: "oneToGo" });
  assert.equal(week(["2026-12-14", "2026-12-07"]).weeksInARow, 2, "not having trained yet this week breaks nothing");
  assert.equal(week(["2026-12-21", "2026-12-07"]).weeksInARow, 1, "a week without training does");
  assert.equal(week(["2026-12-26"]).trainedDays, 0, "a date in the future is not training");
  assert.equal(week(["2026-12-21"]).goalReached, false, "no goal chosen, none reached");

  assert.deepEqual(pickTodayLine(week([])), { key: "first" });
  assert.deepEqual(pickTodayLine(week([today], 1)), { key: "goalReached" });
  assert.deepEqual(pickTodayLine(week([today], 3)), { key: "trainedToday" });
  assert.deepEqual(pickTodayLine(week(["2026-12-10"], 1)), { key: "comeback" }, "a return is welcomed before a goal is mentioned");
  assert.deepEqual(pickTodayLine(week(["2026-12-21", "2026-12-14"], 4)), { key: "weeks", count: 2 });
  assert.equal(pickTodayLine(week(["2026-12-21"], 4)), null, "nothing true to say, nothing said");

  for (const bad of [undefined, null, 0, 8, 2.5, "3"]) assert.equal(readWeeklyGoal(bad), null);
  assert.equal(readWeeklyGoal(4), 4);
}

// ---------------------------------------------------------------------------
// COACH CARD - a one-tap reply never marks an unseen message as read
// ---------------------------------------------------------------------------
{
  const { readCoachNote, READABLE_ON_CARD } =
    require(path.join(src, "features", "motivation", "coachNote.ts"));
  const thread = (over = {}) => ({
    lastMessageText: "Rest today", lastMessageType: "text", lastSenderId: "coach", unreadByTrainee: 1, ...over,
  });
  assert.deepEqual(readCoachNote(thread(), "me"), { kind: "fromCoach", text: "Rest today", unread: 1, canReplyHere: true });
  assert.equal(readCoachNote(thread({ unreadByTrainee: 2 }), "me").canReplyHere, false, "an earlier message is not on the card");
  assert.equal(readCoachNote(thread({ unreadByTrainee: 0 }), "me").canReplyHere, false, "already read, nothing to answer");
  assert.equal(readCoachNote(thread({ lastMessageText: "x".repeat(READABLE_ON_CARD + 1) }), "me").canReplyHere, false);
  const photo = readCoachNote(thread({ lastMessageType: "image", lastMessageText: "Image" }), "me");
  assert.equal(photo.text, null, "a photo is named in the reader's language");
  assert.equal(photo.canReplyHere, false, "a photo has to be opened to be seen");
  assert.deepEqual(readCoachNote(thread({ lastSenderId: "me" }), "me"), { kind: "fromMe", text: "Rest today" });
  assert.deepEqual(readCoachNote(thread({ lastSenderId: null, lastMessageText: "" }), "me"), { kind: "empty" });
  assert.deepEqual(readCoachNote(null, "me"), { kind: "unknown" }, "a failed read is not an empty conversation");
  assert.deepEqual(readCoachNote(thread(), null), { kind: "unknown" });
}

// ---------------------------------------------------------------------------
// WEEKLY REVIEW - facts of one week, and never half a day presented as a day
// ---------------------------------------------------------------------------
{
  const { addSentence, buildWeeklyReview, defaultReviewWeek, stepReviewWeek, REVIEW_REPLY_MAX } =
    require(path.join(src, "features", "weekly", "weeklyReview.ts"));
  // 2026-12-24 is a Thursday, 2026-12-27 a Sunday.
  assert.equal(defaultReviewWeek("2026-12-24"), "2026-12-14", "midweek opens the finished week");
  assert.equal(defaultReviewWeek("2026-12-27"), "2026-12-21", "on Sunday the week is ready to read");
  assert.equal(defaultReviewWeek("2026-12-28"), "2026-12-21", "and stays the one to read on Monday");
  assert.equal(stepReviewWeek("2026-12-14", 1, "2026-12-24"), "2026-12-21");
  assert.equal(stepReviewWeek("2026-12-21", 1, "2026-12-24"), null, "never into the future");
  assert.equal(stepReviewWeek("2026-09-28", -1, "2026-12-24"), null, "twelve weeks back at most");

  const build = (over = {}) => buildWeeklyReview({
    monday: "2026-12-14", todayKey: "2026-12-24", workouts: [], meals: [], metrics: [], plannedDateKeys: new Set(), ...over,
  });
  const quiet = build();
  assert.equal(quiet.food, null, "no meals is not zero calories");
  assert.equal(quiet.sleep, null);
  assert.deepEqual(quiet.pains, []);

  const week = build({
    workouts: [
      { date: "2026-12-18", duration: 50, totalVolume: 3000.4, checkIn: { sleepHours: 6, energy: 2, painFlagged: true, painNote: " Left knee " } },
      { date: "2026-12-14", duration: 40, totalVolume: 2000, checkIn: { sleepHours: 7.5, painFlagged: false } },
      { date: "2026-12-14", duration: 20 },
      { date: "2026-12-13", duration: 99, checkIn: { painFlagged: true } },
      { date: "2026-12-21", duration: 99 },
    ],
    meals: [
      { date: "2026-12-14", calories: 1000, protein: 50 }, { date: "2026-12-14", calories: 1000, protein: 60 },
      { date: "2026-12-16", calories: 1500, protein: 90 }, { date: "2026-12-21", calories: 9000, protein: 900 },
    ],
    metrics: [
      { date: "2026-12-20", weight: 70 }, { date: "2026-12-15", weight: 70.4 },
      { date: "2026-12-11", weight: 71 }, { date: "2026-12-08", weight: 71 },
    ],
    plannedDateKeys: new Set(["2026-12-14", "2026-12-16", "2026-12-18", "2026-12-21"]),
  });
  assert.equal(week.sessions, 3, "two sessions in one day are two sessions");
  assert.equal(week.days.filter((day) => day.trained).length, 2);
  assert.equal(week.plannedSessions, 3, "next Monday is another week");
  assert.equal(week.minutes, 110);
  assert.equal(week.volumeKg, 5000);
  assert.deepEqual(week.food, { daysLogged: 2, calories: 1750, protein: 100 }, "averaged over days logged, not seven");
  assert.equal(week.weight.changeKg, -0.8);
  assert.deepEqual(week.sleep, { hours: 6.8, answers: 2 });
  assert.deepEqual(week.energy, { rating: 2, answers: 1 }, "an unanswered question is not in the average");
  assert.deepEqual(week.pains, [{ dateKey: "2026-12-18", note: "Left knee" }]);

  const running = build({
    monday: "2026-12-21",
    meals: [{ date: "2026-12-23", calories: 2000, protein: 100 }, { date: "2026-12-24", calories: 300, protein: 10 }],
  });
  assert.deepEqual(running.food, { daysLogged: 1, calories: 2000, protein: 100 }, "today is not over");
  assert.equal(running.todayFoodLeftOut, true);
  assert.equal(week.todayFoodLeftOut, false);

  assert.equal(addSentence("", "Rest more."), "Rest more.");
  assert.equal(addSentence("Well done. ", "Rest more."), "Well done. Rest more.");
  assert.equal(addSentence("Rest more.", "Rest more."), "Rest more.", "tapping twice says it once");
  assert.equal(addSentence("x".repeat(REVIEW_REPLY_MAX), "Rest more.").length, REVIEW_REPLY_MAX);
}

{
  const { signedChange } = require(path.join(src, "features", "coaching", "weightTrend.ts"));
  assert.equal(signedChange(0.5), "\u2066+0.5\u2069");
  assert.equal(signedChange(-0.7, "-0,7"), "\u2066-0,7\u2069");
  assert.equal(signedChange(0), "\u20660\u2069");
}

console.log("Product logic checks passed.");
