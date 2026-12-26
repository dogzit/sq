import type { HolidayId } from "@/lib/holidays";
import Snowman, { type SnowmanLook } from "./Snowman";

const INK = "#1B1230";
export const ink = { stroke: INK, strokeWidth: 3, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** The same drawing on both sides of the middle line */
const Both = ({ children }: { children: React.ReactNode }) => (
  <>
    {children}
    <g transform="translate(120 0) scale(-1 1)">{children}</g>
  </>
);

/** Eyes that blink, warm cheeks and a mouth. `y` is the height of the eyes. */
function Face({ y, wide = 14, size = 4.4, open = false }: { y: number; wide?: number; size?: number; open?: boolean }) {
  return (
    <>
      <Both>
        <ellipse className="pet-blink" cx={60 - wide} cy={y} rx={size} ry={size * 1.2} fill={INK} />
        <ellipse cx={60 - wide - 8.5} cy={y + 9} rx="5" ry="3" fill="#FF5C8D" opacity=".5" />
      </Both>
      {[-1, 1].map((side) => <circle key={side} cx={60 + side * wide - 1.5} cy={y - 2} r={size / 2.6} fill="#fff" />)}
      {open ? (
        <>
          <path d={`M52 ${y + 6.500} H68 C67.500 ${y + 18} 52.500 ${y + 18} 52 ${y + 6.500} Z`} fill="#7A1130" {...ink} strokeWidth="2.400" />
          <path d={`M55.500 ${y + 13} C57.500 ${y + 10.500} 62.500 ${y + 10.500} 64.500 ${y + 13} C62.500 ${y + 15.600} 57.500 ${y + 15.600} 55.500 ${y + 13} Z`} fill="#FF7A8C" />
        </>
      ) : (
        <path d={`M53.500 ${y + 7} Q60 ${y + 14} 66.500 ${y + 7}`} fill="none" {...ink} strokeWidth="2.800" />
      )}
    </>
  );
}

const Buuz = () => (
  <>
    <g className="frame-shimmer" fill="none" stroke="#fff" strokeWidth="3.600" strokeLinecap="round" opacity=".7">
      <path className="frame-bob" d="M43 28 C37 21 49 15 43 5" />
      <path className="frame-bob" style={{ animationDelay: "-1s" }} d="M60 24 C54 17 66 11 60 0" />
      <path className="frame-bob" style={{ animationDelay: "-2s" }} d="M77 28 C71 21 83 15 77 5" />
    </g>
    <g className="pet-idle">
      <path d="M10 98 C2 70 24 53 45 48 C47 39 53 34 60 34 C67 34 73 39 75 48 C96 53 118 70 110 98 C94 113 26 113 10 98 Z" fill="#FFF3E0" />
      <path d="M8.500 90 C30 101 90 101 111.500 90 C111 93 110.600 95.500 110 98 C94 113 26 113 10 98 C9.400 95.500 9 93 8.500 90 Z" fill="#EFD6AE" />
      <path d="M60 41 V57 M51 42 C49 51 45 57 39 63 M69 42 C71 51 75 57 81 63 M44 49 C38 54 32 60 27 68 M76 49 C82 54 88 60 93 68" fill="none" stroke="#DDB985" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="60" cy="38.500" rx="7.500" ry="3.500" fill="#DDB985" />
      <path d="M10 98 C2 70 24 53 45 48 C47 39 53 34 60 34 C67 34 73 39 75 48 C96 53 118 70 110 98 C94 113 26 113 10 98 Z" fill="none" {...ink} />
      <Face y={77} wide={15} open />
    </g>
    {/* A blue khadag over both hands */}
    <path d="M26 100 C42 113 78 113 94 100 L101 124 L92 120 L84 127 L80 112 C67 117 53 117 40 112 L36 127 L28 120 L19 124 Z" fill="#2F8BF0" {...ink} />
    <path d="M31 108 L28.500 116 M89 108 L91.500 116 M46 112.500 C55 115 65 115 74 112.500" fill="none" stroke="#9FD0FF" strokeWidth="2.400" strokeLinecap="round" />
    <Both><circle cx="29" cy="100" r="6.500" fill="#FFF3E0" {...ink} /></Both>
  </>
);

const Letter = () => (
  <g className="frame-bob">
    <Both>
      <g className="frame-flap" style={{ transformBox: "fill-box", transformOrigin: "100% 60%" }}>
        <path d="M26 60 C12 42 0 50 4 62 C-3 66 0 78 8 78 C10 87 22 88 28 80 Z" fill="#fff" {...ink} />
        <path d="M9 63 C14 64 19 67 22 71 M11 77 C16 76 20 76 23 77" fill="none" stroke="#D9CCF0" strokeWidth="2.400" strokeLinecap="round" />
      </g>
      <path d="M46 104 V117 M46 117 H39" fill="none" {...ink} strokeWidth="4" />
    </Both>
    <rect x="19" y="42" width="82" height="64" rx="9" fill="#FFF6FA" {...ink} />
    <path d="M24 100 L34 91 M96 100 L86 91" fill="none" stroke="#F3BFD5" strokeWidth="2.800" strokeLinecap="round" />
    <path d="M21 46 C23 43 25 42 28 42 H92 C95 42 97 43 99 46 L65 72 C62 74.400 58 74.400 55 72 Z" fill="#FFC2D9" {...ink} />
    <path transform="translate(60 61) scale(1.250)" d="M0 10.500C-15 1-12.500-10-5.500-10C-2.500-10-.5-8 0-5.500C.5-8 2.500-10 5.500-10C12.500-10 15 1 0 10.500Z" fill="#FF3D6E" {...ink} strokeWidth="2.400" />
    <path d="M51.500 53.500 C49.500 56 49.500 59 50.500 61.500" fill="none" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" opacity=".85" />
    <Face y={82} wide={16} size={4} />
  </g>
);

const Tulip = () => (
  <>
    <g className="frame-sway" style={{ transformOrigin: "60px 108px" }}>
      <path d="M60 72 C57 86 62 96 60 110" fill="none" stroke={INK} strokeWidth="12" strokeLinecap="round" />
      <path d="M60 72 C57 86 62 96 60 110" fill="none" stroke="#35B565" strokeWidth="6.500" strokeLinecap="round" />
      <path d="M58 108 C36 108 20 92 17 70 C36 74 54 88 58 108 Z" fill="#3CC06E" {...ink} />
      <path d="M62 108 C84 106 98 88 97 64 C80 70 64 86 62 108 Z" fill="#3CC06E" {...ink} />
      <path d="M26 79 C38 85 48 94 54 104 M89 74 C79 81 70 92 65 104" fill="none" stroke="#8BE5A8" strokeWidth="2.400" strokeLinecap="round" />
      <path d="M27 42 C23 22 29 9 35 6 L48 21 L60 2 L72 21 L85 6 C91 9 97 22 93 42 C91 65 77 77 60 77 C43 77 29 65 27 42 Z" fill="#FF5C8D" />
      <path d="M60 2 L48 21 C41 33 39 45 41 52 C50 34 70 34 79 52 C81 45 79 33 72 21 Z" fill="#FF8FB1" />
      <path d="M27 42 C23 22 29 9 35 6 L48 21 L60 2 L72 21 L85 6 C91 9 97 22 93 42 C91 65 77 77 60 77 C43 77 29 65 27 42 Z" fill="none" {...ink} />
      <Face y={51} />
    </g>
    <path d="M37 108 H83 L78 130 H42 Z" fill="#E07A3F" {...ink} />
    <path d="M33 102 H87 V111 H33 Z" fill="#F29A5C" {...ink} />
    <path d="M45 118 H54 M60 118 H68" stroke="#FFD0A6" strokeWidth="2.600" strokeLinecap="round" />
  </>
);

const Medal = () => (
  <>
    <path d="M26 2 H48 L70 48 L52 56 Z" fill="#2F6BD8" {...ink} />
    <path d="M94 2 H72 L50 48 L68 56 Z" fill="#E8394B" {...ink} />
    <path d="M34 4 L58 53 M86 4 L62 53" stroke="#FFE08A" strokeWidth="3.600" />
    <g className="pet-idle">
      {/* Two strong arms */}
      <Both>
        <path d="M28 92 C10 94 4 80 10 66" fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round" />
        <path d="M28 92 C10 94 4 80 10 66" fill="none" stroke="#F2AE1F" strokeWidth="5.500" strokeLinecap="round" />
        <circle cx="10.500" cy="63" r="6.500" fill="#FFC83D" {...ink} />
      </Both>
      <circle cx="60" cy="86" r="37" fill="#FFC83D" {...ink} />
      <circle cx="60" cy="86" r="28.500" fill="#FFDF85" stroke="#D99A12" strokeWidth="2.400" />
      <path d="M36 68 C42 58 50 54 58 53.500" fill="none" stroke="#fff" strokeWidth="3.600" strokeLinecap="round" opacity=".9" />
      <Face y={82} wide={12} open />
    </g>
  </>
);

const Clown = () => (
  <>
    <Both>
      <g className="frame-flap" style={{ transformBox: "fill-box", transformOrigin: "100% 50%" }}>
        <path d="M30 40 C22 30 10 36 13 46 C2 47 1 60 9 63 C2 71 9 82 18 79 C22 88 34 86 34 76 Z" fill="#35B6FF" {...ink} />
        <path d="M18 48 C22 47 25 49 27 52 M14 64 C18 62 23 62 26 64" fill="none" stroke="#BDE9FF" strokeWidth="2.400" strokeLinecap="round" />
      </g>
    </Both>
    <g className="pet-idle">
      <circle cx="60" cy="67" r="37" fill="#FFE3B0" {...ink} />
      <path d="M36 52 C36 40 50 40 50 52 C50 62 36 62 36 52 Z M70 52 C70 40 84 40 84 52 C84 62 70 62 70 52 Z" fill="#fff" />
      <Both>
        <path d="M43 40 V34 M43 66 V71" stroke="#9B5CFF" strokeWidth="4" strokeLinecap="round" />
        <ellipse className="pet-blink" cx="43.500" cy="53" rx="4.600" ry="5.500" fill={INK} />
      </Both>
      {[42, 75].map((x) => <circle key={x} cx={x} cy="51" r="1.800" fill="#fff" />)}
      <path d="M33 74 C38 101 82 101 87 74 C74 82 46 82 33 74 Z" fill="#7A1130" {...ink} />
      <path d="M41 79.500 C52 83 68 83 79 79.500 L77.500 84 C66 87 54 87 42.500 84 Z" fill="#fff" />
      <path d="M48 91 C52 85.500 68 85.500 72 91 C66 95 54 95 48 91 Z" fill="#FF7A8C" />
      <circle cx="60" cy="67" r="8.500" fill="#FF3D4F" {...ink} />
      <circle cx="57" cy="64" r="2.400" fill="#fff" />
    </g>
    <g className="frame-sway" style={{ transformOrigin: "62px 34px" }}>
      <path d="M43 34 L68 -3 L81 31 C70 38 54 39 43 34 Z" fill="#9B5CFF" {...ink} />
      <circle cx="61" cy="25" r="3.600" fill="#FFC83D" /><circle cx="70" cy="13" r="3" fill="#C8FF3D" /><circle cx="73" cy="27" r="3" fill="#FF8FB8" />
      <circle cx="68" cy="-4" r="6" fill="#FFC83D" {...ink} />
    </g>
    <path d="M58 113 L33 101 C29 110 29 117 33 126 Z M62 113 L87 101 C91 110 91 117 87 126 Z" fill="#FF3D8B" {...ink} />
    <circle cx="60" cy="113" r="7" fill="#FFC83D" {...ink} />
    <circle cx="41" cy="113" r="2.400" fill="#fff" /><circle cx="79" cy="113" r="2.400" fill="#fff" />
  </>
);

const Balloon = () => (
  <>
    <g className="frame-sway" style={{ transformOrigin: "60px 126px" }}>
      <path d="M22 62 C30 88 46 104 58 124 M99 58 C92 86 76 104 62 124" fill="none" stroke={INK} strokeWidth="2.400" />
      <path d="M22 18 C36 18 41 30 39 41 C36.500 53 28 60 22 62 C15 60 7 53 4.500 41 C2 30 8 18 22 18 Z" fill="#FFC83D" {...ink} />
      <path d="M99 14 C113 14 118 26 116 37 C113.500 49 105 56 99 58 C92 56 84 49 81.500 37 C79 26 85 14 99 14 Z" fill="#35B6FF" {...ink} />
      <path d="M12 30 C10 34 10 38 11 42 M89 26 C87 30 87 34 88 38" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".85" />
    </g>
    <g className="frame-bob">
      <path d="M60 96 C70 105 50 114 60 127" fill="none" stroke={INK} strokeWidth="2.800" strokeLinecap="round" />
      <path d="M60 4 C88 4 99 26 96 48 C92 73 74 86 60 90 C46 86 28 73 24 48 C21 26 32 4 60 4 Z" fill="#FF4D6A" {...ink} />
      <path d="M52 98 L60 88 L68 98 Z" fill="#D92A4B" {...ink} />
      <path d="M41 18 C33 25 30 34 31 43" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".85" />
      <Face y={46} open />
    </g>
  </>
);

const Khuushuur = () => (
  <>
    <Both>
      <path d="M42 96 V113 C34 113 30 109 29 104 C22 108 23 121 35 124 H54 V96 Z" fill="#9A3B1C" {...ink} />
      <path d="M31 118 H54 V124 H35 C33 123 32 121 31 118 Z" fill="#F4E6C8" {...ink} strokeWidth="2.400" />
    </Both>
    <g className="pet-idle">
      {/* The arms are up, like the wings of an eagle */}
      <Both>
        <path d="M20 74 C6 70 2 56 6 44" fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round" />
        <path d="M20 74 C6 70 2 56 6 44" fill="none" stroke="#E39A2F" strokeWidth="5.500" strokeLinecap="round" />
      </Both>
      <path d="M9 88 C7 54 34 38 60 38 C86 38 113 54 111 88 C109 97 101 99 96 93 C92 102 82 103 78 95 C74 104 64 104 60 97 C56 104 46 104 42 95 C38 103 28 102 24 93 C19 99 11 97 9 88 Z" fill="#F5B14A" />
      <path d="M9 88 C9 85 9 82 9.500 79 C34 92 86 92 110.500 79 C111 82 111 85 111 88 C109 97 101 99 96 93 C92 102 82 103 78 95 C74 104 64 104 60 97 C56 104 46 104 42 95 C38 103 28 102 24 93 C19 99 11 97 9 88 Z" fill="#DE8F2A" />
      <g fill="#C9771C"><circle cx="28" cy="60" r="3.400" /><circle cx="92" cy="58" r="4" /><circle cx="99" cy="70" r="2.400" /><circle cx="21" cy="72" r="2.400" /><circle cx="50" cy="48" r="2.200" /></g>
      <path d="M9 88 C7 54 34 38 60 38 C86 38 113 54 111 88 C109 97 101 99 96 93 C92 102 82 103 78 95 C74 104 64 104 60 97 C56 104 46 104 42 95 C38 103 28 102 24 93 C19 99 11 97 9 88 Z" fill="none" {...ink} />
      <Face y={67} wide={15} open />
      {/* The hat of a wrestler */}
      <path d="M36 36 C38 18 54 14 57 4 H63 C66 14 82 18 84 36 Z" fill="#2F6BD8" {...ink} />
      <path d="M58 6 C56 18 47 24 46 34 M62 6 C64 18 73 24 74 34" fill="none" stroke="#9CC4FF" strokeWidth="2.200" strokeLinecap="round" />
      <circle cx="60" cy="1" r="4.600" fill="#E8394B" {...ink} strokeWidth="2.400" />
      <path d="M27 44 C22 34 24 24 32 20 C35 32 47 35 60 35 C73 35 85 32 88 20 C96 24 98 34 93 44 C82 38 71 37 60 37 C49 37 38 38 27 44 Z" fill="#4A2616" {...ink} />
      <path d="M32 21 C35 32 47 35 60 35 C73 35 85 32 88 21" fill="none" stroke="#FFC83D" strokeWidth="2.800" strokeLinecap="round" />
    </g>
  </>
);

const Cassette = () => (
  <>
    <Both><path d="M42 104 V122 M42 122 H33" fill="none" {...ink} strokeWidth="5" /></Both>
    <g className="frame-sway" style={{ transformOrigin: "60px 108px" }}>
      <path d="M13 58 C13 2 107 2 107 58" fill="none" stroke={INK} strokeWidth="12" strokeLinecap="round" />
      <path d="M13 58 C13 2 107 2 107 58" fill="none" stroke="#C8FF3D" strokeWidth="6" strokeLinecap="round" />
      <rect x="10" y="36" width="100" height="70" rx="10" fill="#4A37B8" {...ink} />
      <path d="M34 106 L39 92 H81 L86 106 Z" fill="#33248A" {...ink} strokeWidth="2.400" />
      <rect x="19" y="44" width="82" height="43" rx="7" fill="#FFF6E9" {...ink} strokeWidth="2.400" />
      <path d="M19 74 H101" stroke="#FF3D8B" strokeWidth="3.400" /><path d="M19 79 H101" stroke="#FFC83D" strokeWidth="3.400" />
      {/* The wheels of the tape are its eyes */}
      {[40, 80].map((x) => (
        <g key={x}>
          <circle cx={x} cy="60" r="11.500" fill={INK} />
          <g transform={`translate(${x} 60)`}><g className="frame-orbit" style={{ animationDuration: "5s" }}>{[0, 60, 120].map((a) => <path key={a} transform={`rotate(${a})`} d="M0 -9 V9" stroke="#fff" strokeWidth="3" />)}</g></g>
          <circle cx={x} cy="60" r="5.500" fill="#fff" />
          <circle cx={x + 1} cy="61" r="3" fill={INK} />
        </g>
      ))}
      <path d="M54 65 Q60 72 66 65" fill="none" {...ink} strokeWidth="2.800" />
      <Both><rect x="2" y="50" width="15" height="31" rx="7" fill="#C8FF3D" {...ink} /></Both>
    </g>
    <g fill="#FFC83D" className="frame-hop"><path d="M108 20a4.500 3.600 0 1 1-2-3V4L116 1V15a4.500 3.600 0 1 1-2-3V6.500L108 8.500Z" {...ink} strokeWidth="2" /></g>
  </>
);

const Pencil = () => (
  <g className="pet-idle">
    {/* A bag on its back */}
    <path d="M27 50 C27 38 36 36 44 36 H76 C84 36 93 38 93 50 V80 C93 88 88 90 82 90 H38 C32 90 27 88 27 80 Z" fill="#2F8BF0" {...ink} />
    <path d="M27 62 H93" stroke={INK} strokeWidth="2.400" />
    <path d="M34 76 C22 74 16 64 17 52" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
    <path d="M34 76 C22 74 16 64 17 52" fill="none" stroke="#FFC83D" strokeWidth="4" strokeLinecap="round" />
    <path d="M86 76 C98 76 104 70 107 62" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
    <path d="M86 76 C98 76 104 70 107 62" fill="none" stroke="#FFC83D" strokeWidth="4" strokeLinecap="round" />
    <path d="M40 12 C40 2 80 2 80 12 V24 H40 Z" fill="#FF8FA8" {...ink} />
    <path d="M40 24 H80 V36 H40 Z" fill="#C9CEDA" {...ink} />
    <path d="M47 27.500 V33 M56 27.500 V33 M64 27.500 V33 M73 27.500 V33" stroke="#8F96A8" strokeWidth="2.600" strokeLinecap="round" />
    <path d="M40 36 H80 V96 L60 126 L40 96 Z" fill="#FFC83D" />
    <path d="M40 36 H49 V97 H40 Z" fill="#FFE08A" /><path d="M71 36 H80 V97 H71 Z" fill="#E9A81E" />
    <path d="M40 96 C44 91 49 91 51 96 C54 91 66 91 69 96 C71 91 76 91 80 96 L60 126 Z" fill="#F6DDB4" />
    <path d="M53 115.500 C57 113.500 63 113.500 67 115.500 L60 126 Z" fill={INK} />
    <path d="M40 96 C44 91 49 91 51 96 C54 91 66 91 69 96 C71 91 76 91 80 96" fill="none" stroke="#C98E3C" strokeWidth="2.400" />
    <path d="M40 36 H80 V96 L60 126 L40 96 Z" fill="none" {...ink} />
    <Face y={58} wide={9.500} size={4} open />
  </g>
);

const Ghost = () => (
  <>
    <ellipse cx="60" cy="127" rx="30" ry="4" fill="#000" opacity=".25" />
    <g className="frame-bob">
      <path d="M27 66 C12 66 5 54 11 44 C19 41 27 49 31 57 Z" fill="#F7F3FF" {...ink} />
      <path d="M22 110 C18 82 17 52 27 32 C36 14 84 14 93 32 C103 52 102 82 98 110 C92 121 85 107 77 113 C71 121 64 110 60 113 C54 121 48 109 42 113 C36 121 27 119 22 110 Z" fill="#F7F3FF" />
      <path d="M78 22 C88 44 88 82 77 113 C85 107 92 121 98 110 C102 82 103 52 93 32 C90 27 85 24 78 22 Z" fill="#D8CAF6" />
      <path d="M22 110 C18 82 17 52 27 32 C36 14 84 14 93 32 C103 52 102 82 98 110 C92 121 85 107 77 113 C71 121 64 110 60 113 C54 121 48 109 42 113 C36 121 27 119 22 110 Z" fill="none" {...ink} />
      <Face y={54} wide={15} size={5.600} open />
      <path d="M24 31 C42 20 78 20 97 31 C88 40 34 40 24 31 Z" fill="#4A2A8C" {...ink} />
      <path d="M39 27 C44 12 52 -1 74 -8 C68 3 76 14 82 27 C68 21 52 21 39 27 Z" fill="#5E37AE" {...ink} />
      <path d="M41 24.500 C54 19 68 19 80.500 24.500 L82 29 C68 23.500 52 23.500 39 29 Z" fill="#FF8A24" {...ink} strokeWidth="2.200" />
      {/* A bucket for sweets */}
      <g className="frame-sway" style={{ transformOrigin: "95px 74px" }}>
        <path d="M81 86 C82 70 108 70 109 86" fill="none" {...ink} strokeWidth="2.800" />
        <path d="M95 84 C100 79 110 81 113 90 C116 99 110 111 102 111 C99 112 97 111 95 110 C93 111 91 112 88 111 C80 111 74 99 77 90 C80 81 90 79 95 84 Z" fill="#FF8A24" {...ink} />
        <path d="M83 94 H90 L86.500 88.500 Z M100 94 H107 L103.500 88.500 Z M83 99 L88 101 L91.500 99 L95 101.500 L98.500 99 L102 101 L107 99 C104 107.500 86 107.500 83 99 Z" fill={INK} />
      </g>
      <circle cx="93" cy="74" r="7" fill="#F7F3FF" {...ink} />
    </g>
  </>
);

const Ger = () => (
  <>
    <g fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".75" className="frame-shimmer">
      <path className="frame-bob" d="M78 6 C70 0 86 -6 78 -14" />
    </g>
    <path d="M73 10 H83 V34 H73 Z" fill="#5B5470" {...ink} /><path d="M70 7 H86 V13 H70 Z" fill="#7B7393" {...ink} strokeWidth="2.400" />
    <g className="pet-idle">
      <path d="M17 58 H103 V110 C80 117 40 117 17 110 Z" fill="#FFFDF4" />
      <path d="M88 58 H103 V110 C98 111.500 93 112.700 88 113.500 Z" fill="#E4DCC8" />
      <path d="M17 58 H103 V110 C80 117 40 117 17 110 Z" fill="none" {...ink} />
      <path d="M9 60 C24 38 42 28 60 26 C78 28 96 38 111 60 C94 66 26 66 9 60 Z" fill="#fff" {...ink} />
      <path d="M52 30 C40 38 30 48 24 60 M68 30 C80 38 90 48 96 60 M60 30 V62" fill="none" stroke="#D9CDB2" strokeWidth="2.600" strokeLinecap="round" />
      <path d="M48 30 C48 23 72 23 72 30 C72 35 48 35 48 30 Z" fill="#E8740C" {...ink} strokeWidth="2.600" />
      <path d="M9 60 C26 66 94 66 111 60 L110 70 C94 76 26 76 10 70 Z" fill="#2F6BD8" {...ink} strokeWidth="2.600" />
      {[21, 37, 53, 69, 85, 100].map((x) => <path key={x} d={`M${x - 4} 71 V66.500 H${x + 3} V70.500 H${x}`} fill="none" stroke="#FFD564" strokeWidth="2" strokeLinecap="square" />)}
      <path d="M46 114.500 V82 H74 V114.500 C65 115.300 55 115.300 46 114.500 Z" fill="#E8740C" {...ink} />
      <path d="M51 87 H69 V110 H51 Z" fill="#FF9A3D" stroke="#A84A05" strokeWidth="2" />
      <path d="M55 94 Q60 99.500 65 94" fill="none" {...ink} strokeWidth="2.600" />
      <circle cx="69.500" cy="103" r="2" fill="#FFE08A" />
      <Both>
        <ellipse className="pet-blink" cx="32" cy="89" rx="4.600" ry="5.500" fill={INK} />
        <ellipse cx="25.500" cy="99" rx="5" ry="3" fill="#FF5C8D" opacity=".5" />
      </Both>
      {[30.500, 86.500].map((x) => <circle key={x} cx={x} cy="87" r="1.700" fill="#fff" />)}
    </g>
  </>
);

const Cake = () => (
  <>
    <ellipse cx="60" cy="121" rx="54" ry="8" fill="#F4F0FF" {...ink} />
    <g className="pet-idle">
      <path d="M16 78 V110 C16 120 104 120 104 110 V78 Z" fill="#FF8FB8" {...ink} />
      <path d="M15 76 C15 66 105 66 105 76 V86 C102 95 94 95 92 87 C89 99 79 99 77 88 C74 94 67 94 65 87 C62 100 51 100 49 88 C46 94 39 94 37 87 C34 98 22 98 20 87 C18 90 15 89 15 86 Z" fill="#FFF6EC" {...ink} />
      <path d="M35 48 V70 C35 77 85 77 85 70 V48 Z" fill="#9A5B34" {...ink} />
      <path d="M34 46 C34 39 86 39 86 46 V53 C83 60 76 60 74 54 C71 62 63 62 61 54 C58 61 50 61 48 54 C45 60 36 60 34 53 Z" fill="#FFF6EC" {...ink} />
      <Face y={101} wide={12} size={3.800} />
      <path d="M55 18 H65 V42 H55 Z" fill="#3DA9FF" {...ink} /><path d="M55 28 L65 22 M55 37 L65 31" stroke="#fff" strokeWidth="3" />
      <g className="frame-shimmer">
        <g className="frame-squish" style={{ transformOrigin: "60px 16px" }}>
          <path d="M60 -6 C70 4 69 16 60 16 C51 16 50 4 60 -6 Z" fill="#FF8A24" {...ink} strokeWidth="2.600" />
          <path d="M60 4 C64.500 8.500 63.500 13.500 60 13.500 C56.500 13.500 55.500 8.500 60 4 Z" fill="#FFE45C" />
        </g>
      </g>
      <circle cx="41" cy="44" r="4.500" fill="#FF3D4F" {...ink} strokeWidth="2.200" /><circle cx="79" cy="44" r="4.500" fill="#FF3D4F" {...ink} strokeWidth="2.200" />
    </g>
  </>
);

const DRAWINGS: Record<Exclude<HolidayId, "newyear">, () => React.JSX.Element> = {
  tsagaansar: Buuz, heart: Letter, women: Tulip, men: Medal, laugh: Clown, children: Balloon, naadam: Khuushuur, youth: Cassette, school: Pencil, halloween: Ghost, pride: Ger, birthday: Cake,
};

/** Only the drawing, for a picture that has more in it. It stands on y = 126, around x = 60. */
export function FriendArt({ id, snowman }: { id: HolidayId; snowman?: SnowmanLook }) {
  if (id === "newyear") return <Snowman look={snowman} />;
  const Drawing = DRAWINGS[id];
  return <Drawing />;
}

/** Every holiday brings somebody along. The one of the New Year is a snowman, with the hat and the scarf that its maker chose. */
export default function Friend({ className = "", art, ...who }: { id: HolidayId; snowman?: SnowmanLook; className?: string; /** The name by which a painter finds it */ art?: string }) {
  return (
    <svg viewBox="-2 -16 124 150" className={`overflow-visible ${className}`} data-art={art} aria-hidden="true">
      <FriendArt {...who} />
    </svg>
  );
}
