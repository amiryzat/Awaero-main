import { useFocusEffect } from "expo-router";
import { useCallback, useState, type ReactNode } from "react";
import { Animated, Easing, StyleSheet } from "react-native";

// The web dashboard's page entrance (.fade-in in index.css): 200 ms fade plus a
// 6 px rise, replayed each time the tab is opened.
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

export default function Reveal({ children }: { children: ReactNode }) {
  const [p] = useState(() => new Animated.Value(0));
  useFocusEffect(
    useCallback(() => {
      p.setValue(0);
      Animated.timing(p, { toValue: 1, duration: 200, easing: EASE_OUT, useNativeDriver: true }).start();
    }, [p]),
  );
  return (
    <Animated.View
      style={[
        styles.fill,
        { opacity: p, transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
