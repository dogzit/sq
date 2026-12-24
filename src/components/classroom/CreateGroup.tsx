"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { School, Send, Users } from "lucide-react";
import { toast } from "sonner";
import ClassFields, { field, type ClassForm } from "@/components/classroom/ClassFields";
import { shareClassPage } from "@/components/classroom/share";
import { isMinor } from "@/lib/legal";
import { TEAM_SIZE } from "@/lib/classroom-rules";
import { ApiError, fetchJson, useLobbies, useUser } from "@/lib/swr";

const KINDS = [
  { key: "friends", label: "Найзууд", icon: Users },
  { key: "class", label: "Анги", icon: School },
] as const;
type Kind = (typeof KINDS)[number]["key"];

/** The form for a new team of friends, or for a school class when a teacher fills it in. */
export default function CreateGroup({ first }: { first: Kind }) {
  const router = useRouter();
  const { user } = useUser();
  const { mutate } = useLobbies();
  const [kind, setKind] = useState<Kind>(first);
  const [name, setName] = useState("");
  const [classroom, setClassroom] = useState<ClassForm>({ school: "", note: "" });
  const [busy, setBusy] = useState(false);
  const inClass = kind === "class";

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { lobby } = await fetchJson("/api/lobbies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, ...(inClass && { classroom }) }),
      });
      toast.success(inClass ? "Анги үүслээ! Админ удахгүй шалгана" : "Баг үүслээ! Одоо найзуудаа урь");
      mutate();
      router.push(`/lobbies/${lobby.id}`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Сүлжээний алдаа");
      setBusy(false);
    }
  }

  return (
    <div className="mt-4">
      <div role="radiogroup" aria-label="Хэнтэй хамт" className="grid grid-cols-2 gap-1 rounded-2xl bg-secondary p-1">
        {KINDS.map(({ key, label, icon: Icon }) => (
          <button key={key} role="radio" aria-checked={kind === key} onClick={() => setKind(key)} className={`relative isolate inline-flex min-h-12 items-center justify-center gap-2 rounded-xl text-[15px] font-bold transition-colors ${kind === key ? "text-ink" : "text-muted-foreground"}`}>
            {kind === key && <motion.span layoutId="group-kind" className="absolute inset-0 -z-10 rounded-xl bg-volt" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            <Icon size={19} aria-hidden="true" /> {label}
          </button>
        ))}
      </div>

      {inClass && user && isMinor(user.birthDate && new Date(user.birthDate)) ? (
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
            <input id="lobby-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} required maxLength={50} placeholder={inClass ? "10А" : "10Б Шөнийн баг"} className={field} />
          </div>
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
