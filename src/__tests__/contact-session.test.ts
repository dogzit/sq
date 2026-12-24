// @vitest-environment node
import { beforeAll, describe, expect, it, vi } from "vitest";
import { mayMeet, reachOf } from "@/lib/contact";
import { createToken, renewedToken, verifyToken } from "@/lib/session-token";
import { generateLobbyCode } from "@/lib/utils";
import { registerSchema } from "@/lib/validations";

const born = (day: string) => new Date(`${day}T00:00:00Z`);
const now = new Date("2026-12-24T04:00:00Z");

describe("who may find whom", () => {
  const cases: [string, string, boolean, string][] = [
    ["1990-01-01", "2005-01-01", true, "two adults of any age"],
    ["2012-01-01", "2009-06-01", true, "two minors"],
    ["1990-01-01", "2012-01-01", false, "an adult and a child"],
    ["2008-05-01", "2010-05-01", true, "classmates of 18 and 16, two years apart"],
    ["2008-05-01", "2010-05-02", false, "a day more than two years"],
    ["2006-12-01", "2008-12-25", false, "20 and the day before 18"],
    ["2008-12-24", "2008-12-25", true, "18 today and 18 tomorrow"],
  ];
  for (const [a, b, meets, name] of cases) {
    it(`${meets ? "lets" : "keeps apart"} ${name}`, () => {
      expect(mayMeet(born(a), born(b), now)).toBe(meets);
      expect(mayMeet(born(b), born(a), now)).toBe(meets);
    });
  }

  it("knows nobody without a birth date", () => {
    expect(mayMeet(null, born("2000-01-01"), now)).toBe(false);
    expect(mayMeet(born("2000-01-01"), null, now)).toBe(false);
    expect(reachOf(null, now)).toBeNull();
  });
});

describe("staying signed in", () => {
  beforeAll(() => void vi.stubEnv("JWT_SECRET", "unit-test-secret-0123456789abcdef"));

  it("renews a token after a day, with the same person and session", async () => {
    const payload = (await verifyToken(await createToken({ userId: "u1", username: "bat", sv: 3 })))!;
    const day = 24 * 60 * 60 * 1000;
    expect(await renewedToken(payload)).toBeNull();
    const later = await renewedToken(payload, Date.now() + day + 60_000);
    expect(await verifyToken(later!)).toMatchObject({ userId: "u1", username: "bat", sv: 3 });
    // Tokens from before this rule carry no date
    expect(await renewedToken({ userId: "u1", username: "bat" })).toBeTruthy();
    expect(await verifyToken(`${later}x`)).toBeNull();
  });
});

describe("team codes", () => {
  it("has six letters nobody mixes up", () => {
    for (let i = 0; i < 200; i++) expect(generateLobbyCode()).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  });

  it("never stops a sign-up because of a broken link", () => {
    const form = { agree: true, birthDate: "2000-01-01", email: "a@b.mn", username: "bat", displayName: "Bat", password: "secret1" };
    expect(registerSchema.parse({ ...form, joinCode: "abc234" }).joinCode).toBe("ABC234");
    expect(registerSchema.parse({ ...form, joinCode: "<script>" }).joinCode).toBeUndefined();
    expect(registerSchema.parse(form).joinCode).toBeUndefined();
  });
});
