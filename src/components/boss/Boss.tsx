"use client";

import { useEffect, useId, useRef, useState } from "react";
import { motion, useInView, useReducedMotion, type TargetAndTransition } from "framer-motion";
import type { BossId } from "@/lib/bosses";

export type BossMood = "idle" | "hit" | "defeated";

const SKIN: Record<BossId, { rim: string; glow: string; deep: string; hot: string }> = {
  SCROLL: { rim: "#FF3D8B", glow: "#FF7AB0", deep: "#3A0A2A", hot: "#FF3D8B" },
  PING: { rim: "#FF7A2F", glow: "#FFB27A", deep: "#3A1606", hot: "#FF5A2F" },
  AUTOPLAY: { rim: "#8E5CFF", glow: "#C0A3FF", deep: "#1E0F47", hot: "#A03DFF" },
  LIKE: { rim: "#FF4058", glow: "#FF9AA6", deep: "#42070F", hot: "#FF4058" },
  NEWYEAR: { rim: "#4DB8FF", glow: "#BFE6FF", deep: "#0A2447", hot: "#2E8BE6" },
};

/** What the monster stares with: a refresh ring, a bell, a play sign, a heart or a snowflake. */
function Iris({ id, color }: { id: BossId; color: string }) {
  if (id === "AUTOPLAY") return <path d="M-8 -12 L14 0 L-8 12 Z" fill={color} stroke={color} strokeWidth="4" strokeLinejoin="round" />;
  if (id === "LIKE")
    return <path d="M0 14 C-22 -2 -16 -17 -6 -15 C-2 -14 0 -10 0 -8 C0 -10 2 -14 6 -15 C16 -17 22 -2 0 14 Z" fill={color} />;
  if (id === "PING")
    return (
      <g fill={color}>
        <path d="M-13 8 C-9 3 -10 -4 -8 -8 C-5 -15 5 -15 8 -8 C10 -4 9 3 13 8 Z" />
        <circle cx="0" cy="12" r="4" />
      </g>
    );
  if (id === "NEWYEAR")
    return (
      <g stroke={color} strokeWidth="4" strokeLinecap="round" fill="none">
        {[0, 60, 120].map((a) => <path key={a} transform={`rotate(${a})`} d="M0 -16 V16 M-5 -13 L0 -8 L5 -13 M-5 13 L0 8 L5 13" />)}
      </g>
    );
  return (
    <g>
      <circle r="15" fill={color} />
      <circle r="7" fill="#14040D" />
      <circle cx="-4" cy="-5" r="3.4" fill="#fff" />
    </g>
  );
}

const FUR = { fill: "#F6F8FF", stroke: "#0C0A14", strokeWidth: 4, strokeLinejoin: "round" } as const;

/** The New Year boss wears a hat that is not his. It slides over his eye when he is beaten. */
function StolenHat({ beaten, live }: { beaten: boolean; live: boolean }) {
  return (
    <motion.g initial={false} animate={beaten ? { rotate: 20, x: 16, y: 16 } : { rotate: 0, x: 0, y: 0 }} transition={{ type: "spring", stiffness: 140, damping: 12 }} style={{ originX: 0.2, originY: 1 }}>
      <path d="M58 30 C62 -8 96 -42 142 -40 C172 -39 196 -26 208 -4 C196 -8 186 -8 178 -4 C184 8 184 20 182 32 Z" fill="#E3213F" stroke="#0C0A14" strokeWidth="4" strokeLinejoin="round" />
      <path d="M178 -4 C166 -16 150 -20 138 -18 M70 24 C76 4 92 -14 112 -20" fill="none" stroke="#8F0B22" strokeWidth="4" strokeLinecap="round" />
      {/* A band of the pattern that is on every winter deel */}
      <path d="M66 12 C96 0 146 0 181 12 L182 26 C146 14 96 14 60 26 Z" fill="#FFC83D" stroke="#0C0A14" strokeWidth="3" strokeLinejoin="round" />
      {[84, 105, 126, 147, 166].map((x, i) => (
        <path key={x} transform={`translate(${x} ${[14.5, 11, 10, 11.5, 14.5][i]}) rotate(${[-14, -6, 0, 6, 13][i]})`} d="M-6 4 V-3 H4 V3 H-1 V0" fill="none" stroke="#A3171F" strokeWidth="2.4" strokeLinecap="square" />
      ))}
      <path d="M52 40 C44 38 44 24 54 24 C58 16 70 16 75 20 C82 13 94 13 100 18 C107 12 120 12 126 17 C133 12 146 12 151 18 C158 13 170 15 174 21 C183 17 194 22 192 31 C194 39 186 44 180 41 C173 47 162 47 157 42 C149 48 138 48 132 43 C125 48 113 48 107 43 C101 48 89 48 83 43 C76 48 65 47 61 42 C58 44 54 43 52 40 Z" {...FUR} />
      <motion.g animate={live ? { rotate: [-7, 7, -7] } : { rotate: 0 }} transition={{ duration: 2.4, repeat: live ? Infinity : 0, ease: "easeInOut" }} style={{ originX: 0.5, originY: 0 }}>
        <path d="M200 -8 C193 -12 194 -1 198 2 C192 8 196 18 204 17 C208 24 219 23 221 16 C229 15 231 5 225 1 C228 -7 219 -13 213 -9 C210 -13 203 -12 200 -8 Z" {...FUR} />
      </motion.g>
    </motion.g>
  );
}

