import type { ReactNode } from "react";

/** Drawings of the things that are used up. The box is 64 by 64. The key is the kind of item and how rare it is. */
const INK = "#1B1230";
const line = { stroke: INK, strokeWidth: 2, strokeLinejoin: "round", strokeLinecap: "round" } as const;

const Steam = () => (
  <path d="M24 15 C20 11 28 9 24 4 M34 13 C30 9 38 7 34 2 M44 15 C40 11 48 9 44 4" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".7" />
);

const Pips = ({ at, fill }: { at: [number, number][]; fill: string }) => (
  <g fill={fill}>{at.map(([x, y]) => <ellipse key={`${x} ${y}`} cx={x} cy={y} rx="2.7" ry="2.4" />)}</g>
);

const dice = (top: string, left: string, right: string, pip: string, extra?: ReactNode) => (
  <>
    <ellipse cx="32" cy="58" rx="19" ry="3" fill="#000" opacity=".3" />
    <path d="M32 7 L54 18 L32 30 L10 18Z" fill={top} {...line} />
    <path d="M10 18 L32 30 L32 56 L12 43Z" fill={left} {...line} />
    <path d="M54 18 L32 30 L32 56 L52 43Z" fill={right} {...line} />
    <Pips fill={pip} at={[[32, 18.5], [21, 18], [43, 18.6], [16.5, 27], [27, 45], [21.6, 36], [38, 35.5], [47, 30], [38, 47], [47, 41]]} />
    {extra}
  </>
);

