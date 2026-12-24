"use client";

import { useId, type ReactNode } from "react";

/**
 * Frames that are worn around an avatar. All are drawn in one coordinate system:
 * the centre is 0 0, the avatar has radius 43, the layout box ends at 50 and ornaments may reach 68.
 */

const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
const n2 = (n: number) => Math.round(n * 100) / 100;
/** A point at distance `r`, `deg` clockwise from the top */
const at = (r: number, deg: number) => `${n2(r * Math.cos(rad(deg)))} ${n2(r * Math.sin(rad(deg)))}`;
/** Steady pseudo-random numbers from 0 to 1, the same on the server and in the browser */
const wob = (i: number, salt = 0) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const ringArc = (r: number, from: number, to: number) =>
  `M${at(r, from)} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${at(r, to)}`;

/** A blade that lies on the ring, starts and ends in a point and is widest at a third of its length */
const crescent = (r: number, from: number, sweep: number, width: number) =>
  `M${at(r, from)} A${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${at(r, from + sweep)} ${range(28)
    .map((i) => 1 - (i + 1) / 28)
    .map((t) => `L${at(r + width * Math.sin(Math.PI * Math.sqrt(t)), from + sweep * t)}`)
    .join(" ")}Z`;

/** An arm of a whirlpool: leaves the ring at `from` and thins out until it ends far away */
const arm = (from: number, sweep: number, r0: number, r1: number, width: number) => {
  const side = (way: number) => range(13).map((i) => {
    const t = i / 12;
    return at(r0 + (r1 - r0) * t * t + way * width * (1 - t) ** 0.7, from + sweep * t);
  });
  return `M${[...side(1), ...side(-1).reverse()].join(" L")}Z`;
};

