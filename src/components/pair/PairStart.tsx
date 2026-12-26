"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { CalendarHeart, Egg, Lock, MessageCircleHeart } from "lucide-react";
import CityScene from "@/components/boss/CityScene";
import Sheet from "@/components/Sheet";
import TopBar from "@/components/TopBar";
import UserAvatar from "@/components/UserAvatar";
import { buzz } from "@/lib/haptics";
import { DATE_IDEAS, ideaById } from "@/lib/pair-content";
import type { SingleView } from "@/lib/swr";
import { IdeaFace } from "./PairDates";
import PetArt from "./PetArt";
import { sendPair } from "./send";

const GIFTS = [
  { icon: CalendarHeart, text: `Болзооны ${DATE_IDEAS.length} санаа. Хоёуланд чинь таалагдсан нь л гарна` },
  { icon: Egg, text: "Хамтдаа өсгөх нэг амьтан" },
  { icon: MessageCircleHeart, text: "Өдөр бүр нэг асуулт, хоёр хариулт" },
  { icon: Lock, text: "Та хоёроос өөр хэн ч харахгүй" },
];

/** A taste of the cards. These three work in every season and in every town. */
const TASTE = ["silly-faces", "one-earphone", "two-buuz"].map((id) => ideaById(id)!);

/** Nobody yet: answer a question that came, or ask a friend. */
export default function PairStart({ single, refresh }: { single: SingleView; refresh: () => Promise<unknown> }) {
  const [asking, setAsking] = useState<SingleView["friends"][number] | null>(null);
  const [busy, setBusy] = useState(false);
  const { asks, asked, friends } = single;

  async function run(work: Promise<object | null>, buzzing = false) {
    setBusy(true);
    const ok = await work;
    if (ok && buzzing) buzz([20, 40, 30, 40, 60]);
    await refresh();
    setBusy(false);
    setAsking(null);
  }

  return (
    <div className="relative">
      <TopBar title="Хос" overlay showBack />
      <CityScene tree="tall" wordsLeft className="flex h-[21rem] flex-col items-center justify-end pb-7 text-center lg:mx-8 lg:h-[19rem] lg:flex-row-reverse lg:items-end lg:justify-between lg:rounded-[2rem] lg:px-10 lg:pb-9 lg:text-left">
        <div className="flex items-end">
          {(["fox", "manul"] as const).map((kind, i) => (
            <motion.div key={kind} initial={{ x: i ? 90 : -90, opacity: 0 }} animate={{ x: i ? -10 : 10, opacity: 1 }} transition={{ type: "spring", stiffness: 120, damping: 14, delay: 0.1 }}>
              <PetArt kind={kind} stage={2} size={128} className={i ? "" : "-scale-x-100"} />
            </motion.div>
          ))}
        </div>
        <h2 className="mt-4 font-display text-[1.7rem] font-extrabold leading-tight [text-shadow:0_2px_12px_rgba(0,0,0,.6)] [text-wrap:balance] lg:max-w-[16rem] lg:text-4xl">Хоёулаа бол бүр гоё</h2>
      </CityScene>

      <div className="@container mx-auto max-w-xl space-y-9 px-4 pb-8 pt-6 lg:max-w-none lg:px-8 lg:pt-8">
        {asks.map((a) => (
          <section key={a.id} className="rounded-3xl bg-[#FF3D8B] p-5 text-[#22000E]">
            <div className="flex items-center gap-4">
              <UserAvatar user={a.from} size={64} />
              <h2 className="font-display text-xl font-extrabold leading-tight">{a.from.displayName} чамтай хос болмоор байна</h2>
            </div>
            <div className="mt-5 flex gap-3">
              <button disabled={busy} onClick={() => run(sendPair("", "PATCH", { action: "close", id: a.id }))} className="btn-game-outline flex-1">Үгүй</button>
              <button disabled={busy} onClick={() => run(sendPair("", "PATCH", { action: "accept", id: a.id }), true)} className="btn-game flex-[1.6]">Тийм!</button>
            </div>
            <p className="mt-3 text-sm font-medium">«Үгүй» гэвэл түүнд мэдэгдэл очихгүй.</p>
          </section>
        ))}

        {asked && (
          <section className="flex items-center gap-4 rounded-3xl bg-secondary p-4">
            <UserAvatar user={asked.to} size={56} />
            <div className="min-w-0 flex-1">
              <h2 className="font-bold leading-snug">{asked.to.displayName} бодож байна</h2>
              <button disabled={busy} onClick={() => run(sendPair("", "PATCH", { action: "close", id: asked.id }))} className="-ml-1 min-h-11 px-1 text-sm font-semibold text-muted-foreground underline underline-offset-4">Асуултаа буцаах</button>
            </div>
          </section>
        )}

        <div className="space-y-9 @2xl:grid @2xl:grid-cols-2 @2xl:items-start @2xl:gap-10 @2xl:space-y-0">
          <ul className="space-y-3.5 @2xl:space-y-5 @2xl:pt-1">
            {GIFTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3.5 font-medium leading-snug">
                <Icon size={24} className="flex-shrink-0 text-neon-pink" aria-hidden="true" /> {text}
              </li>
            ))}
          </ul>

          {!asked && (
            <section>
              <h2 className="font-display text-xl font-bold">Хэнээс асуух вэ?</h2>
              <p className="mb-3 mt-1 text-sm leading-snug text-muted-foreground">Насаараа ойр найзууд чинь энд гарна: 2 жилээс ихгүй зөрүүтэй, 18 хүрсэн, хүрээгүй хүн хооронд болохгүй.</p>
              {friends.length === 0 ? (
                <div className="rounded-3xl bg-secondary p-5 text-center">
                  <p className="text-muted-foreground">Тохирох найз хараахан алга.</p>
                  <Link href="/users" className="btn-game mt-4">Найз олох</Link>
                </div>
              ) : (
                <ul className="grid grid-cols-3 gap-2.5">
                  {friends.map((f) => (
                    <li key={f.id}>
                      <button onClick={() => setAsking(f)} className="press flex h-full w-full flex-col items-center gap-2 rounded-2xl bg-secondary px-2 pb-3 pt-4">
                        <UserAvatar user={f} size={60} linkToProfile={false} />
                        <span className="line-clamp-2 text-[13px] font-bold leading-tight">{f.displayName}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>

        <section>
          <h2 className="font-display text-xl font-bold">Ийм болзоонууд хүлээж байна</h2>
          <ul className="hide-scrollbar -mx-4 mt-3 flex gap-3 overflow-x-auto px-4 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-4 lg:px-0">
            {TASTE.map((idea) => (
              <li key={idea.id} className="h-[19rem] w-60 flex-shrink-0 lg:w-auto"><IdeaFace idea={idea} here={null} near={false} /></li>
            ))}
          </ul>
        </section>
      </div>

      <Sheet open={!!asking} onClose={() => setAsking(null)} title={`${asking?.displayName ?? ""} руу асуулт явуулах уу?`}>
        <p className="leading-relaxed text-muted-foreground">Зөвхөн тэр харна. Хариу өгөх албагүй, «үгүй» гэж хэлэх эрхтэй. Та хоёр хос болбол дараа нь аль нь ч хэдийд ч зогсоож болно.</p>
        <button disabled={busy} onClick={() => asking && run(sendPair("", "POST", { userId: asking.id }), true)} className="btn-game btn-pink mt-5 w-full">Асуух</button>
      </Sheet>
    </div>
  );
}