const ART: Record<string, ReactNode> = {
  // Milk tea in a silver bowl
  "XP_BOOST:COMMON": (
    <>
      <Steam />
      <ellipse cx="32" cy="58" rx="16" ry="3" fill="#000" opacity=".3" />
      <path d="M22 50 L42 50 L45 57 L19 57Z" fill="#B9C4D8" {...line} />
      <path d="M8 24 C8 42 18 52 32 52 C46 52 56 42 56 24Z" fill="#E8EEF8" {...line} />
      <path d="M12.6 36 C16 46 23 50 32 50 C41 50 48 46 51.4 36 C40 41 24 41 12.6 36Z" fill="#3D7BE0" />
      <path d="M17 41 L21 37.6 L25 42 L29 38.6 L33 43 L37 38.6 L41 42 L45 37.6 L48 40.6" fill="none" stroke="#FFD25C" strokeWidth="2" strokeLinejoin="round" />
      <ellipse cx="32" cy="24" rx="24" ry="7.6" fill="#F4F8FF" {...line} />
      <ellipse cx="32" cy="24.6" rx="19.6" ry="5.2" fill="#E2B98B" />
      <path d="M20 24 C26 21.6 34 22 38 24.4" fill="none" stroke="#FBE5CB" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  // A steamed dumpling
  "XP_BOOST:RARE": (
    <>
      <Steam />
      <ellipse cx="32" cy="57" rx="26" ry="4" fill="#000" opacity=".3" />
      <path d="M5 46 C5 28 17 18 32 18 C47 18 59 28 59 46 C59 55 48 57 32 57 C16 57 5 55 5 46Z" fill="#FFF3DF" {...line} />
      <path d="M8 49 C16 54 48 54 56 49 C54 55 45 55.6 32 55.6 C19 55.6 10 55 8 49Z" fill="#E8C9A0" />
      <path d="M29 24 C20 27 13 34 11 43 M27 26 C22 33 20 40 21 49 M37 26 C42 33 44 40 43 49 M35 24 C44 27 51 34 53 43 M32 27 L32 50" fill="none" stroke="#D8AE7C" strokeWidth="2" strokeLinecap="round" />
      <path d="M23 21 C22 14 28 12 32 15 C36 12 42 14 41 21 C39 27 25 27 23 21Z" fill="#FFF9EE" {...line} />
      <ellipse cx="32" cy="20.4" rx="4.6" ry="3" fill="#A8552B" />
    </>
  ),
  // Meat and hot stones in a milk can
  "XP_BOOST:EPIC": (
    <>
      <Steam />
      <ellipse cx="32" cy="59" rx="20" ry="3" fill="#000" opacity=".3" />
      <path d="M12 28 L52 28 L49 57 L15 57Z" fill="#8C97AE" {...line} />
      <path d="M12 28 L22 28 L23 57 L15 57Z" fill="#C6D0E2" />
      <path d="M13.4 40 L50.6 40" stroke="#5F6A84" strokeWidth="2.4" />
      <path d="M12 33 C4 32 4 45 13.4 44 M52 33 C60 32 60 45 50.6 44" fill="none" {...line} strokeWidth="3" />
      <circle cx="20" cy="25" r="7" fill="#4B4458" {...line} />
      <circle cx="45" cy="25" r="6.4" fill="#5C536C" {...line} />
      <path d="M26 28 C22 18 30 13 37 17 C43 20 41 28 38 29Z" fill="#B4532A" {...line} />
      <path d="M36 17 L43 9 C42 5 47 4 48 7 C52 7 51 12 47.6 11.6 L40 19.6Z" fill="#FFF3DF" {...line} />
      <path d="M29 22 C30 18.6 33 18 35 19" fill="none" stroke="#F0A070" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M8 29 L56 29" {...line} strokeWidth="3" />
      <path d="M30 57 C25 51 31 50 30 45 C36 48 38 53 34 57Z" fill="#FF9A2B" />
    </>
  ),
  // A high five
  "BUFF:COMMON": (
    <>
      <path d="M6 16 L12 20 M4 30 L10 30 M58 16 L52 20 M60 30 L54 30 M32 1 L32 5" stroke="#FFD25C" strokeWidth="3" strokeLinecap="round" />
      <path d="M18 34 L18 15 C18 10 24 10 24 15 L24 11 C24 6 31 6 31 11 L31 10 C31 5 38 5 38 10 L38 14 C38 9.4 44 9.4 44 14 L44 33 C46 29 50 27 53 30 C54 31 53.4 33 52 35 L45 48 C43 52 41 53 41 57 L22 57 C22 52 18 48 18 40Z" fill="#FFC59A" {...line} />
      <path d="M24 15 L24 29 M31 11 L31 28 M38 14 L38 29" fill="none" {...line} />
      <path d="M24 41 C29 37 36 38 39 43" fill="none" stroke="#D98A5C" strokeWidth="2" strokeLinecap="round" />
      <path d="M20 57 L43 57 L43 63 L20 63Z" fill="#7C5CFF" {...line} />
    </>
  ),
  // A pair of wings
  "BUFF:RARE": (
    <>
      {[1, -1].map((side) => (
        <g key={side} transform={`translate(32 0) scale(${side} 1)`}>
          <path d="M2 50 C14 54 22 48 24 42 C14 43 8 41 3 36Z" fill="#8FB8FF" {...line} />
          <path d="M3 42 C17 44 26 37 28 29 C17 32 9 31 3 27Z" fill="#BFD8FF" {...line} />
          <path d="M3 33 C18 33 28 24 30 11 C20 18 9 20 4 15 C2 20 2 28 3 33Z" fill="#fff" {...line} />
        </g>
      ))}
      <path d="M32 13 L35.6 21.4 L44.6 22.2 L37.8 28 L40 37 L32 32.2 L24 37 L26.2 28 L19.4 22.2 L28.4 21.4Z" fill="#FFD25C" {...line} />
    </>
  ),
  // A rocket
  "BUFF:EPIC": (
    <g transform="rotate(38 32 32)">
      <path d="M26 50 C24 57 29 58 32 65 C35 58 40 57 38 50Z" fill="#FF9A2B" stroke="#D9381E" strokeWidth="2" strokeLinejoin="round" />
      <path d="M22 34 L12 45 L14 53 L24 47Z M42 34 L52 45 L50 53 L40 47Z" fill="#FF3D8B" {...line} />
      <path d="M32 0 C42 9 45 21 43 34 L40 50 L24 50 L21 34 C19 21 22 9 32 0Z" fill="#F4F6FF" {...line} />
      <path d="M32 0 C37 5 40.4 10 42 16 L22 16 C23.6 10 27 5 32 0Z" fill="#FF3D8B" {...line} />
      <path d="M36 17 L42.6 17 C43.8 23 43.8 29 43 34 L40 50 L35 50Z" fill="#B9C4E8" />
      <circle cx="32" cy="27" r="6" fill="#3DD9FF" {...line} />
      <path d="M28.6 26 C29.4 23.6 31 23 32.6 23" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  ),
  // A snowball in flight
  "DEBUFF:COMMON": (
    <>
      <path d="M2 20 L16 25 M1 33 L12 34 M6 47 L16 43" stroke="#8FE6FF" strokeWidth="3" strokeLinecap="round" opacity=".8" />
      <circle cx="37" cy="33" r="21" fill="#EAF7FF" {...line} />
      <path d="M17.6 40 C24 52 44 56 56 41 C54 50 46 53.4 37 53.4 C28 53.4 20 48 17.6 40Z" fill="#A9D8F2" />
      <path d="M27 22 C30 18 35 17 39 18" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <circle cx="46" cy="28" r="2.4" fill="#BFE4F7" /><circle cx="33" cy="36" r="2" fill="#BFE4F7" /><circle cx="43" cy="42" r="2.8" fill="#8CC6E6" />
      <circle cx="56" cy="8" r="3" fill="#EAF7FF" /><circle cx="61" cy="17" r="1.8" fill="#EAF7FF" />
    </>
  ),
  // A banana peel
  "DEBUFF:RARE": (
    <>
      <ellipse cx="32" cy="56" rx="25" ry="4" fill="#000" opacity=".3" />
      <path d="M29 22 C16 24 6 36 3 52 C12 52 17 48 20 41 C22 48 25 53 32 57 C39 53 42 48 44 41 C47 48 52 52 61 52 C58 36 48 24 35 22Z" fill="#FFD83D" {...line} />
      <path d="M29 24 C20 30 17 37 14 47 M35 24 C44 30 47 37 50 47 M32 24 L32 52" fill="none" stroke="#D99A12" strokeWidth="2" strokeLinecap="round" />
      <path d="M28 24 C27 16 27 11 26 6 L33 4 C34 11 36 17 36 24 C34 27 30 27 28 24Z" fill="#FFE98A" {...line} />
      <path d="M26 6 L33 4 L32.4 0.8 L26 2.4Z" fill="#6B4A12" {...line} strokeWidth="1.6" />
      <path d="M50 14 L54 8 M55 19 L62 16" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  // A grumpy cloud
  "DEBUFF:EPIC": (
    <>
      <path d="M17 48 L14 56 M29 50 L26 60 M50 48 L47 56" stroke="#5BC8FF" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M41 40 L33 52 L39 52 L36 63 L47 49 L41 49 L45 40Z" fill="#FFD83D" {...line} />
      <path d="M14 45 C2 45 2 29 13 29 C12 14 31 10 36 20 C45 12 58 21 53 31 C64 32 62 45 52 45Z" fill="#6D7796" {...line} />
      <path d="M14 43.4 C8 43.4 5.6 39 6.6 35 C16 41 46 42 59 36 C59 41 56 43.4 52 43.4Z" fill="#4B5474" />
      <path d="M20 27 L28 30 M42 27 L34 30" {...line} strokeWidth="2.6" />
      <circle cx="25" cy="33" r="2.4" fill="#fff" /><circle cx="37" cy="33" r="2.4" fill="#fff" />
      <path d="M27 40 C29 37.4 33 37.4 35 40" fill="none" {...line} />
    </>
  ),
  "QUEST_REROLL:COMMON": dice("#fff", "#DCD6F5", "#B6ABE3", INK),
  "QUEST_REROLL:RARE": dice(
    "#FFF0A8", "#FFC83D", "#D98E12", "#6B3A00",
    <path d="M56 1 L57.8 6.2 L63 8 L57.8 9.8 L56 15 L54.2 9.8 L49 8 L54.2 6.2Z M7 46 L8.2 49.8 L12 51 L8.2 52.2 L7 56 L5.8 52.2 L2 51 L5.8 49.8Z" fill="#fff" />,
  ),
};

/** The drawing of an item, or its emoji when nobody has drawn it. */
export default function ItemArt({ item, size = 64 }: { item: { itemType: string; rarity: string; iconEmoji: string }; size?: number }) {
  const art = ART[`${item.itemType}:${item.rarity}`];
  if (!art) return <span aria-hidden="true" className="flex flex-shrink-0 items-center justify-center leading-none" style={{ width: size, height: size, fontSize: size * 0.62 }}>{item.iconEmoji}</span>;
  return <svg viewBox="0 0 64 64" width={size} height={size} className="flex-shrink-0 overflow-visible" aria-hidden="true">{art}</svg>;
}
