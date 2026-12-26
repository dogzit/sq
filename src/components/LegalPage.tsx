import Link from "next/link";
import BackButton from "@/components/BackButton";
import SectionList from "@/components/SectionList";
import { CONTACT_EMAIL, CONTACT_PHONE, LEGAL_DATE } from "@/lib/legal";
import type { LegalSection } from "@/lib/legal-text";

/** Terms and privacy policy: plain reading pages, open to everyone. */
export default function LegalPage({ title, lead, sections, other }: {
  title: string;
  lead: string;
  sections: LegalSection[];
  other: { href: string; label: string };
}) {
  return (
    <main lang="mn" className="dark min-h-app bg-[#0B0A12] text-[#F1EFF9]">
      <div className="mx-auto max-w-2xl px-5 pb-20 lg:grid lg:max-w-5xl lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-x-14">
        <header className="flex h-16 items-center justify-between text-sm font-semibold lg:col-span-2">
          <div className="flex items-center">
            <BackButton />
            <Link href="/" className="inline-flex h-11 items-center px-1 font-display text-base font-bold">SideQuest</Link>
          </div>
          <Link href={other.href} className="inline-flex h-11 items-center px-2 underline underline-offset-4">{other.label}</Link>
        </header>

        <div className="lg:col-span-2 lg:pb-4">
          <h1 className="mt-6 font-display text-[clamp(2rem,8vw,3.2rem)] font-black leading-[1.05] [text-wrap:balance] lg:text-6xl">{title}</h1>
          <p className="mt-4 text-[17px] leading-relaxed text-[#C9C4DC]">{lead}</p>
        </div>

        <div className="hidden pt-10 lg:block"><SectionList label="Гарчиг" sections={sections.map(({ id, title }) => ({ id, title }))} /></div>

        <div>
          {sections.map((s) => (
            <section key={s.id} id={s.id} className="mt-11 scroll-mt-6">
              <h2 className="font-display text-xl font-bold">{s.title}</h2>
              {s.text && (
                <div className="mt-3 space-y-3 text-[17px] leading-relaxed text-[#C9C4DC]">
                  {s.text.map((p) => <p key={p}>{p}</p>)}
                </div>
              )}
              {s.rows && (
                <dl className="mt-3">
                  {s.rows.map(([name, about]) => (
                    <div key={name} className="border-b border-[#2A263C] py-3.5 last:border-0">
                      <dt className="font-bold leading-snug">{name}</dt>
                      <dd className="mt-1 leading-relaxed text-[#C9C4DC]">
                        {about === CONTACT_EMAIL && about ? (
                          <a href={`mailto:${about}`} className="inline-flex min-h-11 items-center underline underline-offset-4">{about}</a>
                        ) : about === CONTACT_PHONE && about ? (
                          <a href={`tel:${about.replace(/[^+\d]/g, "")}`} className="inline-flex min-h-11 items-center underline underline-offset-4 tnum">{about}</a>
                        ) : about}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>
          ))}

          <p className="mt-14 text-sm text-[#A09AB8] tnum">Хүчинтэй болсон: {LEGAL_DATE}</p>
        </div>
      </div>
    </main>
  );
}
