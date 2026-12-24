import type { Metadata } from "next";
import ParentAnswer from "./ParentAnswer";

export const metadata: Metadata = {
  title: "Эцэг эхийн зөвшөөрөл",
  robots: { index: false },
  referrer: "no-referrer",
};

export default function ConsentPage() {
  return <ParentAnswer />;
}
