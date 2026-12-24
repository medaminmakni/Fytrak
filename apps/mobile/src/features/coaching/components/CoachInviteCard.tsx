import { Pressable, Share, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { Surface } from "../../../components/Surface";
import { Typography } from "../../../components/Typography";
import { colors } from "../../../theme/colors";
import { iconSize, radius, spacing, touchTarget } from "../../../theme/tokens";

type Props = { coachId: string };

/**
 * How a coach hands a client their ID.
 *
 * Trainee discovery has an "Invite" tab that asks for the exact coach ID, and
 * nothing anywhere showed a coach what theirs was — so the invite path could
 * only ever be used by someone reading Firestore. The ID is selectable, and
 * Share uses the platform sheet (no clipboard dependency), so it reaches
 * WhatsApp, SMS or email the way coaches already talk to clients.
 */
export function CoachInviteCard({ coachId }: Props) {
  const { t } = useTranslation();
  if (!coachId) return null;

  const share = () => {
    void Share.share({ message: t("coachInvite.shareMessage", { id: coachId }) }).catch(() => undefined);
  };

  return (
    <Surface style={styles.card}>
      <View style={styles.header}>
        <Ionicons name="person-add-outline" size={iconSize.md} color={colors.primary} />
        <Typography variant="h2">{t("coachInvite.title")}</Typography>
      </View>
      <Typography variant="label" color={colors.textSecondary}>{t("coachInvite.hint")}</Typography>
      <View style={styles.idRow}>
        <Text selectable style={styles.idText} numberOfLines={1} accessibilityLabel={t("coachInvite.idA11y", { id: coachId })}>
          {coachId}
        </Text>
        <Pressable
          onPress={share}
          accessibilityRole="button"
          accessibilityLabel={t("coachInvite.share")}
          style={({ pressed }) => [styles.shareBtn, pressed && styles.pressed]}
        >
          <Ionicons name="share-social-outline" size={iconSize.sm} color={colors.primaryText} />
          <Typography variant="button" color={colors.primaryText}>{t("coachInvite.share")}</Typography>
        </Pressable>
      </View>
    </Surface>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  idRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: spacing.xs },
  idText: {
    flex: 1,
    color: colors.text,
    fontFamily: "monospace",
    fontSize: 13,
    backgroundColor: colors.surfaceInset,
    borderRadius: radius.nested,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  shareBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.md,
    borderRadius: radius.nested,
    backgroundColor: colors.primary,
  },
  pressed: { opacity: 0.7 },
});
