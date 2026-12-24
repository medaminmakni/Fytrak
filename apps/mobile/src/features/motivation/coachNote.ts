/**
 * What the coach card on the client's Today says. Pure, so it can be tested.
 */

export type CoachThread = {
  lastMessageText: string;
  lastMessageType: "text" | "image";
  lastSenderId: string | null;
  unreadByTrainee: number;
};

export type CoachNote =
  /** Not read yet, or the read failed. Says nothing about messages. */
  | { kind: "unknown" }
  | { kind: "empty" }
  | { kind: "fromMe"; text: string | null }
  | { kind: "fromCoach"; text: string | null; unread: number; canReplyHere: boolean };

/** Longer than this is cut off on the card, so it has to be opened to be answered. */
export const READABLE_ON_CARD = 140;

/**
 * `text` is null for a photo.
 *
 * One-tap replies are offered only when the card shows everything that is
 * unread: replying marks the conversation read, and that must never hide a
 * message the client has not seen.
 */
export function readCoachNote(thread: CoachThread | null, uid: string | null): CoachNote {
  if (!thread || !uid) return { kind: "unknown" };
  const text = thread.lastMessageText.trim();
  const isImage = thread.lastMessageType === "image";
  if (!thread.lastSenderId || (!text && !isImage)) return { kind: "empty" };
  if (thread.lastSenderId === uid) return { kind: "fromMe", text: isImage ? null : text };
  const unread = Math.max(0, thread.unreadByTrainee);
  return {
    kind: "fromCoach",
    text: isImage ? null : text,
    unread,
    canReplyHere: unread === 1 && !isImage && text.length <= READABLE_ON_CARD,
  };
}
