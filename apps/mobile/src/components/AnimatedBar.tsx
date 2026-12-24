import { useEffect, useRef } from "react";
import { Animated, Easing, type StyleProp, type ViewStyle } from "react-native";
import { useReduceMotion } from "../hooks/useReduceMotion";

/** The fill of a progress track. Moves to its new value instead of jumping. */
export function AnimatedBar({ progress, style }: { progress: number; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const value = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduce === null) return;
    if (reduce) { value.setValue(progress); return; }
    const animation = Animated.timing(value, {
      toValue: progress, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, reduce, value]);

  return (
    <Animated.View
      style={[style, { width: value.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }]}
    />
  );
}
