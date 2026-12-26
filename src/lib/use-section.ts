import { useEffect, useState } from "react";

/** The id of the section at the top of the screen, for the list beside a long text */
export function useSectionNow(ids: string[]) {
  const [now, setNow] = useState(ids[0]);
  const all = ids.join(" ");
  useEffect(() => {
    const watch = new IntersectionObserver((seen) => seen.forEach((s) => s.isIntersecting && setNow(s.target.id)), { rootMargin: "-20% 0px -75% 0px" });
    for (const id of all.split(" ")) {
      const section = document.getElementById(id);
      if (section) watch.observe(section);
    }
    return () => watch.disconnect();
  }, [all]);
  return now;
}
