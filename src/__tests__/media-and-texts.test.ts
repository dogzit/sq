import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import { medalText, shopText } from "@/lib/item-text";
import { fitWidth, thumb } from "@/lib/media-url";

const IMG = "https://res.cloudinary.com/demo/image/upload/v1/sidequest/submissions/a.jpg";
const VID = "https://res.cloudinary.com/demo/video/upload/v1/sidequest/submissions/a.mp4";

describe("smaller copies of photos", () => {
  it("asks Cloudinary for a square", () => {
    expect(thumb(IMG, 96, "face")).toBe(IMG.replace("/upload/", "/upload/c_fill,g_face,w_96,h_96,f_auto,q_auto/"));
  });
  it("turns a video into a picture of its first frame", () => {
    expect(thumb(VID, 240)).toBe("https://res.cloudinary.com/demo/video/upload/so_0,c_fill,w_240,h_240,q_auto/v1/sidequest/submissions/a.jpg");
    expect(fitWidth(VID)).toBe(VID);
  });
  it("leaves other addresses and already changed ones alone", () => {
    for (const url of ["https://lh3.googleusercontent.com/a/x", "/icon.png", "blob:abc", thumb(IMG, 96)]) {
      expect(thumb(url, 96)).toBe(url);
      expect(fitWidth(url)).toBe(url);
    }
  });
});

describe("Mongolian texts of seeded items", () => {
  const seed = readFileSync("prisma/seed.ts", "utf8");
  const [shop, medals] = seed.split("const achievements = [");
  const field = (part: string, name: string) => [...part.matchAll(new RegExp(`\\b${name}: "([^"]+)"`, "g"))].map((m) => m[1]);

  it("covers every shop description and every medal", () => {
    const left = [
      ...field(shop, "description").filter((t) => shopText(t) === t),
      ...[...field(medals, "name"), ...field(medals, "description")].filter((t) => medalText(t) === t),
    ];
    expect(left).toEqual([]);
  });
  it("shows a text that an admin wrote as it is", () => {
    expect(medalText("Шинэ медаль")).toBe("Шинэ медаль");
  });
});
