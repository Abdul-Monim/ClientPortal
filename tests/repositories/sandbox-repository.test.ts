import { describe, expect, it } from "vitest";
import { MAX_ACTIVE_PROJECTS_PER_STUDIO } from "@/infrastructure/config/dev-accounts";
import { SandboxPortalRepository } from "@/infrastructure/repositories/sandbox-repository";
import { hashPasscode, verifyPasscode } from "@/infrastructure/security/passcode";

describe("sandbox portal repository end-to-end lifecycle", () => {
  it("supports project creation, passcode rotation, deliverable revisions, approvals, comments, and invoices", async () => {
    const repo = new SandboxPortalRepository(":memory:");
    const studio = await repo.getStudioForOwner();
    expect(studio.slug).toBe("dev-studio");

    const pass1 = hashPasscode("alpha2026");
    const project = await repo.createProject(studio.id, {
      title: "Orbit Mobile Launch",
      slug: "orbit-mobile-launch",
      summary: "Launch kit for Orbit.",
      clientName: "Samira Khan",
      clientCompany: "Orbit Mobility",
      clientEmail: "samira@orbit.io",
      passcodeHash: pass1.hash,
      passcodeSalt: pass1.salt,
      passcodeHint: "Orbit + year",
      targetLaunchDate: "2026-12-30",
    });

    expect(verifyPasscode("alpha2026", project.passcodeHash, project.passcodeSalt)).toBe(true);

    // Rotate password and confirm version increments
    const pass2 = hashPasscode("orbit9999");
    const rotated = await repo.rotateProjectPasscode(
      project.id,
      pass2.hash,
      pass2.salt,
      "Updated hint"
    );
    expect(rotated.passcodeVersion).toBe(2);
    expect(verifyPasscode("orbit9999", rotated.passcodeHash, rotated.passcodeSalt)).toBe(true);

    // Milestone + Deliverable + Revision Request + v2 + Formal Approval
    const milestone = await repo.createMilestone({
      projectId: project.id,
      title: "Prototype",
      description: "Interactive mobile flows",
      weightPct: 100,
      dueDate: "2026-12-15",
    });

    const del = await repo.createDeliverable({
      projectId: project.id,
      milestoneId: milestone.id,
      title: "Figma Flow Deck",
      summary: "Onboarding screens",
      kind: "figma",
      assetUrl: null,
      assetPublicId: null,
      externalUrl: "https://figma.com/design/orbit-v1",
      releaseNotes: "First draft",
      fileSizeBytes: null,
    });

    const requested = await repo.submitDeliverableDecision({
      projectId: project.id,
      deliverableId: del.id,
      deliverableVersionId: del.versions[0]!.id,
      decision: "changes_requested",
      reviewerName: "Samira Khan",
      reviewerEmail: "samira@orbit.io",
      feedbackNote: "Please increase button contrast on screen 2.",
    });
    expect(requested.status).toBe("changes_requested");

    const revised = await repo.publishDeliverableVersion({
      projectId: project.id,
      deliverableId: del.id,
      assetUrl: null,
      assetPublicId: null,
      externalUrl: "https://figma.com/design/orbit-v2",
      releaseNotes: "Contrast raised to WCAG AA.",
      fileSizeBytes: null,
    });
    expect(revised.currentVersion).toBe(2);
    expect(revised.status).toBe("in_review");

    const approved = await repo.submitDeliverableDecision({
      projectId: project.id,
      deliverableId: del.id,
      deliverableVersionId: revised.versions[1]!.id,
      decision: "approved",
      reviewerName: "Samira Khan",
      reviewerEmail: "samira@orbit.io",
      feedbackNote: "Approved for handoff.",
    });
    expect(approved.status).toBe("approved");
    expect(approved.approvals).toHaveLength(2);

    const comment = await repo.addDeliverableComment({
      projectId: project.id,
      deliverableId: del.id,
      authorRole: "client",
      authorName: "Samira Khan",
      body: "Looks sharp!",
    });
    expect(comment.body).toBe("Looks sharp!");

    // Create & settle invoice
    const invoice = await repo.createInvoice({
      projectId: project.id,
      title: "Milestone 1 Settlement",
      currency: "USD",
      taxBps: 500,
      lineItems: [{ description: "Prototype Sprint", quantity: 1, unitAmountCents: 200_000 }],
      notes: "Net 14",
      dueDate: "2026-12-20",
      status: "sent",
    });
    expect(invoice.totalCents).toBe(210_000);

    const settled = await repo.updateInvoiceStatus(invoice.id, "paid", {
      paymentMethodNote: "Bank transfer",
    });
    expect(settled.status).toBe("paid");
    expect(settled.paidAt).toBeTruthy();
  });

  it("supports workspace, milestone, deliverable, and draft invoice edit/delete CRUD invariants", async () => {
    const repo = new SandboxPortalRepository(":memory:");
    const studio = await repo.getStudioForOwner();
    const pass = hashPasscode("demo2026");

    const project = await repo.createProject(studio.id, {
      title: "Temporary Hub",
      slug: "temp-hub",
      summary: "Initial summary",
      clientName: "Tariq Ali",
      clientCompany: "Beta Studio",
      clientEmail: "tariq@beta.io",
      passcodeHash: pass.hash,
      passcodeSalt: pass.salt,
      passcodeHint: null,
      targetLaunchDate: null,
    });

    const updatedProj = await repo.updateProject({
      projectId: project.id,
      title: "Temporary Hub Updated",
      summary: "Updated summary",
      clientName: "Tariq Ali",
      clientCompany: "Beta Studio",
      clientEmail: "tariq@beta.io",
      status: "completed",
      targetLaunchDate: "2027-02-01",
    });
    expect(updatedProj.title).toBe("Temporary Hub Updated");
    expect(updatedProj.status).toBe("completed");

    const ms = await repo.createMilestone({
      projectId: project.id,
      title: "Phase 1",
      description: "Scope",
      weightPct: 40,
      dueDate: null,
    });
    const editedMs = await repo.updateMilestone({
      projectId: project.id,
      milestoneId: ms.id,
      title: "Phase 1 Refined",
      description: "Full scope",
      weightPct: 100,
      dueDate: "2027-01-15",
    });
    expect(editedMs.weightPct).toBe(100);

    const del = await repo.createDeliverable({
      projectId: project.id,
      milestoneId: ms.id,
      title: "Draft Asset",
      summary: "Local upload",
      kind: "image",
      assetUrl: "/uploads/temp-hub/banner.png",
      assetPublicId: "local:temp-hub/banner.png",
      externalUrl: null,
      releaseNotes: "v1 upload",
      fileSizeBytes: 12000,
    });

    await repo.deleteMilestone(project.id, ms.id);
    const afterMsDelete = await repo.getProjectBundleById(project.id);
    expect(afterMsDelete?.milestones).toHaveLength(0);
    expect(afterMsDelete?.deliverables[0]?.milestoneId).toBeNull();

    await repo.deleteDeliverable(project.id, del.id);
    const afterDelDelete = await repo.getProjectBundleById(project.id);
    expect(afterDelDelete?.deliverables).toHaveLength(0);

    const draftInv = await repo.createInvoice({
      projectId: project.id,
      title: "Draft Deposit",
      currency: "USD",
      taxBps: 0,
      lineItems: [{ description: "Deposit", quantity: 1, unitAmountCents: 50_000 }],
      notes: "Draft",
      dueDate: "2027-01-20",
      status: "draft",
    });
    await repo.deleteInvoice(draftInv.id);
    const afterInvDelete = await repo.getProjectBundleById(project.id);
    expect(afterInvDelete?.invoices).toHaveLength(0);

    await repo.deleteProject(project.id);
    expect(await repo.getProjectBundleById(project.id)).toBeNull();
  });

  it("isolates newly registered studios with empty data and enforces the 10-project quota", async () => {
    const repo = new SandboxPortalRepository(":memory:");
    const devStudio = await repo.getStudioForOwner("dev-owner-01");
    const devProjects = await repo.listProjects(devStudio.id);
    expect(devProjects).toHaveLength(1);
    expect(devProjects[0]?.slug).toBe("client-hub-demo");

    // Non-dev user starts completely empty (0 dummy projects, 0 invoices, 0 activities)
    const freshStudio = await repo.getStudioForOwner("user-real-99");
    expect(freshStudio.ownerUserId).toBe("user-real-99");
    expect(await repo.listProjects(freshStudio.id)).toHaveLength(0);
    expect(await repo.listInvoicesForStudio(freshStudio.id)).toHaveLength(0);
    expect(await repo.listRecentStudioActivities(freshStudio.id, 10)).toHaveLength(0);

    // Enforce BO-7 max 10 active projects per studio
    const pass = hashPasscode("quota2026");
    for (let i = 1; i <= MAX_ACTIVE_PROJECTS_PER_STUDIO; i += 1) {
      await repo.createProject(freshStudio.id, {
        title: `Client Project ${i}`,
        slug: `client-project-${i}`,
        summary: "Quota test",
        clientName: "Client User",
        clientCompany: `Client Co ${i}`,
        clientEmail: `c${i}@example.com`,
        passcodeHash: pass.hash,
        passcodeSalt: pass.salt,
        passcodeHint: null,
        targetLaunchDate: null,
      });
    }

    await expect(
      repo.createProject(freshStudio.id, {
        title: "Overflow Project 11",
        slug: "client-project-11",
        summary: "Should reject",
        clientName: "Client User",
        clientCompany: "Client Co 11",
        clientEmail: "c11@example.com",
        passcodeHash: pass.hash,
        passcodeSalt: pass.salt,
        passcodeHint: null,
        targetLaunchDate: null,
      })
    ).rejects.toThrow(/10 active portals/i);
  });
});
