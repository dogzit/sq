import { Both, INK, ink, LOOK, SHAPE } from "@/components/pair/PetArt";

export type MarmotMood = "calm" | "happy" | "puzzled" | "sleepy";

const { fur, light, dark } = LOOK.marmot;

/** Ears, face and mouth are the ones of the marmot that a couple brings up. What the eyes do is the mood. */
function Eyes({ mood }: { mood: MarmotMood }) {
  if (mood === "happy") return <Both><path d="M40.500 55 Q47 46.500 53.500 55" fill="none" {...ink} strokeWidth="3" /></Both>;
  if (mood === "puzzled")
    return (
      <>
        {[[47, 6.4], [73, 7.6]].map(([x, r]) => (
          <g key={x}>
            <ellipse cx={x} cy="52" rx={r} ry={r + 1} fill="#fff" {...ink} strokeWidth="2" />
            <circle cx={x + 1.5} cy="49" r="3.200" fill={INK} />
          </g>
        ))}
        <path d="M39 43 L52 45.500 M67 41 Q74 35.500 81 40" fill="none" {...ink} strokeWidth="3" />
      </>
    );
  return (
    <>
      <Both>
        <g className="pet-blink"><ellipse cx="47" cy="53" rx="5" ry="6" fill={INK} /></g>
        {mood === "sleepy" && <path d="M40.500 54 C40 44 54 44 53.500 54 Z" fill={fur} {...ink} strokeWidth="2" />}
      </Both>
      {mood === "calm" && [45.400, 71.400].map((x) => <circle key={x} cx={x} cy="51" r="1.900" fill="#fff" />)}
    </>
  );
}

/** A lamp for going into dark places: burrows, and questions */
const Lamp = ({ on }: { on: boolean }) => (
  <>
    <path d="M29.500 39 C40 27.500 80 27.500 90.500 39 L92.500 47 C80 35 40 35 27.500 47 Z" fill="#3B3363" {...ink} />
    <path d="M36 38.500 C46 32.500 74 32.500 84 38.500" fill="none" stroke="#C8FF3D" strokeWidth="2.200" strokeLinecap="round" />
    <rect x="50" y="21" width="20" height="18" rx="6" fill="#8C86A8" {...ink} />
    <circle cx="60" cy="30" r="6.200" fill={on ? "#FFF3B0" : "#D8E4F2"} {...ink} strokeWidth="1.800" />
    {on && <circle cx="60" cy="30" r="22" fill="#FFE98A" opacity=".32" className="guide-glow" />}
    <path d="M57 27.500 L59 26" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
  </>
);

const Scarf = () => (
  <>
    <path d="M70 84 L83 107 L73 111 L62 89 Z" fill="#1A62BE" {...ink} />
    <path d="M34 76 C47 88 73 88 86 76 L88 85 C74 98 46 98 32 85 Z" fill="#2F8BF0" {...ink} />
    <path d="M43 86.500 L45 91.500 M55 90 L55.500 95 M68 89 L67 94 M79 84.500 L77 89.500" stroke="#FFD25C" strokeWidth="2.400" strokeLinecap="round" />
  </>
);

/**
 * Мэргэн, the marmot of the help page. In the old story an archer called Эрхий мэргэн missed one arrow and became a marmot.
 * He stands up to his chest in a burrow, so the drawing has no feet. What he holds (`children`) is drawn around 0 0.
 */
export default function Marmot({ mood = "calm", wave = false, lamp = false, scarf = false, children }: {
  mood?: MarmotMood;
  wave?: boolean;
  /** The lamp is on */
  lamp?: boolean;
  scarf?: boolean;
  children?: React.ReactNode;
}) {
  const { head, face } = SHAPE.marmot;
  return (
    <g className={mood === "sleepy" ? "pet-breath" : "pet-idle"}>
      <Both><circle cx="35" cy="30" r="9" fill={fur} {...ink} /><circle cx="35.500" cy="31" r="4" fill={dark} /></Both>
      {wave && (
        <g className="guide-wave">
          <path d="M76 100 C88 98 97 86 99 71 C100 62 113 63 113 72 C112 92 100 110 82 116 Z" fill={fur} {...ink} />
          <path d="M99 73 C99 62 113 62 113 73 C112 80 100 80 99 73 Z" fill={dark} {...ink} strokeWidth="2" />
        </g>
      )}
      <path d="M31 156 C22 104 39 72 60 72 C81 72 98 104 89 156 Z" fill={fur} {...ink} />
      <path d="M44 156 C39 114 47 88 60 88 C73 88 81 114 76 156 Z" fill={light} />
      <path d="M30 104 C31 112 37 116 45 113" fill="none" {...ink} />
      {!wave && <path d="M90 104 C89 112 83 116 75 113" fill="none" {...ink} />}
      <path d="M40 102 C46 99 54 103 55 110 C51 114 43 111 39 107 Z" fill={dark} {...ink} />
      {!wave && <path d="M80 102 C74 99 66 103 65 110 C69 114 77 111 81 107 Z" fill={dark} {...ink} />}
      <path d={head} fill={fur} />
      {face}
      <path d={head} fill="none" {...ink} />
      <Both><ellipse cx="35" cy="64" rx="5" ry="3" fill="#FF7AA8" opacity=".6" /></Both>
      <Eyes mood={mood} />
      <path d="M56 61 H64 L60 65.500 Z" fill={INK} {...ink} strokeWidth="1.600" />
      <path d={mood === "puzzled" ? "M54 69 Q57 66 60 67.500 Q63 66 66 69" : "M52 67 Q56 71 60 66.500 Q64 71 68 67"} fill="none" {...ink} strokeWidth="2" />
      {scarf && <Scarf />}
      <Lamp on={lamp} />
      {children && <g transform="translate(60 112)">{children}</g>}
    </g>
  );
}