/** Cotton wool, like in every school play */
const Beard = ({ grey }: { grey: boolean }) => (
  <g {...FUR} fill={grey ? "#C9C5D8" : FUR.fill}>
    <path d="M70 150 C60 156 60 170 68 176 C60 184 64 198 74 200 C70 210 78 222 90 219 C92 230 106 234 113 226 C118 234 130 234 134 226 C142 233 154 228 154 218 C165 219 173 209 168 199 C178 196 181 183 173 176 C181 169 179 155 170 150 C156 142 84 142 70 150 Z" />
    <path d="M84 186 C80 194 86 200 92 196 M108 208 C106 216 114 220 118 214 M148 188 C154 194 148 202 142 198" fill="none" strokeWidth="2.6" strokeLinecap="round" opacity="0.4" />
  </g>
);
const Moustache = () => (
  <path d="M120 143 C112 132 92 132 86 141 C80 146 72 144 70 139 C68 152 80 160 92 156 C104 156 114 154 120 148 C126 154 136 156 148 156 C160 160 172 152 170 139 C168 144 160 146 154 141 C148 132 128 132 120 143 Z" {...FUR} />
);

const CABLES = [
  { d: "M78 232 C70 262 96 268 84 300", plug: [84, 300, 8] },
  { d: "M104 238 C112 268 92 280 106 316", plug: [106, 316, -6] },
  { d: "M136 238 C128 266 150 282 138 318", plug: [138, 318, 6] },
  { d: "M162 232 C172 260 146 270 160 298", plug: [160, 298, -8] },
] as const;

/**
 * The weekly boss: a phone that came alive. Its screen never stops scrolling, its cables hang like legs.
 * `health` (0 to 1) adds cracks and tired eyelids.
 */
