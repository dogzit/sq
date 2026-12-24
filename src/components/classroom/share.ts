import { copyText } from "@/components/InviteSheet";

/** A student sends the page for teachers to their own teacher. */
export async function shareClassPage() {
  const url = `${window.location.origin}/class`;
  if (!navigator.share) return copyText(url, "Холбоос хуулагдлаа! Багшдаа явуулаарай");
  await navigator.share({ text: "Багш аа, ангиараа утсаа тавиад хамт хийх даалгаврууд. Үзээд өгөөч", url }).catch(() => {});
}
