import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTranslation } from "react-i18next";
import { PressableScale } from "../../../components/PressableScale";
import { Typography } from "../../../components/Typography";
import { fetchActiveAssignmentThreadId, sendChatMessage } from "../../../services/chatService";
import { colors } from "../../../theme/colors";
import { iconSize, radius, spacing, touchTarget } from "../../../theme/tokens";

type Props = {
  title: string;
  /** Exactly what is sent. The label IS the message, so nothing is hidden. */
  messages: string[];
  /** Put in front, so the other person knows which session it is about. */
  about: string;
  assignmentId: string;
  traineeId: string;
  coachId: string;
};

/** One tap sends a real chat message. One per session, then it says so. */
export function QuickMessages({ title, messages, about, assignmentId, traineeId, coachId }: Props) {
  const { t } = useTranslation();
  const [sending, setSending] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const send = async (message: string) => {
    if (sending || sent) return;
    setSending(message);
    setFailed(false);
    try {
      const threadId = await fetchActiveAssignmentThreadId(assignmentId);
      if (!threadId) throw new Error("No active conversation.");
      await sendChatMessage({ threadId, traineeId, coachId, type: "text", text: `${about}: ${message}` });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSent(message);
    } catch (error) {
      console.error("[QuickMessages] Not sent:", error);
      // Said here and not in a toast: a full-screen page covers toasts.
      setFailed(true);
    } finally {
      setSending(null);
    }
  };

  if (sent) {
    return (
      <View style={styles.sent} accessibilityLiveRegion="polite">
        <Ionicons name="checkmark-circle" size={iconSize.md} color={colors.success} />
        <Typography variant="body" style={styles.grow}>{t("motivation.sent", { message: sent })}</Typography>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Typography variant="label" color={colors.textSecondary}>{title}</Typography>
      <View style={styles.row}>
        {messages.map((message) => (
          <PressableScale
            key={message}
            onPress={() => void send(message)}
            disabled={sending !== null}
            accessibilityRole="button"
            accessibilityState={{ disabled: sending !== null, busy: sending === message }}
            style={styles.chip}
          >
            {sending === message
              ? <ActivityIndicator size="small" color={colors.text} />
              : <Typography variant="bodyStrong">{message}</Typography>}
          </PressableScale>
        ))}
      </View>
      {failed ? (
        <View accessibilityLiveRegion="polite">
          <Typography variant="label" color={colors.danger}>
            {`${t("motivation.notSentTitle")}. ${t("motivation.tryAgain")}`}
          </Typography>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: {
    minHeight: touchTarget.min, paddingHorizontal: spacing.lg, borderRadius: radius.pill,
    backgroundColor: colors.surfaceInset, alignItems: "center", justifyContent: "center",
  },
  sent: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: touchTarget.min },
  grow: { flex: 1 },
});
