import { useMemo } from "react";
import { encode } from "uqr";

/** A QR code that every phone camera reads: black on white, with a white edge around it. */
export default function QrCode({ text, label, className = "" }: { text: string; label: string; className?: string }) {
  const { size, path } = useMemo(() => {
    const code = encode(text, { ecc: "M", border: 3 });
    const path = code.data.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ""))).join("");
    return { size: code.size, path };
  }, [text]);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges" className={`bg-white ${className}`}>
      <path d={path} fill="#000" />
    </svg>
  );
}
