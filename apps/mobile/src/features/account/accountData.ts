/**
 * What belongs to an account, and who can remove it.
 *
 * Deleting a Firestore document does NOT delete the collections under it, so
 * every one is named here. `verifyProductLogic.cjs` compares this list with
 * firestore.rules: adding a collection without deciding how it is deleted
 * fails the build.
 */
export const OWNED_SUBCOLLECTIONS = [
  "metrics", "photos", "workouts", "meals", "water", "dailyReports",
  "prescribedWorkouts", "prescribed_meals", "programs", "planRevisions",
  "checkInTasks", "weeklyReviews", "templates", "summaries", "subscriptionEvents",
] as const;

/**
 * Removed by hand. A client must never read their coach's private notes, so
 * the app cannot list them, and what cannot be listed cannot be deleted.
 */
export const MANUAL_SUBCOLLECTIONS = ["coachNotes"] as const;

/**
 * Collections holding images this person uploaded. Plans and templates are left
 * out: their images are the shared exercise library, which must survive.
 */
const UPLOAD_COLLECTIONS: readonly string[] = ["photos", "meals", "dailyReports", "metrics"];
export const holdsUploads = (name: string): boolean => UPLOAD_COLLECTIONS.includes(name);

/** Every image URL on our image host inside a document, at any depth. */
export function collectUploadedImages(value: unknown): string[] {
  const found = new Set<string>();
  const visit = (node: unknown) => {
    if (typeof node === "string") {
      if (/^https?:\/\/res\.cloudinary\.com\//.test(node)) found.add(node);
    } else if (Array.isArray(node)) {
      node.forEach(visit);
    } else if (node && typeof node === "object" && Object.getPrototypeOf(node) === Object.prototype) {
      Object.values(node).forEach(visit);
    }
  };
  visit(value);
  return [...found];
}

export type ReauthMethod = "password" | "google" | "facebook";

/** How this person proves it is them. A password wins when there are several. */
export function reauthMethodFor(providerIds: readonly string[]): ReauthMethod | null {
  if (providerIds.includes("password")) return "password";
  if (providerIds.includes("google.com")) return "google";
  if (providerIds.includes("facebook.com")) return "facebook";
  return null;
}

/*
 * The profile document disappears a moment before the login does. Without this
 * the app would read "no profile" as "new user" and flash the onboarding.
 */
let deletingUid: string | null = null;
export const setDeletingAccount = (uid: string | null) => { deletingUid = uid; };
export const isDeletingAccount = (uid: string) => deletingUid === uid;
