import { describe, expect, it } from "vitest";
import { freelancerLoginSchema, freelancerSignupSchema } from "@/domain/schemas";
import { DEV_FREELANCER_ACCOUNT } from "@/infrastructure/config/dev-accounts";
import {
  getCurrentFreelancer,
  loginFreelancer,
  logoutFreelancer,
  signupFreelancer,
} from "@/services/auth-service";

describe("Freelancer Auth Module & Schemas", () => {
  it("validates compliant login inputs", () => {
    const valid = freelancerLoginSchema.safeParse({
      email: "owner@studio-aurora.com",
      password: "secure-studio-pass-123",
    });
    expect(valid.success).toBe(true);
  });

  it("rejects malformed email and short password on login", () => {
    const invalidEmail = freelancerLoginSchema.safeParse({
      email: "not-an-email",
      password: "pass",
    });
    expect(invalidEmail.success).toBe(false);
    if (!invalidEmail.success) {
      expect(invalidEmail.error.issues.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("validates compliant signup input with custom studio slug", () => {
    const valid = freelancerSignupSchema.safeParse({
      email: "owner@studio-aurora.com",
      password: "strong-password-99",
      studioName: "Studio Aurora",
      studioSlug: "studio-aurora",
    });
    expect(valid.success).toBe(true);
  });

  it("rejects signup with illegal slug characters", () => {
    const invalid = freelancerSignupSchema.safeParse({
      email: "owner@studio-aurora.com",
      password: "strong-password-99",
      studioName: "Studio Aurora",
      studioSlug: "INVALID_SLUG!!",
    });
    expect(invalid.success).toBe(false);
  });

  it("authenticates the single dev testing account only with valid password", async () => {
    const wrongPass = await loginFreelancer({
      email: DEV_FREELANCER_ACCOUNT.email,
      password: "wrong-password",
    });
    expect(wrongPass.ok).toBe(false);

    const legacyBypass = await loginFreelancer({
      email: "hello@ateliervance.studio",
      password: "any-password",
    });
    expect(legacyBypass.ok).toBe(false);

    const valid = await loginFreelancer({
      email: DEV_FREELANCER_ACCOUNT.email,
      password: DEV_FREELANCER_ACCOUNT.password,
    });
    expect(valid.ok).toBe(true);
    expect(valid.user?.id).toBe(DEV_FREELANCER_ACCOUNT.id);
    expect(valid.user?.studioSlug).toBe(DEV_FREELANCER_ACCOUNT.studioSlug);
  });

  it("registers a new user cleanly and blocks reusing the reserved dev email", async () => {
    const reserved = await signupFreelancer({
      email: DEV_FREELANCER_ACCOUNT.email,
      password: "super-safe-pass",
      studioName: "Dev Hijack",
    });
    expect(reserved.ok).toBe(false);

    const uniqueEmail = `founder-${Date.now()}@monim-creative.com`;
    const res = await signupFreelancer({
      email: uniqueEmail,
      password: "super-safe-pass",
      studioName: "Monim Creative",
      studioSlug: `monim-creative-${Date.now()}`,
    });
    expect(res.ok).toBe(true);
    expect(res.user?.id).not.toBe(DEV_FREELANCER_ACCOUNT.id);
    expect(res.user?.studioName).toBe("Monim Creative");
  });

  it("returns null for unauthenticated session requests outside HTTP cookie context", async () => {
    const session = await getCurrentFreelancer();
    expect(session).toBeNull();
  });

  it("clears session on logout", async () => {
    const res = await logoutFreelancer();
    expect(res.ok).toBe(true);
  });
});
