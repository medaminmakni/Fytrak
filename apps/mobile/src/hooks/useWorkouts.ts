/**
 * useWorkouts — Subscribes to the current user's workout history.
 * Encapsulates the subscribeToWorkouts pattern used in 3+ screens.
 */
import { useEffect, useState } from "react";
import { subscribeWithCache } from "../data/subscriptions/subscriptionCache";
import { subscribeToWorkouts, type WorkoutLog } from "../services/workoutService";
import { useCurrentUser } from "./useCurrentUser";

/**
 * The history, plus whether it has actually been read. "No sessions" and "not
 * loaded yet" look the same in an empty list, and only one may be shown.
 */
export function useWorkoutHistory(): { workouts: WorkoutLog[]; isLoaded: boolean } {
  const uid = useCurrentUser();
  const [workouts, setWorkouts] = useState<WorkoutLog[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setIsLoaded(false);
    if (!uid) {
      setWorkouts([]);
      return;
    }

    return subscribeWithCache<WorkoutLog[]>(
      `workouts:${uid}`,
      (emit, onError) => subscribeToWorkouts(uid, emit, onError),
      (data) => {
        setWorkouts(data);
        setIsLoaded(true);
      },
      () => setWorkouts([])
    );
  }, [uid]);

  return { workouts, isLoaded };
}

export function useWorkouts() {
  return useWorkoutHistory().workouts;
}
