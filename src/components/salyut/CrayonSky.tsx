import styles from "./salyut.module.css";

// The sky and the hills of salyut.space, drawn again so that whoever comes from there has not left yet.

// Fixed spots, so the server and the browser draw the same picture
const spot = (i: number, k: number) => ((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1 + 1) % 1;
const to = (n: number, digits: number) => Number(n.toFixed(digits));

const DOTS = Array.from({ length: 46 }, (_, i) => ({ left: to(spot(i, 1) * 100, 1), top: to(spot(i, 2) * 46, 2), size: to(1.5 + spot(i, 3) * 1.8, 1), opacity: to(0.35 + spot(i, 4) * 0.45, 2) }));

/** Five points, every one of them pulled a little off true */
function starPath(i: number) {
  const points = Array.from({ length: 10 }, (_, k) => {
    const radius = k % 2 ? 0.42 + spot(i * 10 + k, 5) * 0.08 : 0.92 + spot(i * 10 + k, 5) * 0.16;
    const angle = (Math.PI / 5) * k - Math.PI / 2 + (spot(i * 10 + k, 6) - 0.5) * 0.12;
    return `${to(Math.cos(angle) * radius, 3)} ${to(Math.sin(angle) * radius, 3)}`;
  });
  return `M${points.join(" L")} Z`;
}
/** They keep to the edges. The words fill a phone from side to side, so the stars beside them are for wide screens. */
const STARS = [[4, 4.6, 17], [94, 5.4, 19], [9, 14, 14], [89, 17, 15], [5, 26, 19], [95, 30, 13]].map(([left, top, size], i) => ({ left, top, size, turn: Math.round(spot(i, 7) * 40 - 20), d: starPath(i), wide: i > 1 }));

const LIGHTS = ["#F2909C", "#F6D36B", "#86C5E4", "#BCD46A", "#B9A3EC", "#F4A65A"];
/** One swag of the string over the page, with a bulb where it is tied and two where it hangs */
const Swag = ({ i }: { i: number }) => (
  <svg viewBox="0 0 132 40" className="h-6 w-[4.95rem] flex-shrink-0 overflow-visible">
    <path d="M0 -3 Q66 34 132 -3" fill="none" stroke="#5f8d63" strokeWidth="2.6" strokeLinecap="round" />
    {[[0, -1, 0], [42, 13, 10], [90, 13, -10]].map(([x, y, turn], k) => {
      const color = LIGHTS[(i * 3 + k) % LIGHTS.length];
      return (
        <g key={k} transform={`translate(${x} ${y}) rotate(${turn})`} className={(i + k) % 2 ? "star" : ""}>
          <circle cy="9" r="13" fill={color} opacity="0.16" />
          <path d="M-3.200 0 h6.400 v4 h-6.400 Z" fill="#3f6a57" />
          <path d="M-4.600 4 Q-6.500 13 0 18 Q6.500 13 4.600 4 Z" fill={color} stroke="#141a3a" strokeOpacity="0.45" strokeWidth="1.300" strokeLinejoin="round" />
          <path d="M-1.800 7 q-1 3 0 5" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.500" strokeLinecap="round" />
        </g>
      );
    })}
  </svg>
);

export function CrayonSky() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
      <div className="absolute left-1/2 top-0 flex -translate-x-1/2">{Array.from({ length: 36 }, (_, i) => <Swag key={i} i={i} />)}</div>
      {DOTS.map((d, i) => (
        <span key={i} className={`absolute rounded-full bg-[#fbf1d6] ${i % 4 ? "" : "star"}`} style={{ left: `${d.left}%`, top: `${d.top}rem`, width: d.size, height: d.size, opacity: d.opacity }} />
      ))}
      {STARS.map((s, i) => (
        <svg key={i} viewBox="-1.2 -1.2 2.4 2.4" className={`absolute ${s.wide ? "max-sm:hidden" : ""}`} style={{ left: `${s.left}%`, top: `${s.top}rem`, width: s.size, rotate: `${s.turn}deg`, translate: "-50% 0" }}>
          <path d={s.d} fill="#F6D36B" stroke="#d9a93c" strokeWidth="0.14" strokeLinejoin="round" />
        </svg>
      ))}
      <div className={`absolute inset-0 ${styles.tooth}`} />
    </div>
  );
}

const Fir = ({ x, y, size }: { x: number; y: number; size: number }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    <path d="M18.5 46 h3 v9 h-3 z" fill="#4a3226" />
    <path d="M20 3 L31 20 L26 20 L35 33 L28 33 L38 47 Q20 50 2 47 L12 33 L5 33 L14 20 L9 20 Z" fill="#3f6a57" stroke="#1b2a3a" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M14 20 Q20 22 26 20 M12 33 Q20 35.5 28 33" fill="none" stroke="#eef0fa" strokeOpacity="0.7" strokeWidth="2" strokeLinecap="round" />
  </g>
);

/** The far hill with the ger. The boss stands between this one and the near one. */
export const FarHill = ({ className }: { className?: string }) => (
  <svg viewBox="-900 0 2600 160" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true">
    <path d="M-910 60 C-760 20 -600 34 -430 58 S-150 116 -10 74 C130 26 250 36 380 62 S640 28 810 56 S1080 92 1240 58 S1540 30 1710 70 V170 H-910 Z" fill="#2a3468" stroke="#dfe3f5" strokeOpacity="0.5" strokeWidth="2.5" />
    <g transform="translate(236 0)">
      <path d="M33 14 c-5 -4 5 -6 0 -10" fill="none" stroke="#e7e4f2" strokeOpacity="0.45" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M8 33 L56 33 L56.6 54 Q32 56 7.4 54 Z" fill="#d9d7e6" stroke="#141a3a" strokeWidth="2" strokeLinejoin="round" />
      <path d="M5 34 Q14 22 31 16 L35 16 Q50 22 59 34 Q32 37 5 34 Z" fill="#e9e7f2" stroke="#141a3a" strokeWidth="2" strokeLinejoin="round" />
      <path d="M9 42 Q32 44 55 42 M9 48 Q32 50 55 48" fill="none" stroke="#a5553f" strokeWidth="2" />
      <rect x="27.5" y="39" width="9" height="15" rx="1.5" fill="#F6D36B" />
      <path d="M32 39 v15" stroke="#d9553d" strokeWidth="1.6" />
    </g>
    <Fir x={522} y={-4} size={1} />
    <Fir x={120} y={6} size={0.8} />
    <Fir x={-380} y={14} size={0.9} />
    <Fir x={1130} y={28} size={0.8} />
  </svg>
);

export const NearHill = ({ className }: { className?: string }) => (
  <svg viewBox="-900 0 2600 120" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true">
    <path d="M-910 40 C-740 10 -560 26 -400 44 S-150 86 -10 52 C160 14 300 34 450 46 S700 10 810 30 S1100 70 1280 44 S1560 16 1710 48 V130 H-910 Z" fill="#35407c" stroke="#eef0fa" strokeOpacity="0.65" strokeWidth="3" />
    <Fir x={560} y={-6} size={1.25} />
    <Fir x={604} y={4} size={0.9} />
    <Fir x={196} y={-2} size={0.9} />
    <Fir x={-250} y={2} size={1.1} />
    <Fir x={1000} y={-4} size={1.05} />
  </svg>
);
