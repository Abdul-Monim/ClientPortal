"use server";

import { revalidatePath } from "next/cache";
import { dollarsToCents, taxPercentToBps } from "@/domain/money";
import {
  createDeliverableSchema,
  createInvoiceSchema,
  createMilestoneSchema,
  createProjectSchema,
  deliverableCommentSchema,
  publishDeliverableVersionSchema,
  rotatePasscodeSchema,
  updateMilestoneSchema,
  updateMilestoneStatusSchema,
  updateProjectSchema,
  updateStudioSchema,
} from "@/domain/schemas";
import type { InvoiceStatus } from "@/domain/types";
import { createOptionalStripeInvoice } from "@/infrastructure/billing/stripe";
import { sendTransactionalEmail } from "@/infrastructure/notifications/email";
import { getPortalRepository } from "@/infrastructure/repositories";
import { hashPasscode } from "@/infrastructure/security/passcode";
import { getAuthenticatedFreelancer } from "./auth";
import { requireOwnedInvoice, requireOwnedProject } from "./ownership";

export interface ActionResult<T = undefined> {
  ok: boolean;
  message: string;
  data?: T;
}

async function requireFreelancer() {
  const user = await getAuthenticatedFreelancer();
  if (!user) {
    throw new Error("Please sign in to manage your studio.");
  }
  return user;
}

export async function updateStudioBrandingAction(
  input: unknown
): Promise<ActionResult> {
  try {
    const user = await requireFreelancer();
    const parsed = updateStudioSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? "Please check your studio details.",
      };
    }

    const repo = getPortalRepository();
    const studio = await repo.getStudioForOwner(user.id);
    await repo.updateStudio(studio.id, {
      studioName: parsed.data.studioName,
      slug: parsed.data.slug,
      customDomain: parsed.data.customDomain || null,
      tagline: parsed.data.tagline,
      logoUrl: parsed.data.logoUrl || null,
      accentHex: parsed.data.accentHex,
      welcomeMessage: parsed.data.welcomeMessage,
      contactEmail: parsed.data.contactEmail,
      billingAddress: parsed.data.billingAddress,
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/branding");
    revalidatePath("/p", "layout");
    return { ok: true, message: "Studio branding updated across all client portals." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not save studio branding.",
    };
  }
}

export async function createProjectAction(
  input: unknown
): Promise<ActionResult<{ projectId: string }>> {
  try {
    const user = await requireFreelancer();
    const parsed = createProjectSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? "Please check project details.",
      };
    }

    const repo = getPortalRepository();
    const studio = await repo.getStudioForOwner(user.id);
    const { hash, salt } = hashPasscode(parsed.data.passcode);

    const project = await repo.createProject(studio.id, {
      title: parsed.data.title,
      slug: parsed.data.slug,
      summary: parsed.data.summary,
      clientName: parsed.data.clientName,
      clientCompany: parsed.data.clientCompany,
      clientEmail: parsed.data.clientEmail,
      passcodeHash: hash,
      passcodeSalt: salt,
      passcodeHint: parsed.data.passcodeHint || null,
      targetLaunchDate: parsed.data.targetLaunchDate || null,
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/projects");
    return {
      ok: true,
      message: `Created client portal for ${project.clientCompany}.`,
      data: { projectId: project.id },
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not create project.",
    };
  }
}

export async function rotateProjectPasscodeAction(
  input: unknown
): Promise<ActionResult> {
  try {
    const user = await requireFreelancer();
    const parsed = rotatePasscodeSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? "Please enter a valid password.",
      };
    }

    const { repo } = await requireOwnedProject(parsed.data.projectId, user);
    const { hash, salt } = hashPasscode(parsed.data.newPasscode);
    await repo.rotateProjectPasscode(
      parsed.data.projectId,
      hash,
      salt,
      parsed.data.passcodeHint || null
    );

    revalidatePath(`/dashboard/projects/${parsed.data.projectId}`);
    revalidatePath("/p", "layout");
    return {
      ok: true,
      message: "Portal password updated. Previous client sessions have been signed out.",
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not update password.",
    };
  }
}

export async function createMilestoneAction(input: unknown): Promise<ActionResult> {
  try {
    const user = await requireFreelancer();
    const parsed = createMilestoneSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? "Please check milestone details.",
      };
    }

    const { repo } = await requireOwnedProject(parsed.data.projectId, user);
    await repo.createMilestone({
      projectId: parsed.data.projectId,
      title: parsed.data.title,
      description: parsed.data.description,
      weightPct: parsed.data.weightPct,
      dueDate: parsed.data.dueDate || null,
    });

    revalidatePath(`/dashboard/projects/${parsed.data.projectId}`);
    revalidatePath("/p", "layout");
    return { ok: true, message: "Milestone added to project roadmap." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not add milestone.",
    };
  }
}

