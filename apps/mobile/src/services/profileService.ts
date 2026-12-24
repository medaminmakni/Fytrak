/**
 * Profile Service — User profile CRUD, onboarding, and metrics.
 * Part of Feature-Sliced Design (FSD) refactoring.
 */
import { isDeletingAccount } from "../features/account/accountData";
import { readWeeklyGoal } from "../features/motivation/weekProgress";
import {
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { db, auth } from "../config/firebase";
import { appEnv } from "../config/env";
import type { AssignmentStatus, SessionState, UserRole } from "../state/types";
import { authenticatedSessionState, defaultSessionData, toSessionState } from "../state/session";
import {
  clientDateFields,
  getDeviceTimeZone,
  isValidTimeZone,
  resolveClientDateContext,
} from "../utils/dateKeys";
import {
  cancelCoachAssignmentRequest,
  requestCoachAssignment,
} from "./assignmentService";
import {
  dailyReportActivityPatch,
  dailyReportPresenceClearPatch,
  dailyReportRef,
  readDailyReportFlags,
} from "./dailyReportService";
import { isDailyTarget } from "../features/nutrition/dailyTargets";
import { photoRemovalEffect } from "../features/progress/photoRemoval";

import type { UserProfile, ProfileLevel } from "../types/domain";
export type { UserProfile, ProfileLevel };

export type CompleteProfilePayload = {
  goal: string | null;
  weight: number;
  height: number;
  birthday: string;
  gender?: "male" | "female" | null;
  level?: string | null;
  city?: string;
  country?: string;
  macroTargets?: {
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
  };
};

export type WorkoutIntakePayload = {
  level: ProfileLevel;
  lastTrainedDate: string;
  trainingExperience: string;
  healthIssues: string;
  flexibility: number;
  injuries: string;
  work: {
    toughness: number;
    timing: string;
    stress: number;
  };
};

export type NutritionIntakePayload = {
  activityLevel: string;
  medical: {
    allergies: string;
    medications: string;
  };
  lifestyle: {
    smoker: boolean;
    cigarettesPerDay: number;
    coffeePerDay: number;
    alcoholPerDay: number;
    sleepHours: number;
    sleepTiming: string;
  };
  nutrition: {
    specificDishes: string;
    supplements: string;
    regularEating: boolean;
  };
};

export type BodyMetric = {
  id: string;
  weight: number;
  bodyFat?: number;
  date: string;
  clientDateKey?: string;
  timezone?: string | null;
  dateKeyProvenance?: "client_timezone" | "device_inferred";
  createdAt: any;
};

export type ProgressPhoto = {
  id: string;
  url: string;
  /** Dual-written with clientDateKey; remains the queryable field. */
  date: string;
  clientDateKey?: string;
  timezone?: string | null;
  dateKeyProvenance?: "client_timezone" | "device_inferred";
  type: "front" | "side" | "back";
  createdAt: any;
};

const usersCollection = "users";

// --- SESSION ---

export const ensureUserSession = async (uid: string, initialRole?: UserRole): Promise<SessionState> => {
  const ref = doc(db, usersCollection, uid);
  const snapshot = await getDoc(ref);
  const authUser = auth.currentUser;

  if (!snapshot.exists()) {
    const initialData = {
      ...defaultSessionData,
      role: initialRole || defaultSessionData.role,
      name: authUser?.displayName || "Anonymous",
      profileImageUrl: authUser?.photoURL || null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, initialData);
    return toSessionState(initialData);
  }

  const data = snapshot.data();
  const providerProfilePatch: Record<string, unknown> = {};

  if (authUser?.displayName && data?.name !== authUser.displayName) {
    providerProfilePatch.name = authUser.displayName;
  }
  if (authUser?.photoURL && !data?.profileImageUrl) {
    providerProfilePatch.profileImageUrl = authUser.photoURL;
  }

  if (Object.keys(providerProfilePatch).length > 0) {
    await setDoc(
      ref,
      { ...providerProfilePatch, updatedAt: serverTimestamp() },
      { merge: true }
    );
  }
  return toSessionState(data);
};

export const subscribeToSessionState = (uid: string, callback: (session: SessionState) => void) => {
  const ref = doc(db, usersCollection, uid);
  return onSnapshot(
    ref,
    (snapshot) => {
      if (snapshot.exists()) {
        callback(toSessionState(snapshot.data()));
      } else if (!isDeletingAccount(uid)) {
        callback(authenticatedSessionState());
      }
    },
    (error) => {
      console.error("[ProfileService] Session sync failed:", error);
      callback(authenticatedSessionState());
    }
  );
};

// --- PROFILE CRUD ---

/**
 * Subscribes to one user's profile.
 *
 * This function used to manufacture `macroTargets: { calories: 2100, protein:
 * 160, carbs: 220, fats: 65 }` in THREE separate places — a missing document, a
 * real document with no targets, and a failed read. Those numbers are a
 * coaching prescription. They were rendered to trainees as their own plan and
 * to coaches as their client's, and nothing anywhere distinguished them from
 * targets a coach had actually set. All three are gone; none is replaced with a
 * different default.
 *
 * `macroTargets` is now `undefined` whenever it is genuinely absent, which the
 * `UserProfile` type has always allowed (`macroTargets?: MacroTargets`).
 *
 * @param onError Called for a read failure AND for a missing document. Both
 *   mean "there is no profile to show", and neither may be answered with an
 *   invented one. Callers that pass it render an explicit unavailable state;
 *   the callback is simply never invoked, so nothing downstream sees a
 *   half-real profile.
 */
export const subscribeToUserProfile = (
  uid: string,
  callback: (profile: UserProfile) => void,
  onError?: (error: Error) => void
) => {
  const ref = doc(db, usersCollection, uid);
  return onSnapshot(
    ref,
    (snapshot) => {
      if (!snapshot.exists()) {
        /*
         * No document is not a blank trainee.
         *
         * This synthesised a whole profile — `role: "trainee"` for any uid
         * including a coach's, `assignmentStatus: "unassigned"` for someone who
         * may well be assigned, and a full macro prescription nobody wrote. The
         * document is created during session bootstrap (`syncSessionState`), so
         * reaching here at all means something is wrong; answering it with a
         * fiction hid that.
         */
        console.error(`[ProfileService] No profile document for ${uid}.`);
        onError?.(new Error("This profile could not be found."));
        return;
      }
      const data = snapshot.data();
      const profile = data.profile || {};
      const basic = profile.basic || {};
      const training = profile.training || {};
      const nutritionProfile = profile.nutritionProfile || {};
      callback({
        uid,
        email: data.email || "",
        role: data.role || "trainee",
        goal: basic.goal || profile.goal || data.goal || "Not set",
        level: training.level || basic.level || profile.level,
        injuries: training.injuries || profile.injuries,
        healthIssues: training.healthIssues || profile.healthIssues,
        trainingExperience: training.trainingExperience,
        lastTrainedDate: training.lastTrainedDate,
        name: data.name,
        weeklyGoal: readWeeklyGoal(profile.weeklyGoal),
        bio: data.bio || profile.bio,
        /*
         * Undefined when the user has no targets. `|| {...}` meant a trainee
         * who had never completed nutrition onboarding was shown 2,100 kcal as
         * their plan, and `hasTargets` was true, so no screen ever offered the
         * "no plan set" state that exists for exactly this case.
         */
        // Also hides a single meal's calories saved as a day's target by older versions.
        macroTargets: isDailyTarget(data.macroTargets) ? data.macroTargets : undefined,
        workoutProfileCompleted: data.workoutProfileCompleted || false,
        nutritionProfileCompleted: data.nutritionProfileCompleted || false,
        isPremium: data.isPremium || false,
        lifestyle: nutritionProfile.lifestyle || profile.lifestyle || data.lifestyle,
        medical: nutritionProfile.medical || profile.medical || data.medical,
        nutrition: nutritionProfile.nutrition || profile.nutrition || data.nutrition,
        work: training.work || profile.work || data.work,
        weight: basic.weight || profile.weight || data.weight,
        height: basic.height || profile.height || data.height,
        birthDate: basic.birthDate || profile.birthDate,
        gender: basic.gender || profile.gender,
        city: basic.city || profile.city,
        country: basic.country || profile.country,
        activityLevel: nutritionProfile.activityLevel || profile.activityLevel || data.activityLevel,
        assignmentStatus: data.assignmentStatus || "unassigned",
        selectedCoachId: data.selectedCoachId,
        selectedCoachName: data.selectedCoachName,
        profileImageUrl: data.profileImageUrl,
        timezone: data.timezone ?? null,
        timezoneSource: data.timezoneSource ?? null,
        timezoneCapturedAt: data.timezoneCapturedAt ?? null,
        activeAssignmentId: data.activeAssignmentId ?? null,
        verified: data.verified === true,
        coachProfile: data.coachProfile,
      });
    },
    (error) => {
      console.error("[ProfileService] User profile subscription failed:", error);

      /*
       * A failed read is NOT a profile.
       *
       * This called `callback` with a synthesised object carrying the same
       * invented macro targets. On the coach's client-day report those numbers
       * rendered as the client's nutrition plan, so a network failure was drawn
       * as a real, specific prescription — and `hasTargets` was true, which
       * suppressed the "no plan set" state that would otherwise have hinted
       * something was off.
       *
       * Every caller now passes `onError`, so no screen is left waiting.
       */
      onError?.(error instanceof Error ? error : new Error("Could not load this profile."));
    }
  );
};

export const saveCompleteProfile = async (uid: string, payload: CompleteProfilePayload): Promise<void> => {
  const weight = Number(payload.weight);
  const height = Number(payload.height);
  const goal = payload.goal?.trim() || "";
  const birthday = payload.birthday?.trim() || "";
  if (!uid) throw new Error("User id is required.");
  if (!goal) throw new Error("Goal is required to complete onboarding.");
  if (!birthday) throw new Error("Birthday is required to complete onboarding.");
  if (!Number.isFinite(weight) || weight <= 0) throw new Error("Valid weight is required.");
  if (!Number.isFinite(height) || height <= 0) throw new Error("Valid height is required.");

  const ref = doc(db, usersCollection, uid);
  await setDoc(ref, {
    profileCompleted: true,
    profile: {
      basic: {
        goal,
        weight,
        height,
        birthDate: payload.birthday,
        gender: payload.gender || null,
        level: payload.level || null,
        city: payload.city?.trim() || "",
        country: payload.country?.trim() || "",
      },
    },
    workoutProfileCompleted: false,
    nutritionProfileCompleted: false,
    /*
     * A FOURTH fabrication site, and the only one that persisted.
     *
     * This wrote `{ calories: 2100, protein: 160, carbs: 220, fats: 65 }` into
     * the document whenever the payload carried no targets — which is the
     * normal case here, since this step sets `nutritionProfileCompleted: false`
     * and the real targets arrive later from the nutrition intake. The stored
     * value was then indistinguishable from targets a coach had actually set,
     * so fixing only the read path would not have helped these users: their
     * document genuinely contains 2,100.
     *
     * The key is omitted entirely rather than written as null, so `undefined`
     * means the same thing everywhere and `merge: true` cannot clear real
     * targets on a re-run of onboarding.
     */
    ...(payload.macroTargets ? { macroTargets: payload.macroTargets } : {}),
    updatedAt: serverTimestamp(),
  }, { merge: true });
};

export const saveWorkoutIntake = async (uid: string, payload: WorkoutIntakePayload): Promise<void> => {
  const ref = doc(db, usersCollection, uid);
  await setDoc(ref, {
    workoutProfileCompleted: true,
    profile: {
      training: payload,
    },
    updatedAt: serverTimestamp(),
  }, { merge: true });
};

export const saveNutritionIntake = async (uid: string, payload: NutritionIntakePayload): Promise<void> => {
  const ref = doc(db, usersCollection, uid);
  await setDoc(ref, {
    nutritionProfileCompleted: true,
    profile: {
      nutritionProfile: payload,
    },
    updatedAt: serverTimestamp(),
  }, { merge: true });
};

export const saveUserProfile = async (uid: string, profile: Partial<UserProfile>): Promise<void> => {
  const ref = doc(db, usersCollection, uid);
  await setDoc(ref, { ...profile, updatedAt: serverTimestamp() }, { merge: true });
};

/** Training days a week, chosen by the person. Lives in the owner-editable profile map. */
export const saveWeeklyGoal = async (uid: string, goal: number): Promise<void> => {
  await setDoc(
    doc(db, usersCollection, uid),
    { profile: { weeklyGoal: goal }, updatedAt: serverTimestamp() },
    { merge: true }
  );
};

export const saveUserRole = async (uid: string, role: UserRole): Promise<void> => {
  const ref = doc(db, usersCollection, uid);
  await setDoc(ref, { role, updatedAt: serverTimestamp() }, { merge: true });
};

// --- ASSIGNMENT ---

export const saveCoachRequest = async (
  uid: string,
  coach: { id: string; name: string },
  introMessage?: string | null,
): Promise<void> => {
  await requestCoachAssignment(uid, coach, introMessage);
};

export const saveAssignmentStatus = async (uid: string, status: AssignmentStatus): Promise<void> => {
  if (status === "unassigned") {
    await cancelCoachAssignmentRequest(uid);
    return;
  }

  throw new Error(`Assignment status '${status}' must be changed through the coach request workflow.`);
};

// --- BODY METRICS ---

export const saveBodyMetric = async (
  uid: string,
  metric: { weight: number; bodyFat?: number },
  clientTimezone?: string | null
): Promise<void> => {
  const dateContext = resolveClientDateContext(clientTimezone);
  const collRef = collection(db, usersCollection, uid, "metrics");
  const userRef = doc(db, usersCollection, uid);

  const data: any = {
    weight: Number(metric.weight),
    ...clientDateFields(dateContext),
    createdAt: serverTimestamp(),
  };
  const profileUpdates: any = { weight: Number(metric.weight), updatedAt: serverTimestamp() };

  if (metric.bodyFat !== undefined && metric.bodyFat !== null) {
    const bf = Number(metric.bodyFat);
    data.bodyFat = bf;
    profileUpdates.bodyFat = bf;
  }

  // Queries stay on `date`, which is dual-written with the same value as
  // clientDateKey — so existing indexes keep working through the migration.
  const todayQuery = query(collRef, where("date", "==", dateContext.dateKey), limit(1));
  const existing = await getDocs(todayQuery);

  const batch = writeBatch(db);
  if (!existing.empty) {
    const existingDoc = existing.docs[0];
    batch.set(doc(db, usersCollection, uid, "metrics", existingDoc.id), data);
  } else {
    batch.set(doc(collRef), data);
  }

  batch.set(userRef, {
    profile: {
      basic: profileUpdates,
    },
  }, { merge: true });
  batch.set(dailyReportRef(uid, dateContext.dateKey), dailyReportActivityPatch(uid, dateContext, "Metrics"), { merge: true });
  await batch.commit();
};

export const subscribeToLatestMetrics = (
  uid: string,
  callback: (metrics: BodyMetric[]) => void,
  onError?: (error: Error) => void
) => {
  const q = query(collection(db, usersCollection, uid, "metrics"), orderBy("createdAt", "desc"), limit(30));
  return onSnapshot(
    q,
    (snapshot) => {
      const metrics = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as BodyMetric));
      callback(metrics);
    },
    (error) => {
      console.error("[ProfileService] Metrics subscription failed:", error);
      if (onError) {
        onError(error);
        return;
      }
      callback([]);
    }
  );
};

