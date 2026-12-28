import type { Metadata } from "next";
import Link from "next/link";
import { Check, Clock } from "lucide-react";
import BackButton from "@/components/BackButton";
import Boss from "@/components/boss/Boss";
import CityScene from "@/components/boss/CityScene";
import FourBosses from "@/components/contest/FourBosses";
import PillarIcon from "@/components/PillarIcon";
import QrCode from "@/components/QrCode";
import { StateTag } from "@/components/Soon";
import { addressForPeople } from "@/lib/app-url";
import { getSessionUser } from "@/lib/auth";
import { CLASS_QUESTS } from "@/lib/class-quests";
import { CLASS_SIZE, TEAM_SIZE } from "@/lib/classroom-rules";
import { isClosed } from "@/lib/features";
import { CONTACT_EMAIL, PARENT_CONSENT } from "@/lib/legal";
import { PILLAR_INFO } from "@/lib/pillars";
import { StartClass, TellTeacher } from "./ClassButtons";

export const metadata: Metadata = {
  title: "Ангиараа",
  description: "Өдөр бүр ангиараа утасгүй хийх богино даалгавар. Багш нэг кодоор ангиа оруулна. Чатгүй, байршилгүй, үнэгүй.",
};

const STEPS = [
  { title: "Ангиа үүсгэнэ", text: `Ангийн нэр, сургуулиа бичээд явуулна. Жинхэнэ анги мөн эсэхийг бид шалгадаг. Тэр болтол ${TEAM_SIZE} хүн, дараа нь ${CLASS_SIZE} хүртэл хүн орно.` },
  { title: "Зурагт хуудсаа хадна", text: "QR кодтой хуудас, эцэг эхэд өгөх захидал хоёр бэлэн гарч ирнэ. Хэвлээд тараахад л болно." },
  { title: "Өглөө бүр даалгавар ирнэ", text: "Өдөрт таван даалгавар. Сурагч дуртайгаа хийгээд зургаа авна. Ангийнхан нь баталбал долоо хоногийн босс цохиулна." },
];

/** One real quest of each kind */
const EXAMPLES = ["Цаасан тэмцээн", "Самбарын бүтээл", "Утасгүй завсарлага", "Сургуулийн баатар", "Таамаг ба тоо"].map((title) => CLASS_QUESTS.find((q) => q.title.endsWith(title))!);

const SAFE = [
  "Ангид чат, байршил байхгүй.",
  "Зураг ангиасаа гардаггүй. Ангийнхан, багш, манай админ л харна.",
  "Зохисгүй зураг, сэтгэгдлийг та өөрөө шууд устгана.",
  ...(PARENT_CONSENT.on ? ["18 хүрээгүй сурагч эцэг эх нь имэйлээр зөвшөөрсний дараа л ордог."] : []),
  "Чансаа, тэмцээнд анги, сургуулийн нэр л гарна. Хүүхдийн нэр гарахгүй.",
  "Зар сурталчилгаа, төлбөр байхгүй.",
];

const NEEDS = [
  { title: "Өдөрт хэдхэн минут", text: "Шинэ зургуудыг гүйлгэж хараад, тохирохгүйг нь устгана. Даалгавар, оноо, босс өөрөө явна." },
  { title: "Хичээлийн цаг орохгүй", text: "Даалгавар бүр завсарлага эсвэл хичээлийн дараа багтана. Амралтын өдөр гэрт хийх даалгавар ирнэ." },
  { title: "Хэнийг ч албадахгүй", text: "Орох эсэхээ сурагч, эцэг эх хоёр шийднэ. Ангийн дүн, ирцтэй холбоогүй." },
];

const H2 = "font-display text-3xl font-extrabold leading-tight sm:text-4xl";

