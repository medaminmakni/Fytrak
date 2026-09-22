import { StyleSheet, View } from "react-native";
import { Typography } from "../../../../components/Typography";
import { useTranslation } from "react-i18next";
import { intlLocaleFor } from "../../../../i18n/useLocaleFormat";
import i18n from "../../../../i18n";
import { colors } from "../../../../theme/colors";
import { radius, spacing } from "../../../../theme/tokens";
import {
  countFortnightStates,
  type FortnightDay,
  type FortnightDayState,
} from "../../../coaching/fortnight";

type Props = {
  days: FortnightDay[];
  /** Shown when the client's calendar is unknown, instead of an empty row. */
  emptyReason?: string;
};

/** Weekday initial, from the date key alone — no device calendar involved. */
const weekdayLetter = (dateKey: string): string => {
  const day = new Date(`${dateKey}T00:00:00.000Z`).getUTCDay();
  // Narrow weekday in the app language ("L" for lundi, not "M").
  try {
    return new Intl.DateTimeFormat(intlLocaleFor(i18n.language), { weekday: "narrow", timeZone: "UTC" })
      .format(new Date(`${dateKey}T00:00:00.000Z`));
  } catch {
    return ["S", "M", "T", "W", "T", "F", "S"][day] ?? "";
  }
};

/** `label` is a key under `coachDash.fortnight`; empty for future days. */
const CELL_STYLE: Record<FortnightDayState, { fill: string; label: string }> = {
  logged: { fill: colors.primary, label: "logged" },
  planned_not_logged: { fill: colors.surfaceInset, label: "plannedNotLogged" },
  rest: { fill: colors.surface, label: "rest" },
  no_plan: { fill: colors.surface, label: "noPlan" },
  future: { fill: "transparent", label: "" },
  unknown: { fill: colors.surface, label: "unknown" },
};

/**
 * Fourteen days, and no score.
 *
 * The point of a strip over a percentage is shape: three misses in a row, or
 * every Saturday blank, is something a coach can act on. An adherence figure
 * averages exactly that away, which is why the design states plainly that
 * nothing is derived from these cells — and why the legend below carries raw
 * counts rather than a ratio.
 *
 * `no_plan` and `rest` share a fill deliberately. Neither is a miss, the
 * difference between them belongs to the day screen, and giving them separate
 * greys would invite reading one of them as worse than the other.
 */
export function FortnightStrip({ days, emptyReason }: Props) {
  const { t } = useTranslation();
  if (days.length === 0) {
    return emptyReason ? (
      <Typography variant="label" color={colors.textTertiary}>{emptyReason}</Typography>
    ) : null;
  }

  const counts = countFortnightStates(days);
  const legend: string[] = [];
  if (counts.logged) legend.push(t("coachDash.fortnight.countLogged", { count: counts.logged }));
  if (counts.planned_not_logged) legend.push(t("coachDash.fortnight.countPlanned", { count: counts.planned_not_logged }));
  if (counts.unknown) legend.push(t("coachDash.fortnight.countUnknown", { count: counts.unknown }));

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {days.map((day) => {
          const cell = CELL_STYLE[day.state];
          return (
            <View
              key={day.dateKey}
              style={styles.cellColumn}
              accessible
              accessibilityLabel={
                day.state === "future"
                  ? t("coachDash.fortnight.notYet", { date: day.dateKey })
                  : t("coachDash.fortnight.cell", { date: day.dateKey, state: t(`coachDash.fortnight.${cell.label}`) })
              }
            >
              <View
                style={[
                  styles.cell,
                  { backgroundColor: cell.fill },
                  day.state === "future" && styles.cellFuture,
                ]}
              />
              <Typography variant="label" color={colors.textTertiary}>
                {weekdayLetter(day.dateKey)}
              </Typography>
            </View>
          );
        })}
      </View>

      {/*
        Raw tallies, never a ratio. "9 logged, 3 planned and not logged" is a
        description a coach can question; a percentage is a verdict.
      */}
      {legend.length > 0 ? (
        <Typography variant="label" color={colors.textSecondary}>
          {legend.join(" · ")}
        </Typography>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: { flexDirection: "row", gap: spacing.xs },
  cellColumn: { flex: 1, alignItems: "center", gap: spacing.xs },
  cell: { width: "100%", height: 28, borderRadius: radius.nested },
  /* A day that has not happened is an outline, not a fill. */
  cellFuture: { borderWidth: 1, borderColor: colors.surfaceInset },
});
