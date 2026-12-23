"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useAdmin } from "@/lib/admin/AdminProvider";
import { adminMutate } from "@/lib/admin/api";
import type { QuestCreatePayload } from "@/lib/admin/types";
import { Sparkles, TimerOff } from "lucide-react";
import QuestCreateModal from "@/components/admin/QuestCreateModal";
import PillarIcon from "@/components/PillarIcon";
import { AddButton, DeleteButton, Empty, Row } from "@/components/admin/ui";
import { DIFFICULTY_MN, pillarOf } from "@/lib/pillars";

export default function AdminQuestsPage() {
  const { data, reload, requestDelete } = useAdmin();
  const [creatingQuest, setCreatingQuest] = useState(false);
  const [generating, setGenerating] = useState(false);

  if (!data) return null;

  async function handleExpireQuest(questId: string) {
    try {
      const res = await adminMutate("PUT", { type: "quest", id: questId, status: "EXPIRED" });
      if (!res.ok) {
        toast.error("Шинэчлэхэд алдаа гарлаа");
        return;
      }
      toast.success("Quest хугацаа дууслаа");
      reload();
    } catch {
      toast.error("Сүлжээний алдаа гарлаа");
    }
  }

  async function handleCreateQuest(quest: QuestCreatePayload) {
    try {
      const res = await adminMutate("POST", { type: "quest", ...quest });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error || "Quest үүсгэхэд алдаа гарлаа");
        return;
      }
      toast.success("Quest үүсгэлээ");
      setCreatingQuest(false);
      reload();
    } catch {
      toast.error("Сүлжээний алдаа гарлаа");
    }
  }

  async function handleGenerateQuests() {
    setGenerating(true);
    try {
      const res = await fetch("/api/cron/ai-daily-quests", { method: "POST" });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(d.error || `Quest үүсгэхэд алдаа: HTTP ${res.status}`);
        return;
      }
      if (d.lobbies === 0) {
        toast.error("Идэвхтэй lobby алга");
        return;
      }
      if (d.inserted === 0) {
        toast.error(
          "AI quest үүсгэж чадсангүй. API key эсвэл хязгаараа шалгана уу",
        );
        return;
      }
      const expected = (d.lobbies ?? 0) * (d.requestedPerLobby ?? 0);
      if (expected > 0 && d.inserted < expected) {
        toast.warning(
          `${d.inserted}/${expected} AI quest үүсгэлээ — заримд нь алдаа гарсан`,
        );
      } else {
        toast.success(`${d.inserted} AI quest үүсгэлээ (${d.lobbies} lobby)`);
      }
      reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Сүлжээний алдаа гарлаа");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <>
      {creatingQuest && (
        <QuestCreateModal
          lobbies={data.lobbies}
          onClose={() => setCreatingQuest(false)}
          onSave={handleCreateQuest}
        />
      )}

      <div className="mx-auto max-w-2xl">
        <div className="flex flex-wrap gap-2">
          <AddButton onClick={() => setCreatingQuest(true)}>Шинэ quest</AddButton>
          <button onClick={handleGenerateQuests} disabled={generating} className="btn-game-outline inline-flex items-center gap-2">
            <Sparkles size={18} aria-hidden="true" /> {generating ? "AI бодож байна..." : "AI-аар бүх багт"}
          </button>
        </div>
        {data.activeQuests.length === 0 ? (
          <Empty>Нээлттэй quest алга.</Empty>
        ) : (
          <ul className="mt-3">
            {data.activeQuests.map((q) => (
              <Row
                key={q.id}
                lead={<span data-pillar={pillarOf(q)} className="pillar-solid flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl"><PillarIcon pillar={pillarOf(q)} size={20} /></span>}
                title={q.title}
                detail={`${q.lobby?.name ?? "Бүгдэд"}${q.questType === "EMERGENCY" ? ", яаралтай" : ""}${q.isAiGenerated ? ", AI бичсэн" : ""}`}
                meta={<><span>{DIFFICULTY_MN[q.difficulty]}</span><span>{q.xpReward} XP</span><span>{q._count.submissions} зураг</span></>}
              >
                <button onClick={() => handleExpireQuest(q.id)} aria-label={`${q.title} хаах`} title="Хугацааг нь дуусгах" className="press flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground hover:text-foreground"><TimerOff size={18} aria-hidden="true" /></button>
                <DeleteButton onClick={() => requestDelete({ type: "quest", id: q.id, name: q.title })} name={q.title} />
              </Row>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