/** The poster that a teacher prints, taped to the page. Its code leads to this page, so a phone can take over from a computer. */
function Poster({ url }: { url: string }) {
  return (
    <div className="relative mx-auto w-[17.5rem] rotate-2 rounded-sm bg-white px-7 pb-7 pt-6 text-center text-[#14101F] shadow-2xl">
      <span className="absolute -left-6 -top-2 h-7 w-20 -rotate-[38deg] bg-[#F4E3A1]/85" aria-hidden="true" />
      <span className="absolute -right-6 -top-2 h-7 w-20 rotate-[34deg] bg-[#F4E3A1]/85" aria-hidden="true" />
      <p className="font-display text-6xl font-black leading-none">10А</p>
      <p className="-mx-7 mt-3 -rotate-1 bg-[#C8FF3D] py-1.5 font-display text-[13px] font-extrabold">Утсаа тавь. Боссыг хамтдаа ял.</p>
      <div className="relative mt-2 h-24 overflow-hidden">
        <Boss id="SCROLL" className="absolute -left-1 top-0 w-36" />
        <p className="absolute right-0 top-2 rounded-2xl rounded-bl-sm bg-[#14101F] px-3 py-2 text-[13px] font-bold leading-tight text-white">Битгий<br />уншуулаарай!</p>
      </div>
      <QrCode text={url} label="Энэ хуудасны QR код" className="relative w-full rounded-2xl border-[5px] border-[#14101F]" />
    </div>
  );
}

/** While classes are closed: no button that leads to a locked door, but a way for a teacher to be among the first */
const NotYet = () => (
  <div className="max-w-[34rem]">
    <StateTag feature="classes" className="!px-3 !py-1.5 !text-sm" />
    <p className="mt-3 text-[17px] font-semibold leading-relaxed [text-shadow:0_1px_10px_rgba(0,0,0,.6)]">
      Анги үүсгэх хэсгийг хөгжүүлж байна. Эхлээд хэдэн ангитай туршина.{" "}
      {CONTACT_EMAIL ? <>Ангиа туршилтад оруулах бол <a href={`mailto:${CONTACT_EMAIL}`} className="underline underline-offset-4">бидэнд бичээрэй</a>.</> : "Ангиа туршилтад оруулах бол бидэнд хэлээрэй."}
    </p>
  </div>
);

