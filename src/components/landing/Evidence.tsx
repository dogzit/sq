import type { Change } from "@/lib/impact";

/** So many of so many: every person is one window, and the ones that count are lit. */
function Windows({ lit, of, size = 18 }: { lit: number; of: number; size?: number }) {
  return (
    <span className="flex flex-wrap gap-1.5" aria-hidden="true">
      {Array.from({ length: of }, (_, i) => (
        <span key={i} className="rounded-[4px]" style={{ width: size * 0.78, height: size, background: i < lit ? "#FFD37A" : "#2A263C", boxShadow: i < lit ? "0 0 12px #FFB84D66" : undefined }} />
      ))}
    </span>
  );
}

/** Above this many people the windows would be too small, so a bar shows the share. */
const MOST_WINDOWS = 60;

export function Stayed({ label, when, people, stayed, value, wait }: { label: string; when: string; people: number; stayed: number | null; value: string; wait: string }) {
  return (
    <li className="border-b border-[#2A263C] py-5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[17px] font-bold">{label}</span>
        {stayed !== null && <span className="flex-shrink-0 font-display text-xl font-black leading-none text-[#FFD37A] tnum">{value}</span>}
      </div>
      <p className="mt-0.5 text-sm text-[#A09AB8] tnum">{when}</p>
      <div className="mt-3.5">
        {stayed === null ? (
          <p className="text-sm leading-snug text-[#C9C4DC] tnum">{wait}</p>
        ) : people <= MOST_WINDOWS ? (
          <Windows lit={stayed} of={people} size={24} />
        ) : (
          <span className="block h-5 overflow-hidden rounded-[4px] bg-[#2A263C]" aria-hidden="true">
            <span className="block h-full rounded-r-[4px] bg-[#FFD37A]" style={{ width: `${(stayed / people) * 100}%` }} />
          </span>
        )}
      </div>
    </li>
  );
}

/** The first answer and the newest one on the scale of the question. Until enough people answered twice it shows how many still miss. */
export function BeforeAfter({ label, change, min, max, least, words }: { label: string; change: Change; min: number; max: number; least: number; words: { first: string; now: string; people: (n: number) => string; so: (n: number) => string } }) {
  const at = (v: number) => ((v - min) / (max - min)) * 100;
  const { first, last, people } = change;
  if (first === null || last === null) {
    return (
      <li className="flex items-center justify-between gap-5 border-b border-[#2A263C] py-5">
        <span className="text-[17px] font-bold leading-snug">{label}</span>
        <span className="flex flex-shrink-0 flex-col items-end gap-1.5">
          <Windows lit={people} of={least} />
          <span className="text-[13px] text-[#A09AB8] tnum">{words.so(people)}</span>
        </span>
      </li>
    );
  }
  const [from, to] = [Math.min(at(first), at(last)), Math.max(at(first), at(last))];
  return (
    <li className="border-b border-[#2A263C] py-5">
      <span className="block text-[17px] font-bold leading-snug">{label}</span>
      <div className="mt-2.5 flex items-baseline gap-2.5 font-display tnum">
        <span className="text-xl font-bold text-[#A09AB8]"><span className="sr-only">{words.first} </span>{first.toFixed(1)}</span>
        <span className="text-[#A09AB8]" aria-hidden="true">→</span>
        <span className="text-[2.1rem] font-black leading-none text-[#C8FF3D]"><span className="sr-only">{words.now} </span>{last.toFixed(1)}</span>
        <span className="ml-auto font-sans text-[13px] font-medium text-[#A09AB8]">{words.people(people)}</span>
      </div>
      <div className="relative mx-2 mt-4 h-4" aria-hidden="true">
        <span className="absolute inset-x-[-8px] top-1/2 h-px bg-[#2A263C]" />
        <span className="absolute top-1/2 h-1 -translate-y-1/2 bg-[#86AE12]" style={{ left: `${from}%`, width: `${to - from}%` }} />
        <span className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#A09AB8] bg-[#0B0A12]" style={{ left: `${at(first)}%` }} />
        <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#C8FF3D] ring-2 ring-[#0B0A12]" style={{ left: `${at(last)}%` }} />
      </div>
      <div className="mt-1 flex justify-between text-[12px] text-[#A09AB8] tnum" aria-hidden="true">
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </li>
  );
}
