import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/** The phone's "remove animations" setting. Null until it is known. */
export function useReduceMotion(): boolean | null {
  const [reduce, setReduce] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => { if (active) setReduce(value); })
      .catch(() => { if (active) setReduce(false); });
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduce);
    return () => { active = false; subscription.remove(); };
  }, []);
  return reduce;
}
