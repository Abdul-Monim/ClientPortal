import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { DEV_CLIENT_PORTAL, DEV_FREELANCER_ACCOUNT } from "@/infrastructure/config/dev-accounts";
import {
  createFreelancerSessionToken,
  verifyFreelancerSessionToken,
} from "@/infrastructure/security/session-cookie";
import {
  OwnershipError,
  requireOwnedInvoice,
  requireOwnedProject,
  verifyBundleOwner,
} from "@/services/ownership";
import { getPortalRepository } from "@/infrastructure/repositories";

const mockGetAuthenticatedFreelancer = vi.fn();

vi.mock("@/services/auth", async () => {
  const actual = await vi.importActual<typeof import("@/services/auth")>(
    "@/services/auth"
  );
  return {
    ...actual,
    getAuthenticatedFreelancer: () => mockGetAuthenticatedFreelancer(),
  };
});

describe("Tenant Isolation, Signed Tokens & Route Authorization", () => {
  it("rejects tampered HMAC freelancer session tokens", () => {
    const validToken = createFreelancerSessionToken(
      {
        userId: "user-a",
        email: "a@studio.io",
        studioName: "Studio A",
        studioSlug: "studio-a",
        mode: "cloud",
      },
      3600,
      "super-secret-signing-key-32bytes"
    );

    const verified = verifyFreelancerSessionToken(
      validToken,
      "super-secret-signing-key-32bytes"
    );
    expect(verified?.userId).toBe("user-a");

    const tampered = `${validToken.slice(0, -4)}xxxx`;
    expect(
      verifyFreelancerSessionToken(tampered, "super-secret-signing-key-32bytes")
    ).toBeNull();
  });

  it("enforces ownership helpers and rejects cross-tenant project & invoice access", async () => {
    const repo = getPortalRepository();
    const bundle = await repo.getProjectBundleById(DEV_CLIENT_PORTAL.projectId);
    expect(bundle).not.toBeNull();

    const devOwner = {
      id: DEV_FREELANCER_ACCOUNT.id,
      email: DEV_FREELANCER_ACCOUNT.email,
      mode: "sandbox" as const,
    };
    const otherUser = {
      id: "attacker-user-99",
      email: "attacker@other.io",
      mode: "cloud" as const,
    };

    expect(verifyBundleOwner(bundle!, devOwner)).toBe(true);
    expect(verifyBundleOwner(bundle!, otherUser)).toBe(false);

    await expect(
      requireOwnedProject(DEV_CLIENT_PORTAL.projectId, otherUser)
    ).rejects.toThrowError(OwnershipError);

    const invoiceId = bundle!.invoices[0]!.id;
    await expect(
      requireOwnedInvoice(invoiceId, otherUser)
    ).rejects.toThrowError(OwnershipError);
  });

  it("returns 401 when unauthenticated and 403 on cross-tenant API mutations & PDF reads", async () => {
    const { DELETE: deleteProject } = await import("@/app/api/v1/projects/[id]/route");
    const { POST: postMilestone } = await import(
      "@/app/api/v1/projects/[id]/milestones/route"
    );
    const { POST: rotatePasscode } = await import(
      "@/app/api/v1/projects/[id]/passcode/route"
    );
    const { GET: downloadPdf } = await import("@/app/api/invoices/[id]/pdf/route");

    // 1. Unauthenticated requests -> 401
    mockGetAuthenticatedFreelancer.mockResolvedValue(null);
    const unauthMilestoneReq = new NextRequest("http://localhost:3000/api/v1/projects/p/milestones", {
      method: "POST",
      body: JSON.stringify({ title: "Unauthorized", description: "Test", weightPct: 10 }),
      headers: { "Content-Type": "application/json" },
    });
    const unauthRes = await postMilestone(unauthMilestoneReq, {
      params: Promise.resolve({ id: DEV_CLIENT_PORTAL.projectId }),
    });
    expect(unauthRes.status).toBe(401);

    // 2. Cross-tenant requests from Freelancer B attacking Dev Studio project -> 403
    mockGetAuthenticatedFreelancer.mockResolvedValue({
      id: "other-freelancer-77",
      email: "other@studio.io",
      mode: "cloud",
    });

    const delRes = await deleteProject(
      new NextRequest("http://localhost:3000/api/v1/projects/p", { method: "DELETE" }),
      { params: Promise.resolve({ id: DEV_CLIENT_PORTAL.projectId }) }
    );
    expect(delRes.status).toBe(403);

    const msRes = await postMilestone(
      new NextRequest("http://localhost:3000/api/v1/projects/p/milestones", {
        method: "POST",
        body: JSON.stringify({
          title: "Hijack Milestone",
          description: "Cross tenant attack",
          weightPct: 20,
        }),
        headers: { "Content-Type": "application/json" },
      }),
      { params: Promise.resolve({ id: DEV_CLIENT_PORTAL.projectId }) }
    );
    expect(msRes.status).toBe(403);

    const passRes = await rotatePasscode(
      new NextRequest("http://localhost:3000/api/v1/projects/p/passcode", {
        method: "POST",
        body: JSON.stringify({ newPasscode: "hijacked1234" }),
        headers: { "Content-Type": "application/json" },
      }),
      { params: Promise.resolve({ id: DEV_CLIENT_PORTAL.projectId }) }
    );
    expect(passRes.status).toBe(403);

    const pdfRes = await downloadPdf(
      new NextRequest("http://localhost:3000/api/invoices/inv-dev-01/pdf"),
      { params: Promise.resolve({ id: "inv-dev-01" }) }
    );
    expect(pdfRes.status).toBe(403);
  });
});
