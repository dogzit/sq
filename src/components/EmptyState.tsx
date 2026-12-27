import PillarIcon from "@/components/PillarIcon";
import type { Pillar } from "@/lib/pillars";

const CARDS: { pillar: Pillar; tilt: string }[] = [
  { pillar: "KIND", tilt: "-rotate-12 translate-x-4 translate-y-2" },
  { pillar: "MOVE", tilt: "z-10 -translate-y-1" },
  { pillar: "CREATE", tilt: "rotate-12 -translate-x-4 translate-y-2" },
];

/** What stands on a page that has nothing to show yet: cards that wait for photos (or another picture), what will be here, and the first step. */
export default function EmptyState({ title, text, art, bare, children }: { title: string; text: string; art?: React.ReactNode; /** Inside a card already */ bare?: boolean; children?: React.ReactNode }) {
  return (
    // The width of the column decides, not that of the screen: on a wide screen it may stand in a narrow one
    <div className="@container">
      <div className={`py-8 text-center ${bare ? "" : "lg:rounded-[2rem] lg:border lg:border-border lg:bg-card lg:px-8 lg:py-12"} @2xl:flex @2xl:items-center @2xl:gap-8 @2xl:px-10 @2xl:py-16 @2xl:text-left`}>
        <div className="flex flex-shrink-0 justify-center" aria-hidden="true">
          {art ?? CARDS.map(({ pillar, tilt }) => (
            <span key={pillar} data-pillar={pillar} className={`pillar-solid relative flex h-32 w-24 items-center justify-center rounded-2xl ring-4 ring-background lg:ring-card @2xl:h-40 @2xl:w-[7.5rem] @2xl:rounded-3xl ${tilt}`}>
              <PillarIcon pillar={pillar} strokeWidth={1.8} className="size-11 @2xl:size-14" />
            </span>
          ))}
        </div>
        <div className="mt-7 @2xl:mt-0 @2xl:flex-1">
          <h2 className="font-display text-2xl font-extrabold leading-tight [text-wrap:balance] @2xl:text-[1.75rem]">{title}</h2>
          <p className="mx-auto mt-2 max-w-sm leading-snug text-muted-foreground @2xl:mx-0">{text}</p>
          {children && <div className="mt-5 flex flex-wrap justify-center gap-3 @2xl:justify-start">{children}</div>}
        </div>
      </div>
    </div>
  );
}