export async function updateMilestoneStatusAction(
  input: unknown
): Promise<ActionResult> {
  try {
    const user = await requireFreelancer();
    const parsed = updateMilestoneStatusSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, message: "Invalid milestone status." };
    }

    const { repo } = await requireOwnedProject(parsed.data.projectId, user);
    await repo.updateMilestoneStatus(
      parsed.data.projectId,
      parsed.data.milestoneId,
      parsed.data.status
    );

    revalidatePath(`/dashboard/projects/${parsed.data.projectId}`);
    revalidatePath("/p", "layout");
    return { ok: true, message: "Milestone status updated." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not update milestone.",
    };
  }
}

export async function createDeliverableAction(input: unknown): Promise<ActionResult> {
  try {
    const user = await requireFreelancer();
    const parsed = createDeliverableSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? "Please check deliverable fields.",
      };
    }

    const { repo } = await requireOwnedProject(parsed.data.projectId, user);
    await repo.createDeliverable({
      projectId: parsed.data.projectId,
      milestoneId: parsed.data.milestoneId || null,
      title: parsed.data.title,
      summary: parsed.data.summary,
      kind: parsed.data.kind,
      assetUrl: parsed.data.assetUrl || null,
      assetPublicId: parsed.data.assetPublicId || null,
      externalUrl: parsed.data.externalUrl || null,
      releaseNotes: parsed.data.releaseNotes,
      fileSizeBytes: parsed.data.fileSizeBytes ?? null,
    });

    revalidatePath(`/dashboard/projects/${parsed.data.projectId}`);
    revalidatePath("/p", "layout");
    return { ok: true, message: "Deliverable published to client portal." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not publish deliverable.",
    };
  }
}

export async function publishDeliverableVersionAction(
  input: unknown
): Promise<ActionResult> {
  try {
    const user = await requireFreelancer();
    const parsed = publishDeliverableVersionSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? "Please check version details.",
      };
    }

    const { repo } = await requireOwnedProject(parsed.data.projectId, user);
    const updated = await repo.publishDeliverableVersion({
      projectId: parsed.data.projectId,
      deliverableId: parsed.data.deliverableId,
      assetUrl: parsed.data.assetUrl || null,
      assetPublicId: parsed.data.assetPublicId || null,
      externalUrl: parsed.data.externalUrl || null,
      releaseNotes: parsed.data.releaseNotes,
      fileSizeBytes: parsed.data.fileSizeBytes ?? null,
    });

    revalidatePath(`/dashboard/projects/${parsed.data.projectId}`);
    revalidatePath("/p", "layout");
    return {
      ok: true,
      message: `Published version v${updated.currentVersion} for client review.`,
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not publish new version.",
    };
  }
}

export async function createInvoiceAction(input: unknown): Promise<ActionResult> {
  try {
    const user = await requireFreelancer();
    const parsed = createInvoiceSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? "Please check invoice details.",
      };
    }

    const { repo, bundle } = await requireOwnedProject(parsed.data.projectId, user);

    const lineItemDrafts = parsed.data.lineItems.map((item, idx) => {
      const unitAmountCents = dollarsToCents(item.unitAmountDollars);
      return {
        id: `li-${idx + 1}`,
        description: item.description,
        quantity: item.quantity,
        unitAmountCents,
        amountCents: item.quantity * unitAmountCents,
      };
    });

    const stripeResult = await createOptionalStripeInvoice({
      customerEmail: bundle.project.clientEmail,
      customerName: bundle.project.clientCompany,
      title: parsed.data.title,
      currency: parsed.data.currency,
      lineItems: lineItemDrafts,
      dueDateIso: parsed.data.dueDate,
      finalizeImmediately: parsed.data.issueImmediately,
    });

    const invoice = await repo.createInvoice({
      projectId: parsed.data.projectId,
      title: parsed.data.title,
      currency: parsed.data.currency,
      taxBps: taxPercentToBps(parsed.data.taxPercent),
      lineItems: lineItemDrafts,
      notes: parsed.data.notes,
      dueDate: parsed.data.dueDate,
      status: parsed.data.issueImmediately ? "sent" : "draft",
      stripeInvoiceId: stripeResult.stripeInvoiceId,
      stripeHostedUrl: stripeResult.stripeHostedUrl,
      stripePdfUrl: stripeResult.stripePdfUrl,
    });

    if (parsed.data.issueImmediately && bundle.project.clientEmail) {
      await sendTransactionalEmail({
        to: bundle.project.clientEmail,
        subject: `New Invoice ${invoice.invoiceNumber} from ${bundle.studio.studioName}`,
        text: `Hi ${bundle.project.clientName},\n\nAn invoice (${invoice.invoiceNumber}: ${invoice.title}) has been issued in your project hub for ${bundle.project.title}.\nDue date: ${invoice.dueDate}.\n\nThank you,\n${bundle.studio.studioName}`,
      }).catch(() => null);
    }

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/invoices");
    revalidatePath(`/dashboard/projects/${parsed.data.projectId}`);
    revalidatePath("/p", "layout");
    return {
      ok: true,
      message: !parsed.data.issueImmediately
        ? `Saved draft invoice ${invoice.invoiceNumber}. Click Issue when ready to notify your client.`
        : stripeResult.stripeInvoiceId
          ? "Invoice issued and synced with Stripe."
          : "Invoice issued and available in the client portal.",
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not create invoice.",
    };
  }
}

