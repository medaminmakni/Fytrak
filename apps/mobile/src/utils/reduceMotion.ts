import { AccessibilityInfo } from "react-native";

/**
 * The phone's "remove animations" setting, readable outside React.
 *
 * One listener for the whole app. Null until the phone has answered.
 */
let current: boolean | null = null;
const listeners = new Set<() => void>();

const set = (value: boolean) => {
  if (current === value) return;
  current = value;
  listeners.forEach((listener) => listener());
};

AccessibilityInfo.isReduceMotionEnabled().then(set).catch(() => set(false));
AccessibilityInfo.addEventListener("reduceMotionChanged", set);

export const readReduceMotion = (): boolean | null => current;

export const subscribeToReduceMotion = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

/** A duration for things that move: 0 when the phone asks for no motion. */
export const moveMs = (duration: number): number => (current === true ? 0 : duration);
