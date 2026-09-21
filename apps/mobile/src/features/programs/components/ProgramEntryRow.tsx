import { I18nManager, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocaleFormat } from "../../../i18n/useLocaleFormat";
import { Surface } from "../../../components/Surface";
import { Typography } from "../../../components/Typography";
import { colors } from "../../../theme/colors";
import { iconSize, spacing, touchTarget } from "../../../theme/tokens";
import type { TraineeProgramState } from "../traineeProgramView";

type Props = {
  state: TraineeProgramState;
  onPress: () => void;
};

/**
 * The trainee's way into their program.
 *
 * `MyProgramScreen` was registered in the navigator with nothing linking to it,
 * so a trainee could train their coach's sessions day by day without ever
 * seeing the block they belonged to. This row sits under today's card on Home:
 * the place a trainee already looks when asking "what am I doing?".
 *
 * Flat, never accented — the session card above owns the screen's one accent.
 * Rendered only for states that name a program; loading, error and "none"
 * render nothing, because a row that says "no program" would be noise on Home.
 */
export function ProgramEntryRow({ state, onPress }: Props) {
  const { t, formatDate } = useLocaleFormat();

  let subtitle: string;
  if (state.kind === "active") {
    subtitle = t("myProgram.entryActive", { week: state.weekNumber, total: state.totalWeeks, title: state.title });
  } else if (state.kind === "upcoming") {
    subtitle = t("myProgram.entryUpcoming", { title: state.title, date: formatDate(state.startDateKey) });
  } else if (state.kind === "completed") {
    subtitle = t("myProgram.entryCompleted", { title: state.title });
  } else {
    return null;
  }

  const title = t("myProgram.entryTitle");

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
    >
      {({ pressed }) => (
        <Surface level="inset" style={[styles.row, pressed && styles.pressed]}>
          <Ionicons name="calendar-outline" size={iconSize.md} color={colors.textSecondary} />
          <View style={styles.grow}>
            <Typography variant="bodyStrong">{title}</Typography>
            <Typography variant="label" color={colors.textSecondary} numberOfLines={1}>
              {subtitle}
            </Typography>
          </View>
          <Ionicons
            name={I18nManager.isRTL ? "chevron-back" : "chevron-forward"}
            size={iconSize.sm}
            color={colors.textTertiary}
          />
        </Surface>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: touchTarget.large,
  },
  grow: { flex: 1, gap: 2 },
  pressed: { opacity: 0.7 },
});