export default async function ClassPage() {
  const user = await getSessionUser();
  const closed = isClosed("classes", user);
  return (
    <main className="dark overflow-x-clip bg-[#0B0A12] text-[#F1EFF9]">
      <CityScene sky="season" moon={false}>
        <div className="mx-auto max-w-6xl px-5 pb-24">
          <header className="flex h-16 items-center justify-between">
            <div className="flex items-center gap-1">
              <BackButton />
              <Link href="/?lang=mn" className="flex h-11 items-center font-display text-xl font-extrabold">SideQuest</Link>
            </div>
            <Link href="/help" className="flex h-11 items-center text-sm font-semibold">Тусламж</Link>
          </header>
          <div className="grid items-center gap-12 pt-4 lg:min-h-[34rem] lg:grid-cols-[1.15fr_1fr]">
            <div>
              <h1 className="font-display text-[clamp(2.1rem,8.4vw,4.1rem)] font-black leading-[1.04] [text-shadow:0_3px_24px_rgba(0,0,0,.45)] [text-wrap:balance]">Завсарлагаанаар бие биеэ хардаг анги</h1>
              <p className="mt-4 max-w-[34rem] text-[17px] font-medium leading-relaxed text-white/90 [text-shadow:0_1px_10px_rgba(0,0,0,.6)]">
                SideQuest өдөр бүр ангид тань утасгүй хийх богино даалгавар өгнө. Сурагчид хийснээ бие биедээ баталж, долоо хоногийн боссыг ангиараа ялна. Үнэгүй.
              </p>
              <div className="mt-6">{closed ? <NotYet /> : <StartClass signedIn={!!user} />}</div>
            </div>
            <Poster url={`${addressForPeople() ?? ""}/class`} />
          </div>
        </div>
      </CityScene>

      <section className="mx-auto max-w-5xl px-5 py-20">
        <h2 className={H2}>Гурван алхам</h2>
        <ol className="mt-8 grid gap-9 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#C8FF3D] font-display text-3xl font-black text-[#14170A]" aria-hidden="true">{i + 1}</span>
              <h3 className="mt-4 font-display text-xl font-bold leading-tight">{s.title}</h3>
              <p className="mt-2 max-w-md text-[17px] leading-relaxed text-[#C9C4DC]">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="py-6">
        <h2 className={`mx-auto max-w-5xl px-5 ${H2}`}>Завсарлагаанд багтдаг даалгаврууд</h2>
        <ul className="hide-scrollbar mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 min-[1400px]:justify-center">
          {EXAMPLES.map((q) => (
            <li key={q.pillar} data-pillar={q.pillar} className="pillar-solid relative flex w-64 flex-shrink-0 snap-center flex-col overflow-hidden rounded-3xl p-5">
              <PillarIcon pillar={q.pillar} size={150} strokeWidth={1.4} className="absolute -bottom-8 -right-8 opacity-[0.14]" />
              <p className="text-sm font-bold">{PILLAR_INFO[q.pillar].mn}</p>
              <h3 className="mt-1 font-display text-2xl font-extrabold leading-tight">{q.title}</h3>
              <p className="relative mt-3 flex-1 text-[15px] font-medium leading-snug">{q.description}</p>
              <p className="relative mt-5 inline-flex items-center gap-1.5 text-sm font-bold tnum"><Clock size={16} aria-hidden="true" /> {q.minutes} минут</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-14 bg-[#3B1A94]">
        <div className="mx-auto grid max-w-5xl items-center gap-x-14 gap-y-6 px-5 py-14 md:grid-cols-2">
          <FourBosses hp={1} maxHp={1} className="mx-auto w-full max-w-[24rem]" />
          <div>
            <h2 className={H2}>Хоёр анги бол тэмцээн</h2>
            <p className="mt-4 max-w-md text-[17px] font-medium leading-relaxed text-white/90">
              Хоёр долоо хоног, дөрвөн босс, бүгд нэг дор. Сурагч бүр өдөрт нэг л удаа цохино. Тиймээс ганц хурдан хүүхэд биш, бүх анги хэрэг болно.
            </p>
            <p className="mt-3 max-w-md text-[17px] font-medium leading-relaxed text-white/90">Өөр анги, өөр сургуультай өрсөлдөх бол {CONTACT_EMAIL ? <a href={`mailto:${CONTACT_EMAIL}`} className="font-bold underline underline-offset-4">бидэнд бичээрэй</a> : "бидэнд хэлээрэй"}. Тэмцээнийг бид нээж өгнө.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-5xl gap-14 px-5 py-20 md:grid-cols-2">
        <div>
          <h2 className={H2}>Хүүхдийн аюулгүй байдал</h2>
          <ul className="mt-7 space-y-4">
            {SAFE.map((s) => (
              <li key={s} className="flex gap-3.5 text-[17px] leading-relaxed">
                <Check size={24} strokeWidth={3} className="mt-0.5 flex-shrink-0 text-[#C8FF3D]" aria-hidden="true" /> {s}
              </li>
            ))}
          </ul>
          <Link href="/privacy" className="mt-5 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Нууцлалын бодлого</Link>
        </div>
        <div>
          <h2 className={H2}>Багшаас юу хэрэгтэй вэ?</h2>
          <dl className="mt-7 space-y-6">
            {NEEDS.map((n) => (
              <div key={n.title}>
                <dt className="font-display text-xl font-bold">{n.title}</dt>
                <dd className="mt-1 text-[17px] leading-relaxed text-[#C9C4DC]">{n.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <CityScene sky="clear" moon={false} className="px-5 pb-4 pt-24 text-center">
        <h2 className="mx-auto max-w-2xl font-display text-[clamp(1.9rem,7vw,3.2rem)] font-black leading-[1.05] [text-wrap:balance]">Босс танай ангийг хүлээж байна</h2>
        <div className="mt-8 flex justify-center">{closed ? <NotYet /> : <StartClass signedIn={!!user} />}</div>
        <div className="mt-10">
          <p className="mb-3 font-semibold">Сурагч уу?</p>
          <TellTeacher />
        </div>
        <footer className="-mx-5 mt-60 flex flex-wrap items-center justify-center gap-x-5 bg-[#0B0A16] text-[13px] font-medium text-white/85">
          <Link href="/help" className="flex h-11 items-center">Тусламж</Link>
          <Link href="/impact" className="flex h-11 items-center">Нөлөө</Link>
          <Link href="/terms" className="flex h-11 items-center">Нөхцөл</Link>
          <Link href="/privacy" className="flex h-11 items-center">Нууцлал</Link>
        </footer>
      </CityScene>
    </main>
  );
}
