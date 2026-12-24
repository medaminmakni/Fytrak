import { useEffect, useState } from "react";
import { auth } from "../config/firebase";
import { subscribeToCoachThreadSummaries } from "../services/chatService";

/**
 * Unread messages for the tab bar badge.
 *
 * There are no push notifications, so this badge is the only thing that tells a
 * client their coach wrote. The query is "active threads I take part in", which
 * the rules allow for either side.
 */
export function useUnreadMessages(side: "coach" | "trainee"): number {
  const uid = auth.currentUser?.uid ?? null;
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!uid) {
      setUnread(0);
      return;
    }
    return subscribeToCoachThreadSummaries(uid, (threads) => {
      setUnread(threads.reduce(
        (sum, thread) => sum + (side === "coach" ? thread.unreadByCoach : thread.unreadByTrainee),
        0,
      ));
    });
  }, [side, uid]);

  return unread;
}
