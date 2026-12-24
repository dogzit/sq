import { toast } from "sonner";
import { ApiError, fetchJson } from "@/lib/swr";

/** Send to a pair route and show its error. Null when it did not work. */
export async function sendPair<T = object>(path: "" | "/today" | "/swipe" | "/date" | "/spot", method: "POST" | "PATCH" | "DELETE", body: object = {}): Promise<T | null> {
  try {
    return await fetchJson(`/api/pair${path}`, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : "Сүлжээ алга. Дахин оролдоно уу");
    return null;
  }
}
