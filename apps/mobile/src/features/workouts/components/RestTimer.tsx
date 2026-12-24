import i18n from "../../../i18n";
import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../../theme/colors";
import { spacing, radius } from "../../../theme/tokens";
import { TAB_BAR_CLEARANCE } from "../../../navigation/FytrakTabBar";

interface RestTimerProps {
  value: number;
  onAdjust: (delta: number) => void;
  onSkip: () => void;
}

/**
 * Floats just above the tab bar while resting.
 *
 * `bottom` used to be a hard-coded 178, tuned when an absolutely positioned
 * FINISH dock sat at `bottom: 84` beneath it. That dock is gone — FINISH now
 * scrolls with the content — so 178 stopped meaning anything and landed the
 * pill in the middle of the set rows, covering the KG and REPS inputs of
 * whichever set the reader had just finished.
 *
 * Derived from the tab bar's own height instead, so it sits above the bar and
 * below the content rather than at a number that silently goes stale the next
 * time something moves.
 */
export function RestTimer({ value, onAdjust, onSkip }: RestTimerProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.floatingTimer, { bottom: TAB_BAR_CLEARANCE + insets.bottom + spacing.sm }]}>
      <View style={styles.timerInfo}>
        <Ionicons name="timer" size={20} color="#000" />
        <Text style={styles.timerBold}>{Math.floor(value / 60)}:{String(value % 60).padStart(2, "0")}</Text>
      </View>
      <Pressable accessibilityRole="button" style={styles.timerActionBtn} onPress={() => onAdjust(30)}>
        <Text style={styles.timerActionText}>+30s</Text>
      </Pressable>
      <View style={styles.timerDivider} />
      <Pressable accessibilityRole="button" accessibilityLabel={i18n.t("a11y.skipRest")} style={styles.timerActionBtn} onPress={onSkip}>
        <Ionicons name="play-skip-forward" size={18} color="#000" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  /* `bottom` is applied inline — it depends on the safe-area inset. */
  floatingTimer: { position: "absolute", alignSelf: "center", backgroundColor: colors.primary, flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.pill, elevation: 10 },
  timerInfo: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingEnd: spacing.md },
  timerBold: { color: colors.primaryText, fontWeight: "900", fontSize: 16 },
  timerActionBtn: { paddingHorizontal: spacing.md, minHeight: 34, justifyContent: "center", alignItems: "center" },
  timerActionText: { color: colors.primaryText, fontWeight: "900", fontSize: 13 },
  timerDivider: { width: 1, height: 20, backgroundColor: "rgba(0,0,0,0.2)" },
});
