import { describe, it, expect } from "vitest";
import { loginSchema, guardianProblem, registerSchema, otpVerifySchema, locationSchema, lobbyJoinSchema } from "@/lib/validations";

describe("loginSchema", () => {
  it("accepts valid input", () => {
    const result = loginSchema.safeParse({ email: "test@test.com", password: "123456" });
    expect(result.success).toBe(true);
  });

  it("rejects invalid email", () => {
    const result = loginSchema.safeParse({ email: "not-email", password: "123456" });
    expect(result.success).toBe(false);
  });

  it("rejects empty password", () => {
    const result = loginSchema.safeParse({ email: "test@test.com", password: "" });
    expect(result.success).toBe(false);
  });
});

const agreed = { agree: true, birthDate: "2000-01-01" };

describe("registerSchema", () => {
  it("accepts valid input", () => {
    const result = registerSchema.safeParse({
      ...agreed,
      email: "test@test.com",
      username: "test_user",
      displayName: "Test User",
      password: "123456",
    });
    expect(result.success).toBe(true);
  });

  it("asks for a parent's address under 18, and not the same one", () => {
    const child = new Date();
    child.setUTCFullYear(child.getUTCFullYear() - 15);
    expect(guardianProblem(child, "me@test.com", undefined)).toBeTruthy();
    expect(guardianProblem(child, "Me@test.com", "me@test.com")).toBeTruthy();
    expect(guardianProblem(child, "me@test.com", "mom@test.com")).toBeNull();
    expect(guardianProblem(new Date("2000-01-01"), "me@test.com", undefined)).toBeNull();
  });

  it("rejects short username", () => {
    const result = registerSchema.safeParse({
      ...agreed,
      email: "test@test.com",
      username: "ab",
      displayName: "Test",
      password: "123456",
    });
    expect(result.success).toBe(false);
  });

  it("rejects username with special chars", () => {
    const result = registerSchema.safeParse({
      ...agreed,
      email: "test@test.com",
      username: "test user!",
      displayName: "Test",
      password: "123456",
    });
    expect(result.success).toBe(false);
  });

  it("rejects short password", () => {
    const result = registerSchema.safeParse({
      ...agreed,
      email: "test@test.com",
      username: "testuser",
      displayName: "Test",
      password: "12345",
    });
    expect(result.success).toBe(false);
  });
});

describe("otpVerifySchema", () => {
  it("accepts valid 6-digit code", () => {
    const result = otpVerifySchema.safeParse({ email: "test@test.com", code: "123456" });
    expect(result.success).toBe(true);
  });

  it("rejects non-numeric code", () => {
    const result = otpVerifySchema.safeParse({ email: "test@test.com", code: "abcdef" });
    expect(result.success).toBe(false);
  });

  it("rejects short code", () => {
    const result = otpVerifySchema.safeParse({ email: "test@test.com", code: "12345" });
    expect(result.success).toBe(false);
  });
});

describe("locationSchema", () => {
  it("accepts valid coordinates", () => {
    const result = locationSchema.safeParse({ latitude: 47.9, longitude: 106.9 });
    expect(result.success).toBe(true);
  });

  it("rejects out-of-range latitude", () => {
    const result = locationSchema.safeParse({ latitude: 91, longitude: 0 });
    expect(result.success).toBe(false);
  });

  it("rejects out-of-range longitude", () => {
    const result = locationSchema.safeParse({ latitude: 0, longitude: 181 });
    expect(result.success).toBe(false);
  });
});

describe("lobbyJoinSchema", () => {
  it("accepts valid 6-char code", () => {
    const result = lobbyJoinSchema.safeParse({ code: "ABC123" });
    expect(result.success).toBe(true);
  });

  it("rejects short code", () => {
    const result = lobbyJoinSchema.safeParse({ code: "ABC" });
    expect(result.success).toBe(false);
  });
});
