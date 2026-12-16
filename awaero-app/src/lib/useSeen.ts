import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState, type ComponentRef } from "react";
import { Dimensions, type View } from "react-native";

// [ref, seen]: seen turns true when enough of the view is on screen, and false again when
// the tab is left, so a chart plays when it is scrolled to, once per visit to the tab.
// ponytail: asks for the position every 150 ms until seen. React Native's own
// IntersectionObserver is still off by default; switch to it when it is on.
const TAB_BAR = 90; // the floating bar covers this much of the bottom

export function useSeen(share = 0.4) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [seen, setSeen] = useState(false);
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      const id = setInterval(() => {
        ref.current?.measureInWindow((_x, y, _w, h) => {
          if (!alive || !h) return;
          const visible = Math.min(y + h, Dimensions.get("window").height - TAB_BAR) - Math.max(y, 0);
          if (visible < h * share) return;
          clearInterval(id);
          setSeen(true);
        });
      }, 150);
      return () => {
        alive = false;
        clearInterval(id);
        setSeen(false);
      };
    }, [share]),
  );
  return [ref, seen] as const;
}
