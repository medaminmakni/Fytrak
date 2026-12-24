import { useSyncExternalStore } from "react";
import { readReduceMotion, subscribeToReduceMotion } from "../utils/reduceMotion";

/** The phone's "remove animations" setting. Null until it is known. */
export function useReduceMotion(): boolean | null {
  return useSyncExternalStore(subscribeToReduceMotion, readReduceMotion);
}