/** The dark outline that every cartoon ornament has */
const INK = "#1B1230";
const ink = { stroke: INK, strokeWidth: 1.8, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** A star with four thin points */
const spark = (r: number) => `M0 ${-r} Q${n2(r * 0.12)} ${n2(-r * 0.12)} ${r} 0 Q${n2(r * 0.12)} ${n2(r * 0.12)} 0 ${r} Q${n2(-r * 0.12)} ${n2(r * 0.12)} ${-r} 0 Q${n2(-r * 0.12)} ${n2(-r * 0.12)} 0 ${-r}Z`;
const place = (r: number, deg: number, turn = 0) => {
  const [x, y] = at(r, deg).split(" ");
  return `translate(${x} ${y})${turn ? ` rotate(${turn})` : ""}`;
};

const Spark = ({ r, deg, size, fill = "#fff", i = 0 }: { r: number; deg: number; size: number; fill?: string; i?: number }) => (
  <g transform={place(r, deg)}>
    <path d={spark(size)} fill={fill} className="frame-twinkle" style={{ animationDelay: `${-i * 0.7}s` }} />
  </g>
);

/** Licks of fire around the ring. They grow towards the top and curl up on both sides. */
const Fire = ({ count, tall, wide, fill, salt }: { count: number; tall: number; wide: number; fill: string; salt: number }) => (
  <g fill={fill}>
    {range(count).map((i) => {
      const a = -180 + ((i + 0.5) * 360) / count;
      const up = (Math.cos((a * Math.PI) / 180) + 1) / 2;
      const h = tall * (0.42 + 0.58 * up) * (0.78 + 0.44 * wob(i, salt));
      const side = a < 0 ? -1 : 1;
      return (
        <path
          key={i}
          transform={`${place(43, a, n2(a * 0.7))} scale(${n2(side * wide)} ${n2(h / 20)})`}
          d="M-9 5 C-12 -3 -4 -6 -5 -12 C-5 -16 -7 -18 -9 -20 C1 -19 9 -11 9 -2 C9 1 9 3 8 5Z"
        />
      );
    })}
  </g>
);

const Bolt = ({ transform, i }: { transform: string; i: number }) => (
  <g transform={transform}>
    <path d="M3 -15 L-8 2 L-1 2 L-4 15 L8 -4 L1 -4 Z" fill="#FFF7B0" stroke="#0E7FB8" strokeWidth="2" strokeLinejoin="round" className="frame-flash" style={{ animationDelay: `${-i * 1.6}s` }} />
  </g>
);

const Bubble = ({ r, deg, size, color, i = 0 }: { r: number; deg: number; size: number; color: string; i?: number }) => (
  <g transform={place(r, deg)}>
    <circle r={size} fill="none" stroke={color} strokeWidth="1.4" className="frame-bob" style={{ animationDelay: `${-i}s` }} />
  </g>
);

/** One wing of four feathers, drawn to the right of the avatar. The lowest feather comes first. */
const Wing = ({ fills, line }: { fills: [string, string, string, string]; line: string }) => (
  <g className="frame-flap">
    {[
      "M36 26 C54 30 64 20 67 4 C58 10 48 12 38 10Z",
      "M38 16 C54 18 65 6 67 -14 C58 -5 48 0 40 0Z",
      "M40 6 C52 4 62 -10 62 -32 C54 -21 46 -14 40 -12Z",
      "M39 -6 C48 -10 54 -24 52 -44 C46 -33 40 -26 34 -23Z",
    ].map((d, i) => (
      <path key={d} d={d} fill={fills[i]} stroke={line} strokeWidth="1.2" strokeLinejoin="round" />
    ))}
  </g>
);
/** The same drawing on both sides */
const Both = ({ children }: { children: ReactNode }) => (
  <>
    {children}
    <g transform="scale(-1 1)">{children}</g>
  </>
);

const Flower = ({ r, deg, size, i }: { r: number; deg: number; size: number; i: number }) => (
  <g transform={`${place(r, deg, i * 27)} scale(${size})`}>
    <g className="frame-sway" style={{ animationDelay: `${-i * 0.6}s` }}>
      {range(5).map((k) => (
        <path key={k} transform={`rotate(${k * 72})`} d="M0 0 C-6 -4 -5.4 -11 -1.6 -11.4 L0 -9.6 L1.6 -11.4 C5.4 -11 6 -4 0 0Z" fill={i % 2 ? "#FFD3E4" : "#FFB0CF"} stroke="#B23A72" strokeWidth=".9" strokeLinejoin="round" />
      ))}
      <circle r="2.8" fill="#FF5C93" />
      <circle r="1.4" fill="#FFE17A" />
    </g>
  </g>
);

/** Squares of one colour drawn as one path. `rows` is a picture made of letters. */
const pixels = (rows: string[], letter: string, size: number) =>
  rows.flatMap((row, y) => [...row].map((c, x) => (c === letter ? `M${n2((x - row.length / 2) * size)} ${n2((y - rows.length / 2) * size)}h${size}v${size}h${-size}z` : ""))).join("");
const Sprite = ({ rows, colors, size, transform }: { rows: string[]; colors: Record<string, string>; size: number; transform: string }) => (
  <g transform={transform} shapeRendering="crispEdges">
    {Object.entries(colors).map(([letter, fill]) => <path key={letter} d={pixels(rows, letter, size)} fill={fill} />)}
  </g>
);
const HEART = [".kk.kk.", "krrkrrk", "krwrrrk", "krrrrrk", ".krrrk.", "..krk..", "...k..."];
const GHOST = ["..kkkk..", ".kvvvvk.", "kvwwvwwk", "kvwkvwkk", "kvvvvvvk", "kvvvvvvk", "kvkvvkvk", ".k.kk.k."];
const COIN = [".kkkk.", "kyyyyk", "kywyyk", "kywyyk", "kyyyok", ".kkkk."];
/** Square cells of a ring, sorted into colours by their direction */
const PIXEL_RING = (() => {
  const cell = 4;
  const parts: Record<string, string> = {};
  for (let x = -60; x < 60; x += cell) {
    for (let y = -60; y < 60; y += cell) {
      const d = Math.hypot(x + cell / 2, y + cell / 2);
      if (d < 43 || d > 54) continue;
      const turn = Math.floor((Math.atan2(y + cell / 2, x + cell / 2) / Math.PI + 1) * 4);
      const color = d > 50.5 || d < 44.5 ? INK : ["#C8FF3D", "#3DD9FF", "#FF3D8B", "#FFC83D"][turn % 4];
      parts[color] = `${parts[color] ?? ""}M${x} ${y}h${cell}v${cell}h${-cell}z`;
    }
  }
  return Object.entries(parts);
})();

const sword = (
  <g>
    <path d="M-3 46 L-3 -58 L0 -68 L3 -58 L3 46Z" fill="#DCE6F5" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M0 46 L0 -66 L3 -58 L3 46Z" fill="#8FA3C4" />
    <path d="M-9 47 C-5 51 5 51 9 47 L9 51 C5 55 -5 55 -9 51Z" fill="#FFC83D" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
    <path d="M-2.6 54 L2.6 54 L2.6 63 L-2.6 63Z" fill="#7A1F2B" stroke={INK} strokeWidth="1.4" />
    <circle cy="66" r="3.4" fill="#FFC83D" stroke={INK} strokeWidth="1.4" />
  </g>
);

const Cloud = ({ x, y, s = 1, delay = 0 }: { x: number; y: number; s?: number; delay?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <g className="frame-bob" style={{ animationDelay: `${delay}s` }}>
      <path d="M-15 7 C-21 7 -21 -2 -14 -2 C-14 -10 -3 -12 0 -5 C5 -10 14 -6 12 0 C19 0 19 7 13 7Z" fill="#fff" />
      <path d="M-15 7 C-19 7 -20 3.4 -18 1 C-10 5 6 5 16.6 2 C17.4 5 16 7 13 7Z" fill="#C9D8F5" />
    </g>
  </g>
);

const SCALES = range(32);

/** A ragged edge of needles around the avatar: `size` long, pointing out, or in when it is negative */
const needles = (count: number, r: number, size: number, salt: number) =>
  `M${range(count).map((i) => `${at(r, (i * 360) / count)} L${at(r + size * (0.7 + 0.5 * wob(i, salt)), ((i + 0.62) * 360) / count)}`).join(" L")}Z`;

/** `back` lies behind the avatar and `front` over its edge. `id` keeps the gradients of two avatars apart. */
const SMALL_HEART = "M0 8 C-9 1 -9 -7 -4 -7 C-2 -7 0 -5 0 -3.500 C0 -5 2 -7 4 -7 C9 -7 9 1 0 8Z";
/** The frames for two people. `l` belongs to the left avatar and `r` to the right one: side by side they meet at x = 50. */
type Half = "l" | "r";
const flip = (side: Half) => (side === "r" ? "scale(-1 1)" : undefined);
const HALF_HEART = { l: "M50 -10 C45 -23 25 -21 26 -5 C27 9 41 16 50 25", r: "M50 -10 C55 -23 75 -21 74 -5 C73 9 59 16 50 25" };

const heartHalf = (side: Half) => ({
  back: () => (
    <g transform={flip(side)}>
      {[[-52, -22, 0.9, "#FF8DBB"], [-60, 4, 0.62, "#FFC2DA"], [-50, 30, 0.75, "#FF5C9E"]].map(([x, y, s, fill], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${-18 + i * 16}) scale(${s})`}>
          <path d={SMALL_HEART} fill={fill as string} {...ink} className="frame-bob" style={{ animationDelay: `${-i}s` }} />
        </g>
      ))}
    </g>
  ),
  front: () => (
    <>
      <circle r="46" fill="none" stroke={INK} strokeWidth="8" />
      <circle r="46" fill="none" stroke="#FF5C9E" strokeWidth="5" />
      <circle r="46" fill="none" stroke="#FFD3E4" strokeWidth="1.6" strokeDasharray="5 4.6" strokeLinecap="round" />
      <g transform={flip(side)}>
        <g transform={`${place(47, -34, -34)}`}>
          <path d="M0 0 C-6 -10 -17 -10 -17 -1 C-17 8 -6 8 0 0Z M0 0 C6 -10 17 -10 17 -1 C17 8 6 8 0 0Z" fill="#FF3D8B" {...ink} />
          <path d="M-13 -3 L-6 -1 M13 -3 L6 -1" fill="none" stroke="#FFC2DA" strokeWidth="1.6" strokeLinecap="round" />
          <circle r="4" fill="#FFD3E4" {...ink} />
        </g>
      </g>
      {/* One heart in two frames. The inner edge has no line, so that it is whole when they stand together */}
      <g transform={side === "r" ? "translate(-100 0)" : undefined}>
        <path d={HALF_HEART[side]} fill="#FF3D8B" {...ink} strokeWidth="2.2" strokeLinecap="butt" />
        <path d={side === "l" ? "M31 -5 C31 -11 35 -14 39 -14" : "M61 -14 C66 -14 69 -11 69 -6"} fill="none" stroke="#FFE3EE" strokeWidth="2.6" strokeLinecap="round" />
      </g>
    </>
  ),
});

const CLOUD = "M50 50 L22 50 C14 50 13 40 21 39 C21 31 32 29 35 35 C38 28 48 29 50 35Z";
const skyHalf = (side: Half) => ({
  back: () =>
    side === "l" ? (
      <g className="frame-orbit frame-orbit-slow">
        {range(12).map((i) => (
          <path key={i} transform={`rotate(${i * 30})`} d={i % 2 ? "M-6 -46 C-4 -54 -1 -57 0 -61 C1 -57 4 -54 6 -46Z" : "M-9 -46 C-7 -58 -2 -62 0 -69 C2 -62 7 -58 9 -46Z"} fill={i % 2 ? "#FFE27A" : "#FFB02E"} {...ink} />
        ))}
      </g>
    ) : (
      <>
        <path d={crescent(47, 28, 214, 17)} fill="#F4EFD8" {...ink} />
        {[[62, 6], [96, 4.4], [128, 5]].map(([a, r]) => <circle key={a} transform={place(56, a)} r={r * 0.6} fill="#D9CFA8" />)}
        <Spark r={62} deg={-52} size={8} fill="#FFE27A" i={0} />
        <Spark r={58} deg={-18} size={5} fill="#fff" i={1} />
        <Spark r={60} deg={-86} size={5} fill="#BFD4FF" i={2} />
      </>
    ),
  front: () => (
    <>
      <circle r="46" fill="none" stroke={INK} strokeWidth="8" />
      <circle r="46" fill="none" stroke={side === "l" ? "#FFC83D" : "#7C8CFF"} strokeWidth="5" />
      <path d={ringArc(46.8, -70, 10)} fill="none" stroke={side === "l" ? "#FFF3B8" : "#D5DBFF"} strokeWidth="1.6" strokeLinecap="round" />
      <g transform={flip(side)}>
        <path d={CLOUD} fill={side === "l" ? "#FFF6E6" : "#DCE3FF"} {...ink} />
        <path d="M27 44 C30 40 35 41 36 44" fill="none" stroke={side === "l" ? "#F2C98B" : "#9FACEB"} strokeWidth="1.8" strokeLinecap="round" />
      </g>
    </>
  ),
});

const catHalf = (side: Half) => {
  const [fur, light, dark, ear] = side === "l" ? ["#FF9F45", "#FFD0A0", "#B3541A", "#FFB3C7"] : ["#8E93B8", "#C9CDE6", "#4F5378", "#FFB3C7"];
  const tail = "M16 49 C28 61 41 63 50 59 C35 48 30 37 37 31 C43 27 50 31 50 39";
  return {
    back: () => (
      <Both>
        <g className="frame-flap">
          <path d="M12 -42 C20 -52 34 -64 41 -64 C48 -60 50 -38 44 -20Z" fill={fur} {...ink} />
          <path d="M22 -42 C27 -49 34 -55 38 -55 C42 -51 43 -38 40 -28Z" fill={ear} />
        </g>
      </Both>
    ),
    front: () => (
      <>
        <circle r="46" fill="none" stroke={INK} strokeWidth="7" />
        <circle r="46" fill="none" stroke={fur} strokeWidth="4.4" />
        <path d={ringArc(47, -60, 20)} fill="none" stroke={light} strokeWidth="1.4" strokeLinecap="round" />
        {[-9, 0, 9].map((a) => <path key={a} d={`M${at(44.2, a)} L${at(47.9, a)}`} stroke={dark} strokeWidth="2.8" strokeLinecap="round" />)}
        <g transform={flip(side)}>
          {[-78, -86].map((a) => <path key={a} d={`M${at(44.2, a)} L${at(47.9, a)}`} stroke={dark} strokeWidth="2.8" strokeLinecap="round" />)}
          {[196, 226].map((a) => (
            <g key={a} transform={place(45, a, a - 180)}>
              <path d="M-9 4 C-10 -6 -5 -10 0 -10 C5 -10 10 -6 9 4 C8 9 -8 9 -9 4Z" fill={light} {...ink} />
              <path d="M-3.200 -9 L-3.200 -4 M3.200 -9 L3.200 -4" {...ink} strokeWidth="1.5" />
            </g>
          ))}
          {/* The two tails draw a heart between the avatars */}
          <path d={tail} fill="none" stroke={INK} strokeWidth="9.500" strokeLinecap="round" strokeLinejoin="round" />
          <path d={tail} fill="none" stroke={fur} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M43 28.500 C48 29 50 33 50 39" fill="none" stroke={light} strokeWidth="6" strokeLinecap="round" />
        </g>
      </>
    ),
  };
};

const FRAMES: Record<string, { back?: (id: string) => ReactNode; front: (id: string) => ReactNode }> = {
  "neon-ring": {
    front: () => (
      <g fill="none" strokeLinecap="round">
        <circle r="47.5" stroke="#C8FF3D" strokeWidth="10" opacity=".14" />
        <circle r="45" stroke="#12240A" strokeWidth="4.6" />
        <circle r="45" stroke="#C8FF3D" strokeWidth="2.6" />
        <circle r="45" stroke="#F8FFE4" strokeWidth=".9" />
        <g className="frame-orbit">
          {[0, 120, 240].map((a, i) => (
            <g key={a}>
              <path d={ringArc(52, a + 8, a + 86)} stroke={["#3DD9FF", "#FF3D8B", "#C8FF3D"][i]} strokeWidth="6" opacity=".22" />
              <path d={ringArc(52, a + 8, a + 86)} stroke={["#3DD9FF", "#FF3D8B", "#C8FF3D"][i]} strokeWidth="2.8" />
              <path d={ringArc(52, a + 12, a + 82)} stroke="#fff" strokeWidth=".8" opacity=".85" />
              <circle r="2.6" transform={place(52, a + 103)} fill={["#3DD9FF", "#FF3D8B", "#C8FF3D"][i]} stroke="none" />
            </g>
          ))}
        </g>
        <g className="frame-orbit frame-orbit-back">
          {range(36).map((i) => <path key={i} d={`M${at(57.5, i * 10)} L${at(i % 3 ? 59.5 : 62, i * 10)}`} stroke={i % 3 ? "#5C6B8A" : "#C8FF3D"} strokeWidth="1.5" />)}
        </g>
      </g>
    ),
  },
  "fire-frame": {
    back: () => (
      <>
        <circle r="54" fill="#FF5A1A" opacity=".16" />
        <g className="frame-sway"><Fire count={16} tall={27} wide={1.15} fill="#C91F0A" salt={1} /></g>
        <g className="frame-sway" style={{ animationDelay: "-1.3s" }}><Fire count={15} tall={20} wide={1.1} fill="#FF6A14" salt={4} /></g>
        <Fire count={17} tall={13} wide={0.95} fill="#FFB52E" salt={7} />
        <Fire count={19} tall={7} wide={0.8} fill="#FFEE9A" salt={9} />
        {[[-38, 66, 1.8], [-20, 69, 1.2], [24, 68, 1.6], [47, 66, 1.3]].map(([a, r, size], i) => (
          <circle key={a} r={size} transform={place(r, a)} fill="#FFC04D" className="frame-twinkle-dot" style={{ animationDelay: `${-i * 0.8}s` }} />
        ))}
      </>
    ),
    front: () => (
      <g fill="none">
        <circle r="44" stroke="#8C1505" strokeWidth="3.4" />
        <circle r="44" stroke="#FFD869" strokeWidth="1.5" />
      </g>
    ),
  },
  "ice-crown": {
    front: () => (
      <>
        <circle r="46" fill="none" stroke="#4FB4E0" strokeWidth="6" />
        <circle r="47.6" fill="none" stroke="#D9F6FF" strokeWidth="1.6" />
        {range(9).map((i) => {
          const a = 110 + i * 17.5;
          return <path key={a} d={`M${at(47, a - 5)} L${at(53 + 4 * wob(i, 2), a)} L${at(47, a + 5)}Z`} fill={i % 2 ? "#8FE6FF" : "#C9F3FF"} />;
        })}
        {[[-52, 11, 9], [52, 11, 9], [-27, 16, 10], [27, 16, 10], [0, 23, 11]].map(([a, h, w]) => (
          <g key={a} stroke="#1D6E96" strokeWidth=".8" strokeLinejoin="round">
            <path d={`M${at(44, a - w)} L${at(44 + h * 0.62, a - w * 0.62)} L${at(45 + h, a)} L${at(43, a)}Z`} fill="#E9FBFF" />
            <path d={`M${at(44, a + w)} L${at(44 + h * 0.62, a + w * 0.62)} L${at(45 + h, a)} L${at(43, a)}Z`} fill="#6CCBF0" />
          </g>
        ))}
        <Spark r={58} deg={-14} size={6} />
        <Spark r={56} deg={40} size={4} i={2} />
      </>
    ),
  },
  "galaxy-border": {
    back: (id) => (
      <>
        <defs>
          <radialGradient id={id} gradientUnits="userSpaceOnUse" r="66" cx="0" cy="0">
            <stop offset=".64" stopColor="#B04BFF" />
            <stop offset=".8" stopColor="#5B2BD6" stopOpacity=".75" />
            <stop offset="1" stopColor="#2B4BFF" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle r="66" fill={`url(#${id})`} />
      </>
    ),
    front: (id) => (
      <>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#5CC8FF" />
            <stop offset=".45" stopColor="#7C5CFF" />
            <stop offset="1" stopColor="#FF3DCB" />
          </linearGradient>
        </defs>
        <circle r="48" fill="none" stroke="#150D38" strokeWidth="10" />
        <g className="frame-orbit">
          {[0, 120, 240].map((a, i) => (
            <path key={a} d={crescent(43.4, a, 160, 8.5 + i)} fill={`url(#${id})`} />
          ))}
        </g>
        <g className="frame-orbit frame-orbit-slow">
          <Spark r={50} deg={70} size={7} fill="#FFF3C4" />
          <Spark r={48} deg={190} size={4.5} i={1} />
          <Spark r={51} deg={305} size={5.5} fill="#BDEBFF" i={2} />
          {range(20).map((i) => (
            <circle key={i} r={0.7 + wob(i, 3)} transform={place(45 + 14 * wob(i, 5), i * 18 + 9)} fill="#fff" opacity=".9" />
          ))}
        </g>
        <circle r="43.8" fill="none" stroke="#EBD9FF" strokeWidth="1.2" />
        <g transform={place(53, 226, -18)}>
          <circle r="10" fill="#FFB65C" {...ink} />
          <path d="M-9 -2.6 A9.4 9.4 0 0 0 8.4 4.4 A11 11 0 0 1 -9 -2.6Z" fill="#E07B2E" />
          <path d="M-9.4 -1 C-21 4 -16 8 0 5 C16 2 21 -5 9.4 -4" fill="none" stroke={INK} strokeWidth="4.6" strokeLinecap="round" />
          <path d="M-9.4 -1 C-21 4 -16 8 0 5 C16 2 21 -5 9.4 -4" fill="none" stroke="#FFE3B0" strokeWidth="2.4" strokeLinecap="round" />
        </g>
        <path d={`M${at(47, 84)} C66 4 66 -14 52 -26`} fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
        <g transform="translate(41 -43) rotate(18)">
          <g className="frame-bob">
            <rect x="-10" y="2" width="20" height="15" rx="4" fill="#8FA3C4" {...ink} />
            <path d="M-7 5 C-15 5 -18 0 -17 -4 C-13 -5 -11 -1 -6 0Z M7 5 C14 6 17 11 16 15 C12 16 11 12 6 11Z" fill="#fff" {...ink} />
            <path d="M-7 3 L7 3 L8 16 C8 22 2 22 1.6 17 L-1.6 17 C-2 22 -8 22 -8 16Z" fill="#fff" {...ink} />
            <rect x="-3.6" y="8" width="7.2" height="4" rx="1" fill="#FF3D8B" />
            <circle cy="-6" r="11.4" fill="#fff" {...ink} />
            <path d="M-8 -6 C-8 -12 8 -12 8 -6 C8 0 -8 0 -8 -6Z" fill="#24215C" {...ink} strokeWidth="1.3" />
            <path d="M-5 -7.4 C-4 -9.2 -2 -9.6 0 -9.6" fill="none" stroke="#7FE3FF" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        </g>
      </>
    ),
  },
  "void-pulse": {
    back: (id) => (
      <>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FF8AF2" />
            <stop offset=".5" stopColor="#A63DFF" />
            <stop offset="1" stopColor="#3B1192" />
          </linearGradient>
        </defs>
        <g className="frame-orbit">
          {[0, 72, 144, 216, 288].map((a, i) => (
            <path key={a} d={arm(a, i % 2 ? 100 : 128, 47, i % 2 ? 62 : 68, 7.5)} fill={`url(#${id})`} opacity={i % 2 ? 0.8 : 1} />
          ))}
          {range(10).map((i) => (
            <circle key={i} r={0.8 + 1.1 * wob(i, 9)} transform={place(55 + 9 * wob(i, 4), i * 36 + 12)} fill="#F2C6FF" />
          ))}
        </g>
      </>
    ),
    front: () => (
      <>
        <circle r="45.4" fill="none" stroke="#08030F" strokeWidth="5" />
        <circle r="48.2" fill="none" stroke="#F7D4FF" strokeWidth="1.1" />
      </>
    ),
  },
  "phoenix-pulse": {
    back: () => (
      <>
        <Both><Wing fills={["#C93A0A", "#F0641A", "#FF9A2B", "#FFD25C"]} line="#6B1A00" /></Both>
        <path d="M-9 42 C-14 54 -6 58 -10 67 C-2 63 0 58 0 54 C0 58 2 63 10 67 C6 58 14 54 9 42Z" fill="#FF9A2B" stroke="#6B1A00" strokeWidth="1" />
      </>
    ),
    front: () => (
      <>
        <circle r="45.6" fill="none" stroke="#C93A0A" strokeWidth="5" />
        <circle r="46.6" fill="none" stroke="#FFD25C" strokeWidth="2" />
        <g transform="translate(0 -49)" stroke="#6B1A00" strokeWidth="1.2" strokeLinejoin="round">
          <g className="frame-sway">
            <path d="M0 -8 C-3 -13 -2 -17 0 -21 C2 -17 3 -13 0 -8Z M-4 -7 C-10 -10 -12 -14 -12 -18 C-7 -17 -4 -13 -2 -8Z M4 -7 C10 -10 12 -14 12 -18 C7 -17 4 -13 2 -8Z" fill="#FFD25C" />
          </g>
          <path d="M-12 3 C-13 -7 -7 -11 0 -11 C7 -11 13 -7 12 3 C10 10 5 12 0 14 C-5 12 -10 10 -12 3Z" fill="#F0641A" />
          <path d="M-9.4 3 C-9 -3 -3 -4 0 0 C3 -4 9 -3 9.4 3 C7 8 3 9 0 11 C-3 9 -7 8 -9.4 3Z" fill="#FFE3A0" strokeWidth=".8" />
          <circle cx="-4.6" cy="1.4" r="1.9" fill="#3B0D00" stroke="none" /><circle cx="4.6" cy="1.4" r="1.9" fill="#3B0D00" stroke="none" />
          <circle cx="-4" cy=".8" r=".6" fill="#fff" stroke="none" /><circle cx="5.2" cy=".8" r=".6" fill="#fff" stroke="none" />
          <path d="M-3 4 L3 4 L0 10Z" fill="#FFB52E" />
        </g>
      </>
    ),
  },
  "lightning-flicker": {
    front: () => (
      <>
        <circle r="46" fill="none" stroke="#5BE1FF" strokeWidth="12" opacity=".13" />
        <circle r="45.6" fill="none" stroke="#0B2B52" strokeWidth="5.4" />
        <g fill="none" strokeLinejoin="round" className="frame-flash">
          {[0, 1].map((k) => (
            <path
              key={k}
              d={`M${range(54).map((i) => at(46.5 + (k ? 2.6 : 4.6) * (wob(i, 2 + k * 5) - 0.35), (i * 360) / 54 + k * 3)).join(" L")}Z`}
              stroke={k ? "#F2FDFF" : "#39C7FF"} strokeWidth={k ? 1.1 : 2.4}
            />
          ))}
          {/* Short branches that jump off the ring */}
          {[62, 118, 168, 262, 304].map((a, i) => (
            <path key={a} d={`M${at(47, a)} L${at(53, a + 5)} L${at(54, a - 1)} L${at(61, a + 4 + i)}`} stroke="#8FEBFF" strokeWidth="1.6" strokeLinecap="round" />
          ))}
        </g>
        <Bolt transform="translate(47 26) rotate(-14) scale(1.35)" i={0} />
        <Bolt transform="translate(-50 18) rotate(24) scale(1.05)" i={1} />
        {/* The storm cloud */}
        <g transform="translate(0 -50)">
          <g className="frame-bob">
            <path d="M-24 11 C-36 11 -37 -4 -25 -5 C-25 -17 -9 -20 -4 -11 C4 -20 21 -16 20 -5 C33 -6 35 11 23 11Z" fill="#7383B5" {...ink} />
            <path d="M-24 10 C-31 10 -34 5 -33 1 C-22 7 14 7 31 0 C31 6 28 10 23 10Z" fill="#4A5687" />
            <path d="M-18 -7 C-17 -12 -11 -14 -7 -11" fill="none" stroke="#B4C1EA" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        </g>
        <Bolt transform="translate(-13 -34) rotate(8) scale(.72)" i={2} />
      </>
    ),
  },
  "dragon-frame": {
    front: (id) => (
      <>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFE685" />
            <stop offset=".5" stopColor="#E3A51C" />
            <stop offset="1" stopColor="#9C5E05" />
          </linearGradient>
        </defs>
        {/* The mane along the spine */}
        {range(19).map((i) => {
          const a = 52 + i * 15.4;
          const h = 60 - i * 0.55;
          return <path key={i} d={`M${at(49, a - 6)} L${at(h, a - 5)} L${at(49, a + 5)}Z`} fill="#D9381E" stroke="#6E1406" strokeWidth=".7" strokeLinejoin="round" />;
        })}
        <path d={ringArc(46.5, 32, 352)} fill="none" stroke="#5C3300" strokeWidth="11" strokeLinecap="round" />
        <path d={ringArc(46.5, 32, 352)} fill="none" stroke={`url(#${id})`} strokeWidth="8.6" strokeLinecap="round" />
        {SCALES.map((i) => {
          const a = 44 + i * 9.7;
          return <path key={i} d={`M${at(43, a)} Q${at(46.8, a + 7)} ${at(50.4, a)}`} fill="none" stroke="#7A4600" strokeWidth="1.1" opacity=".75" />;
        })}
        {/* The head rests on the tail, looking left */}
        <g transform="translate(17 -47) rotate(17)">
          <path d="M8 -6 C16 -9 19 -17 27 -18 C24 -12 23 -5 15 0Z M4 -8 C9 -14 9 -20 15 -25 C16 -17 15 -10 10 -5Z" fill="#FFF1C2" stroke="#5C3300" strokeWidth="1.1" strokeLinejoin="round" />
          <path d="M14 -4 C22 -4 25 1 24 8 C20 6 18 9 15 11Z" fill="#D9381E" stroke="#6E1406" strokeWidth="1" strokeLinejoin="round" />
          <path d="M16 -5 C10 -12 0 -11 -5 -6 C-11 -7 -19 -6 -22 -1 C-23 2 -21 4 -18 4 L-6 5 L-17 7 C-16 11 -8 13 0 12 C9 13 17 9 18 2 C18.4 -1 18 -3 16 -5Z" fill={`url(#${id})`} stroke="#5C3300" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M-17 4 L-15.4 7 L-13.6 4.3 M-11 4.5 L-9.6 7 L-8 4.8" fill="#fff" stroke="#5C3300" strokeWidth=".6" strokeLinejoin="round" />
          <path d="M-6 -4.4 L4 -2 C3 1.4 -2 1.4 -6 -4.4Z" fill="#fff" stroke="#5C3300" strokeWidth=".9" />
          <circle cx="-.4" cy="-1.7" r="1.7" fill="#C2160A" />
          <circle cx="-18.4" cy="-1.6" r="1.1" fill="#5C3300" />
          <path d="M-19 1 C-27 1 -28 -7 -24 -10" fill="none" stroke="#D9381E" strokeWidth="1.5" strokeLinecap="round" className="frame-bob" />
        </g>
      </>
    ),
  },
  "diamond-sparkle": {
    front: () => (
      <>
        <circle r="46" fill="none" stroke="#5F7196" strokeWidth="6" />
        <circle r="46" fill="none" stroke="#EAF2FF" strokeWidth="2.6" />
        {range(11).map((i) => (
          <g key={i} transform={place(47.6, 30 + i * 30, 30 + i * 30)} strokeLinejoin="round">
            <path d="M0 -7.4 L5 0 L0 6 L-5 0Z" fill="#EAFBFF" stroke="#4E6FA8" strokeWidth=".8" />
            <path d="M0 -7.4 L5 0 L0 0Z" fill="#9FD8FF" />
            <path d="M0 6 L-5 0 L0 0Z" fill="#C9B8FF" />
          </g>
        ))}
        <g transform="translate(0 -51)" strokeLinejoin="round">
          <path d="M-9 -12 L9 -12 L16 -4 L0 14 L-16 -4Z" fill="#DDF6FF" stroke="#3E5F9C" strokeWidth="1.4" />
          <path d="M-9 -12 L-5 -4 L-16 -4Z M9 -12 L16 -4 L5 -4Z" fill="#8FCBFF" />
          <path d="M-16 -4 L-5 -4 L0 14Z" fill="#B4A6FF" />
          <path d="M5 -4 L16 -4 L0 14Z" fill="#6FB4F5" />
          <path d="M-5 -4 L0 -12 L5 -4Z" fill="#fff" />
        </g>
        <Spark r={64} deg={-13} size={8} />
        <Spark r={55} deg={64} size={6} i={1} />
        <Spark r={56} deg={196} size={7} i={2} />
        <Spark r={54} deg={284} size={5} i={3} />
      </>
    ),
  },
  "eclipse-spin": {
    back: (id) => (
      <>
        <defs>
          <radialGradient id={id} gradientUnits="userSpaceOnUse" r="68" cx="0" cy="0">
            <stop offset=".66" stopColor="#FFF3C9" />
            <stop offset=".78" stopColor="#FFC24A" />
            <stop offset="1" stopColor="#FF7A2F" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle r="66" fill={`url(#${id})`} opacity=".7" />
        <g className="frame-orbit frame-orbit-slow">
          {/* Fine rays of the corona, a few of them long */}
          {range(60).map((i) => {
            const h = i % 5 === 0 ? 64 + 5 * wob(i, 8) : 51 + 9 * wob(i, 3);
            return <path key={i} d={`M${at(44, i * 6 - 2.6)} L${at(n2(h), i * 6 + 1)} L${at(44, i * 6 + 2.6)}Z`} fill={`url(#${id})`} />;
          })}
        </g>
      </>
    ),
    front: () => (
      <>
        <circle r="46" fill="none" stroke="#0B0710" strokeWidth="6" />
        <path d={ringArc(49, 5, 100)} fill="none" stroke="#FFF7DC" strokeWidth="1.8" strokeLinecap="round" />
        <g transform={place(49, 46)}>
          <circle r="6" fill="#FFE9A8" opacity=".5" />
          <circle r="3" fill="#fff" />
          <path d={spark(13)} fill="#FFFBEA" className="frame-twinkle" />
        </g>
      </>
    ),
  },
  "aurora-spin": {
    back: (id) => (
      <>
        <defs>
          <radialGradient id={id} gradientUnits="userSpaceOnUse" r="68" cx="0" cy="0">
            <stop offset=".62" stopColor="#D4FFE9" />
            <stop offset=".74" stopColor="#3DFFA2" />
            <stop offset=".88" stopColor="#5C7BFF" />
            <stop offset="1" stopColor="#B04BFF" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* Curtains of light: two layers that fade against each other */}
        {[0, 1].map((layer) => (
          <g key={layer} className="frame-shimmer" style={{ animationDelay: `${-layer * 1.7}s` }}>
            {range(21).map((i) => {
              const a = -106 + i * 10.6 + layer * 5;
              const h = 57 + 10 * Math.abs(Math.sin(i * 0.9 + layer * 2)) + (layer ? 0 : 1);
              return <path key={i} d={`M${at(43, a - 4.6)} L${at(n2(h), a - 3)} Q${at(n2(h) + 2, a)} ${at(n2(h) - 3, a + 3)} L${at(43, a + 4.6)}Z`} fill={`url(#${id})`} opacity={layer ? 0.7 : 0.95} />;
            })}
          </g>
        ))}
      </>
    ),
    front: () => (
      <>
        <circle r="45" fill="none" stroke="#0A2B2A" strokeWidth="4.4" />
        <path d={ringArc(46.6, -108, 108)} fill="none" stroke="#C6FFE2" strokeWidth="1.6" />
        {/* The taiga below */}
        <path d={`${ringArc(43, 112, 248)} L${at(53, 248)} A53 53 0 0 0 ${at(53, 112)}Z`} fill="#0C3B33" />
        {range(11).map((i) => {
          const a = 116 + i * 12.8;
          const h = 6 + 6 * wob(i, 6);
          return (
            <g key={i} transform={place(48.5, a)}>
              <path d={`M0 ${n2(-h)} L4.6 3 L-4.6 3Z M0 ${n2(-h + 4)} L5.6 8 L-5.6 8Z`} fill={i % 2 ? "#14594A" : "#0F4A3F"} />
            </g>
          );
        })}
      </>
    ),
  },
  "rainbow-pulse": {
    back: () => (
      <g fill="none">
        {["#FF4D5E", "#FF9A3D", "#FFE14D", "#5BE08A", "#4DB8FF", "#A06BFF"].map((c, i) => (
          <path key={c} d={ringArc(61 - i * 3, -112, 112)} stroke={c} strokeWidth="3.3" className="frame-shimmer" style={{ animationDelay: `${-i * 0.28}s` }} />
        ))}
      </g>
    ),
    front: () => (
      <>
        <circle r="44.4" fill="none" stroke="#F4F8FF" strokeWidth="2.6" />
        <Cloud x={-42} y={34} />
        <Cloud x={43} y={34} s={0.95} delay={-1.4} />
        <Cloud x={0} y={51} s={0.8} delay={-0.7} />
        <Spark r={60} deg={-40} size={6} />
        <Spark r={62} deg={26} size={5} i={2} />
      </>
    ),
  },
  "cosmic-rainbow": {
    back: () => (
      <>
        <circle r="50" fill="#0C0A2A" />
        <g fill="none" stroke="#7C8CFF" strokeWidth=".9" opacity=".65">
          <circle r="55" strokeDasharray="2 3.2" />
          <circle r="63" strokeDasharray="1 4" />
        </g>
      </>
    ),
    front: (id) => (
      <>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#00FFD1" />
            <stop offset=".35" stopColor="#5C8CFF" />
            <stop offset=".7" stopColor="#FF3DCB" />
            <stop offset="1" stopColor="#FFD45C" />
          </linearGradient>
        </defs>
        <circle r="46.4" fill="none" stroke={`url(#${id})`} strokeWidth="6" className="frame-orbit" />
        {range(14).map((i) => (
          <circle key={i} r={0.6 + 0.7 * wob(i, 1)} transform={place(44.6 + 3.6 * wob(i, 2), i * 25.7)} fill="#fff" />
        ))}
        <g className="frame-orbit frame-orbit-slow">
          <g transform={place(56, 48, -20)}>
            <circle r="8" fill="#FFB65C" />
            <path d="M-7.7 -2 A8 8 0 0 0 7.2 3.4 A9 9 0 0 1 -7.7 -2Z" fill="#D9702A" />
            <path d="M-7.6 -1 C-17 3 -13 6.6 0 4 C13 1.6 17 -4 7.6 -3.2" fill="none" stroke="#FFE9C4" strokeWidth="2" strokeLinecap="round" />
          </g>
          <g transform={place(55, 208)}>
            <circle r="5.6" fill="#4DB8FF" />
            <path d="M-3 -4.6 C1 -4 0 -1 3.6 -2 M-5 1 C-1 0 0 3 3.6 3.6" stroke="#5BE08A" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          </g>
        </g>
        <g className="frame-orbit">
          <circle r="4" transform={place(63, 300)} fill="#FF7AB2" />
          <path d={crescent(61.6, 112, 40, 2.4)} fill="#BDEBFF" opacity=".8" />
          <circle r="2.8" transform={place(62.4, 152)} fill="#fff" />
        </g>
      </>
    ),
  },
  "cat-ears": {
    back: () => (
      <>
        <g className="frame-sway">
          <path d="M22 38 C40 62 68 52 62 28 C60 20 51 22 53 29 C56 42 44 46 32 32Z" fill="#FF9F45" {...ink} />
          <path d="M62 28 C60 20 51 22 53 29 L54 33 L62.6 33Z" fill="#FFF3E0" {...ink} />
        </g>
        <Both>
          <g className="frame-flap">
            <path d="M12 -42 C20 -52 34 -64 41 -64 C48 -60 50 -38 44 -20Z" fill="#FF9F45" {...ink} />
            <path d="M22 -42 C27 -49 34 -55 38 -55 C42 -51 43 -38 40 -28Z" fill="#FFB3C7" />
          </g>
        </Both>
      </>
    ),
    front: () => (
      <>
        <circle r="46" fill="none" stroke={INK} strokeWidth="7" />
        <circle r="46" fill="none" stroke="#FF9F45" strokeWidth="4.4" />
        <path d={ringArc(47, -60, 20)} fill="none" stroke="#FFD0A0" strokeWidth="1.4" strokeLinecap="round" />
        {[-9, 0, 9, 78, 86, -78, -86].map((a) => <path key={a} d={`M${at(44.2, a)} L${at(47.9, a)}`} stroke="#B3541A" strokeWidth="2.8" strokeLinecap="round" />)}
        {[150, 210].map((a) => (
          <g key={a} transform={place(45, a, a - 180)}>
            <path d="M-10 4 C-11 -7 -6 -11 0 -11 C6 -11 11 -7 10 4 C9 10 -9 10 -10 4Z" fill="#FFF3E0" {...ink} />
            <path d="M-3.6 -10 L-3.6 -4 M3.6 -10 L3.6 -4" {...ink} strokeWidth="1.5" />
          </g>
        ))}
      </>
    ),
  },
  "slime-drip": {
    front: () => (
      <>
        <circle r="46.4" fill="none" stroke={INK} strokeWidth="9.4" />
        <g fill="#4FD96B" {...ink}>
          {[[-38, 13], [-25, 8], [-9, 15], [8, 7], [22, 17], [36, 9]].map(([x, len]) => {
            const y = n2(Math.sqrt(47 * 47 - x * x));
            return <path key={x} d={`M${x - 5} ${y - 5} C${x - 4} ${y + len * 0.4} ${x - 5} ${y + len} ${x} ${y + len} C${x + 5} ${y + len} ${x + 4} ${y + len * 0.4} ${x + 5} ${y - 5}Z`} />;
          })}
          {[[-30, 11], [-19, 6], [20, 9], [31, 14]].map(([x, len]) => {
            const y = n2(-Math.sqrt(44 * 44 - x * x));
            return <path key={x} d={`M${x - 4.4} ${y - 2} C${x - 4} ${y + len * 0.5} ${x - 4.4} ${y + len} ${x} ${y + len} C${x + 4.4} ${y + len} ${x + 4} ${y + len * 0.5} ${x + 4.4} ${y - 2}Z`} />;
          })}
        </g>
        <circle r="46.4" fill="none" stroke="#4FD96B" strokeWidth="6.4" />
        <path d={`${ringArc(48, -86, -34)} ${ringArc(48, 96, 122)}`} fill="none" stroke="#C6FFB8" strokeWidth="1.8" strokeLinecap="round" />
        {/* The little one that lives on top */}
        <g transform="translate(0 -46)">
          <g className="frame-squish">
            <path d="M-21 2 C-23 -14 -13 -23 0 -23 C13 -23 23 -14 21 2 C16 5 -16 5 -21 2Z" fill="#6FF083" {...ink} />
            <path d="M-14 -11 C-12 -16 -8 -18.6 -4 -19" fill="none" stroke="#E6FFDC" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="-7" cy="-7.5" r="2.7" fill={INK} /><circle cx="7" cy="-7.5" r="2.7" fill={INK} />
            <circle cx="-6.2" cy="-8.4" r=".9" fill="#fff" /><circle cx="7.8" cy="-8.4" r=".9" fill="#fff" />
            <path d="M-3 -4 C-2 -.6 2 -.6 3 -4Z" fill="#B3264F" {...ink} strokeWidth="1.2" />
            <circle cx="-12" cy="-3.6" r="2" fill="#FF9DB8" opacity=".8" /><circle cx="12" cy="-3.6" r="2" fill="#FF9DB8" opacity=".8" />
          </g>
        </g>
        <Bubble r={60} deg={70} size={3} color="#8CFF9C" />
        <Bubble r={63} deg={-64} size={2} color="#8CFF9C" i={1} />
      </>
    ),
  },
  "headphones": {
    front: () => (
      <>
        <circle r="44.6" fill="none" stroke={INK} strokeWidth="3.6" />
        <circle r="44.6" fill="none" stroke="#3DD9FF" strokeWidth="1.8" />
        {/* The sound below */}
        {range(15).map((i) => (
          <g key={i} transform={place(48.5, 117 + i * 9, 117 + i * 9)}>
            <rect x="-2.2" y={n2(-6 - 11 * wob(i, 3))} width="4.4" height={n2(6 + 11 * wob(i, 3))} rx="2.2" fill={["#C8FF3D", "#3DFFA2", "#3DD9FF", "#8E6BFF", "#FF3D8B"][Math.floor(i / 3)]} className="frame-eq" style={{ animationDelay: `${n2(-wob(i, 6) * 1.2)}s` }} />
          </g>
        ))}
        <path d={ringArc(52, -78, 78)} fill="none" stroke={INK} strokeWidth="13" />
        <path d={ringArc(52, -78, 78)} fill="none" stroke="#6B4DFF" strokeWidth="9.4" />
        <path d={ringArc(49.6, -40, 40)} fill="none" stroke="#2C1C7A" strokeWidth="4.4" strokeLinecap="round" />
        <path d={ringArc(54.6, -58, -8)} fill="none" stroke="#C9BBFF" strokeWidth="2" strokeLinecap="round" />
        <Both>
          <path d="M42 -13 C36 -13 36 17 42 17 L47 17 L47 -13Z" fill="#2B2145" {...ink} />
          <path d="M46 -17 L55 -17 C66 -15 66 19 55 21 L46 21Z" fill="#FF3D8B" {...ink} />
          <path d="M55 -10 C60 -8 60 12 55 14" fill="none" stroke="#FFC2DA" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="51" cy="2" r="3" fill="#C8FF3D" {...ink} strokeWidth="1.3" />
        </Both>
      </>
    ),
  },
  "blossom": {
    front: () => (
      <>
        <circle r="45" fill="none" stroke="#8C2F5E" strokeWidth="4" />
        <circle r="45" fill="none" stroke="#FFC9DE" strokeWidth="2" />
        <g fill="none" stroke="#3A1D22" strokeLinecap="round" strokeLinejoin="round">
          <path d={ringArc(48.5, 172, 338)} strokeWidth="6" />
          <path d={`M${at(49, 214)} L${at(62, 206)} M${at(49, 262)} L${at(63, 270)} L${at(67, 264)} M${at(49, 316)} L${at(61, 326)} M${at(48.5, 338)} L${at(54, 356)}`} strokeWidth="3.6" />
          <path d={ringArc(49, 174, 336)} stroke="#8A5142" strokeWidth="2.6" />
        </g>
        {[[50, 196, 1.05], [61, 209, 0.85], [51, 234, 1.25], [62, 268, 0.95], [50, 285, 1.1], [54, 312, 1.35], [60, 332, 0.85], [53, 357, 1.05]].map(([r, deg, size], i) => (
          <Flower key={deg} r={r} deg={deg} size={size} i={i} />
        ))}
        {[[66, 256], [47, 177], [56, 14]].map(([r, deg]) => <circle key={deg} r="2.8" transform={place(r, deg)} fill="#FF6FA5" stroke="#8C2F5E" strokeWidth="1" />)}
        {/* Petals in the wind */}
        {[[53, 62, 20], [58, 96, 70], [50, 128, -30], [61, 146, 10]].map(([r, deg, turn], i) => (
          <g key={deg} transform={place(r, deg, turn)}>
            <path d="M0 -5 C4 -3 4 3 0 5 C-4 3 -4 -3 0 -5Z" fill="#FFB0CF" stroke="#B23A72" strokeWidth=".8" className="frame-bob" style={{ animationDelay: `${-i * 0.9}s` }} />
          </g>
        ))}
      </>
    ),
  },
  "pixel-quest": {
    front: () => (
      <>
        <g shapeRendering="crispEdges">{PIXEL_RING.map(([color, d]) => <path key={color} d={d} fill={color} />)}</g>
        {[-24, 0, 24].map((x, i) => (
          <g key={x} className="frame-hop" style={{ animationDelay: `${i * 0.16}s` }}>
            <Sprite rows={HEART} colors={{ k: INK, r: "#FF3355", w: "#FFD6DE" }} size={2.6} transform={`translate(${x} ${x ? -50 : -56})`} />
          </g>
        ))}
        <Sprite rows={GHOST} colors={{ k: INK, v: "#B79CFF", w: "#FFFFFF" }} size={2.9} transform="translate(-42 40)" />
        <Sprite rows={COIN} colors={{ k: INK, y: "#FFD23D", w: "#FFF7CC", o: "#E09A12" }} size={3.2} transform="translate(43 38)" />
      </>
    ),
  },
  "shark-bite": {
    back: () => (
      <>
        <path d="M-12 -46 C-10 -60 2 -69 18 -69 C13 -61 15 -54 22 -45Z" fill="#3F78B5" {...ink} />
        <Both><path d="M44 14 C56 18 65 28 67 42 C58 38 48 38 38 40Z" fill="#3F78B5" {...ink} /></Both>
      </>
    ),
    front: () => (
      <>
        <circle r="50" fill="none" stroke={INK} strokeWidth="12.6" />
        <circle r="50" fill="none" stroke="#5B9BDB" strokeWidth="9" />
        <path d={ringArc(50, 112, 248)} fill="none" stroke="#E6F2FF" strokeWidth="9" />
        <path d={ringArc(53, -62, -40)} fill="none" stroke="#BFE0FF" strokeWidth="2.2" strokeLinecap="round" />
        <circle r="43.6" fill="none" stroke="#E8506E" strokeWidth="4" />
        {range(22).map((i) => {
          const a = i * (360 / 22) + 4;
          return <path key={i} d={`M${at(44.5, a - 7)} L${at(35.5 + 2.5 * wob(i, 4), a)} L${at(44.5, a + 7)}Z`} fill="#fff" stroke={INK} strokeWidth="1.1" strokeLinejoin="round" />;
        })}
        <Both>
          <circle cx="33" cy="-39" r="7.6" fill="#fff" {...ink} />
          <circle cx="31.5" cy="-37.5" r="3.6" fill={INK} /><circle cx="33" cy="-39" r="1.2" fill="#fff" />
          <path d="M23 -47 L41 -50" {...ink} strokeWidth="3.4" />
          <path d={`M${at(47, 82)} L${at(53, 80)} M${at(47, 88)} L${at(53, 87)} M${at(47, 94)} L${at(53, 94)}`} {...ink} strokeWidth="1.7" />
        </Both>
        <Bubble r={64} deg={70} size={2.4} color="#9BD8FF" />
        <Bubble r={66} deg={-72} size={3.4} color="#9BD8FF" i={1} />
      </>
    ),
  },
  "devil-horns": {
    back: () => (
      <>
        <Both>
          <g className="frame-flap">
            <path d="M36 8 C44 -14 56 -26 69 -28 C64 -20 65 -14 69 -6 C62 -7 59 -2 61 6 C54 4 50 9 50 18 C44 15 40 18 36 24Z" fill="#6E1136" {...ink} />
            <path d="M40 10 L65 -24 M42 13 L61 2" fill="none" stroke="#B3265A" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        </Both>
        <g className="frame-sway">
          <path d="M6 44 C16 66 48 68 52 47" fill="none" stroke={INK} strokeWidth="7.6" strokeLinecap="round" />
          <path d="M6 44 C16 66 48 68 52 47" fill="none" stroke="#E0193F" strokeWidth="4.2" strokeLinecap="round" />
          <path d="M53 33 L63 49 L53 45.5 L43 49Z" fill="#E0193F" {...ink} />
        </g>
      </>
    ),
    front: (id) => (
      <>
        <defs>
          <linearGradient id={id} x1="0" y1="1" x2=".6" y2="0">
            <stop offset="0" stopColor="#A80D2E" />
            <stop offset=".6" stopColor="#FF4A3D" />
            <stop offset="1" stopColor="#FFD9A0" />
          </linearGradient>
        </defs>
        <circle r="46" fill="none" stroke={INK} strokeWidth="7" />
        <circle r="46" fill="none" stroke="#E0193F" strokeWidth="4.4" />
        <path d={`${ringArc(47.2, -76, -48)} ${ringArc(47.2, 100, 150)}`} fill="none" stroke="#FF9AA6" strokeWidth="1.5" strokeLinecap="round" />
        <Both>
          <path d="M15 -41 C18 -52 34 -50 34 -68 C47 -60 49 -42 35 -29 C30 -36 23 -41 15 -41Z" fill={`url(#${id})`} {...ink} />
          <path d="M22 -45.5 C28 -44 34 -40 38 -34 M29 -50 C34 -49 39 -46 42 -42" fill="none" stroke="#7A0A22" strokeWidth="1.5" strokeLinecap="round" />
        </Both>
      </>
    ),
  },
  "angel-halo": {
    back: () => <Both><Wing fills={["#A9C4F0", "#CBDDFB", "#E6F0FF", "#FFFFFF"]} line="#5C76B0" /></Both>,
    front: () => (
      <>
        <circle r="45.4" fill="none" stroke="#8A6A1C" strokeWidth="5" />
        <circle r="45.4" fill="none" stroke="#FFE9A6" strokeWidth="3" />
        <path d={ringArc(46.2, -70, 10)} fill="none" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
        <g className="frame-bob">
          <ellipse cy="-58" rx="25" ry="7" fill="none" stroke="#FFE27A" strokeWidth="11" opacity=".22" />
          <ellipse cy="-58" rx="25" ry="7" fill="none" stroke="#8A5B00" strokeWidth="6.4" />
          <ellipse cy="-58" rx="25" ry="7" fill="none" stroke="#FFD23D" strokeWidth="4" />
          <path d="M-22 -60.5 C-16 -65 0 -66 10 -64.6" fill="none" stroke="#FFFBE0" strokeWidth="1.5" strokeLinecap="round" />
        </g>
        <g transform="translate(0 47)" {...ink}>
          <path d="M0 7 C-12 -1 -9 -10 -3.5 -9 C-1.5 -8.6 0 -6.6 0 -5.4 C0 -6.6 1.5 -8.6 3.5 -9 C9 -10 12 -1 0 7Z" fill="#8FC7FF" stroke="#33518F" strokeWidth="1.4" />
          <path d="M-5 -5 C-4.6 -6.2 -3.8 -6.6 -3 -6.6" fill="none" stroke="#fff" strokeWidth="1.5" />
        </g>
        <Spark r={62} deg={52} size={6} fill="#FFF3B8" />
        <Spark r={64} deg={-128} size={5} i={1} />
        <Spark r={60} deg={136} size={4} fill="#FFF3B8" i={2} />
      </>
    ),
  },
  // Only for the side that won a contest of classes: laurel, a blue khadag and the cup
  "champion": {
    back: () => (
      <Both>
        {[150, 131, 112, 93, 74, 55, 37].map((deg, i) => (
          <g key={deg} transform={`${place(48, deg, deg - 58)} scale(${1.08 - i * 0.055})`}>
            <path d="M0 3 C-7 -3 -7 -14 0 -21 C7 -14 7 -3 0 3Z" fill={i % 2 ? "#F2A81D" : "#FFC83D"} {...ink} />
            <path d="M0 0 V-15" fill="none" stroke="#8A5200" strokeWidth="1.3" strokeLinecap="round" />
          </g>
        ))}
      </Both>
    ),
    front: (id) => (
      <>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFF6C2" />
            <stop offset=".5" stopColor="#FFC83D" />
            <stop offset="1" stopColor="#D9820F" />
          </linearGradient>
        </defs>
        <circle r="46" fill="none" stroke={INK} strokeWidth="8" />
        <circle r="46" fill="none" stroke={`url(#${id})`} strokeWidth="5" />
        <path d={ringArc(47, -72, -24)} fill="none" stroke="#FFFBE6" strokeWidth="1.5" strokeLinecap="round" />
        <Both>
          {[141, 122, 103, 84, 65, 47].map((deg, i) => (
            <g key={deg} transform={`${place(47, deg, deg - 98)} scale(${0.72 - i * 0.03})`}>
              <path d="M0 3 C-6 -3 -6 -13 0 -19 C6 -13 6 -3 0 3Z" fill="#FFE27A" {...ink} />
            </g>
          ))}
          <g className="frame-sway">
            <path d="M2 47 C14 50 20 60 34 55 L30 62 L37 66 C24 72 11 66 0 55Z" fill="#2F8CFF" {...ink} />
            <path d="M8 53 C14 57.500 19 61 26 61" fill="none" stroke="#9CCBFF" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        </Both>
        <path d="M-7.500 43.500 H7.500 C10 47 10 53 7.500 56.500 H-7.500 C-10 53 -10 47 -7.500 43.500Z" fill="#1F6FE0" {...ink} />
        <path d="M-4 46.500 V53.500 M0 46 V54 M4 46.500 V53.500" fill="none" stroke="#9CCBFF" strokeWidth="1.3" strokeLinecap="round" />
        <g transform="translate(0 -55)">
          <g className="frame-bob">
            <path d="M-10 -9 C-19 -11 -19 1 -8 2 M10 -9 C19 -11 19 1 8 2" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
            <path d="M-10 -9 C-19 -11 -19 1 -8 2 M10 -9 C19 -11 19 1 8 2" fill="none" stroke="#FFC83D" strokeWidth="2.800" strokeLinecap="round" />
            <path d="M-2.800 6 H2.800 V12 H-2.800Z M-8.500 11 H8.500 V16 H-8.500Z" fill="#E08A12" {...ink} />
            <path d="M-12 -13 H12 C12 1 8 8 0 8.500 C-8 8 -12 1 -12 -13Z" fill={`url(#${id})`} {...ink} />
            <path d="M0 -10.500 L2.100 -6 L7 -5.500 L3.400 -2.200 L4.400 2.600 L0 .2 L-4.400 2.600 L-3.400 -2.200 L-7 -5.500 L-2.100 -6Z" fill="#fff" stroke="#A8650A" strokeWidth="1" strokeLinejoin="round" />
          </g>
        </g>
        <Spark r={63} deg={-24} size={6} />
        <Spark r={64} deg={26} size={5} fill="#FFF3B8" i={1} />
        <Spark r={66} deg={82} size={4} i={2} />
      </>
    ),
  },
  // Only for two people of whom one brought the other: a woven friendship bracelet with letter beads
  "friend-bracelet": {
    front: () => {
      const threads = ["#FF3D8B", "#C8FF3D", "#8E6BFF", "#FFC83D", "#3DD9FF"];
      const chevron = (a: number, w: number) => `M${at(53, a)} L${at(46.5, a + 5.5)} L${at(40, a)} L${at(40, a + w)} L${at(46.5, a + 5.5 + w)} L${at(53, a + w)}Z`;
      const letters = [
        "M-2.100 -2.800 V2.800 M2.100 -2.800 V2.800 M-2.100 0 H2.100",
        "M-2.400 2.800 L0 -2.800 L2.400 2.800 M-1.400 1 H1.400",
        "M-2.100 -1.900 V2.900 L2.100 -1.900 V2.900 M-1.300 -3.900 Q0 -2.900 1.300 -3.900",
        "M-1.900 -2.100 C-.2 -3.700 2.400 -2.500 1.600 -.9 C1.300 -.2 .5 0 -.5 0 C.7 0 2.300 .4 2 1.600 C1.600 3.300 -1 3.100 -2.100 1.900",
      ];
      return (
        <>
          <circle r="46.500" fill="none" stroke={INK} strokeWidth="16" />
          {range(40).map((i) => <path key={i} d={chevron(i * 9, 7.8)} fill={threads[i % 5]} />)}
          <circle r="50.500" fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="1.200" />
          {/* The ends of the threads, tied in a knot */}
          <g transform="translate(0 47)">
            <g className="frame-sway">
              {[-13, -9, -5, 5, 9, 13].map((x, i) => (
                <g key={x}>
                  <path d={`M${n2(x / 6)} 2 Q${n2(x * 0.4)} 11 ${x} ${n2(13.5 - Math.abs(x) * 0.2)}`} fill="none" stroke={INK} strokeWidth="4.200" strokeLinecap="round" />
                  <path d={`M${n2(x / 6)} 2 Q${n2(x * 0.4)} 11 ${x} ${n2(13.5 - Math.abs(x) * 0.2)}`} fill="none" stroke={threads[i % 5]} strokeWidth="2.200" strokeLinecap="round" />
                </g>
              ))}
              <circle cx="-9" cy="12.500" r="3" fill="#FFC83D" {...ink} strokeWidth="1.400" />
              <circle cx="9" cy="12.500" r="3" fill="#FF7AB2" {...ink} strokeWidth="1.400" />
            </g>
            <path d="M-8 -3 C-9 -8 9 -8 8 -3 C10 1 7 7 0 7 C-7 7 -10 1 -8 -3Z" fill="#8E6BFF" {...ink} />
            <path d="M-5.500 -2.500 C-2 1.500 2 1.500 5.500 -2.500 M-5 2.500 C-2 5 2 5 5 2.500" fill="none" stroke="#D9CCFF" strokeWidth="1.300" strokeLinecap="round" />
          </g>
          {/* НАЙЗ, one letter on each bead */}
          {letters.map((d, i) => (
            <g key={d} transform={place(47, -27 + i * 18, -27 + i * 18)}>
              <g className="frame-bob" style={{ animationDelay: `${-i * 0.4}s` }}>
                <rect x="-6.600" y="-6.600" width="13.200" height="13.200" rx="3.400" fill="#fff" {...ink} />
                <path d="M-4.600 5 H4.600" stroke="#D8D2EA" strokeWidth="1.400" strokeLinecap="round" />
                <path d={d} fill="none" stroke={INK} strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 -.5)" />
              </g>
            </g>
          ))}
          {[[-45, "#FF3D8B"], [45, "#C8FF3D"]].map(([deg, fill]) => (
            <g key={deg} transform={place(47, Number(deg))}>
              <circle r="6" fill={String(fill)} {...ink} />
              <circle cx="-2" cy="-2.200" r="1.500" fill="#fff" opacity=".85" />
            </g>
          ))}
          <Spark r={62} deg={-70} size={5} fill="#FFF3B8" />
          <Spark r={63} deg={64} size={6} i={1} />
          <Spark r={60} deg={128} size={4} fill="#FFF3B8" i={2} />
        </>
      );
    },
  },
  // Only for people who lit five windows, once the whole city is lit. A small planet with the houses of Ulaanbaatar.
  "city-lights": {
    back: (id) => (
      <>
        <defs>
          <radialGradient id={id}>
            <stop offset=".62" stopColor="#FFA63D" stopOpacity=".75" />
            <stop offset="1" stopColor="#FFA63D" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle r="69" fill={`url(#${id})`} />
        {range(24).map((i) => {
          // The tower, the hill of Zaisan and the gers stand here
          if ([0, 4, 5, 16, 17, 18].includes(i)) return null;
          const floors = 2 + Math.floor(wob(i, 7) * 3);
          const h = floors * 4 + 3;
          return (
            <g key={i} transform={place(47, i * 15, i * 15)}>
              <path d={`M-5.900 3 V${-h} H5.900 V3Z`} fill={["#4B3BA0", "#33287A", "#6350C4"][i % 3]} {...ink} strokeWidth="1.5" />
              {range(floors * 2).map((w) => (
                <rect key={w} x={w % 2 ? 0.8 : -3.8} y={-h + 1.5 + Math.floor(w / 2) * 4} width="3" height="2.500" rx=".4" fill={wob(i * 9 + w, 2) > 0.8 ? "#C8FF3D" : wob(i * 9 + w, 4) > 0.5 ? "#FFE7AE" : "#FFC94F"} />
              ))}
            </g>
          );
        })}
      </>
    ),
    front: () => (
      <>
        <circle r="46" fill="none" stroke={INK} strokeWidth="8" />
        <circle r="46" fill="none" stroke="#3A3368" strokeWidth="5.2" />
        <circle r="46" fill="none" stroke="#FFE08A" strokeWidth=".9" strokeDasharray="3 4.225" strokeLinecap="round" />
        {/* The cars of the evening */}
        <g className="frame-orbit frame-orbit-slow">
          {[20, 98, 171, 262].map((deg, i) => (
            <g key={deg} transform={place(47.6, deg, deg)}>
              <rect x="-2.800" y="-1.300" width="5.600" height="2.600" rx="1.200" fill={["#3DD9FF", "#FF3D8B", "#fff", "#C8FF3D"][i]} stroke={INK} strokeWidth=".7" />
              <circle cx="4" r="1.100" fill="#FFF6C2" />
            </g>
          ))}
        </g>
        {/* The TV tower */}
        <g transform="translate(0 -48)">
          <path d="M-5.500 3 L-1.600 -10 H1.600 L5.500 3 M-4.300 -1 H4.300 M-3 -5.500 H3" fill="none" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <path d="M-5.500 3 L-1.600 -10 H1.600 L5.500 3 M-4.300 -1 H4.300 M-3 -5.500 H3" fill="none" stroke="#C9B8FF" strokeWidth="1.500" strokeLinejoin="round" />
          <path d="M-1 -10 H1 V-19 H-1Z" fill="#F1EFF9" {...ink} strokeWidth="1.2" />
          <path d="M-4.800 -9.500 L-3.600 -6.800 H3.600 L4.800 -9.500 L3.600 -12.200 H-3.600Z" fill="#FF7AB2" {...ink} strokeWidth="1.2" />
          <circle cy="-20" r="2.300" fill="#FF3D5E" {...ink} strokeWidth="1" />
          <circle cy="-20" r="5" fill="#FF3D5E" opacity=".4" className="frame-twinkle-dot" />
        </g>
        {/* Zaisan */}
        <g transform={place(47, 67, 67)}>
          <path d="M-14 3 C-8 1 -6 -5 0 -5.500 C6 -5 8 1 14 3Z" fill="#2F7D5F" {...ink} strokeWidth="1.5" />
          <path d="M-1.400 -5 V-16 L0 -18.500 L1.400 -16 V-5Z" fill="#F1EFF9" {...ink} strokeWidth="1.2" />
          <ellipse cy="-9.500" rx="7" ry="2.600" fill="none" stroke={INK} strokeWidth="4" />
          <ellipse cy="-9.500" rx="7" ry="2.600" fill="none" stroke="#FFC83D" strokeWidth="2" />
        </g>
        {/* Three gers with smoke */}
        {[240, 255, 270].map((deg, i) => (
          <g key={deg} transform={`${place(47, deg, deg)} scale(${i === 1 ? 1.08 : 0.86})`}>
            <path d="M2.600 -9 q-2.400 -3 0 -5.500 t.6 -4" fill="none" stroke="#fff" strokeWidth="1.500" strokeLinecap="round" opacity=".75" />
            <path d="M-7 3 V-3.600 C-5.600 -7 -3 -8.400 0 -9 C3 -8.400 5.600 -7 7 -3.600 V3Z" fill="#FFF3DC" {...ink} strokeWidth="1.6" />
            <path d="M-7 -3.400 H7" stroke="#E08A3A" strokeWidth="1.500" />
            <path d="M-1.900 3 V-2 H1.900 V3Z" fill="#F2602E" {...ink} strokeWidth="1" />
          </g>
        ))}
        <Spark r={65} deg={-28} size={5} />
        <Spark r={66} deg={13} size={4} fill="#FFE7AE" i={1} />
        <Spark r={66} deg={142} size={4} i={2} />
      </>
    ),
  },
  // Only for people who finished three quests of the New Year event
  "newyear-2027": {
    front: (id) => (
      <>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFF3A8" />
            <stop offset=".5" stopColor="#FFC83D" />
            <stop offset="1" stopColor="#E08A12" />
          </linearGradient>
        </defs>
        {/* The wreath: three layers of needles */}
        <g fillRule="evenodd" strokeLinejoin="round">
          <path d={`${needles(46, 53, 7, 1)} ${needles(40, 43, -4, 2)}`} fill="#0A4A31" stroke={INK} strokeWidth="1.6" />
          <path d={`${needles(42, 50.5, 6, 3)} ${needles(38, 45, -3, 4)}`} fill="#15935C" />
          <path d={`${needles(34, 48.5, 4.6, 5)} ${needles(34, 46.4, -2, 6)}`} fill="#4FD08A" />
        </g>
        <path d={`M${range(73).map((i) => at(48.6 + 3 * Math.sin((i * Math.PI) / 4.5), i * 5)).join(" L")}`} fill="none" stroke="#FFE08A" strokeWidth="1.5" strokeLinejoin="round" />
        {/* Snow that stayed on top */}
        {[[-70, -22], [20, 60]].map(([from, to]) => (
          <g key={from} fill="none" strokeLinecap="round">
            <path d={ringArc(51.5, from, to)} stroke="#A9C6EA" strokeWidth="7.4" />
            <path d={ringArc(51.5, from, to)} stroke="#fff" strokeWidth="5.8" />
            {range(4).map((i) => <circle key={i} r={2.6 + wob(i, from)} transform={place(48.6, from + 5 + (i * (to - from - 10)) / 3)} fill="#fff" />)}
          </g>
        ))}
        {/* Lamps, each with its own rhythm */}
        {[38, 66, 92, 116, 180, 244, 268, 294, 322].map((deg, i) => {
          const lamp = ["#FF4256", "#FFC83D", "#3DD9FF", "#FF7AC6", "#B79CFF"][i % 5];
          return (
            <g key={deg} transform={place(49, deg, deg + 180)}>
              <g opacity=".34" fill={lamp}>
                <g className="frame-twinkle-dot" style={{ animationDelay: `${-i * 0.47}s` }}><circle cy="2" r="9.500" opacity=".5" /><circle cy="2" r="7" /></g>
              </g>
              <path d="M-2.200 -6 H2.200 V-2.400 H-2.200Z" fill="#D9A441" {...ink} strokeWidth="1.2" />
              <path d="M0 8 C-5.600 4 -4.800 -2.600 0 -2.600 C4.800 -2.600 5.600 4 0 8Z" fill={lamp} {...ink} strokeWidth="1.4" />
              <path d="M-1.800 .6 C-2.200 2 -1.800 3.400 -1.200 4.200" fill="none" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          );
        })}
        {/* The star of the tree */}
        <g transform="translate(0 -56)">
          <g opacity=".3" fill="#FFE27A"><g className="frame-shimmer"><circle r="18" opacity=".45" /><circle r="14" /></g></g>
          <g className="frame-sway">
            <path d="M0 -14.500 L4.300 -4.700 L15 -4.100 L6.800 2.800 L9.400 13.200 L0 7.500 L-9.400 13.200 L-6.800 2.800 L-15 -4.100 L-4.300 -4.700Z" fill={`url(#${id})`} {...ink} />
            <path d="M0 -14.500 L0 1 L-15 -4.100 L-4.300 -4.700Z M0 1 L-9.400 13.200 L-6.800 2.800Z M0 1 L9.400 13.200 L0 7.500Z M0 1 L15 -4.100 L6.800 2.800Z" fill="#fff" opacity=".38" />
          </g>
        </g>
        {/* A snowman who has a friend */}
        <g transform="translate(-41 41)">
          <g className="frame-sway">
            <path d="M-9 6 L-18 0 M-15 2 L-18 5" {...ink} fill="none" strokeWidth="2" />
            <circle cy="9" r="11" fill="#F6FAFF" {...ink} />
            <circle cy="-6" r="8.400" fill="#F6FAFF" {...ink} />
            <path d="M-8 1.600 C-3 4.600 4 4.600 8.400 1.400 L8.800 5 C4 8.200 -4 8.200 -8.600 5.200Z M3 5 L8 14 L3.400 15 L.6 6Z" fill="#E3213F" {...ink} strokeWidth="1.400" />
            <path d="M-7.600 -11.400 L6.800 -13.200 M-5 -12 L-6 -20.400 L3.400 -21.400 L4.600 -13.200Z" fill="#2B2440" {...ink} />
            <circle cx="-3.400" cy="-7.600" r="1.200" fill={INK} /><circle cx="3" cy="-8" r="1.200" fill={INK} />
            <path d="M0 -5.400 L8 -3.600 L.4 -2.600Z" fill="#FF8A2B" {...ink} strokeWidth="1" />
          </g>
        </g>
        <g transform="translate(42 43)">
          <g className="frame-bob">
            <path d="M-11 -4 H11 V13 H-11Z" fill="#7C5CFF" {...ink} />
            <path d="M-13 -9 H13 V-3 H-13Z" fill="#9B7BFF" {...ink} />
            <path d="M-3 -9 H3 V13 H-3Z" fill="#FFC83D" {...ink} strokeWidth="1.200" />
            <path d="M0 -9 C-4 -18 -13 -17 -11 -11 C-10 -8 -4 -8 0 -9 C4 -8 10 -8 11 -11 C13 -17 4 -18 0 -9Z" fill="#FFC83D" {...ink} />
          </g>
        </g>
        <Spark r={64} deg={-28} size={5} fill="#fff" />
        <Spark r={65} deg={30} size={4} fill="#FFF3B8" i={1} />
        <Spark r={66} deg={104} size={4} fill="#fff" i={2} />
      </>
    ),
  },
  // Only for people who finished three quests of the week before Tsagaan Sar
  "tsagaansar-2027": {
    front: (id) => (
      <>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8FD0FF" />
            <stop offset=".5" stopColor="#2E8BFF" />
            <stop offset="1" stopColor="#1450B8" />
          </linearGradient>
        </defs>
        {/* A blue silk scarf laid in waves, with a golden pattern on it */}
        <path d={`M${range(145).map((i) => at(51.6 + 1.7 * Math.sin((i * Math.PI) / 6), i * 2.5)).join(" L")}Z M${range(73).map((i) => at(41.6, i * 5)).join(" L")}Z`} fill={`url(#${id})`} fillRule="evenodd" {...ink} strokeWidth="2.200" />
        {/* Light on the crest of every wave */}
        <g fill="none" stroke="#CFEAFF" strokeWidth="1.400" strokeLinecap="round" opacity=".9">
          {range(12).map((i) => <path key={i} d={ringArc(50.700, i * 30 + 3.500, i * 30 + 11.500)} />)}
        </g>
        <circle r="45.200" fill="none" stroke="#0E3A86" strokeWidth="5" />
        <g fill="none" stroke="#FFD564" strokeWidth="1.150" strokeLinecap="square" strokeLinejoin="miter">
          {range(40).map((i) => <path key={i} transform={place(45.200, i * 9, i * 9)} d="M-2.700 1.500 V-1.500 H1.500 V.700 H-.500 V-.100" />)}
        </g>
        <circle r="42.300" fill="none" stroke="#FFD564" strokeWidth="1" />
        {/* Five layers of boov on a silver plate, and sweets on top */}
        <g transform="translate(0 -43)">
          <ellipse cy=".500" rx="22" ry="3.400" fill="#E8EEF9" {...ink} />
          <path d="M-17 .400 C-10 2.400 10 2.400 17 .400" fill="none" stroke="#AEBBD3" strokeWidth="1.100" strokeLinecap="round" />
          {range(5).map((i) => {
            const w = 17 - i * 1.900;
            const y = -2.200 - i * 4.300;
            return (
              <g key={i}>
                <rect x={n2(-w)} y={n2(y - 2.500)} width={n2(w * 2)} height="4.900" rx="2.400" fill={i % 2 ? "#F0B45C" : "#E39A3B"} {...ink} strokeWidth="1.300" />
                <path d={`M${n2(-w + 3)} ${n2(y - 1.100)} H${n2(w - 4)}`} stroke="#FFE2AE" strokeWidth=".900" strokeLinecap="round" />
                {range(4 - (i > 2 ? 1 : 0)).map((k) => <circle key={k} cx={n2((k - (i > 2 ? 1 : 1.500)) * (w / 2.300))} cy={n2(y + .500)} r=".900" fill="#8F4A12" />)}
              </g>
            );
          })}
          <g className="frame-shimmer">
            <path d="M-6.500 -21.600 L-4.800 -25.600 L-1 -24.400 L-1.600 -21.400Z" fill="#fff" {...ink} strokeWidth="1.100" />
            <path d="M1.400 -21.400 L2.400 -25.400 L6.400 -24.600 L6.400 -21.400Z" fill="#FFF3DC" {...ink} strokeWidth="1.100" />
            <path d="M-3.600 -27.800 L-6 -30 V-25.600Z M3.200 -27.800 L5.600 -30 V-25.600Z" fill="#FF8AC4" {...ink} strokeWidth="1" />
            <circle cx="-.200" cy="-27.800" r="3.300" fill="#FF3D8B" {...ink} strokeWidth="1.200" />
          </g>
        </g>
        {/* 2027 is the year of the sheep */}
        <g transform="translate(-41 40)">
          <g className="frame-sway">
            <path d="M-8 13 V20 M-2 15 V21 M6 15 V21 M11 13 V19" fill="none" stroke={INK} strokeWidth="4.600" strokeLinecap="round" />
            <path d="M-8 13 V19 M-2 15 V20 M6 15 V20 M11 13 V18" fill="none" stroke="#5B4636" strokeWidth="2" strokeLinecap="round" />
            <path d="M-12 14 C-17 12 -17 5 -13 3 C-14 -2 -8 -5 -5 -3 C-3 -7 4 -7 6 -3 C10 -5 15 -1 14 3 C18 5 17 12 13 13 C12 17 6 18 4 15 C1 18 -4 18 -6 15 C-8 17 -11 16 -12 14Z" fill="#FFFDF6" {...ink} />
            <path d="M3 6 C6 4 9 6 8 9 M-3 9 C-1 7 2 8 1 11" fill="none" stroke="#D9CDBB" strokeWidth="1.200" strokeLinecap="round" />
            <path d="M-13 -9 C-19 -11 -21 -6 -18 -4 C-15 -3 -13 -4 -12 -6Z M-1 -9 C5 -11 7 -6 4 -4 C1 -3 -1 -4 -2 -6Z" fill="#F2C9A8" {...ink} strokeWidth="1.500" />
            <path d="M-13 -9 C-13 -1 -11 4 -7 4 C-3 4 -1 -1 -1 -9 C-1 -14 -13 -14 -13 -9Z" fill="#FFE3CC" {...ink} />
            <path d="M-14 -10 C-17 -13 -14 -17 -11 -16 C-10 -20 -4 -20 -3 -16 C0 -17 3 -13 0 -10 C-3 -8 -5 -11 -7 -9 C-9 -11 -11 -8 -14 -10Z" fill="#FFFDF6" {...ink} />
            <path d="M-11.400 -4.600 Q-10.200 -6.400 -9 -4.600 M-5 -4.600 Q-3.800 -6.400 -2.600 -4.600 M-8.200 -.600 L-7 .400 L-5.800 -.600" fill="none" stroke={INK} strokeWidth="1.300" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="-11.200" cy="-2" r="1.200" fill="#FF9DB5" /><circle cx="-2.800" cy="-2" r="1.200" fill="#FF9DB5" />
            <path d="M-13 3 C-9 6 -5 6 -1 3 L0 6 C-2 8 -4 8.500 -5 8.500 L-6 15 L-9 13.600 L-11 15.400 L-9.500 8 C-11 7.500 -13 6.500 -13.500 5.500Z" fill="#2E8BFF" {...ink} strokeWidth="1.400" />
          </g>
        </g>
        {/* Buuz, straight from the steamer */}
        <g transform="translate(42 45)">
          <g className="frame-bob" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".85">
            <path d="M-6 -17 C-9 -20 -4 -22 -7 -26 M1 -20 C-2 -23 3 -25 0 -29 M8 -17 C5 -20 10 -22 7 -26" />
          </g>
          {[[-8, 1, 1], [8, 1, 1], [0, -5, 1.060]].map(([x, y, s]) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
              <path d="M-9 5 C-10 -2 -5 -6 -1.600 -7 C-1.200 -9 1.200 -9 1.600 -7 C5 -6 10 -2 9 5 C5 8 -5 8 -9 5Z" fill="#FFF4E0" {...ink} strokeWidth="1.500" />
              <path d="M0 -6.500 V-2 M-3 -5 C-4 -2.500 -5 -1 -6 .500 M3 -5 C4 -2.500 5 -1 6 .500" fill="none" stroke="#D3A877" strokeWidth="1.200" strokeLinecap="round" />
            </g>
          ))}
          <path d="M-19 5 H19 C18 11 12 14 0 14 C-12 14 -18 11 -19 5Z" fill="#E3213F" {...ink} />
          <path d="M-15 8.600 H15" stroke="#FFD564" strokeWidth="1.400" strokeLinecap="round" strokeDasharray="2.600 2.600" />
        </g>
        <Spark r={64} deg={-34} size={5} />
        <Spark r={64} deg={34} size={4} fill="#FFF3B8" i={1} />
        <Spark r={65} deg={96} size={4} i={2} />
      </>
    ),
  },
  // Only for people who finished three quests of the week of the heart: a letter somebody wrote by hand
  "heart-2027": {
    front: (id) => (
      <>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FF8FB8" />
            <stop offset="1" stopColor="#E8245F" />
          </linearGradient>
        </defs>
        {/* The striped edge of an airmail envelope */}
        <circle r="46.800" fill="none" stroke={INK} strokeWidth="11" />
        <circle r="46.800" fill="none" stroke="#FFF8EC" strokeWidth="8" />
        {range(30).map((i) => {
          const a = i * 12;
          return <path key={i} d={`M${at(50.700, a + 2.600)} L${at(50.700, a + 9)} L${at(42.900, a + 6)} L${at(42.900, a - 1.200)}Z`} fill={i % 2 ? "#2E6FE0" : "#F0385F"} />;
        })}
        <path d={ringArc(49.600, -78, -28)} fill="none" stroke="#fff" strokeWidth="1.400" strokeLinecap="round" opacity=".8" />
        {/* An open letter with what was inside */}
        <g transform="translate(0 -52)">
          <path d="M-17 -5 L0 -17 L17 -5 V11 H-17Z" fill="#E9CFA6" {...ink} />
          <g className="frame-bob">
            <path d="M-12 -9 H12 V8 H-12Z" fill="#fff" {...ink} strokeWidth="1.500" />
            <path d="M-8.500 -5.400 H-5 M5 -5.400 H8.500" stroke="#B9B2CC" strokeWidth="1.300" strokeLinecap="round" />
            <path transform="translate(0 -5) scale(.62)" d="M0 14 C-22 -2 -16 -17 -6 -15 C-2 -14 0 -10 0 -8 C0 -10 2 -14 6 -15 C16 -17 22 -2 0 14Z" fill={`url(#${id})`} {...ink} strokeWidth="2.600" />
            <path d="M-6 -10 C-7 -8.500 -6.800 -7 -6.200 -6" fill="none" stroke="#fff" strokeWidth="1.300" strokeLinecap="round" />
          </g>
          <path d="M-17 -5 L-1.500 5 Q0 6 1.500 5 L17 -5 V11 H-17Z" fill="#FFF1D9" {...ink} />
          <path d="M-16.200 10.400 L-4 2.800 M16.200 10.400 L4 2.800" fill="none" stroke="#D9B98A" strokeWidth="1.300" strokeLinecap="round" />
        </g>
        {/* The pigeon of the post office */}
        <g transform="translate(-41 40)">
          <g className="frame-bob">
            <path d="M-13 9 L-24 13 L-20 16 L-24 20 L-9 17Z" fill="#7F8FC4" {...ink} />
            <path d="M-3 18 V22 M3 18 V22" stroke="#FF8A2B" strokeWidth="2.200" strokeLinecap="round" />
            <path d="M9 -8 C15 0 13 14 3 18 C-6 21 -16 17 -16 8 C-16 2 -10 1 -7 -3 C-5 -14 5 -15 9 -8Z" fill="#C9D4F2" {...ink} />
            <path d="M-8 -.500 C-3 3 5 2.600 10.200 -1.600 C10 -4.500 9.500 -6.500 8.600 -8.200 C5 -5.500 -2 -5 -5.800 -7 C-6.500 -4.500 -7 -2 -8 -.500Z" fill="#6FCFB0" />
            <path d="M-14 6 C-9 3 0 6 2 13 C-4 17 -13 15 -14 6Z" fill="#9FB0DE" {...ink} strokeWidth="1.500" />
            <path d="M-9 9 C-6 9 -4 10 -2 12" fill="none" stroke="#5F70A8" strokeWidth="1.200" strokeLinecap="round" />
            <circle cx="3" cy="-8" r="2" fill="#fff" stroke={INK} strokeWidth="1" /><circle cx="3.500" cy="-8" r=".900" fill={INK} />
            <path d="M-6 -11 C-4 -17 6 -18 9 -11 L14 -10.400 C12 -8.400 -3 -8.600 -6 -11Z" fill="#2E6FE0" {...ink} strokeWidth="1.500" />
            <path d="M8.600 -7.600 L16 -5 L9.400 -3.600Z" fill="#FF8A2B" {...ink} strokeWidth="1.300" />
            <g transform="translate(17 1) rotate(9)">
              <path d="M-7 -5 H8 V5.500 H-7Z" fill="#fff" {...ink} strokeWidth="1.500" />
              <path d="M-7 -5 L.500 1.400 L8 -5" fill="none" {...ink} strokeWidth="1.200" />
              <circle cx=".500" cy="1.200" r="1.900" fill="#F0385F" stroke={INK} strokeWidth=".800" />
            </g>
          </g>
        </g>
        {/* A rose that was not bought */}
        <g transform="translate(43 42)">
          <g className="frame-sway">
            <path d="M0 4 C1 11 -1 16 -6 21" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
            <path d="M0 4 C1 11 -1 16 -6 21" fill="none" stroke="#2FA56C" strokeWidth="2.400" strokeLinecap="round" />
            <path d="M0 12 C4 6 12 7 14 11 C10 16 4 16 0 12Z M-2 15 C-9 9 -15 12 -16 16 C-11 20 -5 19 -2 15Z" fill="#3CC47F" {...ink} strokeWidth="1.500" />
            <path d="M-12 -7 C-13 -15 -5 -18 0 -15 C5 -18 13 -15 12 -7 C13 2 6 8 0 8 C-6 8 -13 2 -12 -7Z" fill="#E8245F" {...ink} />
            <path d="M-12 -7 C-7 -9 -4 -4 0 -1 C4 -4 7 -9 12 -7 C12 0 6 7 0 8 C-6 7 -12 0 -12 -7Z" fill="#FF5C8D" {...ink} strokeWidth="1.300" />
            <path d="M-6 -8 C-6 -13 6 -13 6 -8 C6 -4 1 -3 0 -6 C0 -8 3 -8 3 -7" fill="none" stroke="#7A0F35" strokeWidth="1.400" strokeLinecap="round" />
          </g>
        </g>
        {[[62, -38, 0.3], [64, 40, 0.24], [63, 92, 0.26]].map(([r, deg, s], i) => (
          <g key={deg} transform={`${place(r, deg)} scale(${s})`}>
            <path className="frame-twinkle" style={{ animationDelay: `${-i * 0.8}s` }} d="M0 14 C-22 -2 -16 -17 -6 -15 C-2 -14 0 -10 0 -8 C0 -10 2 -14 6 -15 C16 -17 22 -2 0 14Z" fill="#FF7AA8" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          </g>
        ))}
      </>
    ),
  },
  "hero-helm": {
    back: () => (
      <>
        <g transform="rotate(48)">{sword}</g>
        <g transform="rotate(-48)">{sword}</g>
      </>
    ),
    front: (id) => (
      <>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#6F7F9E" />
            <stop offset=".4" stopColor="#F3F7FF" />
            <stop offset="1" stopColor="#56657F" />
          </linearGradient>
        </defs>
        <circle r="46" fill="none" stroke={INK} strokeWidth="7" />
        <circle r="46" fill="none" stroke="#D9981E" strokeWidth="4.4" />
        <path d={ringArc(47, 110, 250)} fill="none" stroke="#FFE08A" strokeWidth="1.5" strokeLinecap="round" />
        {range(9).map((i) => <circle key={i} r="1.5" transform={place(46, 124 + i * 14)} fill="#7A1F2B" />)}
        {/* Horsehair on the spike */}
        <g className="frame-sway">
          <path d="M0 -64 C-14 -72 -24 -62 -25 -46 C-20 -52 -16 -53 -13 -52 C-14 -48 -12 -45 -9 -43 L9 -43 C12 -45 14 -48 13 -52 C16 -53 20 -52 25 -46 C24 -62 14 -72 0 -64Z" fill="#D9202E" {...ink} />
          <path d="M-5 -62 C-13 -62 -18 -57 -20 -52 M5 -62 C13 -62 18 -57 20 -52" fill="none" stroke="#FF8A7A" strokeWidth="1.6" strokeLinecap="round" />
        </g>
        <path d="M-47 -12 C-48 -36 -30 -52 0 -56 C30 -52 48 -36 47 -12 C32 -28 16 -33 0 -33 C-16 -33 -32 -28 -47 -12Z" fill={`url(#${id})`} {...ink} />
        <path d="M0 -56 L0 -34 M-20 -51 C-22 -44 -24 -38 -25 -29 M20 -51 C22 -44 24 -38 25 -29" fill="none" stroke="#42506E" strokeWidth="1.5" />
        <path d="M-47 -12 C-32 -28 -16 -33 0 -33 C16 -33 32 -28 47 -12 L47 -5 C34 -20 17 -26 0 -26 C-17 -26 -34 -20 -47 -5Z" fill="#FFC83D" {...ink} />
        {[-34, -20, 0, 20, 34].map((x) => <circle key={x} cx={x} cy={n2(-29.5 + (x * x) / 88)} r="1.7" fill="#8A5200" />)}
        <path d="M0 -70 L5 -55 L-5 -55Z" fill="#FFE08A" {...ink} />
        <path d="M0 -43 L6 -36 L0 -29 L-6 -36Z" fill="#3DD9FF" {...ink} />
        <Both>
          <path d="M40 -13 L52 -9 C55 4 53 14 47 23 C43 20 40 14 40 8Z" fill="#7A1F2B" {...ink} />
          <path d="M43 -5 L51.500 -2 M43 3 L52 6 M43.500 11 L50.500 14" fill="none" stroke="#FFC83D" strokeWidth="1.7" strokeLinecap="round" />
        </Both>
      </>
    ),
  },
};

for (const [name, half] of Object.entries({ "pair-heart": heartHalf, "pair-sky": skyHalf, "pair-cats": catHalf })) {
  FRAMES[`${name}-l`] = half("l");
  FRAMES[`${name}-r`] = half("r");
}

export const FRAME_VALUES = Object.keys(FRAMES);

export function hasFrame(value?: string | null): value is string {
  return !!value && Object.hasOwn(FRAMES, value);
}

interface Props {
  value?: string | null;
  size: number;
  children: ReactNode;
  className?: string;
}

/** Below this size nothing moves: long lists stay calm and cheap. */
const MOVES_FROM = 56;

/**
 * Wraps an avatar with the user's equipped decorative frame.
 * If no frame is equipped, renders the children unchanged.
 */
export default function AvatarFrame({ value, size, children, className = "" }: Props) {
  const id = `f${useId().replace(/[^\w]/g, "")}`;
  if (!hasFrame(value)) {
    return (
      <div className={className} style={{ width: size, height: size }}>
        {children}
      </div>
    );
  }

  const { back, front } = FRAMES[value];
  const layer = (draw: (id: string) => ReactNode, key: string) => (
    <svg
      viewBox="-70 -70 140 140"
      className="pointer-events-none absolute -left-[20%] -top-[20%] h-[140%] w-[140%] max-w-none overflow-visible"
      aria-hidden="true"
    >
      {draw(id + key)}
    </svg>
  );

  return (
    <div className={`relative isolate rounded-full ${size < MOVES_FROM ? "frame-still" : ""} ${className}`} style={{ width: size, height: size }}>
      {back && layer(back, "b")}
      <div className="absolute inset-[7%] overflow-hidden rounded-full bg-background">{children}</div>
      {layer(front, "f")}
    </div>
  );
}
