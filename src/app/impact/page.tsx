import type { Metadata } from "next";
import Link from "next/link";
import { unstable_cache } from "next/cache";
import { ArrowLeft } from "lucide-react";
import CityOfLights from "@/components/city/CityOfLights";
import { PillarBars, PulseLine, WeeklyColumns } from "@/components/landing/ImpactCharts";
import { nextCityStep } from "@/lib/city-rules";
import { getImpact, MIN_GROUP } from "@/lib/impact";
import { readLang, type Lang } from "@/lib/landing-copy";

type Props = { searchParams: Promise<{ lang?: string | string[] }> };

const cachedImpact = unstable_cache(() => getImpact(), ["impact-2"], { revalidate: 3600 });

const TEXT = {
  mn: {
    title: "SideQuest юу өөрчилсөн бэ?",
    lead: "Энд байгаа бүх тоог аппын өгөгдлийн сангаас шууд тоолдог. Таамаг бол таамаг гэж бичсэн.",
    lines: (d: { quests: number; friendVerified: number; hours: number; doers: number; groups: number; votes: number }) => [
      ["Хийж дууссан quest", d.quests, `${d.friendVerified} нь найзуудынхаа саналаар батлагдсан`],
      ["Дэлгэцээс хол өнгөрсөн цаг", d.hours, "Таамаг: quest бүрийн төлөвлөсөн минутын нийлбэр"],
      ["Оролцсон хүн", d.doers, `${d.groups} багт`],
      ["Бие биедээ өгсөн санал", d.votes, "Хүн бүр найзынхаа зургийг нүдээр харж шийдсэн"],
    ],
    weekly: "Долоо хоног бүр",
    weeklyNote: "Эхнээс нь хойш долоо хоног бүр батлагдсан quest. Огноо нь Даваа гараг.",
    pillars: "Юу хийдэг вэ?",
    pillarsNote: (n: number) => (n > 0 ? `Чиглэлийг 2026 оны 12-р сараас тэмдэглэж эхэлсэн. Өмнөх ${n} quest энд ороогүй.` : "Батлагдсан quest, таван чиглэлээр."),
    goal: "Хамтын зорилго: 1,000 сайн үйл",
    goalNote: "«Тусал» чиглэлийн батлагдсан quest бүр энэ хотод, Улаанбаатарт, нэг цонх асаана. Зураг өөрөө график: асаалттай цонх бүр хийгдсэн нэг quest.",
    goalNext: (name: string, at: string) => `Дараа нь гэрэлтэх газар: ${name}, ${at} дахь цонхонд`,
    pulse: "Мэдрэмж",
    pulseNone: `Долоо хоног бүр хоёр асуулт асуудаг: найз, гэр бүлтэйгээ хэр ойр байсан, хэдэн өдөр гадаа гарсан. ${MIN_GROUP}-аас олон хүн хариулсан үед л дундажийг энд гаргана. Одоогоор хүрэлцээгүй байна.`,
    connected: "Найз, гэр бүлтэйгээ ойр байсан мэдрэмж (1-5)",
    outside: "Долоо хоногт гадаа гарсан өдөр (0-7)",
    pulseNote: "Нэргүй хариултын дундаж. Апп үүнийг шалтгаалсан гэсэн баталгаа биш, зөвхөн хэрэглэгчдийн хандлага.",
    table: "Тоогоор харах",
    week: "Долоо хоног",
    count: "Quest",
    methodTitle: "Яаж тоолдог вэ?",
    method: [
      "Quest-ийг хийснийг тухайн өдөр авсан зураг эсвэл видео нотолно. Багийн quest-ийг багийн гишүүд санал өгч батална. Нийтийн quest, мөн хугацаандаа хэн ч санал өгөөгүй quest саналаар батлагдсан тоонд ороогүй.",
      "Цаг бол хэмжилт биш. Quest бүр төлөвлөсөн минуттай, түүнийг нэмсэн дүн. Минут тэмдэглэгдээгүй хуучин quest-ийг 20 минутаар тооцсон.",
      "Нэр, зураг, байршил энд гардаггүй. Тоо цаг тутам шинэчлэгдэнэ.",
    ],
    updated: "Шинэчилсэн",
    failed: "Тоог одоогоор уншиж чадсангүй. Дараа дахин ороорой.",
    back: "SideQuest",
    other: "English",
  },
  en: {
    title: "What has SideQuest changed?",
    lead: "Every number here is counted straight from the app's database. An estimate is labelled as an estimate.",
    lines: (d: { quests: number; friendVerified: number; hours: number; doers: number; groups: number; votes: number }) => [
      ["Quests completed", d.quests, `${d.friendVerified} of them approved by a vote of friends`],
      ["Hours away from the feed", d.hours, "Estimate: the planned minutes of each quest, added up"],
      ["People who took part", d.doers, `in ${d.groups} ${d.groups === 1 ? "group" : "groups"}`],
      ["Votes friends gave each other", d.votes, "Each one is a person looking at a friend's photo and deciding"],
    ],
    weekly: "Week by week",
    weeklyNote: "Approved quests in every week since the start. Dates are Mondays.",
    pillars: "What do people do?",
    pillarsNote: (n: number) => (n > 0 ? `Directions are recorded since December 2026. The ${n} quests before that are not included.` : "Approved quests in five directions."),
    goal: "One shared goal: 1,000 good deeds",
    goalNote: "Every approved quest in the direction \"Be kind\" lights one window of this city, Ulaanbaatar. The picture is the chart: each lit window is one finished quest.",
    goalNext: (name: string, at: string) => `Next to light up: ${name}, at window ${at}`,
    pulse: "How it feels",
    pulseNone: `Once a week the app asks two questions: how close people felt to friends and family, and on how many days they went outside. An average appears here only when at least ${MIN_GROUP} people have answered. There are not enough answers yet.`,
    connected: "Felt close to friends and family (1-5)",
    outside: "Days outside per week (0-7)",
    pulseNote: "Averages of anonymous answers. They show how users feel, not proof that the app caused it.",
    table: "See the numbers",
    week: "Week",
    count: "Quests",
    methodTitle: "How we count",
    method: [
      "A photo or video taken the same day proves each quest. Group quests are approved by a vote of the group. Public quests, and group quests nobody voted on in time, are left out of the friend-approved count.",
      "Hours are not measured. Each quest has a planned length and this is their sum. Older quests without a planned length count as 20 minutes.",
      "No names, photos or locations appear here. The numbers refresh every hour.",
    ],
    updated: "Updated",
    failed: "The numbers could not be loaded right now. Please come back later.",
    back: "SideQuest",
    other: "Монгол",
  },
} as const;

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const t = TEXT[readLang((await searchParams).lang)];
  return { title: t.title, description: t.lead };
}

