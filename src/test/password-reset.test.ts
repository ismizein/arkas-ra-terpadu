import { describe, expect, it } from "vitest";
import { passwordSchema } from "@/lib/password-reset";

describe("Sandi baru", () => {
  it("menerima sandi 8 karakter yang sama", () => {
    expect(passwordSchema.safeParse({ password: "sandi123", confirm: "sandi123" }).success).toBe(true);
  });

  it("menolak sandi kurang dari 8 karakter", () => {
    expect(passwordSchema.safeParse({ password: "sandi12", confirm: "sandi12" }).success).toBe(false);
  });

  it("menolak pengulangan sandi yang berbeda", () => {
    expect(passwordSchema.safeParse({ password: "sandi123", confirm: "sandi124" }).success).toBe(false);
  });
});
