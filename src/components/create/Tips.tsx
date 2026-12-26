/** What makes a good one, beside the form that asks for it */
export default function Tips({ title, tips }: { title: string; tips: string[] }) {
  return (
    <section>
      <h2 className="font-display text-lg font-bold">{title}</h2>
      <ol className="mt-3 space-y-3">
        {tips.map((tip, i) => (
          <li key={tip} className="flex gap-3 text-[15px] leading-snug">
            <span className="w-4 flex-shrink-0 font-display font-extrabold text-volt tnum" aria-hidden="true">{i + 1}</span> {tip}
          </li>
        ))}
      </ol>
    </section>
  );
}
