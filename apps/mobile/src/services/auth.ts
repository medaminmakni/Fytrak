import {
  createUserWithEmailAndPassword,
  FacebookAuthProvider,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  signInWithCredential,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from "@react-native-google-signin/google-signin";
import { AccessToken, LoginManager } from "react-native-fbsdk-next";
import { auth } from "../config/firebase";
import { appEnv } from "../config/env";
import { clearSubscriptionCache } from "../data/subscriptions/subscriptionCache";
import i18n from "../i18n";

/**
 * An auth failure whose message is already in the reader's language.
 *
 * `key` is the stable identity. Code used to recognise its own errors by
 * their English text (`message.startsWith("Facebook ")`), which would have
 * broken the moment the message was translated.
 */
export class AuthError extends Error {
  readonly key: string;
  constructor(key: string) {
    super(i18n.t(`auth.errors.${key}`));
    this.name = "AuthError";
    this.key = key;
  }
}

GoogleSignin.configure({
  webClientId: appEnv.google.webClientId,
  offlineAccess: false,
});

/** Firebase error code -> key under `auth.errors`. */
const firebaseErrorKeys: Record<string, string> = {
  "auth/invalid-email": "invalidEmail",
  "auth/missing-password": "missingPassword",
  "auth/invalid-credential": "invalidCredential",
  "auth/user-not-found": "userNotFound",
  "auth/wrong-password": "invalidCredential",
  "auth/email-already-in-use": "emailInUse",
  "auth/weak-password": "weakPassword",
  "auth/account-exists-with-different-credential": "differentCredential",
  "auth/popup-closed-by-user": "cancelled",
  "auth/operation-not-allowed": "providerDisabled",
  "auth/too-many-requests": "tooManyRequests",
  "auth/network-request-failed": "network",
};

const mapAuthError = (error: unknown): AuthError => {
  if (error instanceof AuthError) return error;
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = String((error as { code: string }).code);
    return new AuthError(firebaseErrorKeys[code] ?? "generic");
  }
  return new AuthError("generic");
};

export const loginWithEmailPassword = async (email: string, password: string): Promise<void> => {
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (error) {
    throw mapAuthError(error);
  }
};

export const signUpWithEmailPassword = async (
  name: string,
  email: string,
  password: string,
  role: "trainee" | "coach"
): Promise<void> => {
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);

    if (name.trim()) {
      await updateProfile(userCredential.user, {
        displayName: name.trim(),
      });
    }
  } catch (error) {
    throw mapAuthError(error);
  }
};

export const signInWithGoogle = async (): Promise<void> => {
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const result = await GoogleSignin.signIn();

    if (!isSuccessResponse(result)) {
      throw new AuthError("googleCancelled");
    }

    const idToken = result.data.idToken;
    if (!idToken) {
      throw new AuthError("googleNoToken");
    }

    const credential = GoogleAuthProvider.credential(idToken);
    await signInWithCredential(auth, credential);
  } catch (error) {
    if (error instanceof AuthError) throw error;

    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) throw new AuthError("googleCancelled");
      if (error.code === statusCodes.IN_PROGRESS) throw new AuthError("googleInProgress");
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) throw new AuthError("googlePlayServices");
    }

    throw mapAuthError(error);
  }
};

export const signInWithFacebook = async (): Promise<void> => {
  try {
    const result = await LoginManager.logInWithPermissions(["public_profile", "email"]);

    if (result.isCancelled) {
      throw new AuthError("facebookCancelled");
    }

    const tokenData = await AccessToken.getCurrentAccessToken();
    if (!tokenData?.accessToken) {
      throw new AuthError("facebookNoToken");
    }

    const credential = FacebookAuthProvider.credential(tokenData.accessToken);
    await signInWithCredential(auth, credential);
  } catch (error) {
    throw mapAuthError(error);
  }
};

/**
 * Sends Firebase's password-reset email. Works on the free plan.
 *
 * "No such account" is deliberately NOT reported: saying so would let anyone
 * test which emails are registered. The screen always answers with the same
 * "if an account exists" message.
 */
export const requestPasswordReset = async (email: string): Promise<void> => {
  try {
    await sendPasswordResetEmail(auth, email.trim());
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error
      ? String((error as { code: string }).code)
      : "";
    if (code === "auth/user-not-found") return;
    throw mapAuthError(error);
  }
};

export const logOut = async (): Promise<void> => {
  try {
    // Tear down every shared Firestore listener BEFORE signing out. Otherwise
    // listeners belonging to the previous account keep running against a
    // now-unauthenticated session, immediately start returning
    // permission-denied, and any screen still mounted caches that failure.
    clearSubscriptionCache();
    await auth.signOut();
    await GoogleSignin.signOut().catch(() => null);
    LoginManager.logOut();
  } catch (error) {
    console.error("[AuthService] Logout error:", error);
    throw mapAuthError(error);
  }
};
