import { toFile } from "@/lib/canvas";

// The smallest PDF there is: one A4 page that is filled by one picture. Every printer and print shop takes it.

/** The bytes of the document. A picture that is wider than high makes the page lie down. */
export function pdfOfJpeg(jpeg: Uint8Array, width: number, height: number): Uint8Array<ArrayBuffer> {
  const [w, h] = width > height ? [841.89, 595.28] : [595.28, 841.89];
  const paint = `q ${w} 0 0 ${h} 0 0 cm /P Do Q`;
  const objects: [string, (Uint8Array | string)?][] = [
    ["<< /Type /Catalog /Pages 2 0 R >>"],
    ["<< /Type /Pages /Kids [3 0 R] /Count 1 >>"],
    [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /P 4 0 R >> >> /Contents 5 0 R >>`],
    [`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg],
    [`<< /Length ${paint.length} >>`, paint],
  ];

  const parts: Uint8Array[] = [];
  let length = 0;
  const add = (part: Uint8Array | string) => {
    const bytes = typeof part === "string" ? new TextEncoder().encode(part) : part;
    parts.push(bytes);
    length += bytes.length;
  };
  add("%PDF-1.4\n");
  const places = objects.map(([dict, stream], i) => {
    const at = length;
    add(`${i + 1} 0 obj\n${dict}\n`);
    if (stream) {
      add("stream\n");
      add(stream);
      add("\nendstream\n");
    }
    add("endobj\n");
    return at;
  });
  const table = length;
  add(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${places.map((at) => `${String(at).padStart(10, "0")} 00000 n \n`).join("")}`);
  add(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

export async function toPdf(canvas: HTMLCanvasElement, name: string): Promise<File> {
  const jpeg = new Uint8Array(await (await toFile(canvas, name)).arrayBuffer());
  return new File([pdfOfJpeg(jpeg, canvas.width, canvas.height)], `${name}.pdf`, { type: "application/pdf" });
}
