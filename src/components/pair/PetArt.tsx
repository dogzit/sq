import type { PetKind } from "@/lib/pair-content";

export const INK = "#1B1230";
export const ink = { stroke: INK, strokeWidth: 2.4, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export const LOOK: Record<PetKind, { fur: string; light: string; dark: string }> = {
  fox: { fur: "#FF8A3D", light: "#FFF3E0", dark: "#B3541A" },
  manul: { fur: "#B8AD9E", light: "#F3ECE2", dark: "#6B6156" },
  marmot: { fur: "#C98E50", light: "#F4D9AE", dark: "#6E4320" },
};

/** The same drawing on both sides of the middle line */
export const Both = ({ children }: { children: React.ReactNode }) => (
  <>
    {children}
    <g transform="translate(120 0) scale(-1 1)">{children}</g>
  </>
);

const BODY = "M42 106 C35 82 46 72 60 72 C74 72 85 82 78 106 C76 114 44 114 42 106Z";
export const SHAPE: Record<PetKind, { back: React.ReactNode; head: string; face: React.ReactNode; body: string }> = {
  fox: {
    back: (
      <>
        <g className="pet-tail">
          <path d="M74 104 C108 110 122 78 102 56 C100 70 88 80 76 86Z" fill={LOOK.fox.fur} {...ink} />
          <path d="M102 56 C100 63 97 68 92 73 C98 74 104 78 109 80 C113 72 110 64 102 56Z" fill={LOOK.fox.light} {...ink} />
        </g>
        <Both>
          <path d="M30 44 C24 24 27 10 32 5 C44 9 54 20 57 30Z" fill={LOOK.fox.fur} {...ink} />
          <path d="M35 34 C32 23 33 17 35 14 C41 17 46 23 48 28Z" fill="#5B2A2A" />
        </Both>
      </>
    ),
    head: "M60 23 C85 23 98 39 96 54 C93 71 75 81 60 81 C45 81 27 71 24 54 C22 39 35 23 60 23Z",
    face: <Both><path d="M24.500 55 C35 50 46 56 51 65 C54 70 57 72 60 73 V81 C45 81 27 71 24.500 55Z" fill={LOOK.fox.light} /></Both>,
    body: BODY,
  },
  manul: {
    back: (
      <>
        <path d="M76 104 C98 112 114 98 104 80" fill="none" stroke={INK} strokeWidth="17" strokeLinecap="round" />
        <path d="M76 104 C98 112 114 98 104 80" fill="none" stroke={LOOK.manul.fur} strokeWidth="12.500" strokeLinecap="round" />
        <path d="M94 106 L91 96 M106 99 L98 92 M110 88 L99 87" stroke={LOOK.manul.dark} strokeWidth="3.600" strokeLinecap="round" />
        <Both>
          <path d="M22 45 C13 30 24 20 40 30Z" fill={LOOK.manul.fur} {...ink} />
          <path d="M24 39 C20 32 25 27 33 31Z" fill={LOOK.manul.dark} />
        </Both>
      </>
    ),
    head: "M60 25 C88 25 103 40 100 53 C106 56 104 62 99 63 C103 67 98 72 93 71 C86 79 73 82 60 82 C47 82 34 79 27 71 C22 72 17 67 21 63 C16 62 14 56 20 53 C17 40 32 25 60 25Z",
    face: (
      <>
        <ellipse cx="60" cy="68" rx="19" ry="12" fill={LOOK.manul.light} />
        <Both>
          <path d="M24 56 L35 57 M27 64 L37 63 M53 30 L54 36" stroke={LOOK.manul.dark} strokeWidth="3" strokeLinecap="round" />
          <path d="M38 47 C42 43 50 43 54 47" fill="none" stroke={LOOK.manul.light} strokeWidth="4" strokeLinecap="round" />
        </Both>
      </>
    ),
    body: "M38 106 C31 80 45 70 60 70 C75 70 89 80 82 106 C80 114 40 114 38 106Z",
  },
  marmot: {
    back: (
      <>
        <path d="M82 104 C100 108 106 98 100 90 C94 88 86 92 80 96Z" fill={LOOK.marmot.dark} {...ink} />
        <Both><circle cx="35" cy="30" r="9" fill={LOOK.marmot.fur} {...ink} /><circle cx="35.500" cy="31" r="4" fill={LOOK.marmot.dark} /></Both>
      </>
    ),
    head: "M60 19 C82 19 93 35 93 52 C93 71 77 81 60 81 C43 81 27 71 27 52 C27 35 38 19 60 19Z",
    face: (
      <>
        <path d="M60 19 C70 19 77 22 82 27 C75 38 66 40 60 40 C54 40 45 38 38 27 C43 22 50 19 60 19Z" fill={LOOK.marmot.dark} opacity=".55" />
        <ellipse cx="60" cy="67" rx="18" ry="12.500" fill={LOOK.marmot.light} />
        <path d="M55 70 H65 V77.500 C65 79 55 79 55 77.500Z M60 70 V78" fill="#fff" {...ink} strokeWidth="1.600" />
      </>
    ),
    body: "M35 106 C27 80 44 70 60 70 C76 70 93 80 85 106 C82 115 38 115 35 106Z",
  },
};

function Face({ kind, asleep }: { kind: PetKind; asleep: boolean }) {
  return (
    <>
      <Both>
        {asleep ? (
          <path d="M41 54 Q47 59 53 54" fill="none" {...ink} strokeWidth="2.800" />
        ) : (
          <g className="pet-blink">
            <ellipse cx="47" cy="53" rx="5" ry="6" fill={INK} />
            {kind === "manul" && <path d="M41 48.500 L53 50.500" {...ink} strokeWidth="3" />}
          </g>
        )}
        <ellipse cx="35" cy="64" rx="5" ry="3" fill="#FF7AA8" opacity=".6" />
      </Both>
      {!asleep && [45.400, 71.400].map((x) => <circle key={x} cx={x} cy="51" r="1.900" fill="#fff" />)}
      <path d="M56 61 H64 L60 65.500Z" fill={INK} {...ink} strokeWidth="1.600" />
      <path d="M52 67 Q56 71 60 66.500 Q64 71 68 67" fill="none" {...ink} strokeWidth="2" />
    </>
  );
}

const Egg = ({ kind }: { kind: PetKind }) => {
  const { fur, light, dark } = LOOK[kind];
  return (
    <g className="pet-egg">
      <path d="M60 14 C84 14 97 48 97 72 C97 98 80 112 60 112 C40 112 23 98 23 72 C23 48 36 14 60 14Z" fill={light} {...ink} />
      <path d="M24.500 62 C36 54 44 70 56 62 C68 54 78 70 95.500 61 C97 68 97 74 96.500 80 C84 88 74 74 62 82 C50 90 38 74 23.500 81 C22.500 74 23 68 24.500 62Z" fill={fur} />
      <circle cx="48" cy="36" r="5" fill={fur} /><circle cx="73" cy="44" r="3.600" fill={dark} /><circle cx="50" cy="98" r="4" fill={dark} /><circle cx="72" cy="97" r="5.500" fill={fur} />
      <path d="M36 44 C39 33 45 26 51 23" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <path d="M60 14 C84 14 97 48 97 72 C97 98 80 112 60 112 C40 112 23 98 23 72 C23 48 36 14 60 14Z" fill="none" {...ink} />
    </g>
  );
};

const Scarf = () => (
  <>
    <path d="M71 84 L82 103 L73 107 L64 89Z" fill="#D41F67" {...ink} />
    <path d="M36 76 C48 87 72 87 84 76 L86 84 C73 96 47 96 34 84Z" fill="#FF3D8B" {...ink} />
    <path d="M44 86 L46 90 M56 89 L56.500 93 M68 88 L67 92" stroke="#FFD3E4" strokeWidth="2.200" strokeLinecap="round" />
  </>
);
const Hat = () => (
  <>
    <path d="M38 27 C40 6 80 6 82 27Z" fill="#2F6BFF" {...ink} />
    <path d="M52 13 C50 18 49 22 49 27 M68 13 C70 18 71 22 71 27" fill="none" stroke="#FFC83D" strokeWidth="2.200" />
    <path d="M56 9 L60 -2 L64 9Z" fill="#FF4D5E" {...ink} />
    <path d="M29 33 C27 22 42 23 46 21 C54 18 66 18 74 21 C78 23 93 22 91 33 C89 40 80 37 76 35 C66 31 54 31 44 35 C40 37 31 40 29 33Z" fill="#7A4A2A" {...ink} />
    <path d="M38 29 L42 27 M56 24.500 L64 24.500 M78 27 L82 29" stroke="#B98352" strokeWidth="2.200" strokeLinecap="round" />
  </>
);
const Crown = () => (
  <>
    <path d="M38 30 L32 7 L47 17 L60 0 L73 17 L88 7 L82 30 C70 25 50 25 38 30Z" fill="#FFC83D" {...ink} />
    <path d="M42 26 C52 22.500 68 22.500 78 26" fill="none" stroke="#FFF0B3" strokeWidth="2.200" strokeLinecap="round" />
    <circle cx="60" cy="14" r="3.600" fill="#FF3D8B" {...ink} strokeWidth="1.600" /><circle cx="32" cy="7" r="3" fill="#3DD9FF" {...ink} strokeWidth="1.600" /><circle cx="88" cy="7" r="3" fill="#3DD9FF" {...ink} strokeWidth="1.600" />
  </>
);

/** The animal of a pair. Stage 0 is an egg, 1 has just hatched, then it gets a scarf, a hat and a crown. */
export default function PetArt({ kind, stage, asleep = false, size, className = "" }: { kind: PetKind; stage: number; asleep?: boolean; size: number; className?: string }) {
  const { fur, light, dark } = LOOK[kind];
  const s = SHAPE[kind];
  const baby = stage === 1;
  return (
    <svg viewBox="0 -8 128 126" width={size} height={size} className={`overflow-visible ${className}`} aria-hidden="true">
      <ellipse cx="60" cy="112" rx="38" ry="5" fill="#000" opacity=".3" />
      {stage === 0 ? (
        <Egg kind={kind} />
      ) : (
        <g transform={baby ? "translate(9 17) scale(.85)" : undefined}>
          <g className={asleep ? "pet-breath" : "pet-idle"}>
            {s.back}
            <path d={s.body} fill={fur} {...ink} />
            <path d="M48 106 C44 90 50 82 60 82 C70 82 76 90 72 106 C70 111 50 111 48 106Z" fill={light} />
            <Both>
              <ellipse cx="50" cy="109" rx="8.500" ry="5" fill={dark} {...ink} />
              {kind === "marmot" && <path d="M41 86 C46 84 53 88 54 94 C50 98 43 95 40 91Z" fill={dark} {...ink} />}
            </Both>
            <path d={s.head} fill={fur} />
            {s.face}
            <path d={s.head} fill="none" {...ink} />
            <Face kind={kind} asleep={asleep} />
            {stage >= 2 && <Scarf />}
            {stage === 3 && <Hat />}
            {stage >= 4 && <Crown />}
            {baby && <path d="M41 31 L46 24 L53 30 L60 22 L67 30 L74 24 L79 31 C78 12 70 7 60 7 C50 7 42 12 41 31Z" fill="#FFF9EC" {...ink} />}
          </g>
          {baby && <path d="M27 88 L36 80 L44 89 L52 80 L60 89 L68 80 L76 89 L84 80 L93 88 C93 110 78 116 60 116 C42 116 27 110 27 88Z" fill="#FFF9EC" {...ink} />}
        </g>
      )}
      {asleep && stage > 0 && (
        <g fill="#fff" className="font-display" fontWeight="800">
          <text x="98" y="38" fontSize="17" className="pet-zzz">z</text>
          <text x="109" y="22" fontSize="12" className="pet-zzz" style={{ animationDelay: "-1.200s" }}>z</text>
        </g>
      )}
    </svg>
  );
}
