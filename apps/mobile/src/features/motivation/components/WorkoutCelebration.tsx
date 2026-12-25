import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Modal, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PrimaryButton } from "../../../components/Button";
import { Surface } from "../../../components/Surface";
import { Typography } from "../../../components/Typography";
import { useReduceMotion } from "../../../hooks/useReduceMotion";
import { useLocaleFormat } from "../../../i18n/useLocaleFormat";
import { colors } from "../../../theme/colors";
import { radius, spacing } from "../../../theme/tokens";
import { formatVolume } from "../../workouts/volumeFormat";
import type { WorkoutPersonalRecord } from "../../workouts/workoutPerformance";
import type { WeekProgress } from "../weekProgress";
import { QuickMessages } from "./QuickMessages";
import { WeekDots } from "./WeekDots";
import { exerciseLabel } from "../../workouts/exerciseNames";

export type FinishedWorkout = {
  name: string;
  minutes: number;
  sets: number;
  volume: number;
  records: WorkoutPersonalRecord[];
};

type Props = {
  workout: FinishedWorkout;
  firstName: string | null;
  week: WeekProgress;
  coach: { name: string; assignmentId: string; traineeId: string; coachId: string } | null;
  onClose: () => void;
};

const PIECES = 16;

/** Runs from 0 to the value once. Shows the value at once with animations off. */
function CountUp({ value, format = String }: { value: number; format?: (value: number) => string }) {
  const reduce = useReduceMotion();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (reduce === null) return;
    if (reduce) { setShown(value); return; }
    const progress = new Animated.Value(0);
    const listener = progress.addListener((state) => setShown(Math.round(state.value)));
    Animated.timing(progress, {
      toValue: value, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false,
    }).start(({ finished }) => { if (finished) setShown(value); });
    return () => { progress.removeListener(listener); progress.stopAnimation(); };
  }, [reduce, value]);
  return <Typography variant="metric" numberOfLines={1}>{format(shown)}</Typography>;
}

function Burst() {
  const reduce = useReduceMotion();
  const pop = useRef(new Animated.Value(0)).current;
  const pieces = useMemo(() => Array.from({ length: PIECES }, (_, index) => {
    const angle = (index / PIECES) * Math.PI * 2;
    const distance = index % 2 ? 62 : 82;
    return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, color: index % 3 ? colors.primary : colors.success };
  }), []);

  useEffect(() => {
    if (reduce === null) return;
    if (reduce) { pop.setValue(1); return; }
    const animation = Animated.timing(pop, {
      toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [pop, reduce]);

  return (
    <View style={styles.burst} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {reduce === false ? pieces.map((piece, index) => (
        <Animated.View
          key={index}
          style={[styles.piece, {
            backgroundColor: piece.color,
            opacity: pop.interpolate({ inputRange: [0, 0.1, 0.6, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateX: pop.interpolate({ inputRange: [0, 1], outputRange: [0, piece.x] }) },
              { translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [0, piece.y] }) },
            ],
          }]}
        />
      )) : null}
      <Animated.View
        style={[styles.check, {
          transform: [{ scale: pop.interpolate({ inputRange: [0, 0.35, 0.6, 1], outputRange: [0.3, 1.15, 1, 1] }) }],
        }]}
      >
        <Ionicons name="checkmark" size={44} color={colors.primaryText} />
      </Animated.View>
    </View>
  );
}

/**
 * Shown once the session is really saved, never before.
 *
 * Every number is the client's own. No score and no comparison with anyone
 * else: the effort is stated, and the coach is one tap away.
 */
export function WorkoutCelebration({ workout, firstName, week, coach, onClose }: Props) {
  const { t } = useLocaleFormat();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, []);

  const stats = [
    { label: t("motivation.statMinutes"), value: workout.minutes },
    { label: t("motivation.statSets"), value: workout.sets },
    ...(workout.volume > 0 ? [{ label: t("motivation.statVolume"), value: workout.volume, format: formatVolume }] : []),
  ];

  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.screen, { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.lg }]}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Burst />
          <View style={styles.heading}>
            <Typography variant="h1" style={styles.centered}>
              {firstName ? t("motivation.wellDoneName", { name: firstName }) : t("motivation.wellDone")}
            </Typography>
            <Typography variant="body" color={colors.textSecondary} style={styles.centered}>
              {t("motivation.savedLine", { name: workout.name })}
            </Typography>
          </View>

          <View style={styles.stats}>
            {stats.map((stat) => (
              <Surface key={stat.label} style={styles.stat}>
                <CountUp value={stat.value} format={"format" in stat ? stat.format : undefined} />
                <Typography variant="label" color={colors.textSecondary}>{stat.label}</Typography>
              </Surface>
            ))}
          </View>

          {coach ? (
            <Surface>
              <QuickMessages
                title={t("motivation.tellCoach", { coach: coach.name })}
                messages={[t("motivation.felt.strong"), t("motivation.felt.good"), t("motivation.felt.tough")]}
                about={workout.name}
                assignmentId={coach.assignmentId}
                traineeId={coach.traineeId}
                coachId={coach.coachId}
              />
            </Surface>
          ) : null}

          {workout.records.length > 0 ? (
            <Surface style={styles.card}>
              <Typography variant="h2">{t("motivation.recordsTitle")}</Typography>
              {workout.records.map((record) => (
                <View key={record.exerciseName} style={styles.record}>
                  <Ionicons name="trophy" size={20} color={colors.primary} />
                  <Typography variant="body" style={styles.grow}>{exerciseLabel(record.exerciseName)}</Typography>
                  <Typography variant="bodyStrong">
                    {t("motivation.recordChange", { from: record.previousBest, to: record.estimatedOneRepMax })}
                  </Typography>
                </View>
              ))}
              <Typography variant="label" color={colors.textSecondary}>{t("motivation.recordsNote")}</Typography>
            </Surface>
          ) : null}

          <Surface style={styles.card}>
            <View style={styles.record}>
              <Typography variant="h2" style={styles.grow}>{t("motivation.weekTitle")}</Typography>
              {week.goal !== null ? (
                <Typography variant="bodyStrong" color={week.goalReached ? colors.success : colors.text}>
                  {t("motivation.daysOfGoal", { done: week.trainedDays, goal: week.goal })}
                </Typography>
              ) : null}
            </View>
            <WeekDots days={week.days} />
            {week.goalReached ? (
              <Typography variant="body" color={colors.success}>{t("motivation.line.goalReached")}</Typography>
            ) : null}
          </Surface>
        </ScrollView>
        <PrimaryButton title={t("motivation.done")} onPress={onClose} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.xl, gap: spacing.lg },
  content: { flexGrow: 1, gap: spacing.lg, paddingBottom: spacing.lg },
  burst: { height: 168, alignItems: "center", justifyContent: "center" },
  piece: { position: "absolute", width: 10, height: 10, borderRadius: radius.pill },
  check: {
    width: 80, height: 80, borderRadius: radius.pill,
    backgroundColor: colors.success, alignItems: "center", justifyContent: "center",
  },
  heading: { gap: spacing.xs },
  centered: { textAlign: "center" },
  stats: { flexDirection: "row", gap: spacing.sm },
  stat: { flex: 1, alignItems: "center", gap: spacing.xs, paddingHorizontal: spacing.sm },
  card: { gap: spacing.md },
  record: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  grow: { flex: 1 },
});
