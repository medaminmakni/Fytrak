import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Typography } from "../../../components/Typography";
import { useLocaleFormat } from "../../../i18n/useLocaleFormat";
import { useReduceMotion } from "../../../hooks/useReduceMotion";
import { colors } from "../../../theme/colors";
import { iconSize, radius, spacing } from "../../../theme/tokens";
import type { WeekDay } from "../weekProgress";

function Dot({ day, index }: { day: WeekDay; index: number }) {
  const reduce = useReduceMotion();
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!day.trained || reduce !== false) return;
    scale.setValue(0.4);
    const animation = Animated.spring(scale, {
      toValue: 1, friction: 5, tension: 120, delay: index * 50, useNativeDriver: true,
    });
    animation.start();
    return () => { animation.stop(); scale.setValue(1); };
  }, [day.trained, index, reduce, scale]);

  return (
    <Animated.View
      style={[styles.dot, day.trained && styles.trained, day.isToday && !day.trained && styles.today, { transform: [{ scale }] }]}
    >
      {day.trained ? <Ionicons name="checkmark" size={iconSize.sm} color={colors.primaryText} /> : null}
    </Animated.View>
  );
}

/** Monday to Sunday. A day without training is empty, never marked as missed. */
export function WeekDots({ days }: { days: WeekDay[] }) {
  const { t, locale } = useLocaleFormat();
  const nameOf = (dateKey: string, weekday: "narrow" | "long") =>
    new Date(`${dateKey}T12:00:00`).toLocaleDateString(locale, { weekday });

  return (
    <View style={styles.row}>
      {days.map((day, index) => (
        <View
          key={day.dateKey}
          style={styles.cell}
          accessible
          accessibilityLabel={t(day.trained ? "motivation.dayTrainedA11y" : "motivation.dayEmptyA11y", { day: nameOf(day.dateKey, "long") })}
        >
          <Typography variant="label" color={day.isToday ? colors.text : colors.textTertiary}>
            {nameOf(day.dateKey, "narrow")}
          </Typography>
          <Dot day={day} index={index} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "space-between" },
  cell: { alignItems: "center", gap: spacing.sm },
  dot: {
    width: 32, height: 32, borderRadius: radius.pill,
    backgroundColor: colors.surfaceInset, alignItems: "center", justifyContent: "center",
  },
  trained: { backgroundColor: colors.success },
  today: { borderWidth: 2, borderColor: colors.textSecondary },
});
