import { useState } from "react";
import { StyleSheet, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useTranslation } from "react-i18next";
import { PrimaryButton } from "../../../components/Button";
import { PressableScale } from "../../../components/PressableScale";
import { Surface } from "../../../components/Surface";
import { TextField } from "../../../components/TextField";
import { Typography } from "../../../components/Typography";
import { colors } from "../../../theme/colors";
import { radius, spacing, touchTarget } from "../../../theme/tokens";
import { addSentence, REVIEW_REPLY_MAX } from "../weeklyReview";

type Props = {
  clientName: string;
  hasPain: boolean;
  draft: string;
  onChangeDraft: (draft: string) => void;
  onSend: () => Promise<void>;
};

/** One reply per week. Ready sentences go into the text, where they can be edited. */
export function WeeklyReplyForm({ clientName, hasPain, draft, onChangeDraft, onSend }: Props) {
  const { t } = useTranslation();
  const [isSending, setIsSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const ready = [...(hasPain ? ["pain"] : []), "good", "same", "food", "rest"]
    .map((key) => t(`weekly.reply.ready.${key}`));

  const send = async () => {
    if (isSending || !draft.trim()) return;
    setIsSending(true);
    setFailed(false);
    try {
      await onSend();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.error("[WeeklyReplyForm] Not sent:", error);
      setFailed(true);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Surface style={styles.card}>
      <TextField
        label={t("weekly.reply.write")}
        placeholder={t("weekly.reply.placeholder")}
        helperText={t("weekly.reply.hint", { name: clientName })}
        errorText={failed ? t("weekly.reply.failed") : undefined}
        value={draft}
        onChangeText={onChangeDraft}
        maxLength={REVIEW_REPLY_MAX}
        editable={!isSending}
        multiline
      />
      <View style={styles.chips}>
        {ready.map((text) => (
          <PressableScale
            key={text}
            onPress={() => onChangeDraft(addSentence(draft, text))}
            disabled={isSending}
            accessibilityRole="button"
            accessibilityLabel={t("weekly.reply.add", { text })}
            accessibilityState={{ disabled: isSending }}
            style={styles.chip}
          >
            <Typography variant="body">{text}</Typography>
          </PressableScale>
        ))}
      </View>
      <PrimaryButton title={t("weekly.reply.send")} onPress={() => void send()} loading={isSending} disabled={!draft.trim()} />
    </Surface>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.lg },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: {
    minHeight: touchTarget.min, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.nested,
    backgroundColor: colors.surfaceInset, justifyContent: "center",
  },
});
