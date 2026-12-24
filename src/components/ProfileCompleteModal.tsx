"use client";

import { useEffect, useRef, useState } from "react";
import { useUser } from "@/lib/swr";
import { ArrowLeft, Check, ChevronDown, X } from "lucide-react";
import { toast } from "sonner";
import AvatarUpload from "@/components/AvatarUpload";
import TownOptions from "@/components/TownOptions";
import Boss from "@/components/boss/Boss";
import { CAPITAL, townOf } from "@/lib/towns";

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

  return (
    <div role="dialog" aria-modal="true" aria-label={STEPS[step].title} className="fixed inset-0 z-[110] flex animate-fade-in flex-col overflow-y-auto bg-background">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3">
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
              <div className="flex justify-center">
                <AvatarUpload
                  avatarUrl={user.avatarUrl}
                  displayName={user.displayName}
                  size={128}
                  onUpload={(url) =>
                    mutate(
                      (curr: any) => ({ ...curr, user: { ...curr?.user, avatarUrl: url } }),
                      { revalidate: true }
                    )
                  }
                />
              </div>
              <label className="mt-7 block font-semibold">
                <span className="flex justify-between">Өөрийнхөө тухай <span className="text-sm font-medium text-muted-foreground tnum">{bio.length}/120</span></span>
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value.slice(0, 120))}
                  rows={3}
                  placeholder="Шөнө скроллддог, өглөө харамсдаг"
                  className={`mt-2 resize-none py-3 font-normal ${FIELD}`}
                />
              </label>
              <label className="mt-4 block font-semibold">
                Хаана амьдардаг вэ?
                <span className="relative mt-2 block">
                  <select value={town} onChange={(e) => setTown(e.target.value)} aria-describedby="town-why" className={`min-h-12 appearance-none pr-10 font-normal ${FIELD}`}>
                    <TownOptions />
                  </select>
                  <ChevronDown size={19} aria-hidden="true" className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                </span>
                <span id="town-why" className="mt-1.5 block text-sm font-normal leading-snug text-muted-foreground">Quest-ийг чинь тэндхийн цаг агаарт тохируулна. Бусдад харагдахгүй.</span>
              </label>
            </div>
          )}

          {step === 1 && (
            <div className="flex animate-fade-in flex-wrap gap-2.5">
              {INTERESTS.map((label) => {
                const active = selected.includes(label);
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleInterest(label)}
                    aria-pressed={active}
                    className={`press inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-[15px] font-semibold ${active ? "bg-volt text-ink" : "bg-secondary"}`}
                  >
                    {active && <Check size={17} strokeWidth={3} aria-hidden="true" />} {label}
                  </button>
                );
              })}
            </div>
          )}

          <button type="submit" disabled={saving || (step === 1 && selected.length < 2)} className="btn-game mt-auto w-full !py-4 text-base">
            {step === 0 ? "Цааш" : saving ? "Хадгалж байна..." : selected.length < 2 ? `Дахиад ${2 - selected.length} сонго` : isEdit ? "Хадгалах" : "Тоглож эхлэх"}
          </button>
        </form>
      </div>
    </div>
  );
}
