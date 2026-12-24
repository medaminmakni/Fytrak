import AsyncStorage from "@react-native-async-storage/async-storage";
import { deleteUser } from "firebase/auth";
import { auth, db } from "../config/firebase";
import { clearSubscriptionCache } from "../data/subscriptions/subscriptionCache";
import { reauthMethodFor, setDeletingAccount, type ReauthMethod } from "../features/account/accountData";
import { deleteAccountData } from "../features/account/deleteAccountData";
import { endCoachAssignment, resolveCoachRequest } from "./assignmentService";
import { logOut, reauthenticate } from "./auth";

export const currentReauthMethod = (): ReauthMethod | null =>
  reauthMethodFor((auth.currentUser?.providerData ?? []).map((provider) => provider.providerId));

/** Unfinished workouts and program drafts kept on this phone. Keys carry the uid. */
const clearLocalData = async (uid: string) => {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.includes(uid));
    if (keys.length > 0) await AsyncStorage.multiRemove(keys);
  } catch (error) {
    console.warn("[AccountDeletion] Could not clear local data:", error);
  }
};

/**
 * Proves who is asking. Separate from the deletion so that a wrong password
 * can never leave an account half deleted, and so the login is recent enough
 * for Firebase to allow its deletion at the end.
 */
export const confirmIdentity = (password?: string): Promise<void> => {
  const method = currentReauthMethod();
  if (!method) throw new Error("No sign-in method to confirm.");
  return reauthenticate(method, password);
};

/**
 * Deletes the signed-in account. Call `confirmIdentity` first.
 *
 * `loginRemoved: false` means the data is gone but Firebase refused to remove
 * the login; the person is signed out and the record tells us to finish it.
 */
export const deleteAccount = async (): Promise<{ loginRemoved: boolean }> => {
  const user = auth.currentUser;
  if (!user) throw new Error("You must be signed in.");
  const { uid } = user;

  setDeletingAccount(uid);
  try {
    await deleteAccountData(db, uid, {
      endAssignment: (assignmentId) => endCoachAssignment(assignmentId, "account_deleted"),
      declineRequest: (traineeId) => resolveCoachRequest(traineeId, false),
    });

    // Only now: had the deletion failed, the app still needs its live data.
    clearSubscriptionCache();

    let loginRemoved = true;
    try {
      await deleteUser(user);
    } catch (error) {
      console.error("[AccountDeletion] Login not removed:", error);
      loginRemoved = false;
    }
    await clearLocalData(uid);
    // Also forgets the Google/Facebook session, so the next person on this
    // phone is asked which account to use.
    await logOut().catch(() => undefined);
    return { loginRemoved };
  } finally {
    setDeletingAccount(null);
  }
};
