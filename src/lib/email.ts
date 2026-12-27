import { getCloudflareContext } from "@opennextjs/cloudflare";
import nodemailer, { type Transporter } from "nodemailer";
import { addressForPeople } from "@/lib/app-url";
import { CONTACT_EMAIL } from "@/lib/legal";
import { CODE_MINUTES } from "@/lib/otp-rules";
import { onWorkers } from "@/lib/workers";

let _transporter: Transporter | null = null;

function getTransporter() {
  if (!_transporter) {
    _transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
  }
  return _transporter;
}

interface Mail { to: string; subject: string; text: string; html: string }

/** The address of this site on Cloudflare. Its domain is set up there for sending, see "Email Service" in the dashboard. */
const SENDER = { email: "hello@quest.salyut.space", name: "SideQuest" };

/** Cloudflare has a mail service of its own, and a Worker does not reach the one of Gmail. Everywhere else Gmail sends. */
async function send(mail: Mail): Promise<void> {
  if (onWorkers) {
    const { EMAIL } = getCloudflareContext().env as unknown as { EMAIL: { send(m: Mail & { from: typeof SENDER; replyTo?: string }): Promise<unknown> } };
    await EMAIL.send({ ...mail, from: SENDER, ...(CONTACT_EMAIL && { replyTo: CONTACT_EMAIL }) });
    return;
  }
  await getTransporter().sendMail({ ...mail, from: `SideQuest <${process.env.EMAIL_USER || "noreply@sidequest.app"}>` });
}

/** One look for every email: dark card, lime accent. Tables and inline styles, because mail apps ignore the rest. */
function layout(content: string): string {
  return `
    <div style="background:#0B0A12;padding:32px 16px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
      <div style="max-width:440px;margin:0 auto;background:#171523;border-radius:20px;padding:28px;color:#F1EFF9;">
        <div style="font-weight:900;font-size:16px;letter-spacing:0.5px;color:#C8FF3D;margin-bottom:22px;">SIDEQUEST</div>
        ${content}
      </div>
    </div>`;
}

const button = (url: string, label: string) =>
  `<a href="${escape(url)}" style="display:inline-block;margin-top:22px;background:#C8FF3D;color:#14170A;text-decoration:none;padding:14px 24px;border-radius:12px;font-weight:800;font-size:16px;">${escape(label)}</a>`;

export async function sendOtpEmail(to: string, code: string) {
  return send({
    to,
    subject: `${code} бол чиний SIDEQUEST код`,
    text: `Чиний код: ${code}\nКод ${CODE_MINUTES} минут хүчинтэй. Чи хүсээгүй бол энэ захидлыг тоохгүй байж болно.`,
    html: layout(`
      <h1 style="margin:0 0 16px;font-size:22px;line-height:1.25;">Чиний код</h1>
      <div style="font-size:38px;font-weight:900;letter-spacing:10px;background:#C8FF3D;color:#14170A;border-radius:14px;padding:18px 8px 18px 18px;text-align:center;">${escape(code)}</div>
      <p style="margin:18px 0 0;color:#B9B4CC;font-size:15px;line-height:1.55;">${CODE_MINUTES} минут хүчинтэй. Хэнд ч бүү хэл. Чи хүсээгүй бол энэ захидлыг тоохгүй байж болно.</p>`),
  });
}

export async function sendNotificationEmail(params: {
  to: string;
  title: string;
  body: string;
  url?: string;
}) {
  const base = addressForPeople();
  const url = params.url && base ? `${base}${params.url}` : null;
  return send({
    to: params.to,
    subject: params.title,
    text: `${params.title}\n\n${params.body}${url ? `\n\n${url}` : ""}`,
    html: layout(`
      <h1 style="margin:0 0 10px;font-size:22px;line-height:1.3;">${escape(params.title)}</h1>
      <p style="margin:0;color:#D6D2E6;font-size:16px;line-height:1.55;">${escape(params.body)}</p>
      ${url ? button(url, "Нээх") : ""}`),
  });
}

/** Asks a parent to answer for a child under 18. The link opens a page; nothing is agreed by opening it. */
export async function sendGuardianEmail(p: { to: string; childName: string; username: string; link: string }) {
  const who = `${p.childName} (@${p.username})`;
  return send({
    to: p.to,
    subject: `${p.childName} таны зөвшөөрлийг хүсэж байна`,
    text: `Сайн байна уу.\n\n${who} SIDEQUEST гэдэг аппад бүртгүүлж, таныг эцэг эх, асран хамгаалагчаа гэж бичлээ. 18 нас хүрээгүй хүн таны зөвшөөрөлтэйгөөр л хэрэглэнэ.\n\nЯмар мэдээлэл хадгалдгийг уншаад, зөвшөөрөх эсэхээ эндээс хариулна уу:\n${p.link}\n\nТа энэ хүүхдийг танихгүй бол захидлыг тоохгүй орхино уу.`,
    html: layout(`
      <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;">${escape(p.childName)} таны зөвшөөрлийг хүсэж байна</h1>
      <p style="margin:0;color:#D6D2E6;font-size:16px;line-height:1.55;">Сайн байна уу. ${escape(who)} SIDEQUEST гэдэг аппад бүртгүүлж, таныг эцэг эх, асран хамгаалагчаа гэж бичлээ. SIDEQUEST найзуудтайгаа бодит амьдрал дээр хийх жижиг даалгавар өгдөг. 18 нас хүрээгүй хүн таны зөвшөөрөлтэйгөөр л хэрэглэнэ.</p>
      ${button(p.link, "Уншаад хариулах")}
      <p style="margin:20px 0 0;color:#B9B4CC;font-size:14px;line-height:1.5;">Энэ захидлыг хадгалаарай. Зөвшөөрлөө хүссэн үедээ эндээс буцааж болно. Та энэ хүүхдийг танихгүй бол захидлыг тоохгүй орхино уу.</p>`),
  });
}

function escape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function sendEmergencyQuestEmail(
  to: string[],
  questTitle: string,
  questDescription: string,
  lobbyName: string,
  expiresInMinutes: number
) {
  const base = addressForPeople();
  const promises = to.map((email) =>
    send({
      to: email,
      subject: `${expiresInMinutes} минут! ${lobbyName} яг одоо хийж байна`,
      text: `${questTitle}\n\n${questDescription}\n\n${expiresInMinutes} минутын дотор.${base ? `\n\n${base}/quests` : ""}`,
      html: layout(`
        <div style="display:inline-block;background:#FF4D9A;color:#1E0310;border-radius:10px;padding:8px 14px;font-weight:900;font-size:16px;">${expiresInMinutes} минут үлдлээ</div>
        <h1 style="margin:16px 0 10px;font-size:24px;line-height:1.25;">${escape(questTitle)}</h1>
        <p style="margin:0;color:#D6D2E6;font-size:16px;line-height:1.55;">${escape(questDescription)}</p>
        <p style="margin:14px 0 0;color:#B9B4CC;font-size:15px;">${escape(lobbyName)} яг одоо хамт хийж байна.</p>
        ${base ? button(`${base}/quests`, "Би орлоо") : ""}`),
    })
  );
  // One bad address must not hide the others
  const results = await Promise.allSettled(promises);
  for (const r of results) if (r.status === "rejected") console.error("[email] emergency failed", r.reason);
}
