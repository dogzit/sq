"use client";

import { useState } from "react";
import { toast } from "sonner";

type CronDef = {
  key: string;
  label: string;
  description: string;
  endpoint: string;
};

const crons: CronDef[] = [
  {
    key: "ai-daily-quests",
    label: "Өдрийн quest бичих",
    description: "Баг бүрд AI-аар өнөөдрийн quest бичнэ",
    endpoint: "/api/cron/ai-daily-quests",
  },
  {
    key: "safe-mode-daily",
    label: "Амралтын горим шалгах",
    description: "Хугацаа нь дууссан амралтыг хаана",
    endpoint: "/api/cron/safe-mode-daily",
  },
];

type RunState = {
  status: "idle" | "running" | "ok" | "error";
  message?: string;
  at?: string;
};

export default function AdminCronsPage() {
  const [state, setState] = useState<Record<string, RunState>>({});

  async function run(cron: CronDef) {
    setState((s) => ({ ...s, [cron.key]: { status: "running" } }));
    try {
      const r = await fetch(cron.endpoint, { method: "POST" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        const msg = d.error || `HTTP ${r.status}`;
        toast.error(`${cron.label}: ${msg}`);
        setState((s) => ({
          ...s,
          [cron.key]: { status: "error", message: msg, at: new Date().toLocaleTimeString() },
        }));
        return;
      }
      toast.success(`${cron.label}: боллоо`);
      setState((s) => ({
        ...s,
        [cron.key]: {
          status: "ok",
          message: JSON.stringify(d),
          at: new Date().toLocaleTimeString(),
        },
      }));
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Сүлжээний алдаа";
      toast.error(msg);
      setState((s) => ({
        ...s,
        [cron.key]: { status: "error", message: msg, at: new Date().toLocaleTimeString() },
      }));
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <p className="mb-2 text-muted-foreground">Эдгээр нь өдөр бүр өөрөө ажилладаг. Одоо шууд ажиллуулж бас болно.</p>
      <ul>
        {crons.map((c) => {
          const st = state[c.key] ?? { status: "idle" as const };
          return (
            <li key={c.key} className="border-b border-border py-4 last:border-0">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold">{c.label}</h2>
                  <p className="text-sm text-muted-foreground">{c.description}</p>
                </div>
                <button disabled={st.status === "running"} onClick={() => run(c)} className="btn-game flex-shrink-0">{st.status === "running" ? "Ажиллаж байна" : "Ажиллуулах"}</button>
              </div>
              {st.message && (
                <p role="status" className={`mt-3 break-all rounded-xl bg-secondary p-3 font-mono text-sm ${st.status === "ok" ? "text-volt" : "text-neon-red"}`}>
                  {st.at} {st.message}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
