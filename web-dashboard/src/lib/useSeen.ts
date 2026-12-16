import { useEffect, useState } from "react";

// [ref, seen]: seen turns true the first time the element is scrolled into view, and
// stays true. Charts start their entrance on it, so nobody misses one that played
// further down the page. A callback ref, because some charts mount after a fetch.
export function useSeen<T extends Element>(share = 0.4): [(el: T | null) => void, boolean] {
  const [el, setEl] = useState<T | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!el || seen) return;
    const watch = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: share });
    watch.observe(el);
    return () => watch.disconnect();
  }, [el, seen, share]);
  return [setEl, seen];
}
