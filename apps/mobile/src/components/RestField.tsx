import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../theme/colors";
import { iconSize, radius, spacing, touchTarget, typography } from "../theme/tokens";
import {
  REST_PRESETS_SEC,
  REST_STEP_SEC,
  formatRest,
  stepRest,
} from "../features/shared/restValue";

export type RestFieldProps = {
  label?: string;
  /** Seconds, or undefined when the coach has not set a rest. */
  value: number | undefined;
  onChange: (seconds: number | undefined) => void;
  containerStyle?: StyleProp<ViewStyle>;
};

/**
 * Rest between sets, chosen rather than typed.
 *
 * This was a text box asking for "Rest between sets, in seconds". Rest is not
 * free-form data — coaches prescribe 60, 90, 120, and typing three digits into
 * a keyboard that covers half the form to say "90" is the slowest possible way
 * to express it. Worse, it accepted "1 min", "1:30" and "a bit", none of which
 * anything downstream could read.
 *
 * Presets cover almost every case; the stepper handles the rest. There is no
 * keyboard at all, so nothing can be entered that is not a number of seconds.
 */
export function RestField({ label, value, onChange, containerStyle }: RestFieldProps) {
  const { t } = useTranslation();
  const shown = formatRest(value);

  return (
    <View style={[styles.container, containerStyle]}>
      <View style={styles.headerRow}>
        <Text style={styles.label}>{label ?? t("ui.rest.label")}</Text>
        {/* "Not set" is a real answer — a coach may leave rest to the client. */}
        <Text style={[styles.value, !shown && styles.valueUnset]}>{shown ?? t("ui.rest.notSet")}</Text>
      </View>

      <View style={styles.presets}>
        {REST_PRESETS_SEC.map((preset) => {
          const active = value === preset;
          return (
            <Pressable
              key={preset}
              // Tapping the active preset clears it, so a mis-tap is one tap to undo.
              onPress={() => onChange(active ? undefined : preset)}
              style={[styles.chip, active && styles.chipActive]}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={t("ui.rest.presetA11y", { value: formatRest(preset) })}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {formatRest(preset)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.stepperRow}>
        <Pressable
          onPress={() => onChange(stepRest(value, -REST_STEP_SEC))}
          disabled={!value}
          style={[styles.stepper, !value && styles.stepperDisabled]}
          accessibilityRole="button"
          accessibilityLabel={t("ui.rest.reduceA11y", { seconds: REST_STEP_SEC })}
        >
          <Ionicons name="remove" size={iconSize.sm} color={value ? colors.primary : colors.textTertiary} />
        </Pressable>
        <Text style={styles.stepLabel}>± {formatRest(REST_STEP_SEC)}</Text>
        <Pressable
          onPress={() => onChange(stepRest(value, REST_STEP_SEC))}
          style={styles.stepper}
          accessibilityRole="button"
          accessibilityLabel={t("ui.rest.increaseA11y", { seconds: REST_STEP_SEC })}
        >
          <Ionicons name="add" size={iconSize.sm} color={colors.primary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  headerRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: spacing.sm },
  label: { ...typography.label, color: colors.textSecondary },
  value: { ...typography.bodyStrong, color: colors.text },
  valueUnset: { color: colors.textTertiary },
  presets: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  chip: {
    paddingHorizontal: spacing.md,
    minHeight: 36,
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceInset,
  },
  chipActive: { backgroundColor: colors.primary },
  chipText: { ...typography.label, color: colors.textSecondary },
  chipTextActive: { color: colors.primaryText },
  stepperRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  stepper: {
    minWidth: touchTarget.min,
    minHeight: touchTarget.min,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.nested,
    backgroundColor: colors.surfaceInset,
  },
  stepperDisabled: { opacity: 0.5 },
  stepLabel: { ...typography.label, color: colors.textTertiary },
});
