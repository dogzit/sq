"use client";

import { motion, useReducedMotion } from "framer-motion";

type Spot = readonly [number, number];
interface Pose { toe: Spot; knee: Spot; hip: Spot; shoulder: Spot; elbow: Spot; hand: Spot; head: Spot }

const UP: Pose = { toe: [28, 150], knee: [94, 128], hip: [160, 106], shoulder: [236, 82], elbow: [241, 116], hand: [246, 150], head: [272, 62] };
const DOWN: Pose = { toe: [28, 150], knee: [95, 141], hip: [162, 131], shoulder: [240, 119], elbow: [213, 121], hand: [246, 150], head: [276, 106] };
const JOINTS = ["knee", "hip", "shoulder", "elbow", "hand"] as const;

const line = (...spots: Spot[]) => spots.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");
const body = (p: Pose) => line(p.toe, p.knee, p.hip, p.shoulder);
const arm = (p: Pose) => line(p.shoulder, p.elbow, p.hand);

/** The body as the counter sees it: joints and lines, going down and up. Asleep on the floor while the muscles rest. */
export default function PushUpFigure({ resting = false, className = "" }: { resting?: boolean; className?: string }) {
  const still = useReducedMotion() || resting;
  const first = resting ? DOWN : UP;
  const transition = { duration: 2.2, repeat: Infinity, ease: "easeInOut" as const };
  const path = (of: (p: Pose) => string) => ({ initial: { d: of(first) }, animate: still ? { d: of(first) } : { d: [of(UP), of(DOWN), of(UP)] }, transition });
  const dot = (part: keyof Pose) => ({
    initial: { cx: first[part][0], cy: first[part][1] },
    animate: still ? { cx: first[part][0], cy: first[part][1] } : { cx: [UP[part][0], DOWN[part][0], UP[part][0]], cy: [UP[part][1], DOWN[part][1], UP[part][1]] },
    transition,
  });

  return (
    <svg viewBox="0 0 320 166" className={className} aria-hidden="true">
      <path d="M8 156 H312" stroke="#8D86AD" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <motion.path stroke="#9A93BC" strokeWidth="17" {...path(body)} />
        <motion.path stroke={resting ? "#FFC83D" : "#C8FF3D"} strokeWidth="14" {...path(arm)} />
      </g>
      <motion.circle r="18" fill="#9A93BC" {...dot("head")} />
      {JOINTS.map((j) => <motion.circle key={j} r="5" fill="#fff" {...dot(j)} />)}
      {resting && (
        <g className="font-display" fill="#FFC83D" fontWeight="800">
          <text x="284" y="84" fontSize="20">z</text>
          <text x="297" y="62" fontSize="15">z</text>
        </g>
      )}
    </svg>
  );
}
