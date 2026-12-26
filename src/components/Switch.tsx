/** One press turns it on or off */
export default function Switch({ on, busy = false, label, onClick }: { on: boolean; busy?: boolean; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={busy}
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={`relative h-8 w-14 flex-shrink-0 rounded-full transition-colors before:absolute before:-inset-2 before:content-[''] disabled:opacity-50 ${on ? "bg-volt" : "bg-secondary ring-1 ring-inset ring-border"}`}
    >
      <span className={`absolute left-1 top-1 h-6 w-6 rounded-full transition-transform ${on ? "translate-x-6 bg-ink" : "bg-muted-foreground"}`} />
    </button>
  );
}
