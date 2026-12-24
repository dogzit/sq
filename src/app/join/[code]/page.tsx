import type { Metadata, ResolvingMetadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import AuthScreen from "@/components/auth/AuthScreen";
import OpenInBrowser from "@/components/auth/OpenInBrowser";
import { isLobbyMember } from "@/lib/access";
import { getSessionUser } from "@/lib/auth";
import { lobbyByCode } from "@/lib/lobbies";
import { rateLimitByIp } from "@/lib/rate-limit";
import JoinButton from "./JoinButton";

type Props = { params: Promise<{ code: string }> };

/** The page and its preview both ask. A whole class behind one school address scans the same poster. */
const findTeam = cache(async (code: string) => {
  const { success } = await rateLimitByIp({ headers: await headers() }, "join-page", { maxRequests: 200, windowMs: 10 * 60_000 });
  return success && /^[a-z2-9]{6}$/i.test(code) ? lobbyByCode(code) : null;
});

export async function generateMetadata({ params }: Props, parent: ResolvingMetadata): Promise<Metadata> {
  const team = await findTeam((await params).code);
  const title = team ? `«${team.name}» багт нэгдээрэй` : "Багт нэгдэх";
  const description = "Өдөр бүр бодит даалгавар хийж, найзуудтайгаа хамт боссыг унагана.";
  // An own openGraph replaces everything of the layout, the picture too
  const { siteName, locale, images } = (await parent).openGraph ?? {};
  return { title, description, robots: { index: false }, openGraph: { title, description, type: "website", siteName, locale, images } };
}

/** Opened from a link or a QR code. Shows the name of the team and how many people it has, and nobody's name or face. */
export default async function JoinPage({ params }: Props) {
  const { code } = await params;
  const [team, user] = await Promise.all([findTeam(code), getSessionUser()]);

  if (!team) {
    return (
      <AuthScreen title="Ийм баг олдсонгүй" lead="Код нь солигдсон эсвэл баг хаагдсан байж магадгүй. Найзаасаа шинэ холбоос аваарай.">
        <Link href={user ? "/lobbies" : "/"} className="btn-game block w-full !py-4 text-center text-base">{user ? "Миний баг" : "SideQuest гэж юу вэ?"}</Link>
      </AuthScreen>
    );
  }
  if (user && !user.need && (await isLobbyMember(user.id, team.id))) redirect(`/lobbies/${team.id}`);

  const upper = code.toUpperCase();
  const full = team._count.members >= team.maxMembers;
  return (
    <AuthScreen
      title={`«${team.name}» чамайг дуудаж байна`}
      lead={`${team._count.members} хүнтэй баг. Өдөр бүр бодит даалгавар хийж, хамтдаа боссыг унагана.`}
      footer={!user && !full && (
        <>
          Бүртгэлтэй юу?{" "}
          <Link href={`/login?join=${upper}`} className="inline-flex min-h-11 items-center font-bold text-[#C8FF3D]">Нэвтрээд нэгдэх</Link>
        </>
      )}
    >
      <OpenInBrowser />
      {full ? (
        <p className="leading-relaxed text-[#C9C4DC]">Энэ баг дүүрсэн байна. Ахлагчаас нь зай гаргахыг хүсээрэй.</p>
      ) : user ? (
        <JoinButton code={upper} />
      ) : (
        <Link href={`/register?join=${upper}`} className="btn-game block w-full !py-4 text-center text-base">Бүртгүүлээд нэгдэх</Link>
      )}
    </AuthScreen>
  );
}
