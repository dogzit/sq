import { TOWNS, townLabel } from "@/lib/towns";

const OPTIONS = TOWNS.map((t) => <option key={t.id} value={t.id} className="bg-background text-foreground">{townLabel(t)}</option>);

/** The inside of a <select>: the phone shows its own list, which everybody knows how to use. */
export default function TownOptions() {
  return OPTIONS;
}
