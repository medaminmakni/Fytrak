import {
  collection,
  doc,
  getDocsFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { auth, db } from "../config/firebase";
import {
  toActiveScheduledPrograms,
  toWorkoutCandidates,
  type ScheduledPrescribedWorkout,
  type ScheduledProgramDoc,
} from "../features/plans/planAdapters";
import { resolvePlanDimension } from "../features/plans/planResolution";
import { REVIEW_REPLY_MAX, weekEnd } from "../features/weekly/weeklyReview";
import type { Meal, WorkoutLog } from "../types/domain";
import { addDaysToDateKey } from "../utils/dateKeys";
import { addChatMessageToBatch, fetchActiveAssignmentThreadId } from "./chatService";
import type { BodyMetric } from "./profileService";
import type { ProgramSession } from "./programService";

/** The coach's reply to one client week. The id is that week's Monday. */
export type WeeklyReply = { weekStartDateKey: string; coachId: string; reply: string };

const reviewRef = (traineeId: string, monday: string) => doc(db, "users", traineeId, "weeklyReviews", monday);

export const subscribeToWeeklyReply = (
  traineeId: string,
  monday: string,
  onChange: (reply: WeeklyReply | null) => void,
  onError: (error: Error) => void,
) => onSnapshot(
  reviewRef(traineeId, monday),
  { includeMetadataChanges: true },
  (snapshot) => {
    // Offline, "nothing here" is a guess; and a reply is not sent until the
    // server has it.
    if (snapshot.metadata.hasPendingWrites || (snapshot.metadata.fromCache && !snapshot.exists())) return;
    const data = snapshot.data();
    onChange(data && typeof data.reply === "string"
      ? { weekStartDateKey: monday, coachId: String(data.coachId ?? ""), reply: data.reply }
      : null);
  },
  (error) => {
    console.error("[WeeklyReview] Reply subscription failed:", error);
    onError(error);
  },
);

/**
 * Everything one weekly page needs, read once.
 *
 * From the server only: offline, the plain read answers with an empty list and
 * the page would say the client did nothing all week.
 */
export const fetchWeek = async (traineeId: string, monday: string) => {
  const own = (name: string) => collection(db, "users", traineeId, name);
  const sunday = weekEnd(monday);
  const between = (name: string, from: string, max: number, field = "date") =>
    getDocsFromServer(query(own(name), where(field, ">=", from), where(field, "<=", sunday), limit(max)));

  const [workouts, meals, metrics, prescriptions, programs] = await Promise.all([
    between("workouts", monday, 50),
    between("meals", monday, 150),
    between("metrics", addDaysToDateKey(monday, -7), 60),
    between("prescribedWorkouts", monday, 50, "scheduledDateKey"),
    getDocsFromServer(query(own("programs"), orderBy("assignedAt", "desc"), limit(10))),
  ]);
  const list = <T>(snapshot: typeof workouts) => snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as T);

  // The same resolver as the client's Today, so both agree on what was planned.
  const daily = toWorkoutCandidates(list<ScheduledPrescribedWorkout>(prescriptions));
  const programDocs = list<ScheduledProgramDoc>(programs);
  const plannedDateKeys = new Set<string>();
  for (let offset = 0; offset < 7; offset += 1) {
    const dateKey = addDaysToDateKey(monday, offset);
    const plan = resolvePlanDimension<ScheduledPrescribedWorkout | ProgramSession, ProgramSession>({
      dateKey,
      dailyCandidates: daily,
      programs: toActiveScheduledPrograms(programDocs, dateKey),
      toProgramPayload: (session) => session.payload,
    });
    if (plan.sourceType !== "none") plannedDateKeys.add(dateKey);
  }

  return {
    workouts: list<WorkoutLog>(workouts),
    meals: list<Meal>(meals),
    metrics: list<BodyMetric>(metrics)
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)),
    plannedDateKeys,
  };
};

/**
 * Saves the reply and sends it to the conversation, together or not at all.
 *
 * There are no push notifications: the unread message is how the client learns
 * that their week was read.
 */
export const sendWeeklyReply = async (input: {
  traineeId: string;
  assignmentId: string;
  monday: string;
  /** Names the week in the conversation, e.g. "14 Dec – 20 Dec". */
  weekLabel: string;
  reply: string;
}): Promise<void> => {
  const coachId = auth.currentUser?.uid;
  if (!coachId) throw new Error("You must be signed in.");
  const reply = input.reply.trim();
  if (!reply || reply.length > REVIEW_REPLY_MAX) throw new Error("The reply is empty or too long.");
  const threadId = await fetchActiveAssignmentThreadId(input.assignmentId);
  if (!threadId) throw new Error("No active conversation.");

  const batch = writeBatch(db);
  batch.set(reviewRef(input.traineeId, input.monday), {
    weekStartDateKey: input.monday,
    traineeId: input.traineeId,
    coachId,
    reply,
    createdAt: serverTimestamp(),
  });
  addChatMessageToBatch(batch, {
    threadId, traineeId: input.traineeId, coachId, type: "text", text: `${input.weekLabel}: ${reply}`,
  });
  await batch.commit();
};
