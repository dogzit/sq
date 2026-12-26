import { FALLS, type Falling, type Shape, type Way } from "@/lib/holiday-shapes";
import type { HolidayId } from "@/lib/holidays";
import { cover } from "@/lib/turn-page";

// Everything that falls over the page on a holiday. Most of it falls behind the cards and a little of it before them.
// The snow of the New Year stays on the upper edges of the cards: the longer the page lies still, the more of it. Scrolling shakes it off.

/** How many things are in the air over the screen of a phone, once it is calm */
const MANY: Record<HolidayId, number> = {
  newyear: 52, tsagaansar: 13, heart: 15, women: 18, men: 9, laugh: 13, children: 12, naadam: 14, youth: 13, school: 14, halloween: 12, pride: 15, birthday: 24,
};
const PHONE = 390 * 844;
/** It begins strong and then calms down */
const STRONG = { times: 1.8, for: 7 };

interface Sprite {
  picture: HTMLCanvasElement;
  way: Way;
  size: number;
}
interface Bit {
  sprite: number;
  front: boolean;
  /** Near things are larger and faster */
  near: number;
  size: number;
  x: number;
  y: number;
  speed: number;
  phase: number;
  angle: number;
  spin: number;
  /** 1 to the right, -1 to the left */
  side: number;
  /** Powder that was shaken off lives for so many seconds */
  life?: number;
  vx: number;
}
type Sides = [left: number, right: number];
/** An upper edge on which something can lie */
interface Ledge {
  x: number;
  y: number;
  w: number;
  /** Radius of its corners, and how high the snow can get */
  r: number;
  high: number;
  seed: number;
  /** A list that scrolls to the side shows only what is between these */
  cut: Sides | null;
  /** From 0 to 1 */
  snow: number;
  lying: { x: number; sprite: number; size: number; angle: number }[];
}

const some = (from: number, to: number) => from + Math.random() * (to - from);
const hash = (n: number) => ((Math.sin(n * 127.1) * 43758.5453) % 1 + 1) % 1;
/** Soft hills between 0 and 1 */
const hills = (x: number) => {
  const i = Math.floor(x);
  const t = x - i;
  return hash(i) + (hash(i + 1) - hash(i)) * t * t * (3 - 2 * t);
};

function canvasOf(px: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const picture = document.createElement("canvas");
  picture.width = picture.height = px;
  const ctx = picture.getContext("2d")!;
  ctx.translate(px / 2, px / 2);
  paint(ctx);
  return picture;
}

const drawn = ({ shape, way, size = 1 }: Falling): Sprite => ({ way, size, picture: canvasOf(96, (ctx) => paintShape(ctx, shape, 96 / 27)) });

export function paintShape(ctx: CanvasRenderingContext2D, shape: Shape, scale: number) {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.lineCap = ctx.lineJoin = "round";
  for (const { d, fill, line, w = 1 } of shape) {
    const path = new Path2D(d);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(path);
    }
    if (line) {
      ctx.strokeStyle = line;
      ctx.lineWidth = w;
      ctx.stroke(path);
    }
  }
  ctx.restore();
}

/** A star of ice around 0 0, `r` from its middle to its points */
export function paintIce(ctx: CanvasRenderingContext2D, r: number, color: string) {
  const arm = new Path2D("M0 0V-31M0-21L-7-28M0-21L7-28M0-11L-5-16M0-11L5-16");
  ctx.save();
  ctx.scale(r / 31, r / 31);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.4;
  ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.stroke(arm);
  }
  ctx.restore();
}

/** Soft balls of snow, and one star of ice among them. On a light page they need an edge. */
function snow(dark: boolean): Sprite[] {
  const ball = canvasOf(48, (ctx) => {
    const fill = ctx.createRadialGradient(-3, -4, 2, 0, 0, 22);
    for (const [at, color] of dark ? ([[0, "#fff"], [0.55, "rgba(244,249,255,.95)"], [1, "rgba(214,230,255,0)"]] as const) : ([[0, "#fff"], [0.6, "#fff"], [0.8, "#B4CCEA"], [1, "rgba(150,182,222,0)"]] as const)) fill.addColorStop(at, color);
    ctx.fillStyle = fill;
    ctx.fillRect(-24, -24, 48, 48);
  });
  const star = canvasOf(72, (ctx) => paintIce(ctx, 31, dark ? "#fff" : "#7FA9DE"));
  return [ball, ball, ball, ball, star, ball].map((picture) => ({ picture, way: "fall" as const, size: picture === star ? 2.1 : 1 }));
}