export default async function ImpactPage({ searchParams }: Props) {
  const lang: Lang = readLang((await searchParams).lang);
  const t = TEXT[lang];
  const data = await cachedImpact().catch(() => null);
  const home = lang === "en" ? "/?lang=en" : "/";
  const next = data && nextCityStep(data.pillars.KIND);
  const sorted = data ? Object.values(data.pillars).reduce((a, b) => a + b, 0) : 0;

  return (
    <main lang={lang} className="dark min-h-dvh bg-[#0B0A12] text-[#F1EFF9]">
      <div className="mx-auto max-w-3xl px-5 pb-20">
        <header className="flex h-16 items-center justify-between text-sm font-semibold">
          <Link href={home} className="-ml-2 inline-flex h-11 items-center gap-1.5 px-2 font-display text-base font-bold">
            <ArrowLeft size={19} aria-hidden="true" /> {t.back}
          </Link>
          <Link href={lang === "en" ? "/impact" : "/impact?lang=en"} hrefLang={lang === "en" ? "mn" : "en"} className="inline-flex h-11 items-center px-2">
            {t.other}
          </Link>
        </header>

        <h1 className="mt-8 font-display text-[clamp(2.1rem,8vw,3.6rem)] font-black leading-[1.03] [text-wrap:balance]">{t.title}</h1>
        <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-[#C9C4DC]">{t.lead}</p>

        {!data ? (
          <p className="mt-12 text-[17px]">{t.failed}</p>
        ) : (
          <>
            <dl className="mt-12">
              {t.lines(data).map(([label, value, note]) => (
                <div key={label} className="grid grid-cols-[1fr_auto] items-end gap-x-6 border-b border-[#2A263C] py-5">
                  <dt>
                    <span className="block text-[17px] font-bold">{label}</span>
                    <span className="mt-0.5 block text-sm leading-snug text-[#A09AB8]">{note}</span>
                  </dt>
                  <dd className="font-display text-[2.6rem] font-black leading-none text-[#C8FF3D] tnum">{value}</dd>
                </div>
              ))}
            </dl>

            <section className="mt-16">
              <h2 className="font-display text-2xl font-bold">{t.weekly}</h2>
              <p className="mb-6 mt-1 text-sm text-[#A09AB8]">{t.weeklyNote}</p>
              <WeeklyColumns data={data.weekly} lang={lang} />
              <details className="mt-3 text-sm">
                <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">{t.table}</summary>
                <table className="mt-2 w-full max-w-xs text-left tnum">
                  <thead className="text-[#A09AB8]">
                    <tr><th className="py-1 font-medium">{t.week}</th><th className="py-1 font-medium">{t.count}</th></tr>
                  </thead>
                  <tbody>
                    {data.weekly.map((w) => (
                      <tr key={w.week}><td className="py-1">{w.week}</td><td className="py-1">{w.count}</td></tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </section>

            {sorted > 0 && (
              <section className="mt-16">
                <h2 className="font-display text-2xl font-bold">{t.pillars}</h2>
                <p className="mb-6 mt-1 text-sm text-[#A09AB8]">{t.pillarsNote(data.quests - sorted)}</p>
                <PillarBars counts={data.pillars} lang={lang} />
              </section>
            )}

            <section className="mt-16">
              <h2 className="font-display text-2xl font-bold [text-wrap:balance]">{t.goal}</h2>
              <p className="mb-5 mt-1 max-w-xl text-sm leading-relaxed text-[#A09AB8]">{t.goalNote}</p>
              <CityOfLights total={data.pillars.KIND} label={`${t.goal}: ${data.pillars.KIND}`} className="block w-full rounded-3xl" />
              <p className="mt-4 font-display text-[2.6rem] font-black leading-none text-[#FFD37A] tnum">
                {data.pillars.KIND.toLocaleString("en-US")} <span className="text-xl text-[#A09AB8]">/ 1,000</span>
              </p>
              {next && <p className="mt-2 text-sm text-[#A09AB8]">{t.goalNext(next[lang], next.at.toLocaleString("en-US"))}</p>}
            </section>

            <section className="mt-16">
              <h2 className="font-display text-2xl font-bold">{t.pulse}</h2>
              {data.pulse.length === 0 ? (
                <p className="mt-3 max-w-xl leading-relaxed text-[#C9C4DC]">{t.pulseNone}</p>
              ) : (
                <>
                  <p className="mb-6 mt-1 text-sm text-[#A09AB8]">{t.pulseNote}</p>
                  <div className="grid gap-8 sm:grid-cols-2">
                    <PulseLine label={t.connected} min={1} max={5} points={data.pulse.map((p) => ({ week: p.week, value: p.connected, answers: p.answers }))} />
                    <PulseLine label={t.outside} min={0} max={7} points={data.pulse.map((p) => ({ week: p.week, value: p.outsideDays, answers: p.answers }))} />
                  </div>
                </>
              )}
            </section>

            <section className="mt-16">
              <h2 className="font-display text-2xl font-bold">{t.methodTitle}</h2>
              <div className="mt-4 max-w-2xl space-y-4 leading-relaxed text-[#C9C4DC]">
                {t.method.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>
              <p className="mt-6 text-sm text-[#A09AB8] tnum">
                {t.updated}: {data.updatedAt}
              </p>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
