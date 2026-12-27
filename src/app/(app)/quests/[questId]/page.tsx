"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import TopBar from "@/components/TopBar";
import { motion } from "framer-motion";
import { Camera, Check, Clock, Coins, Dices, Globe, Heart, Hourglass, ImagePlus, PartyPopper, Pencil, Sparkles, Timer, Trash2, Users, X, Zap } from "lucide-react";
import { AnimatedList, AnimatedItem } from "@/components/AnimatedList";
import { askConfirm } from "@/components/Confirm";
import DiceSheet from "@/components/DiceSheet";
import EmptyState from "@/components/EmptyState";
import PillarIcon from "@/components/PillarIcon";
import { Difficulty, formatTimeLeft, splitLeadingEmoji } from "@/components/QuestCard";
import { eventById } from "@/lib/events";
import { buzz } from "@/lib/haptics";
import { PILLAR_INFO, pillarOf } from "@/lib/pillars";
import { ApiError, fetchJson, useShop, useUser } from "@/lib/swr";
import { CLASS_INFO } from "@/lib/character-class";
import { toast } from "sonner";
import { fitWidth } from "@/lib/media-url";
import { verifyTakenToday } from "@/lib/photo-date";
import { isOffline, reportError } from "@/lib/report-error";
import { shrinkPhoto } from "@/lib/shrink-photo";
import MediaThumb from "@/components/MediaThumb";
import QuestsNext from "@/components/QuestsNext";
import HowToProve from "@/components/quest/HowToProve";
import SubmissionComments, { type SubmissionComment } from "@/components/quest/SubmissionComments";
import SafetyMenu from "@/components/SafetyMenu";
import UserAvatar from "@/components/UserAvatar";
import Link from "next/link";

const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const MAX_PHOTOS = 10; // including the primary one
const MB = 1024 * 1024;
/** Cloudinary makes videos smaller while they arrive, and it does that up to 40 MB */
const MAX_VIDEO_MB = 40;
/** Cloudinary takes no bigger photo. Before it leaves the phone it is drawn smaller, so a bigger one may be picked. */
const MAX_PHOTO_MB = 10;
const MAX_PICKED_PHOTO_MB = 60;

/** One column on a phone. On a computer the quest stays at the left, and what people did with it is at the right. */
const PAGE = "mx-auto max-w-2xl px-4 py-4 lg:grid lg:max-w-none lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start lg:gap-8 lg:px-8 xl:grid-cols-[26rem_minmax(0,1fr)] xl:gap-12";

interface Quest {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  difficulty: string;
  expiresAt: string;
  lobbyId: string | null;
  forUserId: string | null;
  pairId: string | null;
  eventId: string | null;
  coinReward: number;
  bonusClass: "TANK" | "MAGE" | "CLOWN" | null;
  pillar: string | null;
  minutes: number;
  isOpen: boolean;
  /** Of a school class, and whether this person is its teacher */
  inClass: boolean;
  iTeach: boolean;
}

interface Submission {
  id: string;
  mediaUrl: string;
  extraMediaUrls: string[];
  mediaType: "IMAGE" | "VIDEO";
  caption: string | null;
  vetoStatus: string;
  vetoDeadline: string | null;
  /** The others said no, and one more photo may be sent */
  canRetry: boolean;
  xpAwarded: number;
  approveCount: number;
  rejectCount: number;
  createdAt: string;
  user: { id: string; username: string; displayName: string; avatarUrl: string | null; equippedFrameValue?: string | null };
  votes: {
    verdict: "APPROVE" | "REJECT";
    voterId: string;
    createdAt: string;
    voter: {
      id: string;
      username: string;
      displayName: string;
      avatarUrl: string | null;
      equippedFrameValue: string | null;
    };
  }[];
  comments: SubmissionComment[];
  _count: { votes: number; comments: number };
}

interface PickedItem {
  id: string;
  file: File;
  previewUrl: string;
  type: "IMAGE" | "VIDEO";
}

