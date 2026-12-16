import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword, createSessionToken, verifySessionToken } from "../lib/auth/session";
import { RegisterSchema, CreateJobSchema } from "../lib/validation/schemas";

describe("Security, Hashing & Session Verification", () => {
  it("hashes passwords securely with bcrypt and verifies matches", async () => {
    const rawPassword = "SecretPassword@2026";
    const hash = await hashPassword(rawPassword);

    expect(hash).not.toBe(rawPassword);
    expect(hash.startsWith("$2")).toBe(true);

    const isMatch = await verifyPassword(rawPassword, hash);
    expect(isMatch).toBe(true);

    const isWrong = await verifyPassword("WrongPassword123", hash);
    expect(isWrong).toBe(false);
  });

  it("creates and verifies signed JWT session tokens", async () => {
    const session = {
      userId: "user_test_123",
      email: "seeker@example.com",
      name: "Test Seeker",
      role: "JOB_SEEKER" as const,
    };

    const token = await createSessionToken(session);
    expect(typeof token).toBe("string");

    const verified = await verifySessionToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.userId).toBe("user_test_123");
    expect(verified?.email).toBe("seeker@example.com");
    expect(verified?.role).toBe("JOB_SEEKER");
  });

  it("validates registration schemas and rejects short passwords", () => {
    const invalidReg = {
      email: "invalid-email",
      password: "123", // too short (< 8)
      name: "A",
      role: "JOB_SEEKER",
    };

    const result = RegisterSchema.safeParse(invalidReg);
    expect(result.success).toBe(false);
  });

  it("validates job creation schemas and enforces required fields", () => {
    const validJob = {
      title: "Senior Full Stack Engineer",
      description: "Comprehensive job description that exceeds the minimum required twenty characters.",
      location: "San Francisco, CA",
      workMode: "REMOTE",
      employmentType: "FULL_TIME",
      requiredSkills: ["TypeScript", "React"],
    };

    const result = CreateJobSchema.safeParse(validJob);
    expect(result.success).toBe(true);
  });
});
