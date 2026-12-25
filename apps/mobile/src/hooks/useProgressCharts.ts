/**
 * useProgressCharts — Computes all chart data for the Progress screen.
 * Extracts ~150 lines of useMemo chart logic from ProgressScreen.
 *
 * Returns pre-computed chart data for: weight trend, volume progression,
 * muscle distribution, and PR strength tracking.
 */
import { estimateOneRepMax } from "../features/workouts/workoutPerformance";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { libraryLabel } from "../i18n/say";
import { colors } from "../theme/colors";
import { EXERCISE_LIBRARY, t as tEx } from "../constants/exercises";
import type { WorkoutLog } from "../services/workoutService";
import type { BodyMetric } from "../services/profileService";
import type { Meal } from "../services/nutritionService";
import type { UserProfile } from "../services/profileService";
import { toLocalDateKey } from "../utils/dateKeys";
import { getCutoffDate, toSafeDate, type ChartFilter } from "../utils/chartFilters";
import { calculateMacroAdherence } from "../features/nutrition/nutritionTargets";
import { exerciseKey, libraryExerciseNamed } from "../features/workouts/exerciseNames";

/** Day first, as Tunisia reads dates; it must not follow the phone's own region. */
const dayMonth = (date: Date): string => `${date.getDate()}/${date.getMonth() + 1}`;

type ChartDataPoint = {
  value: number;
  label: string;
  dataPointText?: string;
  dataPointColor?: string;
  dataPointRadius?: number;
  textColor?: string;
  textFontSize?: number;
  textShiftY?: number;
  frontColor?: string;
  labelTextStyle?: any;
};

type ChartDataSet = {
  data: ChartDataPoint[];
  yAxisOffset?: number;
};

