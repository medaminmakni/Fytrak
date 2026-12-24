import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, I18nManager, Image, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTranslation } from "react-i18next";
import { PressableScale } from "../../../components/PressableScale";
import { Surface } from "../../../components/Surface";
import { Typography } from "../../../components/Typography";
import { useReduceMotion } from "../../../hooks/useReduceMotion";
import { colors } from "../../../theme/colors";
import { iconSize, motion, radius, spacing, touchTarget } from "../../../theme/tokens";
import type { CoachNote } from "../coachNote";

type Props = {
  coachName: string;
  photoUrl: string | null;
  note: CoachNote;
  /** When the last message was sent, already in the reader's words. */
  sentLabel: string;
  onOpenChat: () => void;
  onReply: (text: string) => Promise<void>;
};

const AVATAR = 48;

/**
 * The person behind the plan, first thing on the client's day.
 *
 * The card opens the conversation. When the coach's one unread message fits on
 * it, it can also be answered from here in a tap.
 */
export function CoachCard({ coachName, photoUrl, note, sentLabel, onOpenChat, onReply }: Props) {
  const { t } = useTranslation();
  const reduce = useReduceMotion();
  const [photoFailed, setPhotoFailed] = useState(false);
  const [sending, setSending] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const preview =
    note.kind === "unknown" ? t("motivation.coach.yourCoach")
      : note.kind === "empty" ? t("motivation.coach.empty")
        : note.kind === "fromMe" ? t("motivation.coach.you", { message: note.text ?? t("motivation.coach.photo") })
          : note.text ?? t("motivation.coach.photo");
  const unread = note.kind === "fromCoach" ? note.unread : 0;

  useEffect(() => setPhotoFailed(false), [photoUrl]);

  // A message that arrives while the card is on screen fades in.
  const opacity = useRef(new Animated.Value(1)).current;
  const shown = useRef(preview);
  useEffect(() => {
    if (shown.current === preview) return;
    shown.current = preview;
    if (reduce !== false) return;
    opacity.setValue(0);
    const animation = Animated.timing(opacity, { toValue: 1, duration: motion.slow, useNativeDriver: true });
    animation.start();
    return () => { animation.stop(); opacity.setValue(1); };
  }, [opacity, preview, reduce]);

  const reply = async (text: string) => {
    if (sending) return;
    setSending(text);
    setFailed(false);
    try {
      await onReply(text);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.error("[CoachCard] Not sent:", error);
      setFailed(true);
    } finally {
      setSending(null);
    }
  };

  const replies = [t("motivation.coach.reply.ok"), t("motivation.coach.reply.thanks")];

  return (
    <Surface style={styles.card}>
      <PressableScale
        onPress={onOpenChat}
        accessibilityRole="button"
        accessibilityLabel={[
          coachName,
          unread > 0 ? t("motivation.coach.unreadA11y", { count: unread }) : null,
          preview,
          sentLabel || null,
        ].filter(Boolean).join(", ")}
        accessibilityHint={t("motivation.coach.openHint")}
        style={styles.row}
      >
        {photoUrl && !photoFailed ? (
          <Image source={{ uri: photoUrl }} style={styles.avatar} onError={() => setPhotoFailed(true)} />
        ) : (
          <View style={[styles.avatar, styles.avatarFallback]}>
            <Typography variant="h2" accessibilityRole="text">{Array.from(coachName.trim())[0]?.toUpperCase() ?? ""}</Typography>
          </View>
        )}
        <View style={styles.grow}>
          <View style={styles.nameRow}>
            <Typography variant="bodyStrong" numberOfLines={1} style={styles.name}>{coachName}</Typography>
            {sentLabel ? <Typography variant="label" color={colors.textSecondary}>{sentLabel}</Typography> : null}
          </View>
          <Animated.View style={{ opacity }}>
            <Typography
              variant={unread > 0 ? "bodyStrong" : "body"}
              color={unread > 0 ? colors.text : colors.textSecondary}
              // Whole when it can be answered from here, a preview otherwise.
              numberOfLines={note.kind === "fromCoach" && note.canReplyHere ? undefined : 2}
            >
              {preview}
            </Typography>
          </Animated.View>
        </View>
        {unread > 0 ? (
          <View style={styles.badge}>
            <Typography variant="label" color={colors.primaryText}>{unread > 9 ? "9+" : unread}</Typography>
          </View>
        ) : (
          <Ionicons
            name={I18nManager.isRTL ? "chevron-back" : "chevron-forward"}
            size={iconSize.md}
            color={colors.textTertiary}
          />
        )}
      </PressableScale>

      {note.kind === "fromCoach" && note.canReplyHere ? (
        <View style={styles.replies}>
          {replies.map((text) => (
            <PressableScale
              key={text}
              onPress={() => void reply(text)}
              disabled={sending !== null}
              accessibilityRole="button"
              accessibilityLabel={t("motivation.coach.replyA11y", { message: text })}
              accessibilityState={{ disabled: sending !== null, busy: sending === text }}
              style={styles.chip}
            >
              {sending === text
                ? <ActivityIndicator size="small" color={colors.text} />
                : <Typography variant="bodyStrong">{text}</Typography>}
            </PressableScale>
          ))}
          <PressableScale
            onPress={onOpenChat}
            accessibilityRole="button"
            accessibilityLabel={t("motivation.coach.write")}
            style={[styles.chip, styles.iconChip]}
          >
            <Ionicons name="create-outline" size={iconSize.md} color={colors.text} />
          </PressableScale>
        </View>
      ) : null}

      {failed ? (
        <View accessibilityLiveRegion="polite">
          <Typography variant="label" color={colors.danger}>
            {`${t("motivation.notSentTitle")}. ${t("motivation.tryAgain")}`}
          </Typography>
        </View>
      ) : null}
    </Surface>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: AVATAR },
  avatar: { width: AVATAR, height: AVATAR, borderRadius: radius.pill },
  avatarFallback: { backgroundColor: colors.surfaceInset, alignItems: "center", justifyContent: "center" },
  grow: { flex: 1 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  name: { flex: 1 },
  badge: {
    minWidth: 24, height: 24, paddingHorizontal: spacing.xs, borderRadius: radius.pill,
    backgroundColor: colors.primary, alignItems: "center", justifyContent: "center",
  },
  replies: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  iconChip: { width: touchTarget.comfortable, paddingHorizontal: 0 },
  chip: {
    minHeight: touchTarget.min, paddingHorizontal: spacing.lg, borderRadius: radius.pill,
    backgroundColor: colors.surfaceInset, alignItems: "center", justifyContent: "center",
  },
});
