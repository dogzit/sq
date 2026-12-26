"use client";

import { useState, type CSSProperties } from "react";
import { BALLS, Ball, Buttons, Hat, LeftArm, RightArm, Scarf, SnowmanFace, type SnowmanLook } from "./Snowman";

const [BODY, CHEST, HEAD] = BALLS;

/** Snow that flies up where a ball lands */
const Dust = ({ y }: { y: number }) => (
  <g transform={`translate(60 ${y})`} fill="#fff">
    {[-36, -24, -11, 12, 25, 37].map((x, i) => <circle key={x} r={2 + (i % 3)} className="snow-dust" style={{ "--x": `${x}px`, "--y": `${-7 - ((i * 7) % 13)}px` } as CSSProperties} />)}
  </g>
);

/**
 * A snowman that gets his parts one after another. Steps 1 to 3 are the balls, and step 4 is everything that makes him somebody.
 * A part plays its way in when it comes. What was there from the beginning just stands there.
 * `side` is where the balls come from: 1 from the right. `changed` says what somebody has just given him.
 */
export default function SnowmanBuild({ step, look, side = -1, changed }: { step: number; look: SnowmanLook; side?: 1 | -1; changed?: "hat" | "scarf" }) {
  const [before] = useState(step);
  const came = (n: number, how: string) => (n > before ? how : undefined);
  const at = (origin: string, delay = 0, more?: Record<string, string>) => ({ transformOrigin: origin, animationDelay: `${delay}s`, ...more }) as CSSProperties;

  return (
    <>
      <ellipse cx="60" cy="126" rx="38" ry="5" fill="#0B1A38" opacity={step ? 0.22 : 0} />
      <g className={step > 3 ? "pet-idle" : undefined} style={{ animationDelay: "1.7s" }}>
        {step > 0 && (
          <g transform={`translate(60 ${BODY.y})`}>
            <g className={came(1, "snow-roll")} style={at(`0 ${BODY.r}px`, 0, { "--from": `${side * 130}px` })}>
              <g className={came(1, "snow-turn")} style={{ "--turn": `${side * 700}deg` } as CSSProperties}><Ball r={BODY.r} /></g>
            </g>
          </g>
        )}
        {step > 3 && (
          <>
            <g className={came(4, "snow-pop")} style={at("40px 58px", 0.35)}><LeftArm /></g>
            <g className="frame-flap" style={{ transformOrigin: "80px 56px" }}><g className={came(4, "snow-pop")} style={at("80px 56px", 0.45)}><RightArm /></g></g>
          </>
        )}
        {step > 1 && (
          <g transform={`translate(60 ${CHEST.y})`}>
            <g className={came(2, "snow-jump")} style={at(`0 ${CHEST.r}px`, 0, { "--from": `${side * 92}px`, "--floor": "46px" })}><Ball r={CHEST.r} /></g>
          </g>
        )}
        {step > 3 && <g className={came(4, "snow-pop")} style={at("60px 74px", 0.2)}><Buttons /></g>}
        {step > 2 && (
          <g transform={`translate(60 ${HEAD.y})`}>
            <g className={came(3, "snow-jump")} style={at(`0 ${HEAD.r}px`, 0, { "--from": `${side * -92}px`, "--floor": "82px" })}><Ball r={HEAD.r} marks={false} /></g>
          </g>
        )}
        {step > 3 && (
          <>
            <g className={came(4, "snow-pop")} style={at("60px 24px")}><SnowmanFace /></g>
            <g key={`s${look.scarf}`} className={changed === "scarf" ? "snow-pop" : came(4, "snow-pop")} style={at("60px 40px", changed === "scarf" ? 0 : 0.6)}><Scarf which={look.scarf} /></g>
            <g key={`h${look.hat}`} className={changed === "hat" ? "snow-hat" : came(4, "snow-hat")} style={at("60px 10px", changed === "hat" ? 0 : 0.85)}><Hat which={look.hat} /></g>
          </>
        )}
      </g>
      {step > before && step < 4 && step > 1 && <Dust key={step} y={step === 2 ? CHEST.y + CHEST.r - 3 : HEAD.y + HEAD.r - 2} />}
    </>
  );
}