export function useProgressCharts(
  workouts: WorkoutLog[],
  metrics: BodyMetric[],
  meals: Meal[],
  userProfile: UserProfile | null,
  chartFilter: ChartFilter,
  selectedPrId: string,
) {
  const { i18n } = useTranslation();
  const weightChartData = useMemo((): ChartDataSet => {
    if (!metrics.length) return { data: [], yAxisOffset: 0 };
    const cutoff = getCutoffDate(chartFilter);

    const filtered = [...metrics]
      .filter((m) => toSafeDate(m.createdAt ?? m.date) >= cutoff)
      .reverse();
    if (filtered.length === 0) return { data: [], yAxisOffset: 0 };

    const weights = filtered.map((m) => m.weight);
    const minW = Math.min(...weights);

    return {
      yAxisOffset: Math.floor(minW - 2),
      data: filtered.map((m) => ({
        value: m.weight,
        label: dayMonth(new Date(`${m.date}T12:00:00`)),
        dataPointText: m.weight.toFixed(1),
        dataPointColor: colors.primary,
        dataPointRadius: 5,
        textColor: "#aaa",
        textFontSize: 10,
        textShiftY: -14,
      })),
    };
  }, [metrics, chartFilter]);

  const volumeChartData = useMemo((): ChartDataSet => {
    if (!workouts.length) return { data: [] };
    const cutoff = getCutoffDate(chartFilter);

    // Group volume by date
    const dailyVolume: Record<string, number> = {};
    workouts.forEach((w) => {
      if (!w.createdAt) return;
      const date = toSafeDate(w.createdAt);
      if (date < cutoff) return;
      
      const dateKey = dayMonth(date);
      dailyVolume[dateKey] = (dailyVolume[dateKey] || 0) + (w.totalVolume || 0);
    });

    const data = Object.entries(dailyVolume)
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => {
        // Simple string date comparison is risky, but works for MM/DD if year is same.
        // Better: store full date for sorting.
        return 0; // We'll re-calculate properly
      });

    // Re-calculating with proper sort
    const dateMap = new Map<string, { value: number; date: Date }>();
    workouts.forEach((w) => {
      if (!w.createdAt) return;
      const d = toSafeDate(w.createdAt);
      if (d < cutoff) return;
      const key = d.toDateString();
      const existing = dateMap.get(key) || { value: 0, date: d };
      dateMap.set(key, { value: existing.value + (w.totalVolume || 0), date: d });
    });

    const sortedData = Array.from(dateMap.values())
      .sort((a, b) => a.date.getTime() - b.date.getTime());

    return {
      data: sortedData.map((d) => ({
        value: d.value,
        label: dayMonth(d.date),
        dataPointText: d.value > 1000 ? `${(d.value / 1000).toFixed(1)}k` : d.value.toString(),
        dataPointColor: "#f87171",
        dataPointRadius: 5,
        textColor: "#aaa",
        textFontSize: 10,
        textShiftY: -14,
      })),
    };
  }, [workouts, chartFilter]);

  const muscleDistributionData = useMemo(() => {
    const counts: Record<string, number> = {
      Chest: 0, Back: 0, Legs: 0, Shoulders: 0, Arms: 0, Core: 0, Cardio: 0,
    };

    workouts.forEach((w) => {
      w.exercises.forEach((ex) => {
        const exerciseName = ex.name.toLowerCase();
        const libEx = libraryExerciseNamed(ex.name) ?? EXERCISE_LIBRARY.find((l) => {
          const nameEn = l.name.en.toLowerCase();
          const nameFr = l.name.fr?.toLowerCase();
          return exerciseName.includes(nameEn) || nameEn.includes(exerciseName) || 
                 (nameFr && (exerciseName.includes(nameFr) || nameFr.includes(exerciseName)));
        });
        
        if (libEx) {
          counts[libEx.muscleGroup] = (counts[libEx.muscleGroup] || 0) + 1;
        }
      });
    });

    const data = Object.entries(counts)
      .filter(([_, val]) => val > 0)
      .map(([name, value]) => ({
        value,
        label: libraryLabel(name),
        frontColor:
          name === "Chest" ? "#f87171"
          : name === "Back" ? "#60a5fa"
          : name === "Legs" ? "#4ade80"
          : name === "Shoulders" ? "#fbbf24"
          : name === "Arms" ? "#a855f7"
          : colors.primary,
        labelTextStyle: { color: colors.textMuted, fontSize: 12, fontWeight: "800" } as const,
      }));

    return data.length > 0 ? data : [
      { value: 0.1, label: libraryLabel("Chest"), frontColor: "#333", labelTextStyle: { color: colors.textDim, fontSize: 12 } },
      { value: 0.1, label: libraryLabel("Back"), frontColor: "#333", labelTextStyle: { color: colors.textDim, fontSize: 12 } },
      { value: 0.1, label: libraryLabel("Legs"), frontColor: "#333", labelTextStyle: { color: colors.textDim, fontSize: 12 } },
      { value: 0.1, label: libraryLabel("Shoulders"), frontColor: "#333", labelTextStyle: { color: colors.textDim, fontSize: 12 } },
    ];
  }, [workouts, i18n.language]);

  const prChartData = useMemo((): ChartDataSet => {
    const targetName = EXERCISE_LIBRARY.find((ex) => ex.id === selectedPrId)?.name.en;
    if (!targetName) return { data: [], yAxisOffset: 0 };
    const target = exerciseKey(targetName);

    const prPoints: { value: number; label: string; date: number }[] = [];

    workouts.forEach((w) => {
      w.exercises.forEach((ex) => {
        if (exerciseKey(ex.name) === target) {
          const max1RM = ex.sets.reduce((max, set) => {
            return set.isCompleted ? Math.max(max, estimateOneRepMax(set)) : max;
          }, 0);

          if (max1RM > 0) {
            const d = toSafeDate(w.createdAt);
            prPoints.push({
              value: Math.round(max1RM),
              label: dayMonth(d),
              date: d.getTime(),
            });
          }
        }
      });
    });

    const sorted = prPoints.sort((a, b) => a.date - b.date);
    const weights = sorted.map((p) => p.value);
    const minW = Math.min(...weights);

    return {
      yAxisOffset: Math.max(0, Math.floor(minW - 10)),
      data: sorted.map((p) => ({
        value: p.value,
        label: p.label,
        dataPointText: `${p.value}kg`,
        dataPointColor: "#a855f7",
        dataPointRadius: 5,
        textColor: "#aaa",
        textFontSize: 10,
        textShiftY: -14,
      })),
    };
  }, [workouts, selectedPrId]);

  const calculateBMI = useMemo(() => {
    if (!metrics[0]?.weight || !userProfile?.height) return "--";
    const heightInM = userProfile.height / 100;
    return (metrics[0].weight / (heightInM * heightInM)).toFixed(1);
  }, [metrics, userProfile]);

  const weeklyConsistency = useMemo(() => {
    // DAYS trained since Monday: two sessions in one day are one day.
    const monday = new Date();
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const mondayKey = toLocalDateKey(monday);
    return new Set(workouts.map((w) => w.date).filter((date) => date && date >= mondayKey)).size;
  }, [workouts]);

  const totalVolumeLifted = useMemo(() => {
    return workouts.reduce((sum, w) => sum + (w.totalVolume || 0), 0);
  }, [workouts]);

  const macroAdherence = useMemo(() => {
    const totalCals = meals.reduce((sum, m) => sum + (m.calories || 0), 0);
    return calculateMacroAdherence(totalCals, userProfile?.macroTargets?.calories);
  }, [meals, userProfile]);

  return {
    weightChartData,
    volumeChartData,
    muscleDistributionData,
    prChartData,
    calculateBMI,
    weeklyConsistency,
    totalVolumeLifted,
    macroAdherence,
  };
}
