import { describe, expect, it } from "vitest";
import { pdfOfJpeg } from "@/lib/pdf";

describe("a PDF of one picture", () => {
  const picture = Uint8Array.from({ length: 300 }, (_, i) => i % 256);
  const text = (bytes: Uint8Array) => Buffer.from(bytes).toString("latin1");

  it("points at every part of itself", () => {
    const pdf = text(pdfOfJpeg(picture, 1654, 2339));
    const table = Number(pdf.match(/startxref\n(\d+)\n%%EOF\n$/)![1]);
    expect(pdf.slice(table, table + 8)).toBe("xref\n0 6");
    const places = [...pdf.slice(table).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    expect(places).toHaveLength(5);
    places.forEach((at, i) => expect(pdf.slice(at, at + 8)).toBe(`${i + 1} 0 obj\n`.slice(0, 8)));
  });

  it("keeps the picture as it is and says how long it is", () => {
    const pdf = pdfOfJpeg(picture, 1654, 2339);
    const at = text(pdf).indexOf("/DCTDecode /Length 300 >>\nstream\n") + "/DCTDecode /Length 300 >>\nstream\n".length;
    expect(pdf.slice(at, at + 300)).toEqual(picture);
    expect(text(pdf.slice(at + 300, at + 311))).toBe("\nendstream\n");
  });

  it("lies down for a wide picture", () => {
    expect(text(pdfOfJpeg(picture, 1654, 2339))).toContain("/MediaBox [0 0 595.28 841.89]");
    expect(text(pdfOfJpeg(picture, 2339, 1654))).toContain("/MediaBox [0 0 841.89 595.28]");
  });
});
