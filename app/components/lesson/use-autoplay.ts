import { useCallback, useEffect, useState } from "react";

const AUTOPLAY_KEY = "cadence-autoplay";

export function useAutoplay() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    try {
      setEnabled(localStorage.getItem(AUTOPLAY_KEY) === "true");
    } catch {
      // Storage can be blocked (private mode, browser settings); autoplay
      // then starts off, which is the default anyway.
    }
  }, []);

  const toggle = useCallback(() => {
    const next = !enabled;
    setEnabled(next);
    try {
      localStorage.setItem(AUTOPLAY_KEY, String(next));
    } catch {
      // Blocked storage only means the choice is not remembered.
    }
  }, [enabled]);

  return [enabled, toggle] as const;
}
