import type { HolidayId } from "@/lib/holidays";

// Small drawings in a box from -12 to 12. The canvas paints them while they fall, and the string under the top bar hangs them up as SVG.

/** One layer: a path that is filled, drawn as a line, or both */
export interface Layer {
  d: string;
  fill?: string;
  line?: string;
  w?: number;
}
export type Shape = Layer[];

const round = (n: number) => Math.round(n * 100) / 100;
const disc = (x: number, y: number, r: number) => `M${round(x - r)} ${round(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const around = (n: number, r: number, from = -90) => Array.from({ length: n }, (_, i) => ((from + (i * 360) / n) * Math.PI) / 180).map((a) => [round(Math.cos(a) * r), round(Math.sin(a) * r)] as const);

const heart = (fill: string): Shape => [
  { d: "M0 10.500C-15 1-12.500-10-5.500-10C-2.500-10-.5-8 0-5.500C.5-8 2.500-10 5.500-10C12.500-10 15 1 0 10.500Z", fill },
  { d: "M-7.500-6C-9-4.200-9.200-2.200-8.400 0", line: "rgba(255,255,255,.75)", w: 2 },
];
const letter: Shape = [
  { d: "M-10.500-7H10.500V7.500H-10.500Z", fill: "#FFF3F8", line: "#E07AA6", w: 1.3 },
  { d: "M-10.500-7L0 2L10.500-7", line: "#E07AA6", w: 1.3 },
  { d: "M0 6C-5.500 2.500-4.500-2-2-2C-.8-2-.1-1.200 0-.3C.1-1.200.8-2 2-2C4.500-2 5.500 2.500 0 6Z", fill: "#FF3D6E" },
];
const petal = (fill: string, line: string): Shape => [
  { d: "M0-9.500C7.500-6 7.500 5 0 9.500C-5.500 4.500-6.500-4.500 0-9.500Z", fill },
  { d: "M.3-5C1.800-1 1.500 3 .2 6.500", line, w: 1.2 },
];
const daisy = (fill: string, middle = "#FFC83D"): Shape => [
  { d: around(6, 6).map(([x, y]) => disc(x, y, 4)).join(""), fill },
  { d: disc(0, 0, 3.6), fill: middle },
];
const tulip = (fill: string, dark: string): Shape => [
  { d: "M0 2V12", line: "#2FA25A", w: 1.8 },
  { d: "M0 11.500C-6 10.500-7.500 6-7.500 3.500C-3.500 4.500-1 7.500 0 11.500ZM0 11.500C5 10.500 6.500 7 6.500 5C3 5.500 1 8 0 11.500Z", fill: "#3CC06E" },
  { d: "M-7-4.500C-7.500-8.500-6.500-11.500-5.500-12L-2.500-8L0-12L2.500-8L5.500-12C6.500-11.500 7.500-8.500 7-4.500C6.500 0 3.500 2.500 0 2.500C-3.500 2.500-6.500 0-7-4.500Z", fill },
  { d: "M0-11C-3.200-7-3.200-1.500 0 2.500C3.200-1.500 3.200-7 0-11Z", fill: dark },
];
const leaf = (fill: string, line: string): Shape => [
  { d: "M0-11C8-7 9 3 0 9C-9 3-8-7 0-11Z", fill },
  { d: "M0-7V12M0-2L3.800-5M0 2L-3.800-1M0 5.500L3.300 2.800", line, w: 1.2 },
];
const maple = (fill: string, line: string): Shape => [
  { d: "M0-11.500L2.500-6L6.500-8.200L6-3L11.500-2.500L7.500 1L8.500 4.800L2 4.200L0 5.500L-2 4.200L-8.500 4.800L-7.500 1L-11.500-2.500L-6-3L-6.500-8.200L-2.500-6Z", fill },
  { d: "M0-6V12M0 3L5-1.500M0 3L-5-1.500", line, w: 1.2 },
];
const balloon = (fill: string): Shape => [
  { d: "M0 8C2 9.200-2 10.600 0 12", line: "rgba(140,140,170,.9)", w: 1 },
  { d: "M0-12C6.800-12 8.800-7 8.300-3C7.500 2.200 3 5.800 0 6.300C-3 5.800-7.500 2.200-8.300-3C-8.800-7-6.800-12 0-12ZM-1.800 8.600L0 5.800L1.800 8.600Z", fill },
  { d: "M-4.600-8C-6-6.400-6.200-4.600-5.700-3", line: "rgba(255,255,255,.8)", w: 1.8 },
];
const bubble = (line: string): Shape => [
  { d: disc(0, 0, 10), fill: "rgba(150,225,255,.16)", line, w: 1.3 },
  { d: "M-6-3C-5-6-3-7.500-.5-8", line: "rgba(255,255,255,.95)", w: 1.8 },
];
const star = (fill: string, line?: string): Shape => {
  const [out, inside] = [around(5, 11), around(5, 5, -54)];
  return [{ d: `M${out.flatMap((p, i) => [p.join(" "), inside[i].join(" ")]).join("L")}Z`, fill, line, w: 1.4 }];
};
const spark = (fill: string): Shape => [{ d: "M0-11C1-3.500 3.500-1 11 0C3.500 1 1 3.500 0 11C-1 3.500-3.500 1-11 0C-3.500-1-1-3.500 0-11Z", fill }];
const plane = (fill: string, fold: string): Shape => [
  { d: "M-11.500 1L11.500-5.500L3 8L-1.500 3.500Z", fill, line: fold, w: 0.9 },
  { d: "M11.500-5.500L-1.500 3.500L-2.500 9L.5 5.500Z", fill: fold },
];
const bat = (fill: string): Shape => [
  { d: "M0-3.500L1.500-6.500L2.800-3.500C5-7.500 9-8.500 12-6C10.500-4 10.500-1 11 2C9 0 6.800 0 6 2.500C4.500 1 2 2 0 5.500C-2 2-4.500 1-6 2.500C-6.800 0-9 0-11 2C-10.500-1-10.500-4-12-6C-9-8.500-5-7.500-2.800-3.500L-1.500-6.500Z", fill },
  { d: disc(-1.3, -1.6, 0.8) + disc(1.3, -1.6, 0.8), fill: "#FFE45C" },
];
const pumpkin: Shape = [
  { d: "M-1.300-5C-1.300-8.500 0-10.800 3.200-11.500L4-9.300C2.200-8.800 1.500-7.500 1.500-5Z", fill: "#4FA04A" },
  { d: "M0-6C3-9 8.200-8 10.300-3C12.300 2.200 9 9.200 4.500 9.200C3 9.700 1 9.200 0 8.600C-1 9.200-3 9.700-4.500 9.200C-9 9.200-12.300 2.200-10.300-3C-8.200-8-3-9 0-6Z", fill: "#FF8A24" },
  { d: "M0-6C-3.500-3-3.500 5 0 8.600M0-6C3.500-3 3.500 5 0 8.600", line: "#D9630C", w: 1.1 },
  { d: "M-7-.5L-2.800-.5L-4.900-4ZM2.800-.5L7-.5L4.900-4ZM-7 2.500L-4 4L-1.800 2.500L0 4.300L1.800 2.500L4 4L7 2.500C5.500 7-5.500 7-7 2.500Z", fill: "#3B1406" },
];
const candy = (fill: string, light: string): Shape => [
  { d: "M-5 0L-11.500-5.500L-10.500 0L-11.500 5.500ZM5 0L11.500-5.500L10.500 0L11.500 5.500Z", fill: light },
  { d: disc(0, 0, 6), fill },
  { d: "M-3.500 3.500C-4.500-1 0-4.500 3.800-3M-.5 4.800C0 1.500 2.500.5 4.800 1", line: light, w: 1.6 },
];
/** A strip of silk */
const silk = (fill: string, shade: string): Shape => [
  { d: "M-11.500-2.500C-7.500-9-3.500 4 .8-2.500C4-6.800 8-5.500 11.500-1L11.500 5.500C8 1.200 4 .2.8 4.500C-3.500 11-7.500-2-11.500 4.500Z", fill },
  { d: "M-11.500 2.500C-7.500-4-3.500 9 .8 2.500C4-1.800 8-.8 11.500 3.500", line: shade, w: 1.3 },
];
const buuz: Shape = [
  { d: "M-10.500 6C-12-1.500-5.500-5.500-2.300-6.500C-1.500-8.800 1.500-8.800 2.300-6.500C5.500-5.500 12-1.500 10.500 6C6 9.500-6 9.500-10.500 6Z", fill: "#FFF1DB", line: "#C79A66", w: 1.2 },
  { d: "M0-6V-1M-3-5C-4-2-5-.5-6.500 1.200M3-5C4-2 5-.5 6.500 1.200", line: "#D8B48A", w: 1.4 },
];
const khuushuur: Shape = [
  { d: "M-11.500 4C-12-5-5.500-8.500 0-8.500C5.500-8.500 12-5 11.500 4C10.800 6 9 6.500 8 5.500C7 7.200 5 7.200 4 6C3 7.500 1 7.500 0 6.200C-1 7.500-3 7.500-4 6C-5 7.200-7 7.200-8 5.500C-9 6.500-10.800 6-11.500 4Z", fill: "#F0AE4A", line: "#B96F1C", w: 1.2 },
  { d: disc(-4, -2.5, 1.5) + disc(3.5, -4, 1.2) + disc(5.5, 0.5, 1.3) + disc(-0.5, 1, 1), fill: "#C97B22" },
];
const smiley: Shape = [
  { d: disc(0, 0, 10.8), fill: "#FFD23D", line: "#C98A00", w: 1.1 },
  { d: disc(-4, -3.4, 1.5) + disc(4, -3.4, 1.5), fill: "#3A2300" },
  { d: "M-6.500 2C-4.500 9.500 4.500 9.500 6.500 2Z", fill: "#8A1B2E" },
  { d: disc(0, 0.6, 2.7), fill: "#FF3D4F" },
];
const paper = (fill: string): Shape => [{ d: "M-3.500-7H3.500V7H-3.500Z", fill }];
const curl = (line: string): Shape => [{ d: "M-6-8C2-9 3-4-1-2C-6 0-5 5 1 3.500C6 2 7 6 4 9", line, w: 3 }];
const note = (fill: string): Shape => [{ d: "M-3.200 6.500a4 3.200 0 1 1-1.800-2.700V-9.200L9.500-12V3.800a4 3.200 0 1 1-1.800-2.700V-6.700L-3.200-4.600Z", fill }];
const pencil: Shape = [
  { d: "M-2.800-12H2.800V-8.500H-2.800Z", fill: "#FF8FA8" },
  { d: "M-2.800-9.200H2.800V-7H-2.800Z", fill: "#C9CEDA" },
  { d: "M-2.800-7H2.800V6L0 6L-2.800 6Z", fill: "#FFC83D" },
  { d: "M-2.800 6H2.800L0 12Z", fill: "#F3D9B0" },
  { d: "M-1 9.900H1L0 12Z", fill: "#2B2735" },
  { d: "M0-7V6", line: "#D99A12", w: 1 },
];
/** The corner of the pattern that is on every deel */
const pattern = (line: string): Shape => [{ d: "M-8 8V-8H8V5H-3V-2H2", line, w: 3 }];

/** A flag of a string of flags. It hangs from y = 0. */
const flag = (fill: string, mark?: string): Shape => [
  { d: "M-9 0H9L0 17Z", fill },
  ...(mark ? [{ d: "M-3.500 7V2.500H3.500V6.200H0V4.600", line: mark, w: 1.4 }] : []),
];

/** How a thing goes through the air: it falls, it flutters like paper, it rises, it glides like a paper plane or it flies on wings */
export type Way = "fall" | "flutter" | "rise" | "glide" | "fly";
export interface Falling {
  shape: Shape;
  way: Way;
  /** Against the common size */
  size?: number;
}
const go = (way: Way, size?: number) => (shape: Shape): Falling => ({ shape, way, size });
const [fall, flutter, rise, glide, fly] = [go("fall"), go("flutter"), go("rise"), go("glide"), go("fly")];
const [bits, tall] = [go("flutter", 0.6), go("rise", 1.5)];

/** What is in the air. The snow of the New Year is not drawn from paths, see holiday-sky.ts. */
export const FALLS: Record<Exclude<HolidayId, "newyear">, Falling[]> = {
  tsagaansar: [...[silk("#2F8BF0", "#1A62BE"), silk("#5DB1FF", "#2F8BF0"), silk("#F7FAFF", "#B9CCE8"), silk("#FFC83D", "#D99A12"), silk("#2F8BF0", "#1A62BE")].map(flutter), fall(buuz), go("fall", 0.7)(pattern("#FFC83D")), fall(buuz)],
  heart: [heart("#FF3D6E"), heart("#FF7AB2"), heart("#FFA6CC"), letter, heart("#E02A63"), heart("#C77BFF")].map(fall),
  women: [petal("#FF8FB8", "#FFC3D9"), petal("#FFB3CF", "#FFDCE9"), petal("#FFD166", "#FFE7A8"), petal("#E889FF", "#F6C6FF"), petal("#FF6F91", "#FFB0C2")].map(flutter).concat(fall(tulip("#FF5C8D", "#FF8FB1")), fall(daisy("#FFFFFF"))),
  men: [plane("#F4F8FF", "#A9BEDC"), plane("#CFE6FF", "#7FA6D6"), plane("#FFE9B0", "#D9A62E")].map(go("glide", 1.35)).concat(go("fall", 0.7)(star("#FFC83D")), glide(plane("#F4F8FF", "#A9BEDC")), go("fall", 0.7)(star("#7FD0FF"))),
  laugh: [rise(smiley), ...[paper("#FF3D8B"), curl("#3DD9FF"), paper("#C8FF3D")].map(go("rise", 0.65)), rise(smiley), ...[curl("#FFC83D"), paper("#9B7BFF")].map(go("rise", 0.65))],
  children: [tall(balloon("#FF4D6A")), rise(bubble("#7FD8FF")), tall(balloon("#FFC83D")), go("rise", 0.6)(bubble("#C3A6FF")), tall(balloon("#35B6FF")), rise(bubble("#7FD8FF")), tall(balloon("#5BD66F")), tall(balloon("#B06BFF"))],
  naadam: [...[silk("#E8394B", "#A81D2F"), silk("#2F8BF0", "#1A62BE"), silk("#FFC83D", "#D99A12"), silk("#37B56C", "#1E8449"), silk("#F7FAFF", "#B9CCE8")].map(flutter), fall(khuushuur), fall(khuushuur)],
  youth: [note("#FF3D8B"), note("#3DD9FF"), note("#C8FF3D"), note("#B07BFF")].map(rise).concat(go("rise", 0.6)(spark("#FFC83D")), go("rise", 0.6)(spark("#FF7AB2")), bits(curl("#9B7BFF"))),
  school: [maple("#F2762E", "#A8440F"), leaf("#F5B02E", "#B9770B"), maple("#D9432F", "#8E1F12"), leaf("#E58A1F", "#9C5207"), leaf("#C7A93A", "#86701B"), maple("#F5B02E", "#B9770B")].map(flutter).concat(fall(pencil)),
  halloween: [bat("#8E5CFF"), bat("#B48CFF"), bat("#7A48E8")].map(fly).concat(fall(pumpkin), go("fall", 0.8)(candy("#FF7A1F", "#FFE0A8")), fly(bat("#8E5CFF")), go("fall", 0.8)(candy("#58C94B", "#E8FFD9"))),
  pride: [go("flutter", 0.7)(pattern("#FFC83D")), flutter(silk("#2F8BF0", "#1A62BE")), go("fall", 0.7)(spark("#FFD98A")), flutter(silk("#E8394B", "#A81D2F")), go("flutter", 0.7)(pattern("#E9A13B")), go("fall", 0.6)(spark("#FFFFFF"))],
  birthday: [...[paper("#FF3D8B"), paper("#3DD9FF"), curl("#FFC83D"), paper("#C8FF3D"), paper("#9B7BFF"), curl("#FF7AB2")].map(bits), tall(balloon("#B06BFF")), tall(balloon("#FF4D6A"))],
};

/** What hangs on the string. Things that hang from their middle move down a little there. */
export const HANGS: Record<Exclude<HolidayId, "newyear">, { shape: Shape; down: number; size?: number }[]> = {
  tsagaansar: [["#2F7BE0", "#FFE08A"], ["#F4F8FF", "#2F7BE0"], ["#FFC83D", "#8A5200"]].map(([c, m]) => ({ shape: flag(c, m), down: 0 })),
  heart: ["#FF3D6E", "#FFA6CC", "#FF6FA0", "#C77BFF"].map((c) => ({ shape: heart(c), down: 10, size: 0.85 })),
  women: [{ shape: daisy("#FF8FB8"), down: 9, size: 0.85 }, { shape: daisy("#FFFFFF"), down: 9, size: 0.7 }, { shape: daisy("#FFD166", "#FF7A3D"), down: 9, size: 0.85 }, { shape: daisy("#D79BFF"), down: 9, size: 0.7 }],
  men: ["#FFC83D", "#7FD0FF", "#F4F8FF"].map((c) => ({ shape: star(c, "#3A6FA5"), down: 10, size: 0.8 })),
  laugh: [{ shape: smiley, down: 10, size: 0.85 }, { shape: flag("#FF3D8B"), down: 0 }, { shape: flag("#3DD9FF"), down: 0 }, { shape: flag("#C8FF3D"), down: 0 }],
  children: ["#FF4D6A", "#FFC83D", "#35B6FF", "#5BD66F", "#B06BFF"].map((c) => ({ shape: flag(c), down: 0 })),
  naadam: ["#E8394B", "#2F8BF0", "#FFC83D", "#37B56C", "#F7FAFF"].map((c) => ({ shape: flag(c), down: 0 })),
  youth: [{ shape: star("#FFC83D"), down: 10, size: 0.8 }, { shape: note("#FF3D8B"), down: 11, size: 0.85 }, { shape: star("#3DD9FF"), down: 10, size: 0.7 }, { shape: note("#9B7BFF"), down: 11, size: 0.85 }],
  school: [{ shape: maple("#F2762E", "#A8440F"), down: 10, size: 0.85 }, { shape: leaf("#F5B02E", "#B9770B"), down: 10, size: 0.8 }, { shape: maple("#D9432F", "#8E1F12"), down: 10, size: 0.85 }],
  halloween: [{ shape: pumpkin, down: 11, size: 0.9 }, { shape: bat("#8E5CFF"), down: 8, size: 0.95 }],
  pride: [["#2F6BD8", "#FFE08A"], ["#D8334A", "#FFE08A"], ["#FFC83D", "#8A5200"]].map(([c, m]) => ({ shape: flag(c, m), down: 0 })),
  birthday: [{ shape: balloon("#FF4D6A"), down: 12, size: 0.85 }, { shape: flag("#FFC83D"), down: 0 }, { shape: balloon("#35B6FF"), down: 12, size: 0.85 }, { shape: flag("#C8FF3D"), down: 0 }, { shape: flag("#B06BFF"), down: 0 }],
};
