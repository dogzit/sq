"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { House, Lock, School, Send, Users } from "lucide-react";
import { toast } from "sonner";
import ClassFields, { field, type ClassForm } from "@/components/classroom/ClassFields";
import Soon from "@/components/Soon";
import { shareClassPage } from "@/components/classroom/share";
import { isClosed } from "@/lib/features";
import { isMinor } from "@/lib/legal";
import { FAMILY_NAME, TEAM_SIZE } from "@/lib/classroom-rules";
import { ApiError, fetchJson, useLobbies, useUser } from "@/lib/swr";

const KINDS = [
  { key: "friends", label: "Найзууд", icon: Users },
  { key: "family", label: "Гэр бүл", icon: House },
  { key: "class", label: "Анги", icon: School },
] as const;
export type Kind = (typeof KINDS)[number]["key"];
export const isKind = (v: unknown): v is Kind => KINDS.some((k) => k.key === v);

const DONE: Record<Kind, string> = {
  friends: "Баг үүслээ! Одоо найзуудаа урь",
  family: "Баг үүслээ! Одоо гэр бүлийнхнээ урь",
  class: "Анги үүслээ! Админ удахгүй шалгана",
};

/** The form for a new team of friends or family, or for a school class when a teacher fills it in. */
export default function CreateGroup({ first, focus = true, className = "mt-4" }: { first: Kind; focus?: boolean; className?: string }) {
  const router = useRouter();
  const { user } = useUser();
  const { mutate } = useLobbies();
  const [kind, setKind] = useState<Kind>(first);
  const [names, setNames] = useState<Record<Kind, string>>({ friends: "", family: FAMILY_NAME, class: "" });
  const [classroom, setClassroom] = useState<ClassForm>({ school: "", note: "" });
  const [busy, setBusy] = useState(false);
  const inClass = kind === "class";
  const noClasses = isClosed("classes", user);
  const name = names[kind];

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { lobby } = await fetchJson("/api/lobbies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, ...(inClass && { classroom }), ...(kind === "family" && { family: true }) }),
      });
      toast.success(DONE[kind]);
      mutate();
      router.push(`/lobbies/${lobby.id}`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Сүлжээний алдаа");
      setBusy(false);
    }
  }

  return (
    <div className={`@container ${className}`}>
      <div role="radiogroup" aria-label="Хэнтэй хамт" className="grid grid-cols-3 gap-1 rounded-2xl bg-secondary p-1">
        {KINDS.map(({ key, label, icon: Icon }) => (
          <button key={key} role="radio" aria-checked={kind === key} onClick={() => setKind(key)} className={`relative isolate inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-xl text-[15px] font-bold transition-colors ${kind === key ? "text-ink" : "text-muted-foreground"}`}>
            {kind === key && <motion.span layoutId="group-kind" className="absolute inset-0 -z-10 rounded-xl bg-volt" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            {key === "class" && noClasses ? <Lock size={17} className="hidden @xs:block" aria-hidden="true" /> : <Icon size={19} className="hidden @xs:block" aria-hidden="true" />} {label}
          </button>
        ))}
      </div>

      {inClass && noClasses ? (
        <Soon bare feature="classes" title="Ангиараа тоглодог болно" text="Багш нэг кодоор ангиа оруулна, ангиараа босстой тулалдана. Хөгжүүлж байна. Эхлээд хэдэн ангитай туршаад, дараа нь бүгдэд нээнэ.">
          <Link href="/class" className="btn-game-outline">Ямар байх вэ?</Link>
          <button onClick={() => setKind("friends")} className="btn-game">Найзуудаараа эхлэх</button>
        </Soon>
      ) : inClass && user && isMinor(user.birthDate && new Date(user.birthDate)) ? (
        <div className="mt-5">
          <h3 className="font-display text-xl font-extrabold leading-tight">Ангийг багш нь үүсгэдэг</h3>
          <p className="mt-2 text-[15px] leading-snug text-muted-foreground">Энэ хуудсыг ангийн багшдаа явуул. Багш чинь анги үүсгээд, бүгдийг чинь нэг кодоор оруулна.</p>
          <button onClick={shareClassPage} className="btn-game mt-4 inline-flex w-full items-center justify-center gap-2">
            <Send size={19} aria-hidden="true" /> Багшдаа явуулах
          </button>
        </div>
      ) : (
        <form onSubmit={create} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold" htmlFor="lobby-name">{inClass ? "Ангийн нэр" : "Багийн нэр"}</label>
            <input id="lobby-name" autoFocus={focus} value={name} onChange={(e) => setNames({ ...names, [kind]: e.target.value })} required maxLength={50} placeholder={inClass ? "10А" : "10Б Шөнийн баг"} className={field} />
          </div>
          {kind === "family" && (
            <p className="text-[15px] leading-snug">Гэр бүлийнхнээ холбоосоор урина. Өдөр бүр гэртээ хамт хийх quest ирнэ. Зургийг нь зөвхөн гэр бүлийнхэн чинь харна.</p>
          )}
          {inClass && (
            <>
              <ClassFields value={classroom} onChange={setClassroom} />
              <p className="text-[15px] leading-snug">
                Админ шалгатал {TEAM_SIZE} хүн орно, дараа нь бүх анги. Анги, сургуулийн нэр ангиудын чансаанд гарна, хүний нэр гарахгүй.{" "}
                <Link href="/class" className="font-semibold underline underline-offset-4">Яаж ажилладаг вэ?</Link>
              </p>
            </>
          )}
          <button type="submit" disabled={busy || !name.trim()} className="btn-game w-full">{busy ? "Үүсгэж байна..." : inClass ? "Анги үүсгэх" : "Үүсгэх"}</button>
        </form>
      )}
    </div>
  );
}
