import { describe, expect, it } from "vitest";
import { signToken, verifyToken } from "../lib/jwt.js";

describe("jwt sign/verify", () => {
  it("round-trips a payload", () => {
    const token = signToken({ userId: "abc123", role: "RIDER" });
    const payload = verifyToken(token);
    expect(payload.userId).toBe("abc123");
    expect(payload.role).toBe("RIDER");
  });

  it("rejects a tampered token", () => {
    const token = signToken({ userId: "abc123", role: "RIDER" });
    const tampered = token.slice(0, -2) + "xx";
    expect(() => verifyToken(tampered)).toThrow();
  });
});
