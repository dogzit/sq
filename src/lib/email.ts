import nodemailer from "nodemailer";

let _transporter: nodemailer.Transporter | null = null;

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

const FROM = `SideQuest <${process.env.EMAIL_USER || "noreply@sidequest.app"}>`;

export async function sendOtpEmail(to: string, code: string) {
  return getTransporter().sendMail({
    from: FROM,
    to,
    subject: `${code} — SideQuest баталгаажуулах код`,
    html: `
      <div style="font-family: 'Segoe UI', sans-serif; max-width: 400px; margin: 0 auto; padding: 32px; text-align: center;">
        <h2 style="color: #7C5CFF; margin-bottom: 8px;">SideQuest</h2>
        <p style="color: #666; font-size: 14px; margin-bottom: 24px;">Таны баталгаажуулах код:</p>
        <div style="font-size: 36px; font-weight: bold; letter-spacing: 8px; background: #f4f0ff; border-radius: 12px; padding: 16px; color: #7C5CFF;">
          ${code}
        </div>
        <p style="color: #999; font-size: 12px; margin-top: 24px;">Энэ код 5 минутын дотор хүчинтэй.</p>
      </div>
    `,
  });
}

export async function sendNotificationEmail(params: {
  to: string;
  title: string;
  body: string;
  url?: string;
}) {
  const transporter = getTransporter();
  const base = appBaseUrl();
  const url = params.url && base ? `${base}${params.url}` : null;
  return transporter.sendMail({
    from: FROM,
    to: params.to,
    subject: params.title,
    html: `
      <div style="font-family: 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:16px;">
          <span style="font-size:24px;">⚡</span>
          <span style="color:#7C5CFF;font-weight:bold;font-size:14px;letter-spacing:1px;">SIDEQUEST</span>
        </div>
        <h2 style="margin:0 0 8px;color:#1a1a1a;font-size:18px;">${escape(params.title)}</h2>
        <p style="margin:0 0 24px;color:#444;font-size:14px;line-height:1.5;">${escape(params.body)}</p>
        ${url
          ? `<a href="${url}" style="display:inline-block;background:#7C5CFF;color:white;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;font-size:14px;">Үзэх</a>`
          : ""}
        <p style="margin:32px 0 0;color:#999;font-size:11px;">Энэ мэдэгдэл SideQuest app-аас илгээгдсэн.</p>
      </div>
    `,
  });
}

/** Public address of this site for links in emails, or null when none is configured. */
function appBaseUrl(): string | null {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const base =
    process.env.NEXT_PUBLIC_APP_URL ||
    (vercel ? `https://${vercel}` : null) ||
    process.env.NEXTAUTH_URL;
  return base ? base.replace(/\/+$/, "") : null;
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
  const transporter = getTransporter();
  const promises = to.map((email) =>
    transporter.sendMail({
      from: FROM,
      to: email,
      subject: `⚡ Emergency Quest: ${lobbyName}`,
      html: `
        <div style="font-family: 'Segoe UI', sans-serif; max-width: 400px; margin: 0 auto; padding: 32px; text-align: center;">
          <div style="font-size: 48px; margin-bottom: 12px;">⚡</div>
          <h2 style="color: #EF4444; margin-bottom: 4px;">EMERGENCY QUEST!</h2>
          <p style="color: #999; font-size: 13px; margin-bottom: 20px;">${escape(lobbyName)}</p>
          <div style="background: #fff5f5; border: 1px solid #fee2e2; border-radius: 12px; padding: 20px; margin-bottom: 20px;">
            <h3 style="margin: 0 0 8px; color: #1a1a1a;">${escape(questTitle)}</h3>
            <p style="margin: 0; color: #666; font-size: 14px;">${escape(questDescription)}</p>
          </div>
          <div style="background: #fef3c7; border-radius: 8px; padding: 10px; color: #92400e; font-weight: 600; font-size: 14px;">
            ⏱ ${expiresInMinutes} минутын дотор дуусна!
          </div>
          <p style="color: #999; font-size: 12px; margin-top: 20px;">SideQuest app-аа нээж оролцоорой!</p>
        </div>
      `,
    })
  );
  // One bad address must not hide the others
  const results = await Promise.allSettled(promises);
  for (const r of results) if (r.status === "rejected") console.error("[email] emergency failed", r.reason);
}