/**
 * Records an account's IANA timezone once.
 *
 * Called at onboarding for new users and on the next authenticated session for
 * existing ones. Deliberately a no-op when a zone is already stored, so a
 * client who travels does not silently re-anchor their historical days — a
 * relocation is a product decision, not something to infer from a device.
 *
 * Writes nothing at all when the runtime cannot report a zone. A null timezone
 * is honest; a fabricated country default is not.
 */
export const captureAccountTimezone = async (
  uid: string,
  existingTimezone?: string | null
): Promise<void> => {
  if (!uid) return;
  if (isValidTimeZone(existingTimezone)) return;

  const deviceZone = getDeviceTimeZone();
  if (!isValidTimeZone(deviceZone)) return;

  try {
    await setDoc(
      doc(db, usersCollection, uid),
      {
        timezone: deviceZone,
        timezoneSource: "captured",
        timezoneCapturedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    // Never block a session on telemetry-grade metadata.
    console.error("[ProfileService] Timezone capture failed:", error);
  }
};

// --- PROGRESS PHOTOS ---

/**
 * Saves a progress photo.
 *
 * SEVERAL PER DAY. The document id used to BE the client date key, which made
 * one-per-day structural — and silently destroyed the morning's photo when
 * someone took an afternoon one. Front, side and back are the normal way these
 * are taken, so the old rule threw away exactly the comparison the feature is
 * for. Ids are now auto-generated and the date is an ordinary field.
 *
 * WHAT THIS DOES NOT CHANGE
 *
 * Coaches still cannot read this collection. The document holds a permanent
 * public CDN URL and field-level read filtering does not exist in Firestore
 * rules, so the whole document stays owner-only. A coach sees a photo only if
 * the trainee explicitly shares one — see `setDailyReportPhoto`.
 *
 * Nor is this the deferred privacy guarantee: V0 still has no one-session
 * viewing, no post-view locking, and no deletion of the uploaded bytes. Those
 * need the custom backend.
 */
export const saveProgressPhoto = async (uid: string, photo: Omit<ProgressPhoto, "id" | "createdAt">): Promise<void> => {
  if (!uid) throw new Error("User id is required.");
  const dateContext = {
    dateKey: photo.clientDateKey || photo.date,
    timezone: photo.timezone || "",
    provenance: photo.dateKeyProvenance || "device_inferred" as const,
  };
  if (!dateContext.dateKey) throw new Error("A client date is required for a progress photo.");

  // `doc(collection)` with no id generates one client-side, so the reference is
  // known before the write and the batch still commits atomically with the
  // daily-report flag.
  const photoRef = doc(collection(db, usersCollection, uid, "photos"));
  const batch = writeBatch(db);
  batch.set(photoRef, { ...photo, createdAt: serverTimestamp() });
  batch.set(dailyReportRef(uid, dateContext.dateKey), dailyReportActivityPatch(uid, dateContext, "Photo"), { merge: true });
  await batch.commit();
};

/**
 * Shares ONE of the day's photos with the coach, or withdraws it.
 *
 * The trainee's own choice, per day, off by default. Taking a photo does not
 * show it to anyone; only this does.
 *
 * WHY THE URL IS COPIED ONTO THE REPORT
 *
 * The photo document is owner-only and must stay that way — it is the private
 * archive. The daily report is the surface a coach is already allowed to read,
 * so the shared image is the one URL deliberately placed there. That keeps
 * "which photos exist" and "which photo I chose to show" as different
 * questions with different answers.
 *
 * HONEST LIMIT
 *
 * The URL is a permanent public CDN link. `null` removes it from the report so
 * the coach's app stops showing it, but it CANNOT unpublish the bytes —
 * deleting those needs a backend V0 does not have. Anyone who kept the link
 * keeps the image.
 */
export const setDailyReportPhoto = async (
  uid: string,
  clientDateKey: string,
  photo: { id: string; url: string } | null
): Promise<void> => {
  if (!uid) throw new Error("User id is required.");
  if (!clientDateKey) throw new Error("A client date is required.");

  await setDoc(
    dailyReportRef(uid, clientDateKey),
    {
      clientDateKey,
      traineeId: uid,
      sharedPhotoUrl: photo?.url ?? null,
      sharedPhotoId: photo?.id ?? null,
      sharedPhotoAt: photo ? serverTimestamp() : null,
      /*
       * Required by `ownerCanUpdateDailyActivity`, which asserts
       * `lastActivityAt == request.time` on every owner write — omitting it
       * would fail the rule with a bare permission error.
       *
       * It is also the right value: sharing is something the trainee did on
       * that day, and bumping it moves the day back into the coach's
       * needs-looking-at state, which is exactly what sharing is asking for.
       */
      lastActivityAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
};

export const subscribeToProgressPhotos = (
  uid: string,
  callback: (photos: ProgressPhoto[]) => void,
  onError?: (error: Error) => void
) => {
  const q = query(collection(db, usersCollection, uid, "photos"), orderBy("createdAt", "desc"), limit(20));
  return onSnapshot(
    q,
    (snapshot) => {
      const photos = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ProgressPhoto));
      callback(photos);
    },
    (error) => {
      console.error("[ProfileService] Progress photos subscription failed:", error);
      if (onError) {
        onError(error);
        return;
      }
      callback([]);
    }
  );
};

/**
 * Deletes a progress photo and removes every trace of it from the day's report:
 * the photo flag when it was the last one that day, and the shared link when it
 * was the photo the coach could see.
 *
 * One batch, so the photo can never be gone while the coach still sees it.
 *
 * Only the Firestore document is removed. The uploaded image itself stays on
 * the media provider — deleting the bytes needs an authenticated admin call
 * that cannot be made from an untrusted client. See V0_RUNTIME_ARCHITECTURE.md;
 * this is one of the guarantees explicitly deferred to the custom backend, and
 * V0 must not imply the image is gone.
 */
export const deleteProgressPhoto = async (uid: string, photoId: string): Promise<void> => {
  if (!uid) throw new Error("User id is required.");
  const ref = doc(db, usersCollection, uid, "photos", photoId);

  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) return;
  const data = snapshot.data();
  const dateKey = typeof data.clientDateKey === "string"
    ? data.clientDateKey
    : typeof data.date === "string" ? data.date : null;

  const batch = writeBatch(db);
  batch.delete(ref);

  const report = dateKey ? await readDailyReportFlags(uid, dateKey) : null;
  if (dateKey && report) {
    // Two are enough to know whether any photo other than this one remains.
    const sameDay = await getDocs(query(
      collection(db, usersCollection, uid, "photos"),
      where("date", "==", dateKey),
      limit(2)
    ));
    const effect = photoRemovalEffect({
      photoId,
      photoUrl: typeof data.url === "string" ? data.url : null,
      othersRemain: sameDay.docs.some((photo) => photo.id !== photoId),
      sharedPhotoId: report.sharedPhotoId,
      sharedPhotoUrl: report.sharedPhotoUrl,
    });

    if (effect.clearPresence || effect.clearShared) {
      batch.update(dailyReportRef(uid, dateKey), {
        ...(effect.clearPresence ? dailyReportPresenceClearPatch("Photo", report) : {}),
        ...(effect.clearShared
          ? { sharedPhotoUrl: null, sharedPhotoId: null, sharedPhotoAt: null }
          : {}),
        // The rules require both on every owner write to a report.
        lastActivityAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  await batch.commit();
};

// --- PROFILE IMAGE ---

export async function uploadProfileImage(userId: string, uri: string) {
  try {
    const uploadEndpoint = `https://api.cloudinary.com/v1_1/${appEnv.cloudinary.cloudName}/image/upload`;
    const data = new FormData();
    data.append('file', { uri, type: 'image/jpeg', name: 'avatar.jpg' } as any);
    data.append('upload_preset', appEnv.cloudinary.uploadPreset);
    data.append('cloud_name', appEnv.cloudinary.cloudName);
    data.append('folder', `fytrak/profiles/${userId}`);

    const response = await fetch(uploadEndpoint, { method: 'POST', body: data });
    if (!response.ok) {
      const errorText = await response.text();
      console.error("[ProfileService] Cloudinary Error:", errorText);
      throw new Error(`Cloudinary upload failed with status ${response.status}`);
    }
    const result = await response.json();
    const downloadUrl = result.secure_url;
    if (!downloadUrl) throw new Error(result.error?.message || "Cloudinary upload failed");

    await saveUserProfile(userId, { profileImageUrl: downloadUrl });
    return downloadUrl;
  } catch (e) {
    console.error("Cloudinary profile upload failed:", e);
    throw e;
  }
}