export async function updateInvoiceStatusAction(params: {
  invoiceId: string;
  projectId: string;
  status: InvoiceStatus;
  paymentMethodNote?: string;
}): Promise<ActionResult> {
  try {
    const user = await requireFreelancer();
    const { repo } = await requireOwnedInvoice(params.invoiceId, user);
    await repo.updateInvoiceStatus(params.invoiceId, params.status, {
      paymentMethodNote: params.paymentMethodNote,
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/invoices");
    revalidatePath(`/dashboard/projects/${params.projectId}`);
    revalidatePath("/p", "layout");
    return { ok: true, message: `Invoice marked as ${params.status}.` };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not update invoice status.",
    };
  }
}

export async function updateProjectAction(input: unknown): Promise<ActionResult> {
  try {
    const user = await requireFreelancer();
    const parsed = updateProjectSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? "Please check workspace details.",
      };
    }

    const { repo } = await requireOwnedProject(parsed.data.projectId, user);
    await repo.updateProject({
      projectId: parsed.data.projectId,
      title: parsed.data.title,
      summary: parsed.data.summary,
      clientName: parsed.data.clientName,
      clientCompany: parsed.data.clientCompany,
      clientEmail: parsed.data.clientEmail,
      status: parsed.data.status,
      targetLaunchDate: parsed.data.targetLaunchDate || null,
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/projects");
    revalidatePath(`/dashboard/projects/${parsed.data.projectId}`);
    revalidatePath("/p", "layout");
    return { ok: true, message: "Workspace settings saved." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not update project.",
    };
  }
}

export async function deleteProjectAction(projectId: string): Promise<ActionResult> {
  try {
    const user = await requireFreelancer();
    const { repo } = await requireOwnedProject(projectId, user);
    await repo.deleteProject(projectId);

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/projects");
    revalidatePath("/dashboard/invoices");
    return { ok: true, message: "Client workspace removed." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not delete project.",
    };
  }
}

export async function updateMilestoneAction(input: unknown): Promise<ActionResult> {
  try {
    const user = await requireFreelancer();
    const parsed = updateMilestoneSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? "Please check milestone details.",
      };
    }

    const { repo } = await requireOwnedProject(parsed.data.projectId, user);
    await repo.updateMilestone({
      projectId: parsed.data.projectId,
      milestoneId: parsed.data.milestoneId,
      title: parsed.data.title,
      description: parsed.data.description,
      weightPct: parsed.data.weightPct,
      dueDate: parsed.data.dueDate || null,
    });

    revalidatePath(`/dashboard/projects/${parsed.data.projectId}`);
    revalidatePath("/p", "layout");
    return { ok: true, message: "Milestone updated." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not update milestone.",
    };
  }
}

export async function deleteMilestoneAction(params: {
  projectId: string;
  milestoneId: string;
}): Promise<ActionResult> {
  try {
    const user = await requireFreelancer();
    const { repo } = await requireOwnedProject(params.projectId, user);
    await repo.deleteMilestone(params.projectId, params.milestoneId);

    revalidatePath(`/dashboard/projects/${params.projectId}`);
    revalidatePath("/p", "layout");
    return { ok: true, message: "Milestone removed from roadmap." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not remove milestone.",
    };
  }
}

export async function deleteDeliverableAction(params: {
  projectId: string;
  deliverableId: string;
}): Promise<ActionResult> {
  try {
    const user = await requireFreelancer();
    const { repo } = await requireOwnedProject(params.projectId, user);
    await repo.deleteDeliverable(params.projectId, params.deliverableId);

    revalidatePath(`/dashboard/projects/${params.projectId}`);
    revalidatePath("/p", "layout");
    return { ok: true, message: "Deliverable removed." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not remove deliverable.",
    };
  }
}

export async function deleteInvoiceAction(params: {
  invoiceId: string;
  projectId: string;
}): Promise<ActionResult> {
  try {
    const user = await requireFreelancer();
    const { repo } = await requireOwnedInvoice(params.invoiceId, user);
    await repo.deleteInvoice(params.invoiceId);

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/invoices");
    revalidatePath(`/dashboard/projects/${params.projectId}`);
    revalidatePath("/p", "layout");
    return { ok: true, message: "Invoice deleted." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not delete invoice.",
    };
  }
}

export async function postStudioCommentAction(params: {
  projectId: string;
  deliverableId: string;
  body: string;
}): Promise<ActionResult> {
  try {
    const user = await requireFreelancer();
    const { repo, bundle } = await requireOwnedProject(params.projectId, user);
    const studio = bundle.studio;
    const parsed = deliverableCommentSchema.safeParse({
      authorName: studio.studioName,
      body: params.body,
    });
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? "Write a reply before sending.",
      };
    }

    await repo.addDeliverableComment({
      projectId: params.projectId,
      deliverableId: params.deliverableId,
      authorRole: "freelancer",
      authorName: parsed.data.authorName,
      body: parsed.data.body,
    });

    revalidatePath(`/dashboard/projects/${params.projectId}`);
    revalidatePath("/p", "layout");
    return { ok: true, message: "Reply posted to client portal stream." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not post reply.",
    };
  }
}
