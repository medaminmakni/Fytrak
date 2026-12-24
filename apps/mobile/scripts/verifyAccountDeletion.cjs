/*
 * Runs the app's own account deletion against the real rules, in the emulator.
 *
 * The question that matters is not "did it finish" but "what is left", so each
 * case lists every document remaining in the database afterwards.
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

require.extensions[".ts"] = (module, filename) => {
  module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    fileName: filename,
  }).outputText, filename);
};

const { assertFails, assertSucceeds, initializeTestEnvironment } = require("@firebase/rules-unit-testing");
const {
  collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, setLogLevel, updateDoc, writeBatch,
} = require("firebase/firestore");
const account = path.join(__dirname, "..", "src", "features", "account");
const { deleteAccountData } = require(path.join(account, "deleteAccountData.ts"));
const { MANUAL_SUBCOLLECTIONS, OWNED_SUBCOLLECTIONS } = require(path.join(account, "accountData.ts"));

setLogLevel("silent");
const rules = fs.readFileSync(path.resolve(__dirname, "../../../firestore.rules"), "utf8");
const image = (name) => `https://res.cloudinary.com/demo/image/upload/v1/${name}.jpg`;

const detach = {
  assignmentStatus: "unassigned", selectedCoachId: null, selectedCoachName: null, activeAssignmentId: null,
};

/** The same writes as assignmentService, which cannot be loaded outside the app. */
const relationsFor = (db, uid) => ({
  endAssignment: async (id) => {
    const { traineeId } = (await getDoc(doc(db, "assignments", id))).data();
    const now = serverTimestamp();
    const batch = writeBatch(db);
    batch.update(doc(db, "assignments", id), {
      status: "ended", endedAt: now, endedBy: uid, endReason: "x", endNote: "account_deleted", updatedAt: now,
    });
    batch.update(doc(db, "chatThreads", id), { status: "ended", endedAt: now, updatedAt: now });
    batch.set(doc(db, "users", traineeId), { ...detach, updatedAt: now }, { merge: true });
    await batch.commit();
  },
  declineRequest: async (traineeId) => {
    const now = serverTimestamp();
    const batch = writeBatch(db);
    batch.update(doc(db, "coachRequests", `${traineeId}_${uid}`), { status: "rejected", respondedAt: now, updatedAt: now });
    batch.set(doc(db, "users", traineeId), { ...detach, assignmentStatus: "rejected", updatedAt: now }, { merge: true });
    await batch.commit();
  },
});

