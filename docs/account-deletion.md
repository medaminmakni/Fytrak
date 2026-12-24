# Account deletion

People delete their account in the app: **Profile → Delete my account**.
It works for clients and coaches, in English, French and Arabic.

## What the app does by itself

1. Asks for the password (or the Google/Facebook account) again.
2. Writes `deletionRequests/{uid}`. The security rules only allow normally
   protected history to be deleted when this record exists.
3. Ends coaching, declines waiting requests, deletes conversations.
4. Deletes the account's own records, the profile, and then the login.

If the connection drops, the person can sign in and press the button again.

## What you must do by hand, within 30 days

The app promises 30 days, so check once a week.
In the Firebase console, open **Firestore → `deletionRequests`**. For each record:

1. **Images.** Delete every link in `imageUrls` from Cloudinary (Media Library:
   search for the last part of the link, without the extension). Profile photos
   from Google or Facebook are not listed because we do not store them.
2. **Private coach notes.**
   - Client deleted: delete whatever is left under `users/{uid}`. The document
     shows in italics because only its `coachNotes` remain.
   - Coach deleted: with a collection group query on `coachNotes`, find the notes
     where `coachId` is this uid and delete them.
3. **Old conversations.** For each id in `threadIds`, check that
   `chats/{id}/messages` and `chatThreads/{id}` are gone. Coaches cannot reach a
   conversation after coaching ended, so those may remain. First delete the
   images linked in the messages.
4. **Login.** In **Authentication**, search for the uid and delete it if it is
   still there.
5. Delete the `deletionRequests/{uid}` record last.

If a record has **no `dataDeletedAt`**, the deletion stopped half-way. If they
have not come back after a few days, finish it: delete `users/{uid}` with all
its subcollections, end their active `assignments`, then follow the steps above.

## Requests that arrive by email

Google Play also requires a web page for people who no longer have the app:
[`delete-account.html`](delete-account.html). Reply to the address the request
came from and only continue if it is the address of the account. Then do the same
work: end active `assignments` (and set those clients to `unassigned`), delete
`users/{uid}` recursively, and follow the steps above.

## Before release

- Deploy `firestore.rules`. With the old rules, the button fails.
- Put a contact address in `delete-account.html`, host it, and enter its link in
  Play Console under **App content → Data safety → Data deletion**.
