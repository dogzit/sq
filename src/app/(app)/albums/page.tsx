"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { toast } from "sonner";
import { ChevronRight, Images, Play, Plus, Trash2 } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import QuestsNext from "@/components/QuestsNext";
import MediaThumb from "@/components/MediaThumb";
import RecapBanner from "@/components/recap/RecapBanner";
import TopBar from "@/components/TopBar";
import { SkeletonList } from "@/components/Skeleton";
import Sheet from "@/components/Sheet";
import { splitLeadingEmoji } from "@/components/QuestCard";
import { useMonthKey } from "@/lib/clock";
import { ApiError, fetchJson, useSubmissions } from "@/lib/swr";
import { monthName } from "@/lib/time-words";

type MediaType = "IMAGE" | "VIDEO";

interface Album {
  id: string;
  title: string;
  coverUrl: string | null;
  createdAt: string;
  photos: {
    id: string;
    submissionId: string;
    submission: {
      id: string;
      mediaUrl: string;
      mediaType: MediaType;
      caption: string | null;
      quest: { title: string };
    };
  }[];
}

interface Submission {
  id: string;
  mediaUrl: string;
  mediaType: MediaType;
  vetoStatus: string;
  quest?: { title: string };
}

function Media({ url, type, alt }: { url: string; type: MediaType; alt: string }) {
  return (
    <span className="relative block h-full w-full">
      <MediaThumb url={url} type={type} alt={alt} />
      {type === "VIDEO" && <Play size={26} fill="#fff" className="absolute inset-0 m-auto text-white drop-shadow" aria-hidden="true" />}
    </span>
  );
}

const TILT = ["-rotate-6 -translate-x-3", "rotate-3 translate-x-3", "-rotate-1"];