async function main() {
  const env = await initializeTestEnvironment({ projectId: process.env.GCLOUD_PROJECT || "demo-fytrak", firestore: { rules } });
  const as = (uid) => env.authenticatedContext(uid).firestore();
  const admin = (work) => env.withSecurityRulesDisabled((context) => work(context.firestore()));
  const remaining = async (paths) => {
    const left = [];
    await admin(async (db) => {
      for (const name of paths) (await getDocs(collection(db, name))).forEach((item) => left.push(item.ref.path));
    });
    return left;
  };

  const link = async (db, id, traineeId, coachId, status, messages) => {
    await setDoc(doc(db, "assignments", id), { traineeId, coachId, threadId: id, status });
    await setDoc(doc(db, "chatThreads", id), {
      threadId: id, assignmentId: id, status, traineeId, coachId, participants: [traineeId, coachId],
    });
    await setDoc(doc(db, "coachRequests", `${traineeId}_${coachId}`), { traineeId, coachId, status: "accepted" });
    const batch = writeBatch(db);
    for (let i = 0; i < messages; i += 1) {
      batch.set(doc(db, "chats", id, "messages", `m${i}`), { senderId: i % 2 ? traineeId : coachId, imageUrl: i === 0 ? image(`chat-${id}`) : null });
    }
    await batch.commit();
  };

  const seed = async () => {
    await env.clearFirestore();
    await admin(async (db) => {
      for (const coach of ["coach", "coach_old"]) {
        await setDoc(doc(db, "users", coach), { role: "coach", name: coach, profileImageUrl: image(coach) });
        await setDoc(doc(db, "users", coach, "templates", "t1"), { title: "T" });
      }
      for (const trainee of ["sara", "omar", "lina", "waiting"]) {
        await setDoc(doc(db, "users", trainee), { role: "trainee", name: trainee, ...detach });
      }
      await updateDoc(doc(db, "users", "sara"), {
        assignmentStatus: "assigned", selectedCoachId: "coach", activeAssignmentId: "a_sara", profileImageUrl: image("sara"),
      });
      await updateDoc(doc(db, "users", "omar"), { assignmentStatus: "assigned", selectedCoachId: "coach", activeAssignmentId: "a_omar" });
      await updateDoc(doc(db, "users", "waiting"), { assignmentStatus: "pending", selectedCoachId: "coach" });
      await setDoc(doc(db, "coachRequests", "waiting_coach"), { traineeId: "waiting", coachId: "coach", status: "pending" });
      for (const name of [...OWNED_SUBCOLLECTIONS, ...MANUAL_SUBCOLLECTIONS]) {
        await setDoc(doc(db, "users", "sara", name, "x1"), { url: image(`own-${name}`) });
        await setDoc(doc(db, "users", "omar", name, "x1"), { url: image(`omar-${name}`) });
      }
      // More than one page, so paging and the per-request rule limits are real.
      const many = writeBatch(db);
      for (let i = 0; i < 230; i += 1) many.set(doc(db, "users", "sara", "workouts", `w${i}`), { name: "W" });
      await many.commit();
      await link(db, "a_sara", "sara", "coach", "active", 130);
      await link(db, "a_omar", "omar", "coach", "active", 3);
      await link(db, "a_lina", "lina", "coach", "ended", 3);
      await link(db, "a_sara_old", "sara", "coach_old", "ended", 3);
      await setDoc(doc(db, "chatThreads", "stray"), { traineeId: "sara", coachId: "coach_old", participants: ["sara", "coach_old"], status: "active" });
      await setDoc(doc(db, "chats", "stray", "messages", "m0"), { senderId: "sara" });
    });
  };
  const under = (uid) => [...OWNED_SUBCOLLECTIONS, ...MANUAL_SUBCOLLECTIONS].map((name) => `users/${uid}/${name}`);
  const record = async (uid) => {
    let data;
    await admin(async (db) => { data = (await getDoc(doc(db, "deletionRequests", uid))).data(); });
    return data;
  };

  try {
    // --- Without a request, nothing that was protected becomes deletable ---
    await seed();
    const sara = as("sara");
    for (const target of [
      ["users", "sara"], ["users", "sara", "dailyReports", "x1"], ["users", "sara", "prescribedWorkouts", "x1"],
      ["users", "sara", "programs", "x1"], ["users", "sara", "planRevisions", "x1"], ["users", "sara", "checkInTasks", "x1"],
      ["chatThreads", "a_sara_old"], ["chats", "a_sara", "messages", "m0"], ["assignments", "a_sara_old"], ["coachRequests", "sara_coach"],
    ]) await assertFails(deleteDoc(doc(sara, ...target)));

    // --- The request itself: own, well formed, private ---
    const now = () => ({ requestedAt: serverTimestamp() });
    await assertFails(setDoc(doc(as("omar"), "deletionRequests", "sara"), { uid: "sara", ...now() }));
    await assertFails(setDoc(doc(sara, "deletionRequests", "sara"), { uid: "omar", ...now() }));
    await assertFails(setDoc(doc(sara, "deletionRequests", "sara"), { uid: "sara", ...now(), extra: 1 }));
    await assertSucceeds(setDoc(doc(sara, "deletionRequests", "sara"), { uid: "sara", ...now() }));
    await assertFails(getDoc(doc(as("coach"), "deletionRequests", "sara")));
    await assertFails(deleteDoc(doc(sara, "deletionRequests", "sara")));

    // --- A request opens nothing that belongs to someone else ---
    await assertFails(deleteDoc(doc(sara, "users", "omar")));
    await assertFails(deleteDoc(doc(sara, "users", "omar", "dailyReports", "x1")));
    await assertFails(deleteDoc(doc(sara, "chats", "a_omar", "messages", "m0")));
    await assertFails(deleteDoc(doc(sara, "chatThreads", "a_omar")));
    await assertFails(deleteDoc(doc(as("coach"), "users", "sara", "programs", "x1")));
    // ...nor the private notes, nor an active relationship, nor old chats for a coach.
    await assertFails(getDocs(collection(sara, "users", "sara", "coachNotes")));
    await assertFails(deleteDoc(doc(sara, "assignments", "a_sara")));
    const formerCoach = as("coach_old");
    await assertSucceeds(setDoc(doc(formerCoach, "deletionRequests", "coach_old"), { uid: "coach_old", ...now() }));
    await assertFails(getDocs(collection(formerCoach, "chats", "a_sara_old", "messages")));

    // --- A client deletes their account, interrupted half-way, then retries ---
    await seed();
    const client = as("sara");
    await assert.rejects(deleteAccountData(client, "sara", {
      ...relationsFor(client, "sara"), endAssignment: async () => { throw new Error("connection lost"); },
    }));
    assert.ok((await getDoc(doc(client, "users", "sara"))).exists(), "an interrupted deletion keeps the account to retry from");
    await deleteAccountData(client, "sara", relationsFor(client, "sara"));

    assert.deepEqual(await remaining([
      ...under("sara"), "chats/a_sara/messages", "chats/a_sara_old/messages", "chats/stray/messages",
    ]), ["users/sara/coachNotes/x1"], "only the coach's private notes are left for the manual step");
    assert.deepEqual((await remaining(["users"])).sort(),
      ["users/coach", "users/coach_old", "users/lina", "users/omar", "users/waiting"]);
    assert.deepEqual((await remaining(["assignments", "chatThreads"])).sort(),
      ["assignments/a_lina", "assignments/a_omar", "chatThreads/a_lina", "chatThreads/a_omar"]);
    assert.deepEqual((await remaining(["coachRequests"])).sort(),
      ["coachRequests/lina_coach", "coachRequests/omar_coach", "coachRequests/waiting_coach"]);
    assert.equal((await remaining(under("omar"))).length, under("omar").length, "other clients are untouched");
    const saraRecord = await record("sara");
    assert.deepEqual([...saraRecord.imageUrls].sort(), [
      image("chat-a_sara"), image("chat-a_sara_old"), image("own-dailyReports"),
      image("own-meals"), image("own-metrics"), image("own-photos"), image("sara"),
    ].sort(), "every uploaded image is listed, and no shared exercise image is");
    assert.deepEqual([...saraRecord.threadIds].sort(), ["a_sara", "a_sara_old", "stray"]);
    assert.ok(saraRecord.dataDeletedAt);
    await assertFails(getDoc(doc(as("coach"), "users", "sara", "coachNotes", "x1")));

    // --- A coach deletes theirs: clients are freed and keep their records ---
    await seed();
    const coach = as("coach");
    await deleteAccountData(coach, "coach", relationsFor(coach, "coach"));
    assert.deepEqual(await remaining([
      "users/coach/templates", "chats/a_sara/messages", "chats/a_omar/messages",
    ]), []);
    assert.deepEqual((await remaining(["users", "assignments", "chatThreads", "coachRequests"])).sort(), [
      "assignments/a_sara_old", "chatThreads/a_sara_old", "chatThreads/stray", "coachRequests/sara_coach_old",
      "users/coach_old", "users/lina", "users/omar", "users/sara", "users/waiting",
    ]);
    await admin(async (db) => {
      const statusOf = async (uid) => (await getDoc(doc(db, "users", uid))).data();
      for (const uid of ["sara", "omar"]) {
        assert.equal((await statusOf(uid)).assignmentStatus, "unassigned");
        assert.equal((await statusOf(uid)).selectedCoachId, null);
      }
      assert.equal((await statusOf("waiting")).assignmentStatus, "rejected", "nobody waits for a deleted coach");
    });
    assert.equal((await remaining(["users/sara/programs", "users/sara/prescribedWorkouts"])).length, 2);
    assert.equal((await remaining(["chats/a_lina/messages"])).length, 3, "a coach cannot reach an ended conversation");
    assert.ok((await record("coach")).threadIds.includes("a_lina"), "so it is listed for the manual step");

    console.log("Account deletion checks passed.");
  } finally {
    await env.cleanup();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
