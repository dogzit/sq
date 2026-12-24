export const field =
  "w-full rounded-xl border border-border bg-secondary px-4 py-3.5 text-base text-foreground focus:border-volt focus:outline-none focus:ring-2 focus:ring-volt/40 placeholder:text-muted-foreground";

export interface ClassForm {
  school: string;
  note: string;
}

/** The school of a class, and how an admin can find out that the class is real. */
export default function ClassFields({ value, onChange }: { value: ClassForm; onChange: (value: ClassForm) => void }) {
  return (
    <>
      <div>
        <label htmlFor="class-school" className="mb-1.5 block text-sm font-semibold">Сургууль</label>
        <input id="class-school" value={value.school} onChange={(e) => onChange({ ...value, school: e.target.value })} required maxLength={60} placeholder="Улаанбаатар, 1-р сургууль" className={field} />
      </div>
      <div>
        <label htmlFor="class-note" className="mb-1.5 block text-sm font-semibold">Бид таныг яаж таньж болох вэ?</label>
        <textarea id="class-note" value={value.note} onChange={(e) => onChange({ ...value, note: e.target.value })} required minLength={5} maxLength={300} rows={3} aria-describedby="class-note-hint" placeholder="Ангийн багш Б.Сараа, сургуулийн утас 7011-2233" className={`${field} resize-none`} />
        <p id="class-note-hint" className="mt-1.5 text-[13px] leading-snug text-muted-foreground">Зөвхөн админ харна. Шалгаж дуусмагц устгана.</p>
      </div>
    </>
  );
}
