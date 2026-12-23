"use client";

import { useEffect, useState } from "react";
import { CircleCheck } from "lucide-react";
import { toast } from "sonner";
import Sheet from "@/components/Sheet";
import { PLANS, type Product } from "@/lib/plans";
import { ApiError, fetchJson } from "@/lib/swr";

interface Bill {
  id: string;
  amount: number;
  qrImage: string;
  banks: { name: string; logo: string; link: string }[];
}

/** QPay: scan the code on another phone, or open a bank app on this one. */
export default function PaySheet({ order, onClose, onPaid }: {
  order: { product: Product; lobbyId?: string; lobbyName?: string } | null;
  onClose: () => void;
  onPaid: () => void;
}) {
  const [bill, setBill] = useState<Bill | null>(null);
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState(false);
  const plan = order ? PLANS[order.product] : null;

  useEffect(() => {
    setBill(null);
    setPaid(false);
  }, [order]);

  // The money arrives while the person is in the bank app, so look again when they return
  useEffect(() => {
    if (!bill || paid) return;
    const look = async () => {
      if (document.visibilityState !== "visible") return;
      const d = await fetchJson(`/api/payments/${bill.id}`).catch(() => null);
      if (d?.status === "PAID") {
        setPaid(true);
        onPaid();
      }
    };
    const t = setInterval(look, 4000);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", look);
    };
  }, [bill, paid, onPaid]);

  async function start() {
    if (!order) return;
    setBusy(true);
    try {
      const d = await fetchJson("/api/payments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ product: order.product, lobbyId: order.lobbyId }) });
      setBill(d.payment);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Сүлжээ алга. Дахин оролдоно уу");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={!!order} onClose={onClose} title={paid ? "Баярлалаа!" : plan ? `${plan.name}, ${plan.days} хоног` : ""}>
      {plan && (paid ? (
        <div className="py-6 text-center">
          <CircleCheck size={64} className="mx-auto text-volt" aria-hidden="true" />
          <p className="mt-4 text-lg font-semibold">{plan.name} идэвхжлээ.</p>
          <button onClick={onClose} className="btn-game mt-6 w-full">Үргэлжлүүлэх</button>
        </div>
      ) : bill ? (
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:image/png;base64,${bill.qrImage}`} alt="QPay QR код" className="mx-auto h-56 w-56 rounded-2xl bg-white p-3" />
          <p className="mt-3 text-center font-display text-2xl font-black tnum">{bill.amount.toLocaleString("en-US")}₮</p>
          {bill.banks.length > 0 && (
            <ul className="mt-5 grid grid-cols-4 gap-3">
              {bill.banks.map((b) => (
                <li key={b.name}>
                  <a href={b.link} className="press flex flex-col items-center gap-1.5 text-center text-[12px] leading-tight">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {b.logo && <img src={b.logo} alt="" className="h-12 w-12 rounded-xl bg-white object-contain" />}
                    {b.name}
                  </a>
                </li>
              ))}
            </ul>
          )}
          <p role="status" className="mt-5 text-center text-muted-foreground">Төлбөрийг хүлээж байна...</p>
        </div>
      ) : (
        <div>
          <p className="font-display text-4xl font-black tnum">{plan.price.toLocaleString("en-US")}₮</p>
          <ul className="mt-4 space-y-2 text-muted-foreground">
            {order?.lobbyName && <li>«{order.lobbyName}» багт үйлчилнэ.</li>}
            <li>Нэг удаагийн төлбөр. Өөрөө дахин сунгагдахгүй.</li>
            <li>18 хүрээгүй бол эцэг эхээсээ эхлээд асуу.</li>
          </ul>
          <button onClick={start} disabled={busy} className="btn-game mt-6 w-full">{busy ? "Нээж байна..." : "QPay-ээр төлөх"}</button>
        </div>
      ))}
    </Sheet>
  );
}
