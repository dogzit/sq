"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import UserAvatar from "@/components/UserAvatar";
import { buzz } from "@/lib/haptics";
import type { PairView } from "@/lib/swr";
import { sendPair } from "./send";
import { findMe } from "./where";

/** How far apart the two are. A rough number, only when both want it, gone after two hours. */
export default function PairDistance({ pair, refresh }: { pair: PairView; refresh: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(false);
  const { me, partner, spot, side } = pair;
  const [left, right] = side === "asker" ? [me, partner] : [partner, me];
  const near = spot.km !== null && spot.km <= 1;

  async function share() {
    setBusy(true);
    try {
      const [latitude, longitude] = await findMe();
      if (await sendPair("/spot", "POST", { latitude, longitude })) {
        buzz(20);
        await refresh();
      }
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy(false);
  }

  async function stop() {
    setBusy(true);
    await sendPair("/spot", "DELETE");
    await refresh();
    setBusy(false);
  }

  return (
    <section>
      <h2 className="font-display text-xl font-bold">Бид хэр хол байна?</h2>
      <div className={`mt-4 flex items-center ${near ? "justify-center gap-3" : "justify-between"}`}>
        <motion.span layout><UserAvatar user={left} size={54} linkToProfile={false} /></motion.span>
        <span className={`relative text-center ${near ? "" : "mx-2 flex-1"}`}>
          {!near && (
            <svg viewBox="0 0 200 46" className="absolute inset-x-0 -top-3 h-12 w-full overflow-visible" preserveAspectRatio="none" aria-hidden="true">
              <path d="M4 34 Q100 -14 196 34" fill="none" stroke="var(--neon-pink)" strokeWidth="3" strokeDasharray="1 9" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
          )}
          <span className={`relative font-display font-extrabold leading-tight tnum ${spot.km === null ? "bg-background px-2 text-2xl text-muted-foreground" : "bg-background px-2 text-xl"}`}>
            {spot.km === null ? "?" : near ? "Тун ойрхон!" : `≈ ${spot.km.toLocaleString("en-US")} км`}
          </span>
        </span>
        <motion.span layout><UserAvatar user={right} size={54} linkToProfile={false} /></motion.span>
      </div>
      <p className="mt-4 text-sm leading-snug text-muted-foreground">
        {spot.mineUntil && spot.km === null
          ? `${partner.displayName} бас зөвшөөрвөл зай гарч ирнэ.`
          : spot.theyWait && !spot.mineUntil
            ? `${partner.displayName} зайгаа мэдмээр байна. Зөвшөөрөх албагүй.`
            : "Хоёулаа зөвшөөрвөл ойролцоо зай л гарна. Хаана байгааг чинь нөгөөх чинь харахгүй, 2 цагийн дараа зогсоно."}
      </p>
      {spot.mineUntil ? (
        <button disabled={busy} onClick={stop} className="btn-game-outline mt-3 w-full">Зогсоох</button>
      ) : (
        <button disabled={busy} onClick={share} className="btn-game-outline mt-3 w-full">{busy ? "Хайж байна..." : "Зайгаа мэдэх"}</button>
      )}
    </section>
  );
}
