"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import TopBar from "@/components/TopBar";
import { SkeletonList } from "@/components/Skeleton";
import { AnimatedList, AnimatedItem } from "@/components/AnimatedList";
import { ApiError, fetchJson, useSubmissions } from "@/lib/swr";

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
  return type === "VIDEO" ? (
    <video src={url} className="w-full h-full object-cover" muted playsInline preload="metadata" />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={alt} loading="lazy" className="w-full h-full object-cover" />
  );
}

export default function AlbumsPage() {
  const { data, error, isLoading, mutate } = useSWR<{ albums: Album[] }>("/api/albums", (url: string) =>
    fetchJson(url),
  );
  const { submissions, isLoading: subsLoading } = useSubmissions();
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  // In the order they were tapped: that is the order inside the album
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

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
      toast.success("Album үүслээ!");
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
    if (!confirm(`"${album.title}" album-ыг устгах уу? Зургууд тань хэвээр үлдэнэ.`)) return;
    setBusy(true);
    try {
      await fetchJson(`/api/albums/${album.id}`, { method: "DELETE" });
      toast.success("Album устлаа");
      setOpenId(null);
      await mutate();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Сүлжээний алдаа");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <TopBar
        showBack
        title="Albums"
        rightAction={
          <button
            onClick={() => setCreating((v) => !v)}
            className="text-xs px-3 py-1.5 rounded-full font-semibold bg-neon-purple/15 text-neon-purple"
          >
            {creating ? "Болих" : "+ Шинэ"}
          </button>
        }
      />

      <AnimatedList className="px-4 py-4 space-y-4 max-w-2xl mx-auto pb-24">
        {creating && (
          <AnimatedItem>
            <div className="game-card p-4 space-y-3">
              <h3 className="font-display text-sm font-semibold">Шинэ album</h3>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Album-ын нэр"
                aria-label="Album-ын нэр"
                maxLength={60}
                className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-neon-purple/40 focus:border-neon-purple transition-all placeholder:text-muted-foreground/50"
              />
              {subsLoading || isLoading ? (
                <SkeletonList count={1} />
              ) : available.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Album-д оруулах батлагдсан зураг алга
                </p>
              ) : (
                <>
                  <p className="text-xs text-muted-foreground">
                    Батлагдсан зургуудаа дарааллаар нь сонго. Эхний зураг cover болно.
                  </p>
                  <div className="grid grid-cols-3 gap-2 max-h-[50vh] overflow-y-auto">
                    {available.map((s) => {
                      const index = picked.indexOf(s.id);
                      return (
                        <button
                          key={s.id}
                          onClick={() => toggle(s.id)}
                          aria-pressed={index >= 0}
                          aria-label={s.quest?.title ?? "Зураг"}
                          className={`relative aspect-square rounded-xl overflow-hidden border-2 transition-all ${
                            index >= 0 ? "border-neon-purple" : "border-transparent"
                          }`}
                        >
                          <Media url={s.mediaUrl} type={s.mediaType} alt="" />
                          {index >= 0 && (
                            <span className="absolute top-1 right-1 w-6 h-6 rounded-full bg-neon-purple text-white text-xs font-bold flex items-center justify-center">
                              {index + 1}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
              <button
                onClick={create}
                disabled={busy || !title.trim() || picked.length === 0}
                className="btn-game w-full text-sm disabled:opacity-50"
              >
                {busy ? "..." : `Үүсгэх (${picked.length})`}
              </button>
            </div>
          </AnimatedItem>
        )}

        {isLoading ? (
          <SkeletonList count={3} />
        ) : error ? (
          <AnimatedItem>
            <div className="game-card p-8 text-center space-y-3">
              <p className="text-sm text-muted-foreground">Album-уудыг уншиж чадсангүй</p>
              <button onClick={() => mutate()} className="btn-game-outline text-sm px-4">
                Дахин оролдох
              </button>
            </div>
          </AnimatedItem>
        ) : albums.length === 0 ? (
          <AnimatedItem>
            <div className="game-card p-10 text-center">
              <div className="emoji-ring mx-auto mb-4 w-16 h-16 text-2xl">🖼️</div>
              <h3 className="font-display text-base font-bold mb-1">Album алга</h3>
              <p className="text-sm text-muted-foreground">
                Батлагдсан quest-ийн зургуудаасаа эхний album-аа үүсгээрэй.
              </p>
            </div>
          </AnimatedItem>
        ) : (
          albums.map((album) => {
            const open = openId === album.id;
            return (
              <AnimatedItem key={album.id}>
                <div className="game-card overflow-hidden">
                  <button
                    onClick={() => setOpenId(open ? null : album.id)}
                    aria-expanded={open}
                    className="w-full p-3 flex items-center gap-3 text-left"
                  >
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-secondary flex items-center justify-center flex-shrink-0">
                      {album.coverUrl ? (
                        <Media url={album.coverUrl} type="IMAGE" alt="" />
                      ) : (
                        <span className="text-xl">🎥</span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold truncate">{album.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {album.photos.length} зураг · {new Date(album.createdAt).toLocaleDateString("mn-MN")}
                      </div>
                    </div>
                    <span className="text-muted-foreground">{open ? "▴" : "▾"}</span>
                  </button>
                  {open && (
                    <div className="px-3 pb-3 space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        {album.photos.map(({ id, submission: s }) => (
                          <figure key={id} className="space-y-1">
                            <a
                              href={s.mediaUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block aspect-square rounded-xl overflow-hidden bg-secondary"
                            >
                              <Media url={s.mediaUrl} type={s.mediaType} alt={s.caption || s.quest.title} />
                            </a>
                            <figcaption className="text-[11px] text-muted-foreground truncate">
                              {s.quest.title}
                            </figcaption>
                          </figure>
                        ))}
                      </div>
                      <button
                        onClick={() => remove(album)}
                        disabled={busy}
                        className="w-full py-2 text-xs font-medium text-muted-foreground hover:text-destructive transition-colors disabled:opacity-50"
                      >
                        Album устгах
                      </button>
                    </div>
                  )}
                </div>
              </AnimatedItem>
            );
          })
        )}
      </AnimatedList>
    </>
  );
}
