import { useRef } from "react";
import { Animated, Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import { motion } from "../theme/tokens";
import { moveMs, readReduceMotion } from "../utils/reduceMotion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, "style"> & { style?: StyleProp<ViewStyle> };

/** A pressable that gives slightly under the finger. */
export function PressableScale({ style, onPressIn, onPressOut, ...props }: Props) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (value: number) =>
    Animated.timing(scale, { toValue: value, duration: moveMs(motion.fast), useNativeDriver: true }).start();

  return (
    <AnimatedPressable
      {...props}
      onPressIn={(event) => { to(readReduceMotion() ? 1 : 0.97); onPressIn?.(event); }}
      onPressOut={(event) => { to(1); onPressOut?.(event); }}
      style={[style, { transform: [{ scale }] }]}
    />
  );
}
