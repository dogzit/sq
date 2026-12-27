"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Shuffle, Timer } from "lucide-react";
import PillarIcon from "@/components/PillarIcon";
import { mongoliaDateKey } from "@/lib/mongolia-time";
import { PILLAR_INFO, type Pillar } from "@/lib/pillars";
import { hash } from "@/lib/utils";

/** Nothing here needs an account, a photo or other people of the app */
const OFFLINE: { pillar: Pillar; emoji: string; title: string; text: string; minutes: number }[] = [
  { pillar: "MOVE", emoji: "🧦", title: "Оймсон гольф", text: "Оймсоо бөмбөг болгож, гурван метрээс саванд хий. Таваас хэд нь орсон бэ?", minutes: 5 },
  { pillar: "CREATE", emoji: "🥁", title: "Хуруун бит", text: "Ширээ, алга, хоолойгоороо 30 секундийн бит зохио. Утас хэрэггүй.", minutes: 10 },
  { pillar: "CONNECT", emoji: "👵", title: "16 настай байхдаа", text: "Ээж, аав, эмээгээсээ 16 настай байхдаа юунд дуртай байсныг нь асуу.", minutes: 15 },
  { pillar: "KIND", emoji: "🍵", title: "Нууц цай", text: "Гэрийнхээ нэг хүнд хэлэлгүйгээр цай аягалж өг. Яагаад гэвэл гэж бүү тайлбарла.", minutes: 10 },
  { pillar: "EXPLORE", emoji: "🔎", title: "Арван жилийн юм", text: "Гэрээсээ чамаас ах настай таван зүйл ол. Хамгийн хуучин нь юу вэ?", minutes: 15 },
  { pillar: "CREATE", emoji: "✍️", title: "Зүүн гарын зураач", text: "Зонхилдоггүй гараараа хажуудахаа 5 минутад зур. Нэрийг нь бүү хэл, хэн гэдгийг нь таалга.", minutes: 10 },
  { pillar: "MOVE", emoji: "🦩", title: "Нэг хөлийн рекорд", text: "Нүдээ аниад нэг хөл дээрээ зогс. Гэрийн хүн бүр оролд, хамгийн удаан нь ялна.", minutes: 5 },
  { pillar: "CONNECT", emoji: "🎲", title: "Гурван үнэн, нэг худал", text: "Өөрийнхөө тухай гурван үнэн, нэг худал юм хэл. Аль нь худал болохыг таалга.", minutes: 10 },
];

/** A child whose parent has not answered yet has nothing to open. A quest for the time without the app is the best thing the app can offer then. */
export default function WhileYouWait() {
  const [at, setAt] = useState(() => hash(mongoliaDateKey()) % OFFLINE.length);
  const q = OFFLINE[at];
  return (
    <section className="mt-8">
      <h2 className="font-display text-xl font-extrabold leading-tight">Хүлээх зуураа ганцыг хийчих</h2>
      <div className="relative mt-3 overflow-hidden rounded-3xl">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={q.title}
            data-pillar={q.pillar}
            initial={{ x: 60, rotate: 5, opacity: 0 }}
            animate={{ x: 0, rotate: 0, opacity: 1 }}
            exit={{ x: -90, rotate: -7, opacity: 0 }}
            transition={{ type: "spring", stiffness: 330, damping: 28 }}
            className="pillar-solid relative min-h-[11.5rem] overflow-hidden rounded-3xl p-5"
          >
            <PillarIcon pillar={q.pillar} size={150} strokeWidth={1.4} className="absolute -bottom-8 -right-8 opacity-[0.13]" />
            <p className="flex items-center justify-between text-[13px] font-bold">
              <span className="inline-flex items-center gap-1.5"><PillarIcon pillar={q.pillar} size={17} /> {PILLAR_INFO[q.pillar].mn}</span>
              <span className="inline-flex items-center gap-1 tnum"><Timer size={15} aria-hidden="true" /> {q.minutes} мин</span>
            </p>
            <p className="mt-2.5 font-display text-[1.35rem] font-extrabold leading-tight"><span aria-hidden="true">{q.emoji}</span> {q.title}</p>
            <p className="relative mt-1.5 text-[15px] font-medium leading-snug">{q.text}</p>
          </motion.div>
        </AnimatePresence>
      </div>
      <button type="button" onClick={() => setAt((i) => (i + 1) % OFFLINE.length)} className="btn-game-outline mt-3 inline-flex w-full items-center justify-center gap-2">
        <Shuffle size={18} aria-hidden="true" /> Өөр
      </button>
    </section>
  );
}