/** Cards, buttons and pictures: the outermost things that have a surface of their own */
function* surfaces(on: Element, cut: Sides | null = null): Generator<[HTMLElement, CSSStyleDeclaration, Sides | null]> {
  for (const el of on.children) {
    if (!(el instanceof HTMLElement) || el.matches("[data-air], [data-floor]")) continue;
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.position === "fixed" || Number(style.opacity) < 0.9) continue;
    if (cover(style.backgroundColor) > 0.4 || style.backgroundImage !== "none" || el.matches("img, video")) yield [el, style, cut];
    else {
      const { left, right } = el.getBoundingClientRect();
      yield* surfaces(el, style.overflowX === "visible" ? cut : [Math.max(left, cut?.[0] ?? left), Math.min(right, cut?.[1] ?? right)]);
    }
  }
}

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const isDark = () => document.documentElement.classList.contains("dark");

/** Starts the sky on three canvases: behind the page, before it, and one that scrolls with it. `turn` says that another page came. */
export function startSky(id: HolidayId, { back, front, ground }: Record<"back" | "front" | "ground", HTMLCanvasElement>): { turn: () => void; end: () => void } {
  const white = id === "newyear";
  const quiet = still();
  let dpr = Math.min(devicePixelRatio || 1, innerWidth > 1024 ? 1.5 : 2);
  const [behind, before, lying] = [back, front, ground].map((c) => c.getContext("2d")!);
  let dark = isDark();
  let sprites = white ? snow(dark) : FALLS[id].map(drawn);
  let bits: Bit[] = [];
  let ledges = new Map<HTMLElement, Ledge>();
  let [w, h] = [0, 0];
  /** Where the canvas of the ground begins on the page */
  let from = 0;
  let born = 0;
  let time = 0;
  let frame = 0;
  let last = 0;
  let called = 0;
  let painted = 0;
  let scrolled = scrollY;
  let moved = -10;
  let looked = 0;
  let mustPaint = false;
  /** A slow phone gets less of everything: how much, and how long a picture takes there */
  let rich = 1;
  let pace = 1 / 60;

  const MARGIN = 160;
  const wrap = ground.parentElement!;
  function resize() {
    [w, h] = [back.clientWidth, back.clientHeight];
    for (const c of [back, front]) [c.width, c.height] = [w * dpr, h * dpr];
    [ground.width, ground.height] = [wrap.clientWidth * dpr, (h + 2 * MARGIN) * dpr];
    ground.style.height = `${h + 2 * MARGIN}px`;
    survey();
  }

  function bit(at?: Partial<Bit>): Bit {
    const i = born++;
    const sprite = i % sprites.length;
    const { way, size } = sprites[sprite];
    // Only some fall before the cards. A wide screen shows more of everything, but its words are not larger.
    const front = i % (w < 1024 ? 3 : 6) === 0;
    const near = front ? some(0.75, 1) : some(0.35, 0.8);
    const side = Math.random() < 0.5 ? -1 : 1;
    const up = way === "rise";
    const across = way === "glide" || way === "fly";
    const big = (white ? some(5, 13) : w < 1024 ? some(17, 30) : some(20, 38)) * size * (0.55 + near * 0.55);
    return {
      sprite, front, near, side,
      size: big,
      x: across ? (side > 0 ? -big : w + big) : some(-20, w + 20),
      y: across ? some(-0.1 * h, 0.75 * h) : up ? h + big : -big,
      speed: (white ? some(30, 62) : way === "fly" ? some(60, 105) : way === "glide" ? some(55, 90) : way === "flutter" ? some(26, 44) : some(26, 50)) * (0.5 + near * 0.6),
      phase: some(0, 7),
      angle: way === "rise" || across ? 0 : some(-0.5, 0.5),
      spin: way === "rise" || across ? 0 : some(-0.7, 0.7),
      vx: 0,
      ...at,
    };
  }

  /** Finds the upper edges that are on the screen now */
  function survey() {
    // While day turns into night every part of the page has a name of its own
    if (document.documentElement.dataset.turning) return later();
    const main = document.getElementById("main");
    if (!main || !wrap.clientWidth) return;
    const origin = wrap.getBoundingClientRect();
    from = Math.max(0, -origin.top - MARGIN);
    ground.style.top = `${from}px`;
    const found = new Map<HTMLElement, Ledge>();
    for (const [el, style, cut] of surfaces(main)) {
      const box = el.getBoundingClientRect();
      if (box.width < 64 || box.height < 30 || box.top < 40 || box.top > h - 40) continue;
      // Nothing lies on a card that stands crooked, or that is still coming in
      if (Math.abs(box.width - el.offsetWidth) > 1.5) continue;
      const old = ledges.get(el);
      found.set(el, {
        x: box.left - origin.left,
        y: box.top - origin.top,
        w: box.width,
        r: Math.min(parseFloat(style.borderTopLeftRadius) || 0, box.width / 2, box.height / 2),
        high: Math.min(4 + box.width / 40, box.height < 56 ? 7 : 12.5),
        seed: old?.seed ?? some(0, 900),
        cut: cut && (box.left < cut[0] || box.right > cut[1]) ? [cut[0] - origin.left, cut[1] - origin.left] : null,
        snow: old?.snow ?? (quiet ? 0.7 : 0),
        lying: old?.lying ?? [],
      });
    }
    ledges = found;
    mustPaint = true;
  }

  /** A card that moves, is pressed or goes away does not keep what lies on it */
  function check() {
    const origin = wrap.getBoundingClientRect();
    for (const [el, l] of ledges) {
      const box = el.getBoundingClientRect();
      if (Math.abs(box.left - origin.left - l.x) < 1.5 && Math.abs(box.top - origin.top - l.y) < 1.5) continue;
      ledges.delete(el);
      mustPaint = true;
      if (box.width) shake([l]);
      later();
    }
  }

  /** The upper edge of a card falls away at its round corners, and the snow follows it */
  const drop = (l: Ledge, x: number) => {
    const d = l.r - Math.min(x, l.w - x);
    return d <= 0 ? 0 : l.r - Math.sqrt(Math.max(0, l.r * l.r - d * d));
  };

  function paintGround() {
    mustPaint = false;
    lying.setTransform(dpr, 0, 0, dpr, 0, 0);
    lying.clearRect(0, 0, ground.width, ground.height);
    lying.translate(0, -from);
    for (const l of ledges.values()) {
      lying.save();
      if (l.cut) {
        lying.beginPath();
        lying.rect(l.cut[0], from, l.cut[1] - l.cut[0], ground.height);
        lying.clip();
      }
      paintLedge(l);
      lying.restore();
    }
  }

  function paintLedge(l: Ledge) {
    for (const t of l.lying) {
      lying.save();
      lying.translate(l.x + t.x, l.y + drop(l, t.x) - t.size * 0.24);
      lying.rotate(t.angle);
      lying.drawImage(sprites[t.sprite].picture, -t.size / 2, -t.size / 2, t.size, t.size);
      lying.restore();
    }
    if (!white || l.snow < 0.04) return;
    const step = Math.max(3, l.w / 90);
    const height = (x: number) => l.high * l.snow * Math.min(1, Math.min(x, l.w - x) / 20) ** 0.7 * (0.5 + 0.5 * hills(l.seed + x / 34) + 0.18 * hills(l.seed + x / 11));
    const path = new Path2D();
    for (let x = 1; x <= l.w - 1; x += step) path[x === 1 ? "moveTo" : "lineTo"](l.x + x, l.y + drop(l, x) - height(x));
    for (let x = l.w - 1; x >= 1; x -= step) path.lineTo(l.x + x, l.y + drop(l, x) + 1.5);
    const fill = lying.createLinearGradient(0, l.y - l.high * l.snow, 0, l.y + 3);
    fill.addColorStop(0, "#fff");
    fill.addColorStop(0.55, dark ? "#EEF5FF" : "#fff");
    fill.addColorStop(1, dark ? "#C3D8F4" : "#C9DCF4");
    lying.fillStyle = fill;
    // On a light page only its shadow tells the snow from the ground
    lying.shadowColor = dark ? "transparent" : "rgba(52, 96, 160, .6)";
    lying.shadowBlur = 4 * dpr;
    lying.fill(path);
  }

  /** A jolt: a part of the snow falls off the edges */
  function shake(edges: Iterable<Ledge>) {
    if (quiet) return;
    const top = wrap.getBoundingClientRect().top;
    for (const l of edges) {
      if (white && l.snow > 0.25) {
        for (let i = 0; i < Math.min(9, l.w / 34) && bits.length < 170; i++) {
          const near = some(0.4, 0.7);
          bits.push(bit({ sprite: 0, front: i % 2 === 0, near, size: some(3, 7), x: l.x + some(6, l.w - 6), y: top + l.y - 3, speed: some(40, 110), vx: some(-26, 26), life: some(0.7, 1.5) }));
        }
        l.snow *= 0.4;
      }
      l.lying = l.lying.filter((t) => {
        if (Math.random() < 0.45) return true;
        bits.push(bit({ sprite: t.sprite, front: false, size: t.size, x: l.x + t.x, y: top + l.y - t.size / 2, angle: t.angle, speed: some(70, 120) }));
        return false;
      });
    }
    mustPaint = true;
  }

  function step(dt: number) {
    const wind = Math.sin(time * 0.13) * 12 + Math.sin(time * 0.37 + 2) * 7;
    const pulled = scrollY - scrolled;
    scrolled = scrollY;
    const want = Math.round(MANY[id] * rich * Math.min(3, (w * h) / PHONE) * (time < STRONG.for ? STRONG.times : 1));
    // In the first seconds they come one after another, not as a wall
    const now = Math.min(want, Math.ceil(want * Math.min(1, 0.15 + time / 5)));
    let free = 0;
    for (const b of bits) if (b.life === undefined) free++;
    while (free++ < now) bits.push(bit());

    const top = wrap.getBoundingClientRect().top;
    bits = bits.filter((b) => {
      const { way } = sprites[b.sprite];
      const before = b.y;
      if (b.life !== undefined) {
        b.life -= dt;
        b.speed += 160 * dt;
        b.y += b.speed * dt - pulled;
        b.x += b.vx * dt;
        return b.life > 0;
      }
      if (way === "rise") {
        b.y -= b.speed * dt;
        b.x += (wind + Math.sin(time * 0.9 + b.phase) * 16) * b.near * dt;
        b.angle = Math.sin(time * 0.9 + b.phase + 1) * 0.16;
      } else if (way === "glide") {
        // Down, and up again on its own speed
        const lift = Math.sin(time * 1.1 + b.phase);
        b.x += b.side * b.speed * dt;
        b.y += (lift * 34 + 16) * dt;
        b.angle = b.side * (lift * 0.3 + 0.32);
      } else if (way === "fly") {
        b.x += b.side * b.speed * dt;
        b.y += Math.sin(time * 1.7 + b.phase) * 46 * dt;
      } else {
        const wide = way === "flutter" ? 44 : white ? 15 : 18;
        b.y += b.speed * (way === "flutter" ? 1 + 0.45 * Math.sin(time * 2.2 + b.phase) : 1) * dt;
        b.x += (wind + Math.cos(time * 1.1 + b.phase) * wide) * b.near * dt;
        b.angle += b.spin * dt;
      }
      b.x += b.vx * dt;
      b.vx *= 1 - 2.2 * dt;
      // The page moves, and the air with it: near things more
      b.y -= pulled * (b.front ? 0.55 : 0.3) * b.near;

      if (!white && !b.front && time - moved > 0.6 && (way === "fall" || way === "flutter")) {
        for (const l of ledges.values()) {
          const y = top + l.y;
          const x = b.x - l.x;
          if (before + b.size * 0.3 >= y || b.y + b.size * 0.3 < y || x < 14 || x > l.w - 14 || l.lying.length > l.w / 60 || Math.random() > 0.3) continue;
          l.lying.push({ x, sprite: b.sprite, size: b.size, angle: way === "flutter" ? some(-0.35, 0.35) : some(-0.2, 0.2) });
          mustPaint = true;
          return false;
        }
      }
      const far = b.size + 24;
      if (way === "glide" || way === "fly") return b.side > 0 ? b.x < w + far && b.y > -h * 0.3 && b.y < h + far : b.x > -far && b.y > -h * 0.3 && b.y < h + far;
      return b.y > -h * 0.25 - far && b.y < h + (way === "rise" ? far + 4 : far) && b.x > -60 && b.x < w + 60;
    });
  }

  function paint() {
    for (const [ctx, isFront] of [[behind, false], [before, true]] as const) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      for (const b of bits) {
        if (b.front !== isFront) continue;
        const { picture, way } = sprites[b.sprite];
        // A leaf turns over, a wing beats
        const flat = way === "flutter" ? Math.cos(time * 1.6 + b.phase) * 0.72 + (Math.cos(time * 1.6 + b.phase) < 0 ? -0.28 : 0.28) : way === "fly" ? 0.62 + 0.38 * Math.sin(time * 11 + b.phase) : 1;
        const [sin, cos] = [Math.sin(b.angle), Math.cos(b.angle)];
        const sx = dpr * flat * (way === "glide" ? b.side : 1);
        ctx.setTransform(cos * sx, sin * sx, -sin * dpr, cos * dpr, b.x * dpr, b.y * dpr);
        ctx.globalAlpha = b.life !== undefined ? Math.min(1, b.life * 1.6) : isFront ? 0.9 : 0.35 + b.near * 0.7;
        ctx.drawImage(picture, -b.size / 2, -b.size / 2, b.size, b.size);
      }
      ctx.globalAlpha = 1;
    }
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    pace += (Math.min(0.05, (now - called) / 1000) - pace) * 0.02;
    called = now;
    const dt = Math.min(0.05, (now - last) / 1000);
    // A screen with 120 pictures a second does not need that many here. A phone saves its battery once the air is calm: 30 are enough then.
    if (dt < (w < 1024 && time > STRONG.for && time - moved > 1 ? 0.03 : 0.012)) return;
    last = now;
    time += dt;
    if (pace > 0.03 && time > 4 && rich > 0.3) {
      rich *= 0.6;
      pace = 1 / 60;
      dpr = 1;
      resize();
    }
    if (dark !== isDark()) {
      dark = !dark;
      if (white) sprites = snow(dark);
      mustPaint = true;
    }
    if (!quiet) {
      step(dt);
      paint();
    }
    if (now - looked > 120) {
      looked = now;
      check();
    }
    const rests = time - moved > 0.5;
    if (white && !quiet && rests && now - painted > 220) {
      for (const l of ledges.values()) {
        if (l.snow > 0.985) continue;
        l.snow += (1 - l.snow) * (1 - Math.exp(-0.22 / 13));
        mustPaint = true;
      }
    }
    if (mustPaint && now - painted > 90) {
      painted = now;
      paintGround();
    }
  }

  /** Soon, and once more when everything that came in with a motion of its own stands still */
  let soon: ReturnType<typeof setTimeout>[] = [];
  function later() {
    soon.forEach(clearTimeout);
    soon = [260, 1500].map((ms) => setTimeout(survey, ms));
  }
  function onScroll() {
    if (time - moved > 0.8) shake(ledges.values());
    moved = time;
    later();
  }

  /** A mouse pushes the air around it */
  function onPointer(e: PointerEvent) {
    if (e.pointerType !== "mouse" || !e.movementX) return;
    for (const b of bits) {
      const far = Math.hypot(b.x - e.clientX, b.y - e.clientY);
      if (far < 90) b.vx += e.movementX * 1.6 * (1 - far / 90);
    }
  }

  /** A finger on a thing in front takes it out of the air. The page gets the press as always. */
  function onPress(e: PointerEvent) {
    const hit = bits.findIndex((b) => b.front && b.life === undefined && Math.hypot(b.x - e.clientX, b.y - e.clientY) < Math.max(18, b.size * 0.7));
    if (hit < 0) return;
    const [b] = bits.splice(hit, 1);
    for (let i = 0; i < 7; i++) bits.push({ ...b, size: b.size * 0.42, y: b.y, vx: some(-70, 70), speed: some(-90, 20), life: some(0.4, 0.8) });
  }

  function start() {
    cancelAnimationFrame(frame);
    last = called = performance.now();
    if (!document.hidden) frame = requestAnimationFrame(tick);
  }

  /** The canvas is as high as the screen without the address bar, so nothing changes when that one comes and goes */
  const onResize = () => (back.clientWidth === w && back.clientHeight === h ? later() : resize());

  resize();
  start();
  const grown = new ResizeObserver(later);
  const main = document.getElementById("main");
  if (main) grown.observe(main);
  addEventListener("resize", onResize);
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("pointermove", onPointer, { passive: true });
  addEventListener("pointerdown", onPress, { passive: true });
  document.addEventListener("visibilitychange", start);

  return {
    turn() {
      ledges.clear();
      paintGround();
      later();
    },
    end() {
      cancelAnimationFrame(frame);
      soon.forEach(clearTimeout);
      grown.disconnect();
      removeEventListener("resize", onResize);
      removeEventListener("scroll", onScroll);
      removeEventListener("pointermove", onPointer);
      removeEventListener("pointerdown", onPress);
      document.removeEventListener("visibilitychange", start);
    },
  };
}
