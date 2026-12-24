import type { Metadata } from "next";
import { unstable_cache } from "next/cache";
import Landing from "@/components/landing/Landing";
import { getImpact } from "@/lib/impact";
import { COPY, readLang } from "@/lib/landing-copy";

type Props = { searchParams: Promise<{ lang?: string | string[] }> };

const cachedImpact = unstable_cache(() => getImpact(), ["impact-2"], { revalidate: 3600 });

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const t = COPY[readLang((await searchParams).lang)];
  return { title: { absolute: `SideQuest. ${t.title}` }, description: t.lead };
}

export default async function Home({ searchParams }: Props) {
  const lang = readLang((await searchParams).lang);
  // The page must open even when the database does not answer
  const impact = await cachedImpact().catch(() => null);
  return <Landing lang={lang} stats={impact && { quests: impact.quests, hours: impact.hours, doers: impact.doers, kind: impact.pillars.KIND }} />;
}
