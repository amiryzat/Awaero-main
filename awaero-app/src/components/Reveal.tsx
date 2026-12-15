import { useEffect, useState, type ReactNode } from "react";
import { Animated, Easing } from "react-native";

export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

export default function Reveal({ children }: { children: ReactNode }) {
  // Keep the screen visible on first mount and never reset it on tab focus.
  const [opacity] = useState(() => new Animated.Value(0.94));
  useEffect(() => {
    Animated.timing(opacity, { toValue: 1, duration: 200, easing: EASE_OUT, useNativeDriver: true }).start();
  }, [opacity]);
  return <Animated.View style={{ flex: 1, opacity }}>{children}</Animated.View>;
}
