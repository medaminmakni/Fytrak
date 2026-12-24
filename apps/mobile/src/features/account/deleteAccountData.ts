import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocsFromServer,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Firestore,
  type Query,
} from "firebase/firestore";
import { collectUploadedImages, holdsUploads, OWNED_SUBCOLLECTIONS } from "./accountData";

const PAGE_SIZE = 100;

type Relations = {
  /** Ends an active coaching relationship. */
  endAssignment: (assignmentId: string) => Promise<unknown>;
  /** Declines a waiting client, so nobody is left waiting for a deleted coach. */
  declineRequest: (traineeId: string) => Promise<unknown>;
};

const isDenied = (error: unknown): boolean =>
  typeof error === "object" && error !== null
  && (error as { code?: string }).code === "permission-denied";

/**
 * Deletes everything the app is allowed to delete for one account.
 *
 * Safe to run again after a failure: each step only acts on what is left, and
 * the profile goes last, so a half-finished deletion still has an account to
 * retry from.
 *
 * `deletionRequests/{uid}` is written FIRST. It is what the rules check before
 * allowing deletes that are normally forbidden, and it lists what the app
 * cannot remove itself (image files, coach notes, old conversations).
 */
export async function deleteAccountData(db: Firestore, uid: string, relations: Relations): Promise<void> {
  const requestRef = doc(db, "deletionRequests", uid);
  await setDoc(requestRef, { uid, requestedAt: serverTimestamp() }, { merge: true });

  const noteImages = async (documents: unknown[]) => {
    const imageUrls = collectUploadedImages(documents);
    if (imageUrls.length === 0) return;
    await setDoc(requestRef, { imageUrls: arrayUnion(...imageUrls) }, { merge: true });
  };

  /** Images are noted before their documents go, or nobody would know of them. */
  const clear = async (source: Query, withImages: boolean) => {
    for (;;) {
      const page = await getDocsFromServer(query(source, limit(PAGE_SIZE)));
      if (page.empty) return;
      if (withImages) await noteImages(page.docs.map((item) => item.data()));
      const batch = writeBatch(db);
      page.docs.forEach((item) => batch.delete(item.ref));
      await batch.commit();
    }
  };

  // --- People first: access ends before anything else is touched ---
  const requests = collection(db, "coachRequests");
  const waiting = await getDocsFromServer(
    query(requests, where("coachId", "==", uid), where("status", "==", "pending")),
  );
  for (const request of waiting.docs) await relations.declineRequest(request.data().traineeId);

  for (const side of ["traineeId", "coachId"] as const) {
    const assignments = await getDocsFromServer(query(collection(db, "assignments"), where(side, "==", uid)));
    for (const assignment of assignments.docs) {
      const data = assignment.data();
      const threadId: string = typeof data.threadId === "string" ? data.threadId : assignment.id;
      await setDoc(requestRef, { threadIds: arrayUnion(threadId) }, { merge: true });
      const messages = collection(db, "chats", threadId, "messages");
      const clearMessages = async () => {
        try {
          await clear(messages, true);
        } catch (error) {
          // A coach cannot read a conversation that already ended, by design.
          // Its id is in the record above, so it is removed by hand.
          if (!isDenied(error)) throw error;
        }
      };
      if (side === "traineeId") {
        if (data.status === "active") await relations.endAssignment(assignment.id);
        await clearMessages();
      } else {
        // The coach loses the conversation when coaching ends, so it goes first.
        await clearMessages();
        if (data.status === "active") await relations.endAssignment(assignment.id);
      }
      const batch = writeBatch(db);
      batch.delete(doc(db, "chatThreads", threadId));
      batch.delete(assignment.ref);
      await batch.commit();
    }
    await clear(query(requests, where(side, "==", uid)), false);
  }

  // Conversations from before coaching records existed. Still "active", since
  // ending one needs the record. Same lookup as the inbox, which rules allow.
  const strays = await getDocsFromServer(query(
    collection(db, "chatThreads"),
    where("participants", "array-contains", uid),
    where("status", "==", "active"),
  ));
  for (const thread of strays.docs) {
    await setDoc(requestRef, { threadIds: arrayUnion(thread.id) }, { merge: true });
    await clear(collection(db, "chats", thread.id, "messages"), true);
    await deleteDoc(thread.ref);
  }

  // --- Then their own records ---
  const profileRef = doc(db, "users", uid);
  for (const name of OWNED_SUBCOLLECTIONS) {
    await clear(collection(profileRef, name), holdsUploads(name));
  }

  await noteImages([(await getDocFromServer(profileRef)).data()]);
  await setDoc(requestRef, { dataDeletedAt: serverTimestamp() }, { merge: true });
  await deleteDoc(profileRef);
}
