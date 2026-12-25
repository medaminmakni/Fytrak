import { useState } from "react";
import { Platform, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { useLocaleFormat } from "../i18n/useLocaleFormat";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../theme/colors";
import { iconSize, radius, spacing, touchTarget, typography } from "../theme/tokens";
import { formatClientProgramDate } from "../features/programs/programDateInput";
import {
  checkDateBounds,
  dateToKey,
  initialPickerDate,
  keyToDate,
} from "../features/shared/dateFieldValue";

export type DateFieldProps = {
  label?: string;
  /** The stored `YYYY-MM-DD`, or "" when unset. */
  value: string;
  onChange: (dateKey: string) => void;
  helperText?: string;
  errorText?: string;
  /** Allowed window. Out-of-range picks are refused with a reason, never moved. */
  minDateKey?: string | null;
  maxDateKey?: string | null;
  /** Shown when nothing is chosen yet. */
  placeholder?: string;
  /** Lets the field be emptied again. Off for a required date. */
  clearable?: boolean;
  disabled?: boolean;
  /**
   * Why the field is disabled, shown when it is tapped.
   *
   * A disabled control that swallows taps is indistinguishable from a broken
   * one — the session date pickers in the program builder are disabled until a
   * start date exists, and tapping them did nothing while the reason sat in a
   * truncated placeholder. The field now answers.
   */
  disabledReason?: string;
  containerStyle?: StyleProp<ViewStyle>;
};

/**
 * The one date field.
 *
 * Five screens asked a coach to TYPE `YYYY-MM-DD` into a plain text input —
 * program starts, session dates, two prescription schedules and a task due
 * date. Typing a date is slow, it invites `2026-13-40`, and it gives no sense
 * of which weekday you just picked, which is the single thing that matters
 * when scheduling training.
 *
 * It emits a date KEY, never a `Date`. The whole app stores client-local
 * calendar days as strings, and handing components a `Date` is how a timezone
 * creeps back into a value that has no time in it.
 */
export function DateField({
  label,
  value,
  onChange,
  helperText,
  errorText,
  minDateKey,
  maxDateKey,
  placeholder,
  clearable = false,
  disabled = false,
  disabledReason,
  containerStyle,
}: DateFieldProps) {
  const { t, locale } = useLocaleFormat();
  const [open, setOpen] = useState(false);
  const [boundsError, setBoundsError] = useState<string | null>(null);

  const chosen = formatClientProgramDate(value, locale);
  const shownError = errorText ?? boundsError;

  const handleChange = (_event: unknown, picked?: Date) => {
    // Android fires on dismiss too; iOS keeps the spinner mounted.
    if (Platform.OS !== "ios") setOpen(false);
    if (!picked) return;

    const key = dateToKey(picked);
    if (!key) return;

    /*
     * Refused with a reason rather than clamped. Silently moving the date to
     * the nearest allowed day puts a session somewhere the coach never chose,
     * and they would have no way to tell.
     */
    const bounds = checkDateBounds(key, minDateKey, maxDateKey);
    if (!bounds.ok) {
      setBoundsError(bounds.message);
      return;
    }
    setBoundsError(null);
    onChange(key);
  };

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}

      <View style={styles.row}>
        <Pressable
          /*
           * Still pressable when disabled, so the tap can be answered. The
           * alternative — `disabled` on the Pressable — makes the control
           * silently inert, which reads as a bug rather than a precondition.
           */
          onPress={() => {
            if (disabled) {
              if (disabledReason) setBoundsError(disabledReason);
              return;
            }
            setBoundsError(null);
            setOpen(true);
          }}
          style={[styles.well, shownError ? styles.wellError : null, disabled ? styles.wellDisabled : null]}
          accessibilityRole="button"
          accessibilityLabel={chosen
            ? t("ui.date.chosenA11y", { label: label ?? t("ui.date.date"), date: chosen })
            : t("ui.date.chooseA11y", { label: label ?? t("ui.date.aDate") })}
        >
          <Ionicons
            name="calendar-outline"
            size={iconSize.sm}
            color={disabled ? colors.textTertiary : colors.primary}
          />
          {/* The weekday is spelled out — it is the fact a coach schedules on. */}
          <Text style={[styles.value, !chosen && styles.placeholder]} numberOfLines={1}>
            {chosen ?? placeholder ?? t("ui.date.placeholder")}
          </Text>
        </Pressable>

        {clearable && value && !disabled ? (
          <Pressable
            onPress={() => { setBoundsError(null); onChange(""); }}
            hitSlop={8}
            style={styles.clear}
            accessibilityRole="button"
            accessibilityLabel={t("ui.date.clearA11y")}
          >
            <Ionicons name="close-circle" size={iconSize.md} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      {shownError ? (
        <Text style={styles.error}>{shownError}</Text>
      ) : helperText ? (
        <Text style={styles.helper}>{helperText}</Text>
      ) : null}

      {open ? (
        <DateTimePicker
          value={initialPickerDate(value, minDateKey)}
          mode="date"
          display={Platform.OS === "ios" ? "inline" : "default"}
          minimumDate={keyToDate(minDateKey) ?? undefined}
          maximumDate={keyToDate(maxDateKey) ?? undefined}
          onChange={handleChange}
        />
      ) : null}

      {/* iOS keeps the inline picker mounted, so it needs its own dismissal. */}
      {open && Platform.OS === "ios" ? (
        <Pressable onPress={() => setOpen(false)} style={styles.done} accessibilityRole="button">
          <Text style={styles.doneText}>{t("ui.date.done")}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  label: { ...typography.label, color: colors.textSecondary },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  well: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.md,
    borderRadius: radius.nested,
    backgroundColor: colors.inputBg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  wellError: { borderColor: colors.danger },
  wellDisabled: { opacity: 0.5 },
  value: { flex: 1, ...typography.body, color: colors.text },
  placeholder: { color: colors.textTertiary },
  clear: { minWidth: touchTarget.min, minHeight: touchTarget.min, alignItems: "center", justifyContent: "center" },
  helper: { ...typography.label, color: colors.textTertiary },
  error: { ...typography.label, color: colors.danger },
  done: { alignSelf: "flex-end", paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  doneText: { ...typography.label, color: colors.primary },
});