export default function AlbumsPage() {
  const { data, error, isLoading, mutate } = useSWR<{ albums: Album[] }>("/api/albums", (url: string) =>
    fetchJson(url),
  );
  const { submissions, isLoading: subsLoading } = useSubmissions();
  const month = useMonthKey();
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  // In the order they were tapped: that is the order inside the album
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const albums = useMemo(() => data?.albums ?? [], [data]);

  // A photo can be in one album only
  const available = useMemo(() => {
    const used = new Set(albums.flatMap((a) => a.photos.map((p) => p.submissionId)));
    return (submissions as Submission[]).filter((s) => s.vetoStatus === "APPROVED" && !used.has(s.id));
  }, [albums, submissions]);

  function toggle(id: string) {
    setPicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function create() {
    setBusy(true);
    try {
      await fetchJson("/api/albums", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), submissionIds: picked }),
      });
      toast.success("Цомог бэлэн боллоо");
      setCreating(false);
      setTitle("");
      setPicked([]);
      await mutate();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Сүлжээний алдаа");
    } finally {
      setBusy(false);
    }
  }

  async function remove(album: Album) {
    setBusy(true);
    try {
      await fetchJson(`/api/albums/${album.id}`, { method: "DELETE" });
      toast.success("Цомог устлаа. Зургууд чинь түүхэнд үлдсэн.");
      setOpenId(null);
      await mutate();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Сүлжээний алдаа");
    } finally {
      setBusy(false);
    }
  }

  const opened = albums.find((a) => a.id === openId) ?? null;

  function close() {
    setOpenId(null);
    setConfirming(false);
  }

  return (
    <>
      <TopBar
        showBack
        title="Дурсамж"
        rightAction={
          <button onClick={() => setCreating(true)} aria-label="Шинэ цомог" className="press flex h-11 w-11 items-center justify-center rounded-xl bg-volt text-ink">
            <Plus size={22} strokeWidth={2.8} aria-hidden="true" />
          </button>
        }
      />

      <div className="mx-auto max-w-xl px-4 py-5 lg:max-w-none lg:px-8">
        <div className="mb-8 space-y-3 lg:grid lg:grid-cols-[3fr_2fr] lg:gap-4 lg:space-y-0">
          <RecapBanner always />
          <Link href="/recap?tab=month" className="game-card flex min-h-14 items-center gap-3 px-4 py-3 lg:!rounded-[1.5rem] lg:px-5">
            <Images className="size-6 flex-shrink-0 text-neon-pink lg:size-9" aria-hidden="true" />
            <span className="flex-1 text-[15px] font-bold leading-snug lg:text-lg">{monthName(month)}ын зургийн хана</span>
            <ChevronRight size={20} className="text-muted-foreground" aria-hidden="true" />
          </Link>
        </div>
        {isLoading ? (
          <SkeletonList count={3} />
        ) : error ? (
          <div className="py-16 text-center">
            <p className="text-muted-foreground">Цомгуудыг уншиж чадсангүй.</p>
            <button onClick={() => mutate()} className="btn-game-outline mt-5">Дахин оролдох</button>
          </div>
        ) : albums.length === 0 ? (
          <EmptyState title="Хийсэн зүйлсээ нэг дор хадгал" text="Батлагдсан quest-ийнхээ зургуудаас цомог угсарна. Аялал, төрсөн өдөр, багийнхаа долоо хоног, юу ч байж болно.">
            {available.length > 0 ? (
              <button onClick={() => setCreating(true)} className="btn-game">Эхний цомог</button>
            ) : (
              <Link href="/quests" className="btn-game">Эхний зургаа авах</Link>
            )}
          </EmptyState>
        ) : (
          <ul className="grid grid-cols-2 gap-x-5 gap-y-8 pt-3 lg:grid-cols-3 lg:gap-x-8">
            {albums.map((album) => (
              <li key={album.id}>
                <button onClick={() => setOpenId(album.id)} className="press block w-full text-left">
                  <span className="relative mx-auto block aspect-square w-[86%]">
                    {album.photos.slice(0, 3).reverse().map(({ id, submission: s }, i, all) => (
                      <span key={id} className={`absolute inset-0 overflow-hidden rounded-xl border-4 border-white bg-secondary shadow-lg ${TILT[i + 3 - all.length]}`}>
                        <Media url={s.mediaUrl} type={s.mediaType} alt="" />
                      </span>
                    ))}
                  </span>
                  <span className="mt-4 block truncate font-bold">{album.title}</span>
                  <span className="block text-sm text-muted-foreground tnum">{album.photos.length} зураг</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!isLoading && !subsLoading && !error && albums.length === 0 && available.length === 0 && <QuestsNext title="Эхний зураг эндээс гарна" className="mt-6 lg:mt-9" />}
      </div>

      <Sheet open={!!opened} onClose={close} title={opened?.title ?? ""}>
        {opened && (
          <>
            <div className="grid grid-cols-2 gap-3">
              {opened.photos.map(({ id, submission: s }) => (
                <figure key={id}>
                  <a href={s.mediaUrl} target="_blank" rel="noopener noreferrer" className="block aspect-square overflow-hidden rounded-2xl bg-secondary">
                    <Media url={s.mediaUrl} type={s.mediaType} alt={s.caption || s.quest.title} />
                  </a>
                  <figcaption className="mt-1.5 line-clamp-2 text-sm leading-snug">{splitLeadingEmoji(s.quest.title).rest}</figcaption>
                </figure>
              ))}
            </div>
            {confirming ? (
              <div className="mt-6">
                <p className="text-muted-foreground">Цомог устна. Зургууд чинь түүхэнд хэвээр үлдэнэ.</p>
                <div className="mt-3 flex gap-3">
                  <button onClick={() => setConfirming(false)} className="btn-game-outline flex-1">Үлдээх</button>
                  <button onClick={() => remove(opened).then(() => setConfirming(false))} disabled={busy} className="btn-game btn-pink flex-1">Устгах</button>
                </div>
              </div>
            ) : (
              <button onClick={() => setConfirming(true)} className="mx-auto mt-5 flex min-h-11 items-center gap-2 px-3 text-sm text-muted-foreground">
                <Trash2 size={17} aria-hidden="true" /> Цомог устгах
              </button>
            )}
          </>
        )}
      </Sheet>

      <Sheet open={creating} onClose={() => setCreating(false)} title="Шинэ цомог">
        {subsLoading || isLoading ? (
          <SkeletonList count={1} />
        ) : available.length === 0 ? (
          <p className="py-6 text-center text-muted-foreground">Цомогт орох зураг алга. Нэг quest батлуулаад буцаад ирээрэй.</p>
        ) : (
          <>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Цомгийн нэр"
              aria-label="Цомгийн нэр"
              maxLength={60}
              className="h-12 w-full rounded-xl border border-border bg-secondary px-4 text-base outline-none placeholder:text-muted-foreground focus:border-volt"
            />
            <p className="mb-2 mt-4 text-sm text-muted-foreground">Дарааллаар нь дар. Эхний зураг нүүр болно.</p>
            <div className="grid max-h-[42vh] grid-cols-3 gap-2 overflow-y-auto">
              {available.map((s) => {
                const index = picked.indexOf(s.id);
                return (
                  <button
                    key={s.id}
                    onClick={() => toggle(s.id)}
                    aria-pressed={index >= 0}
                    aria-label={s.quest?.title ?? "Зураг"}
                    className={`relative aspect-square overflow-hidden rounded-xl border-4 ${index >= 0 ? "border-volt" : "border-transparent"}`}
                  >
                    <Media url={s.mediaUrl} type={s.mediaType} alt="" />
                    {index >= 0 && <span className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-volt text-sm font-bold text-ink">{index + 1}</span>}
                  </button>
                );
              })}
            </div>
            <button onClick={create} disabled={busy || !title.trim() || picked.length === 0} className="btn-game mt-5 w-full">
              {busy ? "Угсарч байна..." : picked.length ? `${picked.length} зургаар угсрах` : "Зураг сонго"}
            </button>
          </>
        )}
      </Sheet>
    </>
  );
}