export default function Boss({
  id,
  mood = "idle",
  health = 1,
  className = "",
  title,
  still = false,
}: {
  id: BossId;
  mood?: BossMood;
  health?: number;
  className?: string;
  title?: string;
  /** Nothing moves, for a picture that is taken of it */
  still?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const skin = SKIN[id];
  const ref = useRef<SVGSVGElement>(null);
  const visible = useInView(ref);
  const reduced = useReducedMotion();
  const live = visible && !reduced && !still && mood !== "defeated";
  const [look, setLook] = useState({ x: 0, y: 4 });
  const [blink, setBlink] = useState(false);
  const beaten = mood === "defeated";
  const tired = health < 0.3;

  // Glance around, and blink now and then
  useEffect(() => {
    if (!live) return;
    const glance = setInterval(() => {
      setLook({ x: Math.round((Math.random() - 0.5) * 22), y: Math.round((Math.random() - 0.3) * 12) });
    }, 1700);
    const blinks = setInterval(() => {
      setBlink(true);
      setTimeout(() => setBlink(false), 130);
    }, 3300);
    return () => {
      clearInterval(glance);
      clearInterval(blinks);
    };
  }, [live]);

  const body: TargetAndTransition =
    mood === "hit"
      ? { x: [0, 16, -12, 8, 0], rotate: [0, 9, -7, 3, 0], scale: [1, 0.9, 1.05, 1], transition: { duration: 0.55 } }
      : beaten
        ? { y: 34, rotate: -16, scale: 0.92, transition: { duration: 0.9, ease: [0.16, 1, 0.3, 1] } }
        : live
          ? { y: [0, -9, 0], rotate: [-1.5, 1.5, -1.5], transition: { duration: 4.6, repeat: Infinity, ease: "easeInOut" } }
          : { y: 0, rotate: 0 };

  const lid = beaten ? 0 : blink ? 1 : tired ? 0.45 : 0.16;
  const newYear = id === "NEWYEAR";

  return (
    <svg
      ref={ref}
      viewBox="0 0 240 330"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      style={{ overflow: "visible" }}
    >
      <defs>
        <linearGradient id={`scr-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={beaten ? "#2B2738" : skin.hot} />
          <stop offset="1" stopColor={beaten ? "#17141F" : skin.deep} />
        </linearGradient>
        <linearGradient id={`case-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3B3350" />
          <stop offset="0.5" stopColor="#1B1628" />
          <stop offset="1" stopColor="#0C0A14" />
        </linearGradient>
        <clipPath id={`clip-${uid}`}>
          <rect x="66" y="42" width="108" height="186" rx="16" />
        </clipPath>
        <clipPath id={`eye-${uid}`}>
          <ellipse cx="120" cy="98" rx="38" ry="30" />
        </clipPath>
        <radialGradient id={`aura-${uid}`}>
          <stop offset="0" stopColor={skin.hot} stopOpacity="0.5" />
          <stop offset="1" stopColor={skin.hot} stopOpacity="0" />
        </radialGradient>
      </defs>

      {!beaten && <ellipse cx="120" cy="140" rx="130" ry="150" fill={`url(#aura-${uid})`} />}

      {/* The hat needs room above the head */}
      <g transform={newYear ? "translate(12 50) scale(0.86)" : undefined}>
      <motion.g initial={still ? false : undefined} animate={body} style={{ originX: 0.5, originY: 0.5 }}>
        {/* Cable legs with plugs */}
        {CABLES.map((c, i) => (
          <motion.g
            key={i}
            animate={live ? { rotate: [i % 2 ? 7 : -7, i % 2 ? -7 : 7, i % 2 ? 7 : -7] } : { rotate: 0 }}
            transition={{ duration: 2.6 + i * 0.35, repeat: live ? Infinity : 0, ease: "easeInOut" }}
            style={{ originX: 0.5, originY: 0 }}
          >
            <path d={c.d} fill="none" stroke="#0C0A14" strokeWidth="11" strokeLinecap="round" />
            <path d={c.d} fill="none" stroke={beaten ? "#4A4458" : skin.rim} strokeWidth="6" strokeLinecap="round" />
            <g transform={`translate(${c.plug[0]} ${c.plug[1]}) rotate(${c.plug[2]})`}>
              <rect x="-7" y="-3" width="14" height="13" rx="3" fill="#EDE8FA" />
              <rect x="-4" y="10" width="8" height="8" rx="1.5" fill="#A59CC0" />
            </g>
          </motion.g>
        ))}

        {/* Horns: signal bars on both sides */}
        {id !== "NEWYEAR" && [0, 1, 2].map((i) => (
          <g key={i} fill={beaten ? "#4A4458" : skin.rim}>
            <rect x={78 - i * 13} y={18 - i * 9 + i * i * 6} width="9" height={26 + i * 4} rx="4" transform={`rotate(${-10 - i * 9} ${80 - i * 13} 44)`} />
            <rect x={153 + i * 13} y={18 - i * 9 + i * i * 6} width="9" height={26 + i * 4} rx="4" transform={`rotate(${10 + i * 9} ${160 + i * 13} 44)`} />
          </g>
        ))}

        {/* Body */}
        <rect x="56" y="30" width="128" height="210" rx="27" fill={`url(#case-${uid})`} stroke={beaten ? "#4A4458" : skin.rim} strokeWidth="4" />
        <rect x="51" y="92" width="6" height="26" rx="3" fill="#2A2438" />
        <rect x="183" y="80" width="6" height="38" rx="3" fill="#2A2438" />
        <rect x="66" y="42" width="108" height="186" rx="16" fill={`url(#scr-${uid})`} />

        {/* The endless feed */}
        <g clipPath={`url(#clip-${uid})`} opacity={beaten ? 0.12 : 0.34}>
          <motion.g
            animate={live ? { y: [0, -88] } : { y: 0 }}
            transition={{ duration: health < 0.3 ? 9 : 3.4, repeat: live ? Infinity : 0, ease: "linear" }}
          >
            {[0, 1, 2, 3].map((i) => (
              <g key={i} transform={`translate(74 ${50 + i * 88})`} fill={skin.glow}>
                <circle cx="8" cy="8" r="7" />
                <rect x="20" y="3" width="44" height="5" rx="2.5" />
                <rect x="20" y="11" width="28" height="4" rx="2" />
                <rect x="0" y="22" width="92" height="46" rx="7" />
                <rect x="0" y="73" width="60" height="5" rx="2.5" />
              </g>
            ))}
          </motion.g>
        </g>

        {/* Eye */}
        <ellipse cx="120" cy="98" rx="42" ry="34" fill="#12040C" opacity="0.65" />
        <g clipPath={`url(#eye-${uid})`}>
          <rect x="78" y="64" width="84" height="68" fill={beaten ? "#8E86A3" : "#FFF7FB"} />
          {beaten ? (
            <g stroke="#1B1628" strokeWidth="8" strokeLinecap="round">
              <path d="M106 86 L134 110" />
              <path d="M134 86 L106 110" />
            </g>
          ) : (
            <motion.g
              initial={false}
              animate={{ x: 120 + look.x, y: 98 + look.y, scale: mood === "hit" ? 0.6 : 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 22 }}
            >
              <Iris id={id} color={skin.hot} />
            </motion.g>
          )}
          {!beaten && (
            <motion.rect
              x="76"
              y="62"
              width="88"
              height="72"
              fill={skin.deep}
              initial={false}
              animate={{ scaleY: lid }}
              transition={{ duration: 0.09 }}
              style={{ originX: 0.5, originY: 0 }}
            />
          )}
        </g>
        {/* Angry brow */}
        {newYear ? (
          <path d={beaten || tired ? "M78 72 Q98 58 114 68 M126 68 Q142 58 162 72" : "M76 60 Q102 60 115 78 M164 60 Q138 60 125 78"} fill="none" stroke="#F6F8FF" strokeWidth="12" strokeLinecap="round" />
        ) : !beaten && (
          <path
            d={tired ? "M80 74 Q120 62 160 74" : "M76 62 Q106 72 120 82 Q134 72 164 62"}
            fill="none"
            stroke="#12040C"
            strokeWidth="11"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {newYear && <Beard grey={beaten} />}
        {/* Mouth */}
        {beaten ? (
          <path d="M92 182 Q120 160 148 182" fill="none" stroke="#12040C" strokeWidth="8" strokeLinecap="round" />
        ) : (
          <motion.g
            animate={live ? { scaleY: [1, 1.22, 1] } : { scaleY: 1 }}
            transition={{ duration: 1.9, repeat: live ? Infinity : 0, ease: "easeInOut" }}
            style={{ originX: 0.5, originY: 0 }}
          >
            <path d="M80 152 Q120 140 160 152 Q160 198 120 202 Q80 198 80 152 Z" fill="#12040C" />
            <path d="M84 153 L92 168 L101 150 L110 167 L120 149 L130 167 L139 150 L148 168 L156 153 Q120 141 84 153 Z" fill="#FFF7FB" />
            <path d="M96 196 L104 184 L112 200 L120 186 L128 200 L136 184 L144 196 Q120 206 96 196 Z" fill="#FFF7FB" />
            <ellipse cx="120" cy="188" rx="17" ry="8" fill={skin.hot} />
          </motion.g>
        )}

        {newYear && !beaten && <Moustache />}

        {/* Cracks grow as health falls */}
        <g fill="none" stroke="#F4EFFF" strokeLinejoin="bevel" strokeLinecap="round">
          {health < 0.7 && <path d="M174 62 L156 74 L162 90 L146 104" strokeWidth="2.4" opacity="0.85" />}
          {health < 0.45 && <path d="M66 196 L84 186 L80 206 L100 214 M84 186 L92 172" strokeWidth="2.4" opacity="0.85" />}
          {(health < 0.2 || beaten) && <path d="M120 42 L112 66 L126 78 L116 120 L134 140 L122 176 M126 78 L148 84 M116 120 L92 128" strokeWidth="2.8" opacity="0.9" />}
        </g>

        {newYear && <StolenHat beaten={beaten} live={live} />}

        {/* Notification badges stuck to the case */}
        {!beaten && (
          <g fontFamily="var(--font-tektur), sans-serif" fontWeight="700" textAnchor="middle" fill="#fff">
            <motion.g
              animate={live ? { scale: [1, 1.15, 1] } : { scale: 1 }}
              transition={{ duration: 1.3, repeat: live ? Infinity : 0 }}
            >
              <circle cx={newYear ? 192 : 184} cy={newYear ? 112 : 40} r="19" fill="#FF2D46" stroke="#0C0A14" strokeWidth="4" />
              <text x={newYear ? 192 : 184} y={newYear ? 117 : 45} fontSize="12">99+</text>
            </motion.g>
            {id === "PING" && (
              <>
                <circle cx="54" cy="150" r="14" fill="#FF2D46" stroke="#0C0A14" strokeWidth="4" />
                <text x="54" y="154" fontSize="11">7</text>
                <circle cx="190" cy="196" r="15" fill="#FF2D46" stroke="#0C0A14" strokeWidth="4" />
                <text x="190" y="200" fontSize="11">24</text>
              </>
            )}
          </g>
        )}
      </motion.g>
      </g>
    </svg>
  );
}
