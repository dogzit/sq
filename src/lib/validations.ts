import { z } from "zod";
import { INVITE_MARK } from "@/lib/invite-rules";
import { MIN_AGE, needsParent } from "@/lib/legal";
import { ageFromBirthDate } from "@/lib/mongolia-time";
import { isTown } from "@/lib/towns";

export const loginSchema = z.object({
  email: z.string().email("Имэйл буруу байна"),
  password: z.string().min(1, "Нууц үгээ бичнэ үү"),
});

const birthDate = z.coerce
  .date({ error: "Төрсөн өдрөө сонгоно уу" })
  .refine((d) => d.getUTCFullYear() >= 1900 && d < new Date(), "Төрсөн өдөр буруу байна")
  .refine((d) => (ageFromBirthDate(d) ?? 0) >= MIN_AGE, `SIDEQUEST ${MIN_AGE} наснаас дээш хүнд зориулагдсан`);
const agree = z.literal(true, { error: "Үйлчилгээний нөхцөл, нууцлалын бодлогыг зөвшөөрнө үү" });
const guardianEmail = z.string().trim().toLowerCase().email("Эцэг эхийнхээ имэйлийг зөв бичнэ үү").optional();

/** Under 18 a parent's address is needed, and it cannot be the child's own. Nothing is needed while PARENT_CONSENT is off. */
export function guardianProblem(birth: Date, own: string, guardian: string | undefined): string | null {
  if (!needsParent(birth)) return null;
  if (!guardian) return "Эцэг эх эсвэл асран хамгаалагчийнхаа имэйлийг бичнэ үү";
  return guardian === own.trim().toLowerCase() ? "Эцэг эхийн имэйл чинийхээс өөр байх ёстой" : null;
}

export const consentSchema = z.object({ agree, birthDate: birthDate.optional(), guardianEmail });

/** The code in a team's link. A broken one must not stop a sign-up. */
const joinCode = z.string().trim().toUpperCase().regex(/^[A-Z2-9]{6}$/).optional().catch(undefined);
/** The mark of the friend who sent the link, see invite-rules.ts */
const by = z.string().regex(INVITE_MARK).optional().catch(undefined);

export const registerSchema = z.object({
  agree,
  joinCode,
  by,
  birthDate,
  guardianEmail,
  email: z.string().email("Имэйл буруу байна"),
  username: z.string().min(3, "Хэрэглэгчийн нэр 3-аас олон тэмдэгттэй байна").max(20).regex(/^[a-zA-Z0-9_]+$/, "Зөвхөн латин үсэг, тоо, доогуур зураас"),
  displayName: z.string().min(1, "Нэрээ бичнэ үү").max(50),
  password: z.string().min(6, "Нууц үг хамгийн багадаа 6 тэмдэгт"),
});
/** Google has already told the email */
export const googleRegisterSchema = registerSchema.omit({ email: true, password: true });

export const otpSendSchema = z.object({
  email: z.string().email("Имэйл буруу байна"),
});

export const otpVerifySchema = z.object({
  email: z.string().email("Имэйл буруу байна"),
  code: z.string().trim().length(6, "Код 6 оронтой байна").regex(/^\d+$/, "Зөвхөн тоо"),
});

/** What a teacher says about a class: the school, and how an admin can check that it is real */
export const classroomSchema = z.object({
  school: z.string({ error: "Сургуулиа бичнэ үү" }).trim().min(2, "Сургуулиа бичнэ үү").max(60, "Сургуулийн нэр хэт урт"),
  note: z.string({ error: "Бид яаж шалгахыг бичнэ үү" }).trim().min(5, "Бид яаж шалгахыг бичнэ үү").max(300, "300 тэмдэгтээс ихгүй"),
});

export const lobbyCreateSchema = z.object({
  name: z.string().trim().min(1, "Нэр бичнэ үү").max(50),
  classroom: classroomSchema.optional(),
  family: z.boolean().optional(),
});

export const lobbyJoinSchema = z.object({
  code: z.string().length(6, "Код 6 тэмдэгттэй байна"),
});

export const locationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z.number().optional(),
  heading: z.number().min(0).max(360).optional().nullable(),
  speed: z.number().min(0).optional().nullable(),
  battery: z.number().min(0).max(100).optional().nullable(),
});

export const emergencySchema = z.object({
  lobbyId: z.string().min(1, "Баг сонгоно уу"),
});

export const questGenerateSchema = z.object({
  lobbyId: z.string().min(1, "Баг сонгоно уу"),
});

export const shopUseSchema = z.object({
  purchaseId: z.string().min(1),
  targetUserId: z.string().min(1),
});

export const profileUpdateSchema = z.object({
  displayName: z.string().min(1).max(50).optional(),
  username: z.string().min(3).max(20).regex(/^[a-zA-Z0-9_]+$/).optional(),
  bio: z.string().max(120).optional(),
});

export const completeProfileSchema = z.object({
  phone: z.string().trim().max(20, "Утасны дугаар хэт урт").nullish(),
  interests: z.array(z.string().trim().min(1).max(40)).max(20, "Сонирхол 20-оос ихгүй"),
  bio: z.string().trim().max(120, "Bio 120 тэмдэгтээс ихгүй").nullish(),
  town: z.string().refine(isTown, "Амьдардаг газраа жагсаалтаас сонгоно уу").optional(),
});

export const REPORT_REASONS = ["BULLYING", "SEXUAL", "DANGER", "HATE", "SPAM", "OTHER"] as const;
export const reportSchema = z
  .object({
    kind: z.enum(["USER", "MESSAGE", "COMMENT", "SUBMISSION"]),
    subjectId: z.string().min(1).max(60).optional(),
    userId: z.string().min(1).max(60).optional(),
    reason: z.enum(REPORT_REASONS, { error: "Шалтгаанаа сонгоно уу" }),
    note: z.string().trim().max(500, "500 тэмдэгтээс ихгүй").optional(),
  })
  .refine((r) => (r.kind === "USER" ? r.userId : r.subjectId), "Буруу хүсэлт");

export const albumCreateSchema = z.object({
  title: z.string().trim().min(1, "Гарчиг шаардлагатай").max(60, "Гарчиг 60 тэмдэгтээс ихгүй"),
  submissionIds: z.array(z.string().min(1)).min(1, "Зураг сонгоно уу").max(50, "50 зургаас ихгүй"),
});

export function validate<T>(schema: z.ZodSchema<T>, data: unknown): { success: true; data: T } | { success: false; error: string } {
  const result = schema.safeParse(data);
  if (!result.success) {
    return { success: false, error: result.error.issues[0]?.message || "Validation failed" };
  }
  return { success: true, data: result.data };
}
