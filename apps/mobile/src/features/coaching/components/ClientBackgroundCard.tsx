import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocaleFormat } from "../../../i18n/useLocaleFormat";
import { Surface } from "../../../components/Surface";
import { Typography } from "../../../components/Typography";
import { colors } from "../../../theme/colors";
import { iconSize, spacing, touchTarget } from "../../../theme/tokens";
import type { UserProfile } from "../../../types/domain";
import { buildClientBackground, type BackgroundField } from "../clientBackground";

/** The client's own intake answers. Health first and never folded away. */
export function ClientBackgroundCard({ profile }: { profile: UserProfile }) {
  const { t, formatDate } = useLocaleFormat();
  const [isOpen, setIsOpen] = useState(false);
  const { health, context, trainingAnswered, nutritionAnswered } = buildClientBackground(profile);

  const display = ({ key, value }: BackgroundField) => {
    if (key === "lastTrained") return formatDate(value) ?? value;
    if (key === "sleep") return t("clientBackground.sleepHours", { value });
    return value;
  };

  const row = (field: BackgroundField) => (
    <View key={field.key}>
      <Typography variant="label" color={colors.textFaint}>{t(`clientBackground.${field.key}`)}</Typography>
      <Typography variant="body" color={colors.text}>{display(field)}</Typography>
    </View>
  );

  return (
    <Surface tone="muted" style={styles.card}>
      <View style={styles.header}>
        <Ionicons
          name={health.length > 0 ? "alert-circle-outline" : "person-outline"}
          size={iconSize.md}
          color={health.length > 0 ? colors.warning : colors.textSecondary}
        />
        <Typography variant="h2">{t("clientBackground.title")}</Typography>
      </View>

      {health.map(row)}

      {health.length === 0 && trainingAnswered && nutritionAnswered ? (
        <Typography variant="label" color={colors.textSecondary}>{t("clientBackground.nothingReported")}</Typography>
      ) : null}
      {!trainingAnswered ? (
        <Typography variant="label" color={colors.warning}>{t("clientBackground.trainingMissing")}</Typography>
      ) : null}
      {!nutritionAnswered ? (
        <Typography variant="label" color={colors.warning}>{t("clientBackground.nutritionMissing")}</Typography>
      ) : null}

      {isOpen ? context.map(row) : null}
      {context.length > 0 ? (
        <Pressable
          style={styles.toggle}
          onPress={() => setIsOpen((open) => !open)}
          accessibilityRole="button"
          accessibilityState={{ expanded: isOpen }}
        >
          <Typography variant="label" color={colors.textSecondary}>
            {isOpen ? t("clientBackground.less") : t("clientBackground.more")}
          </Typography>
          <Ionicons name={isOpen ? "chevron-up" : "chevron-down"} size={iconSize.sm} color={colors.textSecondary} />
        </Pressable>
      ) : null}
    </Surface>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  toggle: { flexDirection: "row", alignItems: "center", gap: spacing.xs, minHeight: touchTarget.min },
});
