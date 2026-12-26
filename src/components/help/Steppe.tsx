import { useId } from "react";
import type { CityColors, Phase } from "@/components/boss/CityScene";

/** The hills far away and the ground in front, by the light of the day */
const SNOW: Record<Phase, [string, string, string]> = {
  dawn: ["#A684BE", "#E9CBE0", "#C9A4CB"],
  day: ["#A9C8EE", "#F1F7FF", "#C4DAF3"],
  dusk: ["#6B4C9C", "#A78CCB", "#8468B3"],
  night: ["#2F2A63", "#5650A0", "#403A80"],
};
const GRASS: Record<Phase, [string, string, string]> = {
  dawn: ["#6E6A8E", "#7C9450", "#5E7440"],
  day: ["#7DB87A", "#8BCB52", "#66A53E"],
  dusk: ["#54406F", "#6E7445", "#545A37"],
  night: ["#22264F", "#2F5145", "#234036"],
};

/** The steppe outside the city: mountains, hills, one ger with smoke, and the ground where the marmots live. Repeats to the sides like the city does. */
export default function Steppe({ colors: c, phase, winter, className }: { colors: CityColors; phase: Phase; winter: boolean; className?: string }) {
  const id = useId().replace(/:/g, "");
  const [hill, ground, shade] = (winter ? SNOW : GRASS)[phase];
  const lit = phase !== "day";
  return (
    <svg viewBox="-600 0 1600 420" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true">
      <defs>
        <g id={`steppe-${id}`}>
          <path d="M0 276 L44 250 L86 272 L140 214 L186 250 L232 224 L290 262 L334 232 L400 276 V420 H0 Z" fill={c.far} />
          <path d="M120 234 L140 214 L160 230 L148 236 L138 228 Z M222 231 L232 224 L246 234 L234 238 Z M322 240.500 L334 232 L347 241 L336 243 Z" fill="#fff" opacity="0.55" />
          <path d="M0 306 C50 288 96 284 150 296 S262 318 318 300 S386 300 400 306 V420 H0 Z" fill={hill} />
          <path d="M0 338 C70 322 132 326 204 336 S344 346 400 338 V420 H0 Z" fill={ground} />
          <path d="M20 352 C48 346 70 348 92 353 M250 356 C282 349 312 351 338 357 M128 372 C152 366 176 368 196 373 M330 386 C352 380 372 382 392 387 M30 392 C58 386 84 388 104 393" fill="none" stroke={shade} strokeWidth="3" strokeLinecap="round" />
          {!winter && <path d="M60 340 l-2 -8 M64 340 l1 -9 M68 341 l4 -7 M232 344 l-2 -8 M236 344 l1 -9 M240 345 l4 -7 M362 346 l-2 -8 M366 346 l1 -9 M370 346 l4 -7" stroke={shade} strokeWidth="2.400" strokeLinecap="round" />}
        </g>
      </defs>
      <use href={`#steppe-${id}`} />
      <use href={`#steppe-${id}`} transform="translate(800 0) scale(-1 1)" />
      <use href={`#steppe-${id}`} transform="scale(-1 1)" />
      <use href={`#steppe-${id}`} transform="translate(800 0)" />
      <use href={`#steppe-${id}`} transform="translate(-800 0)" />
      {/* The people who live here */}
      <g transform="translate(212 312)">
        <g fill="none" stroke="#fff" strokeWidth="3.400" strokeLinecap="round" opacity="0.4" className="frame-bob"><path d="M6 -29 C1 -36 11 -41 5 -50" /></g>
        <path d="M4 -17 V-27 H8 V-17 Z" fill={c.near} />
        <path d="M-21 -11 C-17 -19 -9 -22 -4 -22.500 H4 C9 -22 17 -19 21 -11 Z" fill={lit ? "#F4E4D4" : "#fff"} />
        <path d="M-20 1 V-11 H20 V1 Z" fill={lit ? "#FFD9A0" : "#F3F0EA"} />
        <path d="M-20 -7.500 H20 M-20 -3 H20" stroke="#D08A4A" strokeWidth="1.200" />
        <path d="M-4.500 1 V-9.500 H4.500 V1 Z" fill="#E2572B" />
      </g>
    </svg>
  );
}
