import type { Shape } from "@/lib/holiday-shapes";

/** One of the small drawings of holiday-shapes.ts, around 0 0 */
export default function Drawn({ shape }: { shape: Shape }) {
  return shape.map(({ d, fill = "none", line, w = 1 }, i) => <path key={i} d={d} fill={fill} stroke={line} strokeWidth={line && w} strokeLinecap="round" strokeLinejoin="round" />);
}
