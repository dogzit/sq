"use client";

import { useState } from "react";
import { Copy, RefreshCw, Share2 } from "lucide-react";
import { toast } from "sonner";
import { askConfirm } from "@/components/Confirm";
import QrCode from "@/components/QrCode";
import Sheet from "@/components/Sheet";
import type { TeamKind } from "@/lib/classroom-rules";
import { ApiError, fetchJson } from "@/lib/swr";

const post = (url: string, body?: object) =>
  fetchJson(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });

export const joinLink = (code: string) => `${window.location.origin}/join/${code}`;

/** Copy, and say so. Some browsers inside other apps refuse, so the text stays visible on the screen. */
export async function copyText(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error("Хуулж чадсангүй. Кодоо гараар бичээрэй");
  }
}

interface Team {
  id: string;
  name: string;
  code: string;
  kind: TeamKind;
}

/** The phone's own share sheet, or the clipboard where there is none. */
export async function shareTeam(team: Team) {
  const url = joinLink(team.code);
  if (!navigator.share) return copyText(url, "Холбоос хуулагдлаа!");
  await navigator.share({ text: `SideQuest дээр "${team.name}" ${team.kind === "CLASSROOM" ? "ангид" : "багт"} нэгдээрэй`, url }).catch(() => {});
}

const SHEET: Record<TeamKind, { title: string; scan: string }> = {
  TEAM: { title: "Багтаа урих", scan: "Найз чинь утасныхаа камераар уншуулаад шууд нэгдэнэ." },
  FAMILY: { title: "Гэр бүлийнхнээ урих", scan: "Ээж, аав, ах, эгч, дүү чинь утасныхаа камераар уншуулаад бүртгүүлнэ." },
  CLASSROOM: { title: "Ангидаа урих", scan: "Сурагч утасныхаа камераар уншуулаад бүртгүүлнэ." },
};

/** Every way to bring somebody into a team: a QR code to scan, a link to send, or a name. */
export default function InviteSheet({ open, onClose, team, canManage, onChange }: {
  open: boolean;
  onClose: () => void;
  team: Team;
  canManage: boolean;
  onChange: () => void;
}) {
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const inClass = team.kind === "CLASSROOM";

  async function run(work: () => Promise<void>) {
    setBusy(true);
    try {
      await work();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Сүлжээний алдаа");
    } finally {
      setBusy(false);
    }
  }

  function invite(e: React.FormEvent) {
    e.preventDefault();
    const name = username.trim().replace(/^@/, "");
    if (!name) return;
    run(async () => {
      await post("/api/lobbies/invite", { lobbyId: team.id, username: name });
      toast.success(`@${name} руу урилга явлаа`);
      setUsername("");
    });
  }

  async function renew() {
    const yes = await askConfirm({
      title: inClass ? "Ангийн кодыг солих уу?" : "Багийн кодыг солих уу?",
      text: `Хуучин код, холбоос, ${inClass ? "хэвлэсэн зурагт хуудас" : "QR"} ажиллахаа болино. Одоо орчихсон хүмүүст нөлөөлөхгүй.`,
      yes: "Солих",
    });
    if (!yes) return;
    run(async () => {
      await post(`/api/lobbies/${team.id}/code`);
      toast.success("Шинэ кодтой боллоо");
      onChange();
    });
  }

  return (
    <Sheet open={open} onClose={onClose} title={SHEET[team.kind].title}>
      {open && (
        <div className="flex flex-col items-center">
          <QrCode text={joinLink(team.code)} label={`${team.name} ${inClass ? "ангид" : "багт"} нэгдэх QR код`} className="w-52 rounded-2xl" />
          <p className="mt-3 text-center text-[15px] leading-snug text-muted-foreground">{SHEET[team.kind].scan}</p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-[0.18em]">{team.code}</p>
        </div>
      )}
      <div className="mt-4 flex gap-3">
        <button onClick={() => copyText(joinLink(team.code), "Холбоос хуулагдлаа!")} aria-label="Холбоос хуулах" className="btn-game-outline inline-flex flex-1 items-center justify-center gap-2">
          <Copy size={18} aria-hidden="true" /> Хуулах
        </button>
        <button onClick={() => shareTeam(team)} className="btn-game inline-flex flex-1 items-center justify-center gap-2">
          <Share2 size={18} aria-hidden="true" /> Илгээх
        </button>
      </div>

      <form onSubmit={invite} className="mt-6">
        <label htmlFor="invite-name" className="text-sm font-semibold">{inClass ? "Хамтран ажиллах багшийг нэрээр нь" : "SideQuest-тэй бол нэрээр нь"}</label>
        <div className="mt-1.5 flex gap-2.5">
          <input
            id="invite-name"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="@username"
            autoCapitalize="none"
            autoComplete="off"
            className="min-w-0 flex-1 rounded-xl border border-border bg-secondary px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-volt/40 placeholder:text-muted-foreground"
          />
          <button type="submit" disabled={busy || !username.trim()} className="btn-game">Урих</button>
        </div>
      </form>

      {canManage && (
        <button onClick={renew} disabled={busy} className="mx-auto mt-4 flex min-h-12 items-center gap-2 px-4 text-sm font-semibold text-muted-foreground hover:text-foreground disabled:opacity-50">
          <RefreshCw size={17} aria-hidden="true" /> Код солих
        </button>
      )}
    </Sheet>
  );
}
