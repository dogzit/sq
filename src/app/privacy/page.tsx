import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { PRIVACY } from "@/lib/legal-text";

export const metadata: Metadata = {
  title: "Нууцлалын бодлого",
  description: "SIDEQUEST ямар мэдээлэл хадгалдаг, хэн хардаг, яаж устгах вэ.",
};

export default function PrivacyPage() {
  return <LegalPage title="Нууцлалын бодлого" lead="Чиний ямар мэдээлэл бидэнд байдаг, яагаад, хэн хардаг вэ." sections={PRIVACY} other={{ href: "/terms", label: "Нөхцөл" }} />;
}
