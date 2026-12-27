import type { Metadata } from "next";
import { Shantell_Sans } from "next/font/google";
import SalyutWelcome from "@/components/salyut/SalyutWelcome";
import { CONTACT_EMAIL } from "@/lib/legal";
import { paymentsOn } from "@/lib/plus";
import { qpayReady } from "@/lib/qpay";

// The hand that writes everything on salyut.space. It has Ө and Ү in cyrillic-ext.
const hand = Shantell_Sans({ variable: "--font-hand", subsets: ["latin", "cyrillic", "cyrillic-ext"], axes: ["INFM", "BNCE"] });

export const metadata: Metadata = { title: "Салютын дараа", robots: { index: false } };

type Props = { searchParams: Promise<{ from?: string | string[] }> };

/** Where the button on salyut.space leads. Who presses it stands behind the #, see src/lib/salyut.ts */
export default async function SalyutPage({ searchParams }: Props) {
  const from = (await searchParams).from === "sent" ? "sent" : "reveal";
  const home = (process.env.NEXT_PUBLIC_SALYUT_URL || "https://salyut.space").replace(/\/+$/, "");
  return (
    <div className={hand.variable}>
      <SalyutWelcome from={from} back={from === "reveal" ? `${home}/reveal` : home} free={!paymentsOn()} noPayments={!qpayReady()} contact={CONTACT_EMAIL ? `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("SIDEQUEST: алдаа")}` : "/help"} />
    </div>
  );
}
