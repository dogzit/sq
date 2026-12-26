const INK = "#1B1230";
const ink = { stroke: INK, strokeWidth: 3, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export interface SnowmanLook {
  hat: number;
  scarf: number;
}

/** The three balls, from the ground up: middle and radius. He stands on y = 126. */
export const BALLS = [{ y: 96, r: 30 }, { y: 56, r: 22 }, { y: 24, r: 17 }] as const;

/** A ball of snow around 0 0. The little marks turn with it when it rolls. */
export const Ball = ({ r, marks = true }: { r: number; marks?: boolean }) => (
  <>
    <circle r={r} fill="#F8FBFF" />
    {marks && (
      <g transform={`scale(${r / 30})`} fill="none" stroke="#BCD2EE" strokeWidth="2.600" strokeLinecap="round">
        <path d="M-17 -9 C-14 -13 -10 -14 -7 -13 M9 13 C12 14 16 12 18 9 M-10 15 C-7 17 -4 17 -2 16 M12 -13 C14 -11 15 -9 15 -7" />
      </g>
    )}
    <path transform={`scale(${r / 30})`} d="M17 -24.700 C28 -9 24 12 5 18 C-7 21 -19 17 -27 9.500 C-23 23 -11 30 0 30 C17 30 30 17 30 0 C30 -10 25 -19 17 -24.700 Z" fill="#C6DAF3" opacity=".75" />
    <circle r={r} fill="none" {...ink} />
  </>
);

/** Around the middle of his head */
export const SnowmanFace = () => (
  <>
    {[53, 67].map((x) => (
      <g key={x}>
        <ellipse className="pet-blink" cx={x} cy="20" rx="2.900" ry="3.500" fill={INK} />
        <circle cx={x - 0.8} cy="18.700" r="1.100" fill="#fff" />
      </g>
    ))}
    <ellipse cx="48.500" cy="27" rx="3.600" ry="2.200" fill="#FF7AA8" opacity=".6" /><ellipse cx="72" cy="27" rx="3.600" ry="2.200" fill="#FF7AA8" opacity=".6" />
    <path d="M52 30.500 Q59 37 67 31.500" fill="none" {...ink} strokeWidth="2.200" />
    <path d="M59 22 L79 27 L60 29.500 C56.500 28 56.500 23.500 59 22 Z" fill="#FF8A24" {...ink} strokeWidth="2.200" />
    <path d="M65 25 L68 26.500" stroke="#C95B08" strokeWidth="1.600" strokeLinecap="round" />
  </>
);

const Stick = ({ d }: { d: string }) => (
  <>
    <path d={d} fill="none" stroke={INK} strokeWidth="6.500" strokeLinecap="round" strokeLinejoin="round" />
    <path d={d} fill="none" stroke="#8A5230" strokeWidth="2.800" strokeLinecap="round" strokeLinejoin="round" />
  </>
);
export const LeftArm = () => <Stick d="M40 58 L17 46 M25 50 L17 54 M25 50 L23 41" />;
export const RightArm = () => <Stick d="M80 56 L102 38 M95 44 L104 45 M95 44 L94 34" />;

export const Buttons = () => <g fill={INK}><circle cx="60" cy="54" r="2.600" /><circle cx="60" cy="64" r="2.600" /><circle cx="60" cy="84" r="2.900" /><circle cx="60" cy="96" r="2.900" /></g>;

const SCARVES = [
  { name: "Ягаан", main: "#FF3D8B", dark: "#C21C63", stripe: "#FFD3E4" },
  { name: "Хөх", main: "#2F8BF0", dark: "#1A62BE", stripe: "#D6EAFF" },
  { name: "Лайм", main: "#C8FF3D", dark: "#8DBD0E", stripe: "#3C4A10" },
  { name: "Алтлаг", main: "#FFC83D", dark: "#D99A12", stripe: "#C2243A" },
];
export const Scarf = ({ which }: { which: number }) => {
  const { main, dark, stripe } = SCARVES[which % SCARVES.length];
  return (
    <>
      <path d="M66 42 L78 67 L67 71 L58 46 Z" fill={dark} {...ink} strokeWidth="2.600" />
      <path d="M64.500 57.500 L70.500 55 M67.500 65 L74 62.300" stroke={stripe} strokeWidth="2.400" strokeLinecap="round" />
      <path d="M43 35 C51 42 69 42 77 35 L81 42.500 C71 52 49 52 39 42.500 Z" fill={main} {...ink} strokeWidth="2.600" />
      <path d="M48 41.500 L46.500 46 M56 43.500 L55.500 48.500 M65 43.500 L65.500 48.500 M72.500 41.300 L74 46" stroke={stripe} strokeWidth="2.400" strokeLinecap="round" />
    </>
  );
};

const HATS = [
  {
    name: "Лоовууз",
    art: (
      <>
        <path d="M43 6 C43 -12 77 -12 77 6 Z" fill="#E3213F" {...ink} strokeWidth="2.600" />
        <path d="M48 -2 C55 -4.500 65 -4.500 72 -2" fill="none" stroke="#FFC83D" strokeWidth="2.400" strokeLinecap="round" />
        {[50, 58, 66].map((x) => <path key={x} d={`M${x} 3 V-.6 H${x + 5} V2.400 H${x + 2.500}`} fill="none" stroke="#FFC83D" strokeWidth="1.500" strokeLinecap="square" />)}
        {/* Fox fur, with flaps over the ears */}
        <path d="M38 13 C34 9 36 3 41 4 C43 0 49 1 51 3 C54 0 60 0 62 3 C65 0 71 1 73 3 C77 0 83 3 81 8 C86 11 84 17 82 19 C86 23 85 30 80 31 C76 33 73 28 74 23 C75 18 73 14 69 12.500 C63 10.500 57 10.500 51 12.500 C47 14 45 18 46 23 C47 28 44 33 40 31 C35 30 34 23 38 19 C35.500 17.500 35.500 14.500 38 13 Z" fill="#F29A3D" {...ink} strokeWidth="2.600" />
        <path d="M44 7 L45.500 9 M55 5.500 L56 8 M65 5.500 L64 8 M76 7.500 L74.500 9.500 M40 24 L42 26 M80 24 L78 26" stroke="#B5611A" strokeWidth="1.800" strokeLinecap="round" />
      </>
    ),
  },
  {
    name: "Бөмбөгтэй малгай",
    art: (
      <>
        <path d="M43 11 C41 -13 79 -13 77 11 Z" fill="#C8FF3D" {...ink} strokeWidth="2.600" />
        <path d="M49 -1.500 C56 -3.500 64 -3.500 71 -1.500 M53 -4.500 V3 M60 -5.500 V2 M67 -4.500 V3" fill="none" stroke="#8DBD0E" strokeWidth="2.200" strokeLinecap="round" />
        <path d="M41 4 C53 0 67 0 79 4 C81 7 81 11 79 13 C67 9 53 9 41 13 C39 11 39 7 41 4 Z" fill="#FF3D8B" {...ink} strokeWidth="2.600" />
        <circle cx="60" cy="-14" r="7.500" fill="#fff" {...ink} strokeWidth="2.400" />
        <path d="M56.500 -16 L58 -13.500 M62.500 -17 L61.500 -14.500 M59 -10.500 L61 -11.500" stroke="#C3CCDC" strokeWidth="1.800" strokeLinecap="round" />
      </>
    ),
  },
  {
    name: "Улаан малгай",
    art: (
      <>
        <path d="M43 8 C45 -12 60 -19 74 -15 C84 -12 91 -4 92 6 C87 2 82 1 77 3 L78 9 Z" fill="#E3213F" {...ink} strokeWidth="2.600" />
        <path d="M77 3 C72 -3 66 -5 61 -5" fill="none" stroke="#8F0B22" strokeWidth="2.200" strokeLinecap="round" />
        <path d="M39 13 C35 10 37 4 42 5 C44 1 49 2 51 4 C54 1 59 1 62 4 C65 1 70 2 72 4 C76 1 82 4 81 8 C84 11 81 16 77 14 C74 17 69 16 67 13 C64 16 59 16 57 13 C54 16 49 16 47 13 C44 16 41 15 39 13 Z" fill="#fff" {...ink} strokeWidth="2.400" />
        <path d="M92 2 C97 0 101 5 98 9 C100 14 94 17 91 14 C86 15 84 9 88 7 C87 3 90 1 92 2 Z" fill="#fff" {...ink} strokeWidth="2.400" />
      </>
    ),
  },
  {
    name: "Хувин",
    art: (
      <g transform="rotate(-9 60 6)">
        <path d="M45 9 L49 -17 H71 L75 9 Z" fill="#8FA3BF" {...ink} strokeWidth="2.600" />
        <path d="M52 -12 L50 4" stroke="#DCE7F5" strokeWidth="3" strokeLinecap="round" />
        <path d="M47 -4 C55 -1 65 -1 73 -4" fill="none" stroke="#5E718E" strokeWidth="2" />
        <path d="M41 9 C41 5 79 5 79 9 C79 14 41 14 41 9 Z" fill="#B9C8DD" {...ink} strokeWidth="2.600" />
      </g>
    ),
  },
];
export const Hat = ({ which }: { which: number }) => HATS[which % HATS.length].art;

export const HAT_NAMES = HATS.map((h) => h.name);
export const SCARF_NAMES = SCARVES.map((s) => s.name);

/** A finished snowman, in the box of 120 by 130 that every friend stands in */
export default function Snowman({ look = { hat: 0, scarf: 0 } }: { look?: SnowmanLook }) {
  return (
    <>
      <ellipse cx="60" cy="126" rx="38" ry="5" fill="#000" opacity=".18" />
      <g className="pet-idle">
        <g transform={`translate(60 ${BALLS[0].y})`}><Ball r={BALLS[0].r} /></g>
        <LeftArm />
        <g className="frame-flap" style={{ transformOrigin: "80px 56px" }}><RightArm /></g>
        <g transform={`translate(60 ${BALLS[1].y})`}><Ball r={BALLS[1].r} /></g>
        <Buttons />
        <g transform={`translate(60 ${BALLS[2].y})`}><Ball r={BALLS[2].r} marks={false} /></g>
        <SnowmanFace />
        <Scarf which={look.scarf} />
        <Hat which={look.hat} />
      </g>
    </>
  );
}
