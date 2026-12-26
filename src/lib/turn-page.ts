type Part = HTMLElement | SVGSVGElement;
type Box = Pick<DOMRect, "left" | "top" | "right" | "bottom">;

let turning: ViewTransition | undefined;
let named: Part[] = [];

/** Every part of the page that moves for itself gets a name while the page turns */
function name(el: Part, as: string) {
  el.style.viewTransitionName = as;
  named.push(el);
  return as;
}

function forget() {
  for (const el of named) el.style.viewTransitionName = "";
  named = [];
}

const shared = (a: Box, b: Box): Box => ({ left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) });
const seen = (b: Box) => b.right - b.left >= 1 && b.bottom - b.top >= 1;
const inside = (a: Box, b: Box) => a.left > b.left - 1 && a.top > b.top - 1 && a.right < b.right + 1 && a.bottom < b.bottom + 1;

/** How much of the ground a computed colour covers, from 0 to 1 */
export const cover = (color: string) => Number(color.match(/^rgba\(.*, ([\d.]+)\)$|\/ ([\d.]+)\)$/)?.slice(1).find(Boolean) ?? 1);

/** Lies on the thing around it, like a badge or the pill behind a tab, but not a bar over a whole page. Words for screen readers are one pixel wide. */
const pinned = (el: Element) => getComputedStyle(el).position === "absolute" && !el.hasAttribute("data-floor") && el.getBoundingClientRect().width > 1;

/**
 * What stands on the page, with the part of it that is on the screen: whatever has a surface of its own, is a picture, or has something pinned to it.
 * The words between stay with the floor, so the edge of the light turns them exactly where it turns the ground.
 * A bar that other things can slide under (`data-floor`) is a floor too, with things of its own on it. What only flies around (`data-air`) stands nowhere.
 */
function look(on: Element, floors: HTMLElement[]) {
  const things = new Map<Part, Box>();
  for (const el of on.children) {
    if (!(el instanceof HTMLElement || el instanceof SVGSVGElement) || el.style.viewTransitionName || el.hasAttribute("data-air")) continue;
    const box = shared(el.getBoundingClientRect(), { left: 0, top: 0, right: innerWidth, bottom: innerHeight });
    if (el instanceof SVGSVGElement) {
      if (seen(box) && el.clientWidth > 40) things.set(el, box);
      continue;
    }

    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") continue;
    const floor = el.hasAttribute("data-floor");
    if (floor && seen(box)) floors.push(el);
    const cuts = style.overflow !== "visible";
    if (
      !floor &&
      (el.matches("img, video, canvas") ||
        style.backgroundImage !== "none" ||
        cover(style.backgroundColor) > 0.4 ||
        style.position === "fixed" ||
        (cuts && style.borderRadius !== "0px") ||
        [...el.children].some(pinned))
    ) {
      if (seen(box)) things.set(el, box);
      continue;
    }

    // A part with a name is no longer cut by the list that it scrolls in, so a list that cuts one moves as a whole
    const parts = [...look(el, floors)].filter(([, part]) => !cuts || seen(shared(part, box)));
    if (cuts && !parts.every(([, part]) => inside(part, box))) things.set(el, box);
    else for (const [part, its] of parts) things.set(part, its);
  }
  return things;
}

/** The light of the day runs out of the switch and under everything that stands on the page, or goes back into it. Without that picture the page just changes. */
export function turnPage(button: HTMLElement, to: "light" | "dark", change: () => void | Promise<void>) {
  const root = document.documentElement;
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return void change();

  root.dataset.turning = to;
  forget();
  name(button, "sky-switch");
  const floors: HTMLElement[] = [];
  const things = look(document.body, floors);
  const floorNames = floors.map((el, i) => name(el, `floor-${i}`));
  const thingNames = [...things.keys()].map((el, i) => name(el, `thing-${i}`));
  const turn = (turning = document.startViewTransition(change));

  turn.ready.then(
    () => {
      // Measured in the picture of the page: on a phone it also covers the place behind the address bar
      const place = (of: string) => {
        const { width, height, transform } = getComputedStyle(root, `::view-transition-group(${of})`);
        const { e: x, f: y } = new DOMMatrixReadOnly(transform);
        return { x, y, w: parseFloat(width), h: parseFloat(height) };
      };
      const sun = place("sky-switch");
      const x = sun.x + sun.w / 2;
      const y = sun.y + sun.h / 2;
      const page = place("root");
      const far = Math.hypot(Math.max(x, page.w - x), Math.max(y, page.h - y));

      // All parts share one clock: the offset of a frame is how far the light has come, from 0 to 1
      const time = to === "light" ? { duration: 650, easing: "cubic-bezier(0.5, 0, 0.3, 1)" } : { duration: 550, easing: "cubic-bezier(0.3, 0, 0.2, 1)" };
      const play = (part: "day" | "night", of: string, frames: (Keyframe & { offset: number })[]) =>
        root.animate(to === "light" ? frames : frames.map((f) => ({ ...f, offset: 1 - f.offset })).reverse(), {
          ...time,
          fill: "both",
          pseudoElement: `::view-transition-${(part === "day") === (to === "light") ? "new" : "old"}(${of})`,
        });

      // The floor has a sharp edge between day and night
      for (const of of ["root", ...floorNames]) {
        const at = of === "root" ? { x: 0, y: 0, w: 0, h: 0 } : place(of);
        const [cx, cy] = [x - at.x, y - at.y];
        play("day", of, [0, far].map((r) => ({ clipPath: `circle(${r}px at ${cx}px ${cy}px)`, offset: r / far })));
        // A bar lets the page shine through, so its night must not stay under its day
        if (of !== "root")
          play("night", of, [0.01, far].map((r) => ({ clipPath: `path(evenodd, "M-99 -99H${at.w + 99}V${at.h + 99}H-99Z M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z")`, offset: r === far ? 1 : 0 })));
      }

      // A thing turns while the edge of the light runs through under it
      for (const of of thingNames) {
        const at = place(of);
        const [dx, dy] = [x - at.x - at.w / 2, y - at.y - at.h / 2].map(Math.abs);
        const near = Math.hypot(Math.max(0, dx - at.w / 2), Math.max(0, dy - at.h / 2)) / far;
        const end = Math.min(1, Math.max(near + 0.12, Math.hypot(dx + at.w / 2, dy + at.h / 2) / far));
        const start = Math.min(near, end - 0.12);
        const fade = (from: number, till: number) => [[0, from], [Math.max(0, start), from], [end, till], [1, till]].map(([offset, opacity]) => ({ offset, opacity }));
        play("day", of, fade(0, 1));
        play("night", of, fade(1, 0));
      }
    },
    () => {}, // Pressed again before it began
  );

  turn.finished.finally(() => {
    if (turning !== turn) return;
    delete root.dataset.turning;
    forget();
  });
}
