import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/** "salyut" is the crayon sky people come from, "quest" is this app. */
export type World = "salyut" | "quest";

/** The lids say themselves when they are shut (see the stylesheet for their speed). This is for a browser that keeps silent. */
const SHUT_AT_LAST_MS = 320;
/** How long a world stays before the next blink */
const STAY_MS = 4000;

// Less motion. Asked after the page has come alive, so that its first picture is the one the server drew.
const CALM = "(prefers-reduced-motion: reduce)";
function watchCalm(changed: () => void) {
  const query = window.matchMedia(CALM);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}
export const useCalm = () => useSyncExternalStore(watchCalm, () => window.matchMedia(CALM).matches, () => false);

/**
 * The page blinks, and behind the closed lids one world takes the place of the other.
 * It goes on by itself only while `awake`: the top of the page is in view and nobody has taken over.
 */
export function useBlink(awake: boolean) {
  const calm = useCalm();
  const [world, setWorld] = useState<World>("salyut");
  const [shut, setShut] = useState(false);
  /** Counts the times a world opened, so that things in it can start anew */
  const [visit, setVisit] = useState(0);
  /** The world that waits behind the lids */
  const waiting = useRef<World | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const onShut = useCallback(() => {
    clearTimeout(timer.current);
    if (!waiting.current) return;
    setWorld(waiting.current);
    setVisit((n) => n + 1);
    waiting.current = null;
    // Two pictures later the new world is painted, and the lids may open
    requestAnimationFrame(() => requestAnimationFrame(() => setShut(false)));
  }, []);

  const blinkTo = useCallback((next: World) => {
    waiting.current = next;
    if (calm) return onShut();
    setShut(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(onShut, SHUT_AT_LAST_MS);
  }, [calm, onShut]);

  useEffect(() => {
    if (!awake || calm) return;
    const go = () => {
      // Nobody looks at a hidden tab. It blinks when they are back.
      if (!document.hidden) blinkTo(world === "salyut" ? "quest" : "salyut");
      else document.addEventListener("visibilitychange", go, { once: true });
    };
    const next = setTimeout(go, STAY_MS);
    return () => {
      clearTimeout(next);
      document.removeEventListener("visibilitychange", go);
    };
  }, [awake, calm, world, visit, blinkTo]);

  return { world, shut, visit, calm, blinkTo, onShut };
}
