import QrCode from "@/components/QrCode";

interface Kind {
  id: string;
  forUserId: string | null;
  pairId: string | null;
  lobbyId: string | null;
  inClass: boolean;
}

/** Who looks at the photo, in the words of the help page */
function lastStep({ forUserId, pairId, inClass, lobbyId }: Kind) {
  if (forUserId) return { title: "Дурсамж чинь үлдэнэ", text: "Энэ quest зөвхөн чинийх. Шууд батлагдана, зургийг нь чи л харна." };
  if (pairId) return { title: "Хос чинь батална", text: "Зургийг чинь зөвхөн тэр харна. Чи бас түүнийхийг батална." };
  if (inClass) return { title: "Ангийнхан чинь батална", text: "Гурван хүн санал өгөхөд дүн гарна. Зургийг ангийнхан, багш л харна." };
  if (lobbyId) return { title: "Найзууд чинь батална", text: "Бусад гишүүдийн тал нь, олон хүнтэй бол гурав нь санал өгмөгц дүн гарна." };
  return { title: "XP шууд орно", text: "Нийтийн quest санал хураалтгүйгээр батлагдана." };
}

/** A quest that waits for its first photo: how it goes from here, and on a computer the way to the phone that has the camera */
export default function HowToProve({ quest }: { quest: Kind }) {
  const steps = [
    { title: "Утсаа тавиад хий", text: "Карт дээр бичсэнийг бодит амьдрал дээр." },
    { title: "Нэг зураг ав", text: "Хийснийг чинь харуулсан, өнөөдөр авсан зураг эсвэл видео." },
    lastStep(quest),
  ];
  return (
    <section className="lg:rounded-[2rem] lg:border lg:border-border lg:bg-card lg:p-7">
      <h2 className="font-display text-lg font-bold lg:text-xl">Яаж батлуулах вэ?</h2>
      <ol className="mt-4 space-y-4 lg:grid lg:grid-cols-3 lg:gap-6 lg:space-y-0">
        {steps.map((step, i) => (
          <li key={step.title} className="flex gap-3.5 lg:block">
            <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-volt font-display text-base font-extrabold text-ink" aria-hidden="true">{i + 1}</span>
            <span className="lg:mt-3 lg:block">
              <span className="block font-bold leading-snug">{step.title}</span>
              <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">{step.text}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-7 hidden items-center gap-5 border-t border-border pt-6 lg:flex">
        <QrCode text={`${typeof window === "undefined" ? "" : window.location.origin}/quests/${quest.id}`} label="Энэ quest-ийг утсан дээр нээх QR код" className="h-28 w-28 flex-shrink-0 rounded-xl" />
        <div>
          <h3 className="font-display text-lg font-bold leading-tight">Зургаа утаснаасаа илгээ</h3>
          <p className="mt-1 max-w-sm text-[15px] leading-snug text-muted-foreground">Кодыг утасныхаа камераар уншуулбал яг энэ quest нээгдэнэ. Тэндээсээ зураг аваад шууд илгээнэ.</p>
        </div>
      </div>
    </section>
  );
}
