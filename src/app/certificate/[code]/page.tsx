import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import AuthScreen from "@/components/auth/AuthScreen";
import { findCertificate } from "@/lib/certificate";
import { CERT_TEXT, certDay, hoursOf } from "@/lib/certificate-rules";
import { readLang } from "@/lib/landing-copy";
import { PILLARS } from "@/lib/pillars";
import { rateLimitByIp } from "@/lib/rate-limit";

type Props = { params: Promise<{ code: string }>; searchParams: Promise<{ lang?: string | string[] }> };

const TEXT = {
  mn: {
    title: "Энэ гэрчилгээ жинхэнэ",
    lead: "Цаасан дээрх нэр, тоог доорхтой тулгаарай. Өөр байвал цаасыг нь өөрчилсөн байна.",
    name: "Нэр",
    season: "Улирал",
    time: "Хугацаа",
    approvals: "Бусад тоглогчийн баталгаа",
    made: "Олгосон",
    none: "Ийм гэрчилгээ алга",
    noneLead: "Кодоо дахин шалгана уу. Эзэн нь бүртгэлээ устгасан бол гэрчилгээ нь ч хамт устдаг.",
    what: "SideQuest гэж юу вэ?",
    other: "In English",
  },
  en: {
    title: "This certificate is genuine",
    lead: "Compare the name and the numbers on the paper with the ones below. If they differ, the paper was changed.",
    name: "Name",
    season: "Season",
    time: "Period",
    approvals: "Approvals by other players",
    made: "Issued",
    none: "No such certificate",
    noneLead: "Please check the code. When somebody deletes their account, their certificates are deleted too.",
    what: "What is SideQuest?",
    other: "Монголоор",
  },
} as const;

/** Whoever has the paper gets here. Nobody can try codes until one fits. */
const find = cache(async (code: string) => {
  const { success } = await rateLimitByIp({ headers: await headers() }, "certificate-page", { maxRequests: 60, windowMs: 10 * 60_000 });
  return success ? findCertificate(code) : null;
});

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const t = TEXT[readLang((await searchParams).lang)];
  return { title: (await find((await params).code)) ? t.title : t.none, robots: { index: false } };
}

/** The page behind the QR code of a certificate: the same name and numbers, straight from the database. */
export default async function CertificateCheck({ params, searchParams }: Props) {
  const lang = readLang((await searchParams).lang);
  const t = TEXT[lang];
  const paper = CERT_TEXT[lang];
  const { code } = await params;
  const cert = await find(code);
  const footer = (
    <span className="flex justify-between gap-4">
      <Link href={lang === "en" ? "/?lang=en" : "/?lang=mn"} className="inline-flex min-h-11 items-center font-bold text-[#C8FF3D]">{t.what}</Link>
      <Link href={`/certificate/${encodeURIComponent(code)}${lang === "en" ? "" : "?lang=en"}`} hrefLang={lang === "en" ? "mn" : "en"} className="inline-flex min-h-11 items-center">{t.other}</Link>
    </span>
  );
  if (!cert) return <AuthScreen welcome={false} title={t.none} lead={t.noneLead} footer={footer}>{null}</AuthScreen>;

  const [from, to] = [certDay(cert.firstAt, lang), certDay(cert.lastAt, lang)];
  const [quests, hours, days] = paper.numbers;
  const rows: [string, string][] = [
    [t.name, cert.name],
    [t.season, String(cert.season)],
    [t.time, from === to ? from : `${from} - ${to}`],
    [quests, String(cert.quests)],
    [hours, hoursOf(cert.minutes)],
    [days, String(cert.days)],
    ...(cert.approvals > 0 ? [[t.approvals, String(cert.approvals)] as [string, string]] : []),
    ...PILLARS.flatMap((p) => (cert.pillars[p] ? [[paper.pillars[p], paper.count(...cert.pillars[p])] as [string, string]] : [])),
    [t.made, certDay(cert.createdAt, lang)],
  ];
  return (
    <AuthScreen welcome={false} title={t.title} lead={t.lead} footer={footer}>
      <dl lang={lang}>
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-5 border-b border-[#2A263C] py-2.5 last:border-0">
            <dt className="flex-shrink-0 text-sm text-[#A09AB8] first-letter:uppercase">{label}</dt>
            <dd className="min-w-0 break-words text-right font-bold tnum">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm leading-relaxed text-[#C9C4DC]">{paper.small(cert)}</p>
    </AuthScreen>
  );
}
