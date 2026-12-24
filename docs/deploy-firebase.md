# Deploying the database rules

Do this once before testers install the app. Without it, account deletion and
the coach's weekly reply fail. It takes about 20 minutes and works on the free plan.

Run every command from the main Fytrak folder, on an up-to-date `main`.
**Keep the order.** The rules come last.

## 1. Sign in to Firebase

```powershell
npx firebase-tools login
```

## 2. Create the indexes

```powershell
npx firebase-tools deploy --only firestore:indexes --project fytrak-d754f
```

If it offers to delete indexes that are not in the file, answer **No**.

Then open Firebase console → **Firestore → Indexes** and wait until every index
says **Enabled**.

## 3. Check the old conversations (changes nothing)

Older conversations have no `status` field, and the coach's inbox would hide them.

The script needs an admin key: Firebase console → **Project settings → Service
accounts → Generate new private key**. If you already have one, use it. It gives
full access to the database: keep it out of the project folder and never share it.

Replace the path with yours, and keep the same window open for step 4:

```powershell
$env:GOOGLE_APPLICATION_CREDENTIALS = "C:\path\to\your-key.json"
```

```powershell
node apps/functions/scripts/backfillAssignments.cjs --project=fytrak-d754f
```

Read the result before going on:

- **confirmed active** should be the number of clients who have a coach now.
- **chatThreads active** should be the same number.
- If it stops with an error, or a number looks wrong, stop here. Nothing was changed.

## 4. Update the old conversations (writes to the live database)

```powershell
node apps/functions/scripts/backfillAssignments.cjs --project=fytrak-d754f --apply
```

It only adds or fills in fields, and never deletes a document. Running it twice is safe.

## 5. Deploy the rules

```powershell
npx firebase-tools deploy --only firestore:rules --project fytrak-d754f
```

## 6. Try it with two test accounts

Not with your real ones, because the last check deletes an account.

1. The coach's inbox shows every client.
2. Client and coach can send each other a message.
3. The client logs a workout and the coach sees it.
4. The coach sends a weekly reply and the client sees it. Choose a finished week.
5. **Profile → Delete my account** works for the test client.

## If something breaks

Firebase console → **Firestore → Rules** keeps the earlier versions. Open the
previous one, copy it into the editor and press **Publish**. The new fields from
step 4 can stay.
