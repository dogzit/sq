"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Play } from "lucide-react";
import MediaThumb from "@/components/MediaThumb";
import { splitLeadingEmoji } from "@/components/QuestCard";
import Sheet from "@/components/Sheet";
import { fitWidth } from "@/lib/media-url";
import type { MonthView } from "@/lib/swr";
import { useWide } from "@/lib/use-wide";

export type WallPhoto = MonthView["photos"][number];
export const photoTitle = (p: { title: string }) => splitLeadingEmoji(p.title).rest || p.title;

const TILT = [-3.2, 2.4, -1.6, 3.4, -2.4, 1.8, 2.9];

/** Two, three, two, three: photos on wires, the way they hang in a kitchen. A wide screen has room for four and five. */
function rowsOf(photos: WallPhoto[], wide: boolean): WallPhoto[][] {
  const rows: WallPhoto[][] = [];
  for (let i = 0; i < photos.length; ) {
    const left = photos.length - i;
    if (wide) {
      // Five go on one wire, and nobody hangs alone at the end
      const wish = rows.length % 2 ? 5 : 4;
      const take = left === 5 ? 5 : left - wish === 1 ? wish - 1 : wish;
      rows.push(photos.slice(i, i + take));
      i += take;
      continue;
    }
    // A single photo at the end would look forgotten
    const take = photos.length < 3 || left === 4 ? 2 : rows.length % 2 ? 3 : 2;
    rows.push(photos.slice(i, i + take));
    i += take;
  }
  return rows;
}

export default function PhotoWall({ photos, names }: { photos: WallPhoto[]; names: boolean }) {
  const [open, setOpen] = useState<WallPhoto | null>(null);
  const [shown, setShown] = useState<WallPhoto | null>(null);
  const wide = useWide();
  let n = 0;
  return (
    <>
      <div className="-mx-4 space-y-1 overflow-hidden pb-3 lg:-mx-8 lg:space-y-3">
        {rowsOf(photos, wide).map((row, r) => (
          <div key={row[0].id} className="relative px-4 pt-5 lg:px-8">
            <svg viewBox="0 0 400 40" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-10 w-full" aria-hidden="true">
              <path d={r % 2 ? "M-4 8 Q170 46 404 4" : "M-4 3 Q230 48 404 10"} fill="none" stroke="var(--muted-foreground)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            </svg>
            <ul className="flex items-start justify-evenly gap-2">
              {row.map((p) => {
                const i = n++;
                return (
                  <li key={p.id} className={wide ? "w-[18.5%] min-w-32 max-w-44" : row.length === 3 ? "w-[31%]" : "w-[43%]"}>
                    <motion.button
                      onClick={() => {
                        setShown(p);
                        setOpen(p);
                      }}
                      initial={{ rotate: TILT[i % 7] * 5, y: -34, opacity: 0 }}
                      whileInView={{ rotate: TILT[i % 7], y: 0, opacity: 1 }}
                      whileTap={{ rotate: -TILT[i % 7] * 1.6 }}
                      viewport={{ once: true, margin: "60px" }}
                      transition={{ type: "spring", stiffness: 120, damping: 7, delay: (i % 5) * 0.06 }}
                      style={{ originX: 0.5, originY: 0 }}
                      className="relative block w-full rounded-[5px] bg-[#FBF8EF] p-1.5 text-left text-[#221C33] shadow-[0_10px_22px_-8px_rgba(0,0,0,.55)]"
                    >
                      <span className="absolute -top-3 left-1/2 h-7 w-2.5 -translate-x-1/2 rounded-[3px] border-[1.5px] border-[#4A2B1B] bg-[#D9A441]" aria-hidden="true" />
                      <span className="relative block aspect-square overflow-hidden rounded-[3px] bg-[#E3DDCB]">
                        <MediaThumb url={p.mediaUrl} type={p.mediaType} alt="" />
                        {p.mediaType === "VIDEO" && <Play size={24} fill="#fff" className="absolute inset-0 m-auto text-white drop-shadow" aria-hidden="true" />}
                      </span>
                      <span className="block truncate px-0.5 pt-1.5 text-[12px] font-bold leading-tight">{photoTitle(p)}</span>
                      {names && <span className="block truncate px-0.5 pb-0.5 text-[11px] font-medium leading-tight text-[#5C5470]">{p.mine ? "Чи" : p.by}</span>}
                    </motion.button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      {/* The last photo stays in the sheet while it slides away */}
      <Sheet open={!!open} onClose={() => setOpen(null)} title={shown ? photoTitle(shown) : ""}>
        {shown && (
          <>
            {shown.mediaType === "VIDEO" ? (
              <video src={shown.mediaUrl} controls playsInline className="max-h-[60dvh] w-full rounded-2xl bg-black" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={fitWidth(shown.mediaUrl)} alt={photoTitle(shown)} className="mx-auto max-h-[60dvh] rounded-2xl" />
            )}
            <p className="mt-3 text-center text-[15px] text-muted-foreground">
              {shown.mine ? "Чиний зураг" : shown.by}, {Number(shown.at.slice(5, 7))} сарын {Number(shown.at.slice(8, 10))}
            </p>
          </>
        )}
      </Sheet>
    </>
  );
}