export default function QuestDetailPage() {
  const params = useParams();
  const router = useRouter();
  const questId = params.questId as string;
  const [rerolling, setRerolling] = useState(false);
  const [dice, setDice] = useState(false);
  const { mutate: mutateShop } = useShop();
  const fileRef = useRef<HTMLInputElement>(null);
  const editFileRef = useRef<HTMLInputElement>(null);

  const [quest, setQuest] = useState<Quest | null>(null);
  const [questLoading, setQuestLoading] = useState(true);
  const [questError, setQuestError] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loadedAt, setLoadedAt] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [caption, setCaption] = useState("");
  const [picked, setPicked] = useState<PickedItem[]>([]);
  /** Files are held over the drop zone */
  const [over, setOver] = useState(false);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editCaption, setEditCaption] = useState("");
  const [editUrls, setEditUrls] = useState<string[]>([]); // existing kept URLs
  const [editPicked, setEditPicked] = useState<PickedItem[]>([]); // new files to add
  const [editSaving, setEditSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { user: currentUser } = useUser();
  const currentUserId = currentUser?.id || null;

  const loadSubmissions = useCallback(() => {
    fetchJson(`/api/submissions?questId=${questId}`)
      .then((d) => {
        setSubmissions(d.submissions || []);
        setLoadedAt(Date.now());
      })
      // The quest request below reports missing access; anything else keeps the old list
      .catch((e) => {
        if (!(e instanceof ApiError && e.status === 404)) toast.error("Нотолгоог уншиж чадсангүй");
      });
  }, [questId]);

  useEffect(() => {
    setQuestLoading(true);
    setQuestError(null);
    fetch(`/api/quests/${questId}`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) {
          setQuestError(d.error || "Quest олдсонгүй");
          setQuest(null);
          return;
        }
        setQuest(d.quest || null);
      })
      .catch(() => setQuestError("Сүлжээний алдаа"))
      .finally(() => setQuestLoading(false));

    loadSubmissions();
  }, [questId, loadSubmissions]);

  const mySubmission = submissions.find((s) => s.user.id === currentUserId);

  function validateFile(file: File): { type: "IMAGE" | "VIDEO" } | null {
    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");
    if (!isImage && !isVideo) { toast.error("Зураг эсвэл видео сонгоно уу"); return null; }
    // The camera of a new phone makes photos of 15 MB and more. They are drawn smaller before they leave, so only the size after that counts.
    if (file.size > (isVideo ? MAX_VIDEO_MB : MAX_PICKED_PHOTO_MB) * MB) {
      toast.error(isVideo ? `Видео ${MAX_VIDEO_MB}MB-аас том байна. Богинохныг нь аваад үзээрэй` : `Зураг ${MAX_PICKED_PHOTO_MB}MB-аас том байна. Өөрийг нь сонгоорой`);
      return null;
    }
    return { type: isVideo ? "VIDEO" : "IMAGE" };
  }

  async function ensureTakenToday(file: File): Promise<boolean> {
    const r = await verifyTakenToday(file);
    if (r.ok) return true;
    if (r.reason === "old_exif" || r.reason === "old_file") {
      toast.error("Зөвхөн өнөөдөр авсан зураг/видео илгээнэ үү");
    } else {
      toast.error("Зургийн огноо тодорхойгүй — камераар шууд дарж илгээнэ үү");
    }
    return false;
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    return addFiles(files);
  }

  /** From the camera, from the file window, or dropped on the page */
  async function addFiles(files: File[]) {
    if (files.length === 0) return;

    const newItems: PickedItem[] = [];
    const currentHasVideo = picked.some((p) => p.type === "VIDEO");
    let hasVideoInNew = false;

    for (const file of files) {
      const v = validateFile(file);
      if (!v) continue;
      if (!(await ensureTakenToday(file))) continue;
      if (v.type === "VIDEO") hasVideoInNew = true;
      newItems.push({
        id: `${Date.now()}-${Math.random()}`,
        file,
        previewUrl: URL.createObjectURL(file),
        type: v.type,
      });
    }
    if (newItems.length === 0) return;

    // Video can't mix with images and only one video allowed
    if (hasVideoInNew || currentHasVideo) {
      // Reset to a single video — videos are single-file only
      picked.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      const onlyVideo = newItems.find((i) => i.type === "VIDEO") || newItems[0];
      if (onlyVideo.type !== "VIDEO") {
        // Current had video, new are images — replace with new images, drop video
        setPicked(newItems.slice(0, MAX_PHOTOS));
      } else {
        setPicked([onlyVideo]);
      }
      return;
    }

    const merged = [...picked, ...newItems].slice(0, MAX_PHOTOS);
    if (picked.length + newItems.length > MAX_PHOTOS) {
      toast.error(`Хамгийн ихдээ ${MAX_PHOTOS} зураг`);
    }
    setPicked(merged);
  }

  function removePicked(id: string) {
    const item = picked.find((p) => p.id === id);
    if (item) URL.revokeObjectURL(item.previewUrl);
    setPicked(picked.filter((p) => p.id !== id));
  }

  function clearPreview() {
    picked.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setPicked([]);
  }

  async function uploadToCloudinary(file: File): Promise<{ url: string; type: "IMAGE" | "VIDEO" }> {
    const isVideo = file.type.startsWith("video/");
    const resourceType: "image" | "video" = isVideo ? "video" : "image";
    const small = await shrinkPhoto(file);
    // Only a photo that this browser cannot read stays big
    if (!isVideo && small.size > MAX_PHOTO_MB * MB) throw new Error(`Энэ зургийг багасгаж чадсангүй. ${MAX_PHOTO_MB}MB-аас бага зураг сонгоорой`);

    const signRes = await fetch("/api/cloudinary/sign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resourceType }),
    });
    const signData = await signRes.json();
    if (!signRes.ok) throw new Error(signData.error || "Зураг илгээгдсэнгүй. Дахин оролдоно уу");

    const cloudForm = new FormData();
    cloudForm.append("file", small);
    cloudForm.append("api_key", signData.apiKey);
    cloudForm.append("timestamp", String(signData.timestamp));
    cloudForm.append("signature", signData.signature);
    cloudForm.append("folder", signData.folder);
    if (signData.transformation) cloudForm.append("transformation", signData.transformation);

    const uploadRes = await fetch(
      `https://api.cloudinary.com/v1_1/${signData.cloudName}/${resourceType}/upload`,
      { method: "POST", body: cloudForm }
    );
    const uploadData = await uploadRes.json();
    if (!uploadRes.ok || !uploadData.secure_url) {
      reportError("/quests upload", uploadData.error?.message ?? uploadRes.status);
      throw new Error("Зураг илгээгдсэнгүй. Дахин оролдоно уу");
    }
    return { url: uploadData.secure_url, type: isVideo ? "VIDEO" : "IMAGE" };
  }

  async function submitMedia() {
    if (picked.length === 0) return;
    setUploading(true);
    try {
      const uploaded: { url: string; type: "IMAGE" | "VIDEO" }[] = [];
      for (const item of picked) {
        const u = await uploadToCloudinary(item.file);
        uploaded.push(u);
      }
      const primary = uploaded[0];
      const extras = uploaded.slice(1).map((u) => u.url);

      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaUrl: primary.url,
          extraMediaUrls: extras,
          mediaType: primary.type,
          questId,
          caption: caption || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Илгээж чадсангүй");
        return;
      }
      clearPreview();
      setCaption("");
      if (data.pending) {
        toast.success(quest?.pairId ? "Илгээлээ! Одоо хос чинь батална." : "Илгээлээ! Одоо найзууд чинь батална.");
      } else {
        toast.success(
          quest?.forUserId ? "Хийчихлээ! Энэ мөч чинийх" : `Quest биелэгдлээ! +${data.submission.xpAwarded} XP`,
          quest?.pillar === "KIND" ? { description: "Гэрэлт хотод чиний цонх аслаа", action: { label: "Харах", onClick: () => router.push("/city") } } : undefined,
        );
      }
      loadSubmissions();
    } catch (e) {
      toast.error(isOffline(e) ? "Интернэт тасарлаа. Зураг чинь энд хэвээр байна, дахин илгээгээрэй" : e instanceof Error ? e.message : "Файл илгээхэд алдаа гарлаа");
    } finally {
      setUploading(false);
    }
  }

  function startEditing() {
    if (!mySubmission) return;
    setEditCaption(mySubmission.caption || "");
    setEditUrls([mySubmission.mediaUrl, ...(mySubmission.extraMediaUrls ?? [])]);
    setEditPicked([]);
    setEditing(true);
  }

  function cancelEditing() {
    editPicked.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setEditPicked([]);
    setEditUrls([]);
    setEditCaption("");
    setEditing(false);
  }

  async function handleEditFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;
    if (mySubmission?.mediaType === "VIDEO") {
      toast.error("Видеон дээр зураг нэмэх боломжгүй");
      return;
    }

    const newItems: PickedItem[] = [];
    for (const file of files) {
      const v = validateFile(file);
      if (!v) continue;
      if (v.type === "VIDEO") {
        toast.error("Засварлахдаа зөвхөн зураг нэмж болно");
        continue;
      }
      if (!(await ensureTakenToday(file))) continue;
      newItems.push({
        id: `${Date.now()}-${Math.random()}`,
        file,
        previewUrl: URL.createObjectURL(file),
        type: v.type,
      });
    }
    const totalAfter = editUrls.length + editPicked.length + newItems.length;
    if (totalAfter > MAX_PHOTOS) {
      toast.error(`Хамгийн ихдээ ${MAX_PHOTOS} зураг`);
    }
    const allowed = Math.max(0, MAX_PHOTOS - editUrls.length - editPicked.length);
    setEditPicked([...editPicked, ...newItems.slice(0, allowed)]);
  }

  function removeEditUrl(url: string) {
    if (editUrls.length === 1 && editPicked.length === 0) {
      toast.error("Хамгийн багадаа нэг зураг үлдээх ёстой");
      return;
    }
    setEditUrls(editUrls.filter((u) => u !== url));
  }

  function removeEditPicked(id: string) {
    const item = editPicked.find((p) => p.id === id);
    if (item) URL.revokeObjectURL(item.previewUrl);
    setEditPicked(editPicked.filter((p) => p.id !== id));
  }

  async function saveEdit() {
    if (!mySubmission) return;
    if (editUrls.length === 0 && editPicked.length === 0) {
      toast.error("Хамгийн багадаа нэг зураг шаардлагатай");
      return;
    }
    setEditSaving(true);
    try {
      const newlyUploaded: string[] = [];
      for (const item of editPicked) {
        const u = await uploadToCloudinary(item.file);
        newlyUploaded.push(u.url);
      }
      const allUrls = [...editUrls, ...newlyUploaded];
      const [primary, ...extras] = allUrls;

      const res = await fetch(`/api/submissions/${mySubmission.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaUrl: primary,
          extraMediaUrls: extras,
          caption: editCaption || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Засварлаж чадсангүй");
        return;
      }
      toast.success(data.mediaChanged ? "Засварлалаа. Санал хураалт дахин эхэллээ" : "Засварлалаа");
      cancelEditing();
      loadSubmissions();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Засварлахад алдаа гарлаа");
    } finally {
      setEditSaving(false);
    }
  }

  async function deleteSubmission() {
    if (!mySubmission) return;
    if (!(await askConfirm({ title: "Нотолгоогоо устгах уу?", text: "Зураг бүрмөсөн устна. Хугацаа нь дуусаагүй бол дахин илгээж болно.", yes: "Устгах", danger: true }))) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/submissions/${mySubmission.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Устгаж чадсангүй");
        return;
      }
      toast.success("Устгалаа");
      loadSubmissions();
    } catch {
      toast.error("Устгахад алдаа гарлаа");
    } finally {
      setDeleting(false);
    }
  }

  /** A teacher takes down the photo of a student. */
  async function removePhoto(sub: Submission) {
    const text = `Илгээсэн: ${sub.user.displayName}. Зураг бүрмөсөн устаж, авсан XP, coin нь буцна. Сурагчид мэдэгдэл очно.`;
    if (!(await askConfirm({ title: "Энэ зургийг устгах уу?", text, yes: "Устгах", danger: true }))) return;
    try {
      await fetchJson(`/api/submissions/${sub.id}`, { method: "DELETE" });
      toast.success("Устгалаа");
      loadSubmissions();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Сүлжээний алдаа");
    }
  }

  async function handleReroll(golden: boolean) {
    setRerolling(true);
    try {
      const res = await fetch(`/api/quests/${questId}/reroll`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ golden }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Сольж чадсангүй");
        return;
      }
      toast.success("Шинэ quest ирлээ!");
      setDice(false);
      mutateShop();
      router.replace(`/quests/${data.quest.id}`);
    } catch {
      toast.error("Сүлжээний алдаа");
    } finally {
      setRerolling(false);
    }
  }

  async function handleVote(submissionId: string, verdict: "APPROVE" | "REJECT") {
    setVotingId(submissionId);
    try {
      const res = await fetch(`/api/submissions/${submissionId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verdict }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Саналаа өгөхөд алдаа гарлаа");
        return;
      }
      buzz(verdict === "APPROVE" ? [15, 30, 40] : 20);
      toast.success(verdict === "APPROVE" ? "Баталлаа!" : "Татгалзлаа");
      loadSubmissions();
    } catch {
      toast.error("Сүлжээний алдаа гарлаа");
    } finally {
      setVotingId(null);
    }
  }

  if (questLoading) {
    return (
      <>
        <TopBar title="Quest" showBack />
        <div className={`${PAGE} space-y-4 lg:space-y-0`}>
          <div className="skeleton-shimmer h-72 rounded-3xl" />
          <div className="skeleton-shimmer h-40 rounded-3xl lg:h-96" />
        </div>
      </>
    );
  }

  if (!quest) {
    return (
      <>
        <TopBar title="Quest" showBack />
        <div className="mx-auto max-w-2xl px-4 py-5 lg:max-w-none lg:px-8">
          <EmptyState title="Quest олдсонгүй" text={questError || "Энэ quest устсан эсвэл хандах эрхгүй байна."}>
            <Link href="/quests" className="btn-game">Бусад quest</Link>
          </EmptyState>
          <QuestsNext className="mt-6 lg:mt-9" />
        </div>
      </>
    );
  }

  const pillar = pillarOf(quest);
  const { emoji, rest } = splitLeadingEmoji(quest.title);

  return (
    <>
      <TopBar title="Quest" showBack />

      <AnimatedList className={`${PAGE} space-y-7 lg:space-y-0`}>
        <div className="space-y-5 lg:sticky lg:top-[5.5rem]">
          <AnimatedItem>
            <div
              data-pillar={pillar}
              className={`pillar-solid relative overflow-hidden rounded-3xl p-5 ${quest.difficulty === "LEGENDARY" ? "foil" : ""}`}
            >
              <PillarIcon pillar={pillar} size={230} strokeWidth={1.3} className="absolute -bottom-12 -right-12 opacity-[0.13]" />
              <div className="flex items-center justify-between text-[13px] font-bold">
                <span className="inline-flex items-center gap-1.5">
                  <PillarIcon pillar={pillar} size={17} /> {quest.pillar ? PILLAR_INFO[pillar].mn : "Чөлөөт"}
                </span>
                <Difficulty level={quest.difficulty} size={15} />
              </div>
              <div className="mt-4 text-[3.6rem] leading-none">{emoji ?? <PillarIcon pillar={pillar} size={54} />}</div>
              <h2 className="mt-3 font-display text-[1.65rem] font-extrabold leading-[1.1] [text-wrap:balance]">{rest || quest.title}</h2>
              <p className="mt-2.5 max-w-prose text-base font-medium leading-snug">{quest.description}</p>
              <div className="relative mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 font-display text-sm font-bold tnum">
                {!quest.forUserId && <span className="inline-flex items-center gap-1"><Zap size={17} fill="currentColor" aria-hidden="true" /> {quest.xpReward} XP</span>}
                {quest.coinReward > 0 && (
                  <span className="inline-flex items-center gap-1"><Coins size={17} aria-hidden="true" /> {quest.coinReward}</span>
                )}
                {quest.minutes > 0 && (
                  <span className="inline-flex items-center gap-1"><Timer size={17} aria-hidden="true" /> {quest.minutes} мин</span>
                )}
                <span className="inline-flex items-center gap-1"><Clock size={17} aria-hidden="true" /> {formatTimeLeft(quest.expiresAt)}</span>
              </div>
              <p className="relative mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-semibold">
                <span className="inline-flex items-center gap-1">
                  {quest.pairId ? <Heart size={15} fill="currentColor" aria-hidden="true" /> : quest.forUserId ? <Sparkles size={15} aria-hidden="true" /> : quest.lobbyId ? <Users size={15} aria-hidden="true" /> : <Globe size={15} aria-hidden="true" />}
                  {quest.pairId ? "Та хоёрын болзоо. Зургийг өөр хэн ч харахгүй" : quest.forUserId ? "Зөвхөн чамд. XP байхгүй, дурсамж үлдэнэ" : quest.inClass ? "Ангийн quest" : quest.lobbyId ? "Багийн quest" : "Нийтийн quest"}
                </span>
                {quest.bonusClass && <span>{CLASS_INFO[quest.bonusClass].emoji} {CLASS_INFO[quest.bonusClass].mn} бол XP +25%</span>}
                {quest.eventId && <Link href="/event" className="-my-2 inline-flex min-h-9 items-center gap-1 underline underline-offset-4"><PartyPopper size={15} aria-hidden="true" /> {eventById(quest.eventId)?.name ?? "Event"}</Link>}
              </p>
            </div>
          </AnimatedItem>

          {!mySubmission && !quest.isOpen && (
            <AnimatedItem>
              <p className="flex items-center justify-center gap-2 text-center text-sm text-muted-foreground">
                <Hourglass size={17} aria-hidden="true" /> Энэ quest-ийн хугацаа дууссан.
              </p>
            </AnimatedItem>
          )}

          {mySubmission && !editing && (
            <AnimatedItem>
              <div className="game-card p-4">
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl ${
                      mySubmission.vetoStatus === "APPROVED" ? "bg-neon-green text-[#00291A]" : mySubmission.vetoStatus === "REJECTED" ? "bg-neon-red text-[#2A0006]" : "bg-neon-gold text-[#241800]"
                    }`}
                  >
                    {mySubmission.vetoStatus === "APPROVED" ? <Check size={24} strokeWidth={3} aria-hidden="true" /> : mySubmission.vetoStatus === "REJECTED" ? <X size={24} strokeWidth={3} aria-hidden="true" /> : <Hourglass size={22} aria-hidden="true" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[15px] font-bold">
                      {mySubmission.vetoStatus === "APPROVED" ? `Батлагдлаа! +${mySubmission.xpAwarded} XP` : mySubmission.vetoStatus === "REJECTED" ? (quest.pairId ? "Хос чинь татгалзсан" : "Найзууд чинь татгалзсан") : quest.pairId ? "Хосынхоо хариуг хүлээж байна" : quest.inClass ? "Ангийнхны санал хүлээж байна" : "Найзуудын санал хүлээж байна"}
                    </h3>
                    {mySubmission.vetoStatus === "PENDING" && (
                      <p className="text-[13px] text-muted-foreground tnum">
                        {mySubmission.approveCount} баталсан, {mySubmission.rejectCount} татгалзсан
                      </p>
                    )}
                    {mySubmission.canRetry && (
                      <p className="text-[13px] leading-snug text-muted-foreground">Хийсэн нь илүү тод харагдах зураг аваарай. Нэг л удаа дахин илгээж болно.</p>
                    )}
                  </div>
                </div>
                {mySubmission.vetoStatus === "PENDING" && (
                  <div className="mt-3 flex gap-2">
                    <button onClick={startEditing} className="btn-game-outline inline-flex flex-1 items-center justify-center gap-1.5">
                      <Pencil size={16} aria-hidden="true" /> Засах
                    </button>
                    <button onClick={deleteSubmission} disabled={deleting} className="btn-game-outline inline-flex items-center justify-center gap-1.5 text-destructive">
                      <Trash2 size={16} aria-hidden="true" /> {deleting ? "..." : "Устгах"}
                    </button>
                  </div>
                )}
              </div>
            </AnimatedItem>
          )}

          {(!mySubmission || mySubmission.canRetry) && quest.isOpen && (
            <AnimatedItem>
              <div id="submit" className="scroll-mt-20 space-y-4">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*,video/*"
                  capture="environment"
                  multiple
                  onChange={handleFileSelect}
                  className="hidden"
                />

                {picked.length > 0 ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2">
                      {picked.map((p) => (
                        <div key={p.id} className="relative aspect-square rounded-xl overflow-hidden border border-border bg-black">
                          {p.type === "VIDEO" ? (
                            <video src={p.previewUrl} className="w-full h-full object-cover" muted playsInline />
                          ) : (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={p.previewUrl} alt="" className="w-full h-full object-cover" />
                          )}
                          <button
                            onClick={() => removePicked(p.id)}
                            disabled={uploading}
                            className="absolute top-1 right-1 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white"
                            aria-label="Устгах"
                          >
                            <X size={16} aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                      {picked[0]?.type !== "VIDEO" && picked.length < MAX_PHOTOS && (
                        <button
                          onClick={() => fileRef.current?.click()}
                          disabled={uploading}
                          className="aspect-square rounded-xl border-2 border-dashed border-border flex items-center justify-center text-muted-foreground"
                          aria-label="Зураг нэмэх"
                        >
                          <ImagePlus size={26} aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    <div className="text-[13px] text-muted-foreground tnum">
                      {picked.length} / {MAX_PHOTOS} {picked[0]?.type === "VIDEO" ? "видео" : "зураг"}
                    </div>

                    <input
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      placeholder="Юу болсон бэ? (заавал биш)"
                      aria-label="Тайлбар"
                      maxLength={300}
                      className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-volt/40 transition-all placeholder:text-muted-foreground/50"
                    />

                    <div className="flex gap-2">
                      <button
                        onClick={submitMedia}
                        disabled={uploading}
                        className="btn-game flex-1 text-sm disabled:opacity-40"
                      >
                        {uploading ? "Илгээж байна..." : quest.pairId ? "Хосдоо илгээх" : quest.inClass ? "Ангидаа илгээх" : quest.lobbyId ? "Найзууддаа илгээх" : "Илгээх"}
                      </button>
                      <button
                        onClick={clearPreview}
                        disabled={uploading}
                        aria-label="Болих"
                        className="btn-game-outline !px-4"
                      >
                        <X size={18} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setOver(true);
                    }}
                    onDragLeave={() => setOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setOver(false);
                      addFiles(Array.from(e.dataTransfer.files));
                    }}
                    className={`text-center lg:rounded-3xl lg:border-2 lg:border-dashed lg:p-5 ${over ? "lg:border-volt lg:bg-volt/10" : "lg:border-border"}`}
                  >
                    <button onClick={() => fileRef.current?.click()} className="btn-game flex w-full items-center justify-center gap-2.5 !py-4 text-base">
                      <Camera size={24} strokeWidth={2.4} aria-hidden="true" /> {mySubmission ? "Шинэ зураг илгээх" : "Хийсэн! Баталъя"}
                    </button>
                    <p className="mt-3 hidden text-[15px] font-semibold lg:block">Зургаа энд чирж тавьж ч болно</p>
                    <p className="mt-3 text-[13px] leading-snug text-muted-foreground">
                      Зөвхөн өнөөдөр авсан зураг эсвэл видео. Видео {MAX_VIDEO_MB}MB хүртэл.
                    </p>
                    {quest.lobbyId && !quest.eventId && !mySubmission && (!quest.inClass || quest.iTeach) && (
                      <button onClick={() => setDice(true)} className="press mt-1 inline-flex min-h-11 items-center gap-1.5 px-3 text-sm font-semibold text-muted-foreground disabled:opacity-50">
                        <Dices size={18} aria-hidden="true" /> Өөр quest-ээр солих
                      </button>
                    )}
                  </div>
                )}
              </div>
            </AnimatedItem>
          )}

          {mySubmission && editing && (
            <AnimatedItem>
              <div className="game-card p-5 space-y-4 ring-1 ring-volt/30">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold">Нотолгоогоо засах</h3>
                  <span className="text-xs text-muted-foreground">Зураг солибол санал дахин эхэлнэ</span>
                </div>

                <input
                  ref={editFileRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  multiple
                  onChange={handleEditFileSelect}
                  className="hidden"
                />

                <div className="grid grid-cols-3 gap-2">
                  {editUrls.map((url) => (
                    <div key={url} className="relative aspect-square rounded-xl overflow-hidden border border-border bg-black">
                      <MediaThumb url={url} type={mySubmission.mediaType === "VIDEO" && url === mySubmission.mediaUrl ? "VIDEO" : "IMAGE"} />
                      <button
                        onClick={() => removeEditUrl(url)}
                        disabled={editSaving}
                        aria-label="Зураг хасах"
                        className="absolute top-1 right-1 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white"
                      >
                        <X size={16} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                  {editPicked.map((p) => (
                    <div key={p.id} className="relative aspect-square rounded-xl overflow-hidden border border-volt/40 bg-black">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.previewUrl} alt="" className="w-full h-full object-cover" />
                      <span className="absolute bottom-1 left-1 pill bg-volt text-ink">шинэ</span>
                      <button
                        onClick={() => removeEditPicked(p.id)}
                        disabled={editSaving}
                        aria-label="Зураг хасах"
                        className="absolute top-1 right-1 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white"
                      >
                        <X size={16} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                  {mySubmission.mediaType !== "VIDEO" &&
                    editUrls.length + editPicked.length < MAX_PHOTOS && (
                      <button
                        onClick={() => editFileRef.current?.click()}
                        disabled={editSaving}
                        aria-label="Зураг нэмэх"
                        className="aspect-square rounded-xl border-2 border-dashed border-border flex items-center justify-center text-muted-foreground"
                      >
                        <ImagePlus size={26} aria-hidden="true" />
                      </button>
                    )}
                </div>

                <input
                  value={editCaption}
                  onChange={(e) => setEditCaption(e.target.value)}
                  placeholder="Юу болсон бэ?"
                  aria-label="Тайлбар"
                  className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-volt/40 transition-all placeholder:text-muted-foreground/50"
                />

                <div className="flex gap-2">
                  <button
                    onClick={saveEdit}
                    disabled={editSaving}
                    className="btn-game flex-1 text-sm disabled:opacity-40"
                  >
                    {editSaving ? "Хадгалж байна..." : "Хадгалах"}
                  </button>
                  <button
                    onClick={cancelEditing}
                    disabled={editSaving}
                    className="btn-game-outline text-sm px-4"
                  >
                    Болих
                  </button>
                </div>
              </div>
            </AnimatedItem>
          )}
        </div>

        <div className="space-y-9">
          {submissions.length === 0 && quest.isOpen && <AnimatedItem><HowToProve quest={quest} /></AnimatedItem>}
          {submissions.length > 0 && (
            <AnimatedItem>
              <h3 className="mb-3 font-display text-lg font-bold lg:text-xl">Нотолгоо</h3>
              <div className="space-y-6">
                {submissions.map((sub) => {
                  const isMine = sub.user.id === currentUserId;
                  const myVote = sub.votes.find((v) => v.voterId === currentUserId);
                  // Same rule as the server: lobby quests and dates only, while the vote window is open
                  const canVote =
                    !isMine &&
                    !!(quest.lobbyId || quest.pairId) &&
                    !!sub.vetoDeadline &&
                    new Date(sub.vetoDeadline).getTime() > loadedAt;
                  const allUrls = [sub.mediaUrl, ...(sub.extraMediaUrls ?? [])];

                  return (
                    <article key={sub.id}>
                      <div className="mb-2.5 flex items-center gap-2.5">
                        <UserAvatar user={sub.user} size={38} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[15px] font-bold leading-tight">{sub.user.displayName}</div>
                          <div className="text-xs text-muted-foreground tnum">
                            {clock(sub.createdAt)}
                          </div>
                        </div>
                        <span className={`text-[13px] font-semibold ${sub.vetoStatus === "APPROVED" ? "text-neon-green" : sub.vetoStatus === "REJECTED" ? "text-neon-red" : "text-neon-gold"}`}>
                          {sub.vetoStatus === "APPROVED" ? "Батлагдсан" : sub.vetoStatus === "REJECTED" ? "Татгалзсан" : "Хүлээж буй"}
                        </span>
                        {!isMine && <SafetyMenu kind="SUBMISSION" subjectId={sub.id} person={sub.user} onBlocked={loadSubmissions} onRemove={quest.iTeach ? () => removePhoto(sub) : undefined} className="-mr-2 h-11 w-9" />}
                      </div>
                      <div className="relative">
                      {sub.mediaType === "VIDEO" ? (
                        <video
                          src={sub.mediaUrl}
                          controls
                          playsInline
                          preload="metadata"
                          className="w-full rounded-xl bg-black lg:max-h-[70dvh]"
                        />
                      ) : allUrls.length === 1 ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={fitWidth(sub.mediaUrl)} alt="" loading="lazy" className="w-full rounded-xl lg:max-h-[70dvh] lg:w-auto lg:max-w-full" />
                      ) : (
                        <div className="grid grid-cols-2 gap-1.5">
                          {allUrls.map((url, i) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              key={url}
                              src={fitWidth(url, 720)}
                              alt=""
                              loading="lazy"
                              className={`w-full rounded-xl object-cover ${
                                allUrls.length === 3 && i === 0 ? "col-span-2 aspect-video" : "aspect-square"
                              }`}
                            />
                          ))}
                        </div>
                      )}
                      {myVote && (
                        <motion.span
                          key={myVote.verdict}
                          initial={{ scale: 2.4, opacity: 0, rotate: 4 }}
                          animate={{ scale: 1, opacity: 1, rotate: -12 }}
                          transition={{ type: "spring", stiffness: 480, damping: 22 }}
                          className={`pointer-events-none absolute bottom-4 right-3 rounded-xl border-[5px] bg-black/55 px-3 py-1 font-display text-xl font-black ${myVote.verdict === "APPROVE" ? "border-[#3DFFA2] text-[#3DFFA2]" : "border-[#FF6B79] text-[#FF6B79]"}`}
                        >
                          {myVote.verdict === "APPROVE" ? "БАТАЛСАН" : "ҮГҮЙ"}
                        </motion.span>
                      )}
                      </div>
                      {sub.caption && (
                        <p className="mt-2.5 text-[15px] leading-snug">{sub.caption}</p>
                      )}

                      {/* Voter list — show WHO voted what */}
                      {sub.votes.length > 0 && (
                        <div className="mt-3 space-y-1.5">
                          {(["APPROVE", "REJECT"] as const).map((verdict) => {
                            const voters = sub.votes.filter((v) => v.verdict === verdict);
                            if (voters.length === 0) return null;
                            const isApprove = verdict === "APPROVE";
                            return (
                              <div key={verdict} className="flex items-center gap-2 flex-wrap">
                                <span className={`inline-flex items-center gap-1 text-[13px] font-bold tnum ${isApprove ? "text-neon-green" : "text-neon-red"}`}>
                                  {isApprove ? <Check size={15} strokeWidth={3} aria-label="Баталсан" /> : <X size={15} strokeWidth={3} aria-label="Татгалзсан" />} {voters.length}
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {voters.map((v) => (
                                    <Link
                                      key={v.voterId}
                                      href={`/users/${v.voter.username}`}
                                      title={v.voter.displayName}
                                      className="flex items-center gap-1 pl-1 pr-2 py-0.5 rounded-full bg-secondary hover:bg-secondary/70 transition-colors"
                                    >
                                      <UserAvatar user={v.voter} size={18} linkToProfile={false} />
                                      <span className="text-xs font-medium truncate max-w-[80px]">
                                        {v.voter.displayName}
                                      </span>
                                    </Link>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Vote buttons — can change vote */}
                      {canVote && (
                        <div className="mt-3 flex gap-3">
                          <button
                            onClick={() => handleVote(sub.id, "REJECT")}
                            disabled={votingId === sub.id || myVote?.verdict === "REJECT"}
                            className="btn-game-outline inline-flex flex-1 items-center justify-center gap-1.5"
                          >
                            <X size={18} strokeWidth={2.8} aria-hidden="true" /> Үгүй ээ
                          </button>
                          <button
                            onClick={() => handleVote(sub.id, "APPROVE")}
                            disabled={votingId === sub.id || myVote?.verdict === "APPROVE"}
                            className="btn-game inline-flex flex-[1.7] items-center justify-center gap-1.5"
                          >
                            <Check size={19} strokeWidth={3} aria-hidden="true" /> {myVote?.verdict === "APPROVE" ? "Баталсан" : "Үнэхээр хийсэн!"}
                          </button>
                        </div>
                      )}

                      <SubmissionComments submissionId={sub.id} comments={sub.comments} myId={currentUserId} ownPhoto={isMine || quest.iTeach} onChange={loadSubmissions} />
                    </article>
                  );
                })}
              </div>
            </AnimatedItem>
          )}
          <AnimatedItem><QuestsNext title="Өөр quest" except={quest.id} /></AnimatedItem>
        </div>
      </AnimatedList>

      <DiceSheet open={dice} onClose={() => setDice(false)} onRoll={handleReroll} rolling={rerolling} />
    </>
  );
}
