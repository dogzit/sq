// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { shortReason } from "@/lib/alarm";
import { APP_ROOMS, isAppRoom } from "@/lib/app-rooms";
import { addressForPeople, appBaseUrl } from "@/lib/app-url";
import { FEATURES, isClosed } from "@/lib/features";
import { isMailFull } from "@/lib/mail-problem";
import { isOffline } from "@/lib/report-error";

vi.mock("@/lib/notifications", () => ({ notifyAdmins: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: vi.fn(async () => ({ success: true })) }));

describe("the address on letters and cards", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is the one people know, while the technical address stays", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://zugazuni.vercel.app/");
    expect(appBaseUrl()).toBe("https://zugazuni.vercel.app");
    expect(addressForPeople()).toBe("https://quest.salyut.space");
  });

  it("is left alone everywhere else", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
    expect(addressForPeople()).toBe("http://localhost:3000");
  });
});

describe("doors that are not open yet", () => {
  const door = FEATURES.classes;
  afterEach(() => void (FEATURES.classes = door));

  it("lets only admins through a closed one, and everybody through a trial", () => {
    FEATURES.classes = "soon";
    expect(isClosed("classes", null)).toBe(true);
    expect(isClosed("classes", { isAdmin: false })).toBe(true);
    expect(isClosed("classes", { isAdmin: true })).toBe(false);
    FEATURES.classes = "beta";
    expect(isClosed("classes", null)).toBe(false);
  });
});

describe("telling what went wrong", () => {
  it("knows Gmail's limit of the day from a short fault", () => {
    expect(isMailFull(new Error("Message failed: 550-5.4.5 Daily user sending limit exceeded. For more information"))).toBe(true);
    expect(isMailFull(new Error("connect ETIMEDOUT 142.250.102.108:465"))).toBe(false);
    expect(isMailFull("5.4.5")).toBe(false);
  });

  it("gives the admins the last line, without anybody's address", () => {
    expect(shortReason(new Error("Invalid `prisma.user.findUnique()` invocation:\n\nCan't reach database server"))).toBe("Can't reach database server");
    expect(shortReason(new Error("No route to bat.dorj+1@gmail.com"))).toBe("No route to …@…");
    expect(shortReason(undefined)).toBe("undefined");
  });

  it("knows a lost connection in every browser", () => {
    for (const text of ["Failed to fetch", "Load failed", "NetworkError when attempting to fetch resource."]) {
      expect(isOffline(new TypeError(text))).toBe(true);
    }
    expect(isOffline(new TypeError("x is not a function"))).toBe(false);
  });
});

describe("the list of rooms behind the sign-in", () => {
  const folders = (path: string) => readdirSync(path, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);

  it("holds every page folder that visitors may not open", () => {
    const open = [...readFileSync("src/proxy.ts", "utf8").matchAll(/^ {2}"\/([a-z-]+)\/?",$/gm)].map((match) => match[1]);
    const top = folders("src/app").filter((name) => name !== "api" && !name.startsWith("(") && !open.includes(name));
    expect(open).toContain("help");
    expect([...APP_ROOMS].sort()).toEqual([...new Set([...folders("src/app/(app)"), ...top])].sort());
  });

  it("looks at the first part of the address only", () => {
    expect(isAppRoom("/lobbies/abc/board")).toBe(true);
    expect(isAppRoom("/certificate")).toBe(true);
    for (const path of ["/", "/no-such-page", "/dashboards", "//dashboard"]) expect(isAppRoom(path)).toBe(false);
  });
});
