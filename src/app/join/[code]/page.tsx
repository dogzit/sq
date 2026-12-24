import type { Metadata, ResolvingMetadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import AuthScreen from "@/components/auth/AuthScreen";
import OpenInBrowser from "@/components/auth/OpenInBrowser";
import InvitePrize from "@/components/InvitePrize";
import { isLobbyMember } from "@/lib/access";
import { getSessionUser } from "@/lib/auth";
import { OLDEST_BY_CODE } from "@/lib/classroom-rules";
import { INVITE_MARK, joinQuery } from "@/lib/invite-rules";
import { inviterOf } from "@/lib/invites";
import { lobbyByCode } from "@/lib/lobbies";
import { ageFromBirthDate } from "@/lib/mongolia-time";
import { rateLimitByIp } from "@/lib/rate-limit";
import JoinButton from "./JoinButton";

type Props = { params: Promise<{ code: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** The page and its preview both ask. A whole class behind one school address scans the same poster. */
const findTeam = cache(async (code: string) => {
  const { success } = await rateLimitByIp({ headers: await headers() }, "join-page", { maxRequests: 200, windowMs: 10 * 60_000 });
  return success && /^[a-z2-9]{6}$/i.test(code) ? lobbyByCode(code) : null;
});

export async function generateMetadata({ params }: Props, parent: ResolvingMetadata): Promise<Metadata> {
  const team = await findTeam((await params).code);
  const title = team ? `«${team.name}» ${team.kind === "CLASSROOM" ? "ангид" : "багт"} нэгдээрэй` : "Багт нэгдэх";
  const description = team?.kind === "FAMILY" ? "Өдөр бүр гэр бүлээрээ хамт хийх жижиг даалгавар ирнэ." : "Өдөр бүр бодит даалгавар хийж, найзуудтайгаа хамт боссыг унагана.";
  // An own openGraph replaces everything of the layout, the picture too
  const { siteName, locale, images } = (await parent).openGraph ?? {};
  return { title, description, robots: { index: false }, openGraph: { title, description, type: "website", siteName, locale, images } };
}

/** Opened from a link or a QR code. Shows the name of the team and how many people it has, and nobody's name or face. */
export default async function JoinPage({ params, searchParams }: Props) {
  const [{ code }, { by }] = await Promise.all([params, searchParams]);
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
  const inClass = team.kind === "CLASSROOM";
  const family = team.kind === "FAMILY";
  // Only a new player who comes from a friend. Somebody with an account is not new any more.
  const mark = !user && typeof by === "string" && INVITE_MARK.test(by) && (await inviterOf(upper, by)) ? by : "";
  const tooOld = inClass && !!user && (ageFromBirthDate(user.birthDate) ?? 0) > OLDEST_BY_CODE;
  return (
    <AuthScreen
      title={`«${team.name}» ${family ? "таныг" : "чамайг"} дуудаж байна`}
      lead={family
        ? `${team._count.members} хүнтэй гэр бүлийн баг. Өдөр бүр гэртээ хамт хийх жижиг даалгавар ирнэ, хамтдаа боссыг унагана.`
        : inClass
        ? `${team.school}, ${team._count.members} хүнтэй анги.${team.approvedAt ? " Админ шалгасан." : ""} Өдөр бүр бодит даалгавар хийж, ангиараа боссыг унагана.`
        : `${team._count.members} хүнтэй баг. Өдөр бүр бодит даалгавар хийж, хамтдаа боссыг унагана.`}
      footer={!user && !full && !tooOld && (
        <>
          Бүртгэлтэй юу?{" "}
          <Link href={`/login${joinQuery(upper, mark)}`} className="inline-flex min-h-11 items-center font-bold text-[#C8FF3D]">Нэвтрээд нэгдэх</Link>
        </>
      )}
    >
      <OpenInBrowser />
      {inClass && !full && !tooOld && (
        <p className="mb-5 text-[15px] leading-relaxed text-[#C9C4DC]">
          Энд илгээсэн зургийг чинь ангийнхан, багш хоёр харна. Багш зохисгүй зургийг устгаж чадна. Ангид чат, байршил байхгүй. Чиний нэр ангиудын чансаанд гарахгүй.
        </p>
      )}
      {family && !full && (
        <p className="mb-5 text-[15px] leading-relaxed text-[#C9C4DC]">
          Энд илгээсэн зургийг зөвхөн гэр бүлийнхэн чинь харна. Гишүүд бие биеийнхээ өөр багийн зураг, чат, байршлыг харахгүй.
        </p>
      )}
      {tooOld ? (
        <p className="leading-relaxed text-[#C9C4DC]">Энэ код сурагчдад зориулагдсан. Та багш бол ангийн багшаас нь хэрэглэгчийн нэрээр тань урихыг хүсээрэй.</p>
      ) : full ? (
        <p className="leading-relaxed text-[#C9C4DC]">{inClass ? "Энэ анги дүүрсэн байна. Багшдаа хэлээрэй." : "Энэ баг дүүрсэн байна. Ахлагчаас нь зай гаргахыг хүсээрэй."}</p>
      ) : user ? (
        <JoinButton code={upper} />
      ) : (
        <>
          {mark && (
            <InvitePrize faces={[{ displayName: "Чи" }, { displayName: "Найз" }]} className="mb-5 bg-[#221F33]">
              Багийнхаа эхний quest-ийг хиймэгц чи, чамайг урьсан найз хоёулаа ижил бугуйвчтай болно.
            </InvitePrize>
          )}
          <Link href={`/register${joinQuery(upper, mark)}`} className="btn-game block w-full !py-4 text-center text-base">Бүртгүүлээд нэгдэх</Link>
        </>
      )}
    </AuthScreen>
  );
}
