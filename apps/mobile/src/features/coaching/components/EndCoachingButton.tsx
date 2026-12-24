import { useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { ToastService } from "../../../components/Toast";
import { endCoachAssignment } from "../../../services/assignmentService";
import { colors } from "../../../theme/colors";
import { iconSize, radius, spacing, touchTarget } from "../../../theme/tokens";

type EndCoachingButtonProps = {
  /** Who is ending it. Decides which consequences the prompt explains. */
  viewer: "client" | "coach";
  assignmentId?: string | null;
  /** The other person's name. */
  name?: string | null;
  onEnded?: () => void;
};

/**
 * Ends the coaching relationship, from either side.
 *
 * Success is only announced after the server accepts the change: telling a
 * client their coach lost access before that is true would be the worst thing
 * this button could get wrong.
 */
export function EndCoachingButton({ viewer, assignmentId, name, onEnded }: EndCoachingButtonProps) {
  const { t } = useTranslation();
  const [isEnding, setIsEnding] = useState(false);
  const isEndingRef = useRef(false);
  const isClient = viewer === "client";
  const displayName = name?.trim()
    || (isClient ? t("endCoaching.coachFallback") : t("endCoaching.clientFallback"));

  const end = async () => {
    if (isEndingRef.current) return;
    isEndingRef.current = true;
    setIsEnding(true);
    try {
      await endCoachAssignment(assignmentId ?? "");
      ToastService.success(
        t("endCoaching.doneTitle"),
        isClient
          ? t("endCoaching.clientDone", { name: displayName })
          : t("endCoaching.coachDone", { name: displayName }),
      );
      onEnded?.();
    } catch (error) {
      console.error("[EndCoaching] Failed:", error);
      ToastService.error(t("endCoaching.failedTitle"), t("endCoaching.failedMessage"));
    } finally {
      isEndingRef.current = false;
      setIsEnding(false);
    }
  };

  const confirm = () => {
    ToastService.confirm({
      title: t("endCoaching.confirmTitle", { name: displayName }),
      message: isClient
        ? t("endCoaching.clientMessage", { name: displayName })
        : t("endCoaching.coachMessage", { name: displayName }),
      confirmLabel: t("endCoaching.action"),
      cancelLabel: t("endCoaching.keep"),
      destructive: true,
      onConfirm: () => void end(),
    });
  };

  return (
    <Pressable
      style={({ pressed }) => [styles.button, (pressed || isEnding) && styles.dimmed]}
      onPress={confirm}
      disabled={isEnding}
      accessibilityRole="button"
      accessibilityState={{ disabled: isEnding, busy: isEnding }}
      accessibilityLabel={t("endCoaching.action")}
    >
      {isEnding
        ? <ActivityIndicator size="small" color={colors.danger} />
        : <Ionicons name="person-remove-outline" size={iconSize.sm} color={colors.danger} />}
      <Text style={styles.label}>{isEnding ? t("endCoaching.busy") : t("endCoaching.action")}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: touchTarget.large,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  dimmed: { opacity: 0.6 },
  label: { color: colors.danger, fontSize: 14, fontWeight: "800" },
});
