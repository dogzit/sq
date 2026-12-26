/** To a part of this page, by the `#` at the end of the address. It takes the place of the last address, so the back button still leaves the page. */
export function jumpTo(id: string, block: ScrollLogicalPosition = "start") {
  const target = document.getElementById(id);
  if (!target) return;
  window.history.replaceState(null, "", `#${id}`);
  (target instanceof HTMLDetailsElement ? target.querySelector("summary")! : target).focus({ preventScroll: true });
  target.scrollIntoView({ block, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

/** For `onClick` of a link to a part of this page. A new tab stays a new tab. */
export function jump(e: React.MouseEvent<HTMLAnchorElement>) {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  jumpTo(e.currentTarget.hash.slice(1));
}
