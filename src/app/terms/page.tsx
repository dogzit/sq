import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { TERMS } from "@/lib/legal-text";

export const metadata: Metadata = {
  title: "Үйлчилгээний нөхцөл",
  description: "SIDEQUEST-ийг хэн, яаж ашиглах вэ: нас, аюулгүй байдал, дүрэм, coin.",
};

export default function TermsPage() {
  return <LegalPage title="Үйлчилгээний нөхцөл" lead="Богино, ойлгомжтой. Бүртгүүлэхээсээ өмнө нэг уншаарай." sections={TERMS} other={{ href: "/privacy", label: "Нууцлал" }} />;
}
