import { Pencil, Plus, Trash2 } from "lucide-react";
import CountUp from "@/components/CountUp";
import { fieldLabel } from "@/lib/admin/styles";

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-14 text-center text-muted-foreground">{children}</p>;
}

export function AddButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className="btn-game inline-flex items-center justify-center gap-2">
      <Plus size={19} strokeWidth={2.8} aria-hidden="true" /> {children}
    </button>
  );
}

export function EditButton({ onClick, name }: { onClick: () => void; name: string }) {
  return (
    <button onClick={onClick} aria-label={`${name} засах`} className="press flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground hover:text-foreground">
      <Pencil size={18} aria-hidden="true" />
    </button>
  );
}

export function DeleteButton({ onClick, name }: { onClick: () => void; name: string }) {
  return (
    <button onClick={onClick} aria-label={`${name} устгах`} className="press flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground hover:text-neon-red">
      <Trash2 size={18} aria-hidden="true" />
    </button>
  );
}

/** One line of an admin list. */
export function Row({ lead, title, detail, meta, children }: {
  lead?: React.ReactNode;
  title: React.ReactNode;
  detail?: React.ReactNode;
  meta?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <li className="flex items-center gap-3 border-b border-border py-3 last:border-0">
      {lead}
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold">{title}</div>
        {detail && <div className="truncate text-sm text-muted-foreground">{detail}</div>}
        {meta && <div className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-muted-foreground tnum">{meta}</div>}
      </div>
      {children && <div className="flex flex-shrink-0 items-center">{children}</div>}
    </li>
  );
}

export type Stat = { label: string; value: number | string; extra?: string | null };

/** Big numbers side by side, each with what it counts and one more fact about it. */
export function Stats({ items }: { items: Stat[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
      {items.map((x) => (
        <div key={x.label} className="flex flex-col">
          <dt className="order-2 text-sm text-muted-foreground">{x.label}</dt>
          <dd className="order-1 font-display text-3xl font-black leading-none tnum">{typeof x.value === "number" ? <CountUp value={x.value} /> : x.value}</dd>
          {x.extra && <dd className="order-3 text-sm text-volt tnum">{x.extra}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className={fieldLabel}>{label}</span>
      {children}
      {hint && <span className="block text-sm text-muted-foreground">{hint}</span>}
    </label>
  );
}
