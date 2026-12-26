"use client";

import { useEffect, useRef, useState } from "react";
import { useUser } from "@/lib/swr";
import { ArrowLeft, Check, ChevronDown, X } from "lucide-react";
import { toast } from "sonner";
import AvatarUpload from "@/components/AvatarUpload";
import TownOptions from "@/components/TownOptions";
import Boss from "@/components/boss/Boss";
import CityScene from "@/components/boss/CityScene";
import { CAPITAL, townOf } from "@/lib/towns";
import { useWide } from "@/lib/use-wide";

const INTERESTS = [
  "Гадаа спорт",
  "Тоглоом",
  "Уншлага",
  "Хөгжим",
  "Хоол хийх",
  "Аялал",
  "Урлаг",
  "Фитнесс",
  "Кино",
  "Оюун ухаан",
  "Технологи & Код",
  "Гэрэл зураг",
  "Кофе",
  "Караоке",
  "Авто машин",
  "Анимэ & Манга",
  "Амьтанд хайртай",
  "Грим & Бьюти",
  "Бизнес & Санхүү",
  "Иог & Бясалгал",
];

interface Props {
  mode?: "complete" | "edit";
  open?: boolean;
  onClose?: () => void;
}

export default function ProfileCompleteModal({ mode = "complete", open, onClose }: Props) {
  const { user, isLoading, mutate } = useUser();
  const [step, setStep] = useState(0);
  const [bio, setBio] = useState("");
  const [town, setTown] = useState(CAPITAL.id);
  const [selected, setSelected] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const isEdit = mode === "edit";
  const lastOpen = useRef(false);
  const wide = useWide();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isEdit || !open) return;
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      before?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- focus moves only when the editor opens or closes
  }, [isEdit, open]);

  useEffect(() => {
    if (!user || !isEdit) return;
    if (open && !lastOpen.current) {
      lastOpen.current = true;
      setStep(0);
      setBio(user.bio ?? "");
      setTown(townOf(user.town).id);
      setSelected(user.interests ?? []);
    } else if (!open) {
      lastOpen.current = false;
    }
  }, [user, isEdit, open]);

  if (isLoading || !user) return null;
  if (isEdit && !open) return null;
  if (!isEdit && user.isProfileComplete) return null;

  function toggleInterest(label: string) {
    setSelected((prev) =>
      prev.includes(label) ? prev.filter((i) => i !== label) : [...prev, label]
    );
  }

  async function handleSubmit() {
    if (selected.length < 2) {
      toast.error("Дор хаяж 2 зүйл сонгоорой");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/user/complete-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interests: selected, bio, town }),
      });
      if (!res.ok) throw new Error();
      await mutate(undefined, { revalidate: true });
      toast.success(isEdit ? "Хадгаллаа" : "Бэлэн! Одоо эхний quest-ээ сонго");
      if (isEdit) onClose?.();
    } catch {
      toast.error("Алдаа гарлаа. Дахин оролдоно уу.");
    } finally {
      setSaving(false);
    }
  }

  const STEPS = [
    { title: isEdit ? "Чи хэн бэ?" : `Сайн уу, ${user.displayName}!`, sub: "Багийнхан чинь чамайг эндээс таньна." },
    { title: "Юунд дуртай вэ?", sub: "Хоёроос дээшийг сонго." },
  ];
  const FIELD = "w-full rounded-xl border border-border bg-secondary px-4 text-base outline-none placeholder:text-muted-foreground focus:border-volt";
  const finish = saving ? "Хадгалж байна..." : selected.length < 2 ? `Дахиад ${2 - selected.length} сонго` : isEdit ? "Хадгалах" : "Тоглож эхлэх";

  const picture = (
    <AvatarUpload
      avatarUrl={user.avatarUrl}
      displayName={user.displayName}
      size={wide ? 148 : 128}
      onScene={wide}
      onUpload={(url) =>
        mutate(
          (curr: any) => ({ ...curr, user: { ...curr?.user, avatarUrl: url } }),
          { revalidate: true }
        )
      }
    />
  );
  const about = (
    <label className="mt-7 block font-semibold lg:mt-0">
      <span className="flex justify-between">Өөрийнхөө тухай <span className="text-sm font-medium text-muted-foreground tnum">{bio.length}/120</span></span>
      <textarea
        value={bio}
        onChange={(e) => setBio(e.target.value.slice(0, 120))}
        rows={3}
        placeholder="Шөнө скроллддог, өглөө харамсдаг"
        className={`mt-2 resize-none py-3 font-normal ${FIELD}`}
      />
    </label>
  );
  const home = (
    <label className="mt-4 block font-semibold lg:mt-0">
      Хаана амьдардаг вэ?
      <span className="relative mt-2 block">
        <select value={town} onChange={(e) => setTown(e.target.value)} aria-describedby="town-why" className={`min-h-12 appearance-none pr-10 font-normal ${FIELD}`}>
          <TownOptions />
        </select>
        <ChevronDown size={19} aria-hidden="true" className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
      </span>
      <span id="town-why" className="mt-1.5 block text-sm font-normal leading-snug text-muted-foreground">Quest-ийг чинь тэндхийн цаг агаарт тохируулна. Бусдад харагдахгүй.</span>
    </label>
  );
  const likes = (
    <div className="flex animate-fade-in flex-wrap gap-2.5 lg:gap-2">
      {/* Words of an older list stay too, so they can be taken away */}
      {[...INTERESTS, ...(user.interests ?? []).filter((label: string) => !INTERESTS.includes(label))].map((label) => {
        const active = selected.includes(label);
        return (
          <button
            key={label}
            type="button"
            onClick={() => toggleInterest(label)}
            aria-pressed={active}
            className={`press relative inline-flex min-h-11 items-center rounded-xl px-4 text-[15px] font-semibold lg:min-h-10 lg:px-3.5 lg:text-sm ${active ? "bg-volt text-ink" : "bg-secondary lg:hover:bg-border"}`}
          >
            {label}
            {/* On the corner, because a wider button would push the others to new places */}
            {active && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-ink text-white ring-2 ring-background lg:ring-card">
                <Check size={12} strokeWidth={4} aria-hidden="true" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  // A computer has room for both steps at once, and for the card that others will see
  if (wide) {
    const title = isEdit ? "Профайл засах" : STEPS[0].title;
    return (
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[110] flex animate-fade-in overflow-y-auto overscroll-contain bg-black/70 p-6 outline-none backdrop-blur-sm [@media(max-height:43rem)]:p-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit();
          }}
          className="m-auto grid w-full max-w-5xl grid-cols-[19rem_minmax(0,1fr)] overflow-hidden rounded-[2rem] border border-border bg-card xl:grid-cols-[22rem_minmax(0,1fr)]"
        >
          <CityScene peaks={false} moon={false} tree={false} className="flex flex-col items-center px-6 pb-8 pt-12 text-center">
            {picture}
            <p className="mt-4 font-display text-2xl font-extrabold leading-tight [overflow-wrap:anywhere] [text-shadow:0_2px_12px_rgba(0,0,0,.6)]">{user.displayName}</p>
            <p className="mt-0.5 text-sm font-medium text-white/85 [text-shadow:0_1px_6px_rgba(0,0,0,.7)]">@{user.username}</p>
            {/* The same words stand in the form, so a screen reader hears them only there */}
            <div aria-hidden="true" className="mt-5 w-full rounded-2xl bg-[#0B0A12] p-4 text-left">
              <p className="text-[13px] font-semibold text-white/70">Бусдад ингэж харагдана</p>
              <p className={`mt-1.5 text-[15px] leading-snug [overflow-wrap:anywhere] ${bio.trim() ? "" : "text-white/70"}`}>{bio.trim() || "Өөрийнхөө тухай нэг өгүүлбэр бичээрэй."}</p>
              {selected.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {selected.map((label) => <li key={label} className="rounded-lg bg-white/15 px-2.5 py-1 text-[13px] font-semibold">{label}</li>)}
                </ul>
              )}
            </div>
          </CityScene>

          <div className="flex flex-col p-8 xl:p-10 [@media(max-height:43rem)]:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-3xl font-black leading-[1.1] [overflow-wrap:anywhere]">{title}</h2>
                <p className="mt-2 text-muted-foreground">{STEPS[0].sub}</p>
              </div>
              {isEdit ? (
                <button type="button" onClick={onClose} aria-label="Хаах" className="press -mr-3 -mt-2 flex h-11 w-11 flex-shrink-0 items-center justify-center text-muted-foreground hover:text-foreground">
                  <X size={22} aria-hidden="true" />
                </button>
              ) : (
                <Boss id="SCROLL" health={1 - Math.min(2, selected.length) * 0.4} className="-my-4 h-28 w-28 flex-shrink-0" />
              )}
            </div>
            <div className="mt-6 grid grid-cols-2 items-start gap-5">
              {about}
              {home}
            </div>
            <fieldset className="mt-5">
              <legend className="mb-2.5 font-semibold">{STEPS[1].title} <span className="font-normal text-muted-foreground">{STEPS[1].sub}</span></legend>
              {likes}
            </fieldset>
            <button type="submit" disabled={saving || selected.length < 2} className="btn-game mt-7 w-full !py-3.5 text-base">{finish}</button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={STEPS[step].title} className="fixed inset-0 z-[110] flex animate-fade-in flex-col overflow-y-auto bg-background outline-none">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <div className="flex h-11 items-center gap-3">
          {step > 0 && (
            <button type="button" onClick={() => setStep(step - 1)} aria-label="Буцах" className="press -ml-3 flex h-11 w-11 flex-shrink-0 items-center justify-center">
              <ArrowLeft size={22} aria-hidden="true" />
            </button>
          )}
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuemin={0} aria-valuemax={2} aria-valuenow={step + 1} aria-label="Алхам">
            <div className="h-full origin-left rounded-full bg-volt transition-transform duration-500" style={{ transform: `scaleX(${(step + 1) / 2})` }} />
          </div>
          {isEdit && (
            <button type="button" onClick={onClose} aria-label="Хаах" className="press -mr-3 flex h-11 w-11 flex-shrink-0 items-center justify-center">
              <X size={22} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="mt-6 flex items-end justify-between gap-3">
          <div className="pb-2">
            <h2 className="font-display text-3xl font-black leading-[1.1] [overflow-wrap:anywhere]">{STEPS[step].title}</h2>
            <p className="mt-2 text-muted-foreground">{STEPS[step].sub}</p>
          </div>
          {!isEdit && <Boss id={(["SCROLL", "PING"] as const)[step]} health={1 - step * 0.6} className="h-28 w-28 flex-shrink-0" />}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (step === 0) setStep(1);
            else handleSubmit();
          }}
          className="mt-7 flex flex-1 flex-col"
        >
          {step === 0 && (
            <div className="animate-fade-in">
              <div className="flex justify-center">{picture}</div>
              {about}
              {home}
            </div>
          )}

          {step === 1 && likes}

          <button type="submit" disabled={saving || (step === 1 && selected.length < 2)} className="btn-game mt-auto w-full !py-4 text-base">
            {step === 0 ? "Цааш" : finish}
          </button>
        </form>
      </div>
    </div>
  );
}
