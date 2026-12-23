"use client";

import { useEffect, useRef } from "react";
import { animate, useReducedMotion } from "framer-motion";

/** A number that rolls to its new value. The real value is always in the markup for screen readers. */
export default function CountUp({
  value,
  from = 0,
  delay = 0,
  prefix = "",
  className = "",
}: {
  value: number;
  from?: number;
  delay?: number;
  prefix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const last = useRef(from);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const write = (n: number) => {
      el.textContent = prefix + Math.round(n).toLocaleString("en-US");
    };
    if (reduced) {
      write(value);
      last.current = value;
      return;
    }
    const controls = animate(last.current, value, {
      duration: 0.9,
      delay,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (n) => {
        last.current = n;
        write(n);
      },
    });
    return () => controls.stop();
  }, [value, delay, prefix, reduced]);

  return (
    <span className={`tnum ${className}`}>
      <span ref={ref} aria-hidden="true">
        {prefix}
        {(reduced ? value : from).toLocaleString("en-US")}
      </span>
      <span className="sr-only">
        {prefix}
        {value}
      </span>
    </span>
  );
}
