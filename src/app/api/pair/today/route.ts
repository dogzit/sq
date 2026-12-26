import { z } from "zod";
import { createNotification } from "@/lib/notifications";
import { PairError, answerToday, myPair, touchToday } from "@/lib/pair";
import { STICKERS, stickerById } from "@/lib/pair-content";
import { pairRoute } from "@/lib/pair-route";
import { rateLimit } from "@/lib/rate-limit";

const schema = z.union([
  z.strictObject({ answer: z.string().trim().min(1, "Хариултаа бичээрэй").max(200, "200 тэмдэгтээс ихгүй") }),
  z.strictObject({ note: z.string().trim().min(1, "Нэг үг ч гэсэн бичээрэй").max(120, "120 тэмдэгтээс ихгүй") }),
  z.strictObject({ sticker: z.enum(STICKERS.map((s) => s.id)) }),
]);

/** Answer today's question, leave a note, or send a sticker. */
export const POST = pairRoute(async (user, body) => {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new PairError("Бичвэр хоосон эсвэл хэт урт байна", 400);
  const { pair, side, otherId } = await myPair(user.id);
  if (!(await rateLimit(`pair-today:${user.id}`, { maxRequests: 12, windowMs: 60 * 60 * 1000 })).success) throw new PairError("Түр амраад дахин илгээгээрэй", 429);

  const data = parsed.data;
  const tell = (title: string, text: string) =>
    void createNotification({ userId: otherId, type: "pair_note", title, body: text, fromUserId: user.id }).catch(() => {});

  if ("answer" in data) {
    await answerToday(pair, side, data.answer);
    tell(`💬 ${user.displayName} хариуллаа`, "Чи ч бас өнөөдрийн асуултад хариулбал хариултыг нь харна");
  } else if ("note" in data) {
    // A corrected note replaces the first one without a second message
    if ((await touchToday(pair, side, { Note: data.note })).first) tell(`💌 ${user.displayName} зурвас үлдээлээ`, data.note);
  } else {
    await touchToday(pair, side, { Sticker: data.sticker });
    const sticker = stickerById(data.sticker)!;
    // The label may hold a soft hyphen for its narrow button
    tell(`${sticker.emoji} ${user.displayName}`, sticker.label.replace("\u00AD", ""));
  }
});
