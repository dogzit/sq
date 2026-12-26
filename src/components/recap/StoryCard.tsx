"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Download, Share2 } from "lucide-react";
import { toast } from "sonner";
import Boss from "@/components/boss/Boss";
import { Skyline } from "@/components/boss/CityScene";
import PillarIcon from "@/components/PillarIcon";
import type { BossId } from "@/lib/bosses";
import { saveFile, sendFile } from "@/lib/canvas";
import { buzz } from "@/lib/haptics";
import { PILLARS } from "@/lib/pillars";
import { LOOKS, LOOK_KEYS, type Look } from "@/lib/story";
import { useDrawing } from "@/lib/use-drawing";

/** The drawings a card is made of. Nobody sees them here: the card takes a picture of them. */
function Art({ ref, look, boss }: { ref: React.Ref<HTMLDivElement>; look: Look; boss?: { id: BossId; beaten: boolean } }) {
  return (
    <div ref={ref} aria-hidden="true" className="pointer-events-none fixed left-[-200vw] top-0 h-px w-px overflow-hidden">
      <div data-art="city"><Skyline colors={LOOKS[look].city} peaks={false} /></div>
      {/* Another boss is another drawing: the same one would still be moving into its new pose */}
      {boss && <div data-art="boss" key={`${boss.id} ${boss.beaten}`}><Boss id={boss.id} mood={boss.beaten ? "defeated" : "idle"} health={boss.beaten ? 0 : 0.6} still /></div>}
      {PILLARS.map((p) => (
        <span key={p} data-art={p}><PillarIcon pillar={p} size={24} strokeWidth={2.3} color="#14101F" /></span>
      ))}
    </div>
  );
}

/**
 * A picture for a story, with its three looks and the button that sends it. `draw` paints it, and `id`
 * changes when it has to be painted again. `back` and `next` bring another card, also with a finger.
 * Where there is room, the buttons stand beside the card, with `words` over them and `children` below.
 */
export default function StoryCard({ id, draw, label, fileName, boss, turn, words, action, children }: {
  id: string;
  draw: (art: HTMLElement, look: Look) => Promise<HTMLCanvasElement>;
  label: string;
  fileName: string;
  boss?: { id: BossId; beaten: boolean };
  turn?: { back?: () => void; next?: () => void };
  words?: React.ReactNode;
  /** Takes the place of the send button, for a card that is only an example */
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const art = useRef<HTMLDivElement>(null);
  const [look, setLook] = useState<Look>("night");
  const { drawing: ready, failed } = useDrawing(`${id} ${look}`, () => draw(art.current!, look), fileName);
  const canSend = !!ready && !!navigator.canShare?.({ files: [ready.file] });

  async function send() {
    if (!ready) return;
    buzz();
    if ((await sendFile(ready.file)) === "saved") toast.success("Зураг татагдлаа. Story-доо оруулаарай");
  }

  const arrow = "press flex h-14 w-11 flex-shrink-0 items-center justify-center disabled:opacity-20";
  return (
    <div className="@container">
      <Art ref={art} look={look} boss={boss} />
      <div className="@xl:flex @xl:items-center @xl:justify-center @xl:gap-8 @2xl:gap-12">
        <div className="flex items-center justify-center">
          {turn && <button onClick={turn.back} disabled={!turn.back} aria-label="Өмнөх карт" className={arrow}><ChevronLeft size={28} aria-hidden="true" /></button>}
          <motion.div
            key={id}
            drag={turn?.back || turn?.next ? "x" : false}
            dragSnapToOrigin
            dragElastic={0.35}
            dragConstraints={{ left: 0, right: 0 }}
            onDragEnd={(_, { offset, velocity }) => {
              if (Math.abs(offset.x) > 70 || Math.abs(velocity.x) > 500) (offset.x < 0 ? turn?.next : turn?.back)?.();
            }}
            initial={{ opacity: 0, scale: 0.94, rotate: -1.5 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
            className="relative mx-auto aspect-[9/16] h-[min(32rem,53dvh)] touch-pan-y @xl:h-[min(38rem,calc(100dvh-14rem))] overflow-hidden rounded-[1.5rem] shadow-[0_24px_60px_-20px_rgba(0,0,0,.7)] ring-1 ring-border"
          >
            {ready ? (
              // A long press on the phone can save it too
              // eslint-disable-next-line @next/next/no-img-element
              <img src={ready.url} alt={label} draggable={false} className="h-full w-full object-cover" style={{ WebkitTouchCallout: "default" }} />
            ) : failed ? (
              <p className="flex h-full items-center justify-center bg-secondary p-6 text-center text-[15px] font-semibold">Карт зурж чадсангүй. Сүлжээгээ шалгаад өнгөө солиод үзээрэй.</p>
            ) : (
              <div className="skeleton-shimmer h-full w-full" role="status" aria-label="Карт зурж байна" />
            )}
          </motion.div>
          {turn && <button onClick={turn.next} disabled={!turn.next} aria-label="Дараагийн карт" className={arrow}><ChevronRight size={28} aria-hidden="true" /></button>}
        </div>

        <div className="relative @xl:w-64 @xl:flex-shrink-0">
          {words}
          <div className="mt-2 flex justify-center gap-2 @xl:-ml-1.5 @xl:justify-start" role="radiogroup" aria-label="Картын өнгө">
            {LOOK_KEYS.map((l) => (
              <button key={l} role="radio" aria-checked={look === l} aria-label={LOOKS[l].name} onClick={() => setLook(l)} className="press flex h-12 w-12 items-center justify-center">
                <span
                  className={`h-9 w-9 rounded-full ring-offset-[3px] ring-offset-background ${look === l ? "ring-[3px] ring-foreground" : "ring-1 ring-border"}`}
                  style={{ background: `linear-gradient(180deg, ${LOOKS[l].sky.join(", ")})` }}
                />
              </button>
            ))}
          </div>

          <div className="mx-auto mt-2 flex max-w-sm gap-3">
            {action ?? (
              <>
                <button onClick={send} disabled={!ready} className="btn-game inline-flex flex-1 items-center justify-center gap-2 !py-4 text-base">
                  {canSend || !ready ? <><Share2 size={20} aria-hidden="true" /> Story-д тавих</> : <><Download size={20} aria-hidden="true" /> Зураг татах</>}
                </button>
                {canSend && (
                  <button onClick={() => saveFile(ready.file)} aria-label="Зураг татах" className="btn-game-outline flex w-14 items-center justify-center !px-0">
                    <Download size={21} aria-hidden="true" />
                  </button>
                )}
              </>
            )}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
