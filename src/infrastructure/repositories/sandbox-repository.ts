import { randomUUID } from "crypto";
import fs from "fs";
import path from "path";
import { calculateInvoiceTotals } from "@/domain/money";
import {
  assertDeliverableTransition,
  assertInvoiceTransition,
} from "@/domain/state-machines";
import { normalizeAccentHex } from "@/domain/theme";
import type {
  ActivityEvent,
  Deliverable,
  DeliverableComment,
  Invoice,
  InvoiceStatus,
  Milestone,
  MilestoneStatus,
  Project,
  ProjectBundle,
  Studio,
} from "@/domain/types";
import {
  DEV_FREELANCER_ACCOUNT,
  MAX_ACTIVE_PROJECTS_PER_STUDIO,
} from "@/infrastructure/config/dev-accounts";
import {
  createInitialSandboxState,
  type LocalSandboxAccount,
  type SandboxDatabaseState,
} from "./seed-data";
import type {
  AddCommentInput,
  CreateDeliverableInput,
  CreateInvoiceInput,
  CreateMilestoneInput,
  CreateProjectInput,
  PortalRepository,
  PublishVersionInput,
  SubmitDecisionInput,
  UpdateMilestoneInput,
  UpdateProjectInput,
  UpdateStudioInput,
} from "./types";

const SANDBOX_STORE_FILE = path.join(process.cwd(), ".clientportal-sandbox.json");

function loadState(filePath: string): SandboxDatabaseState {
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, "utf8");
      const parsed = JSON.parse(raw) as SandboxDatabaseState;
      if (
        parsed?.schemaVersion === 2 &&
        parsed?.studio?.id &&
        parsed?.studios &&
        parsed?.localAccounts &&
        Array.isArray(parsed.projects)
      ) {
        return parsed;
      }
    }
  } catch {
    // Fall back to clean seed state if local sandbox cache is unreadable or outdated
  }
  const initial = createInitialSandboxState();
  saveState(filePath, initial);
  return initial;
}

function saveState(filePath: string, state: SandboxDatabaseState): void {
  try {
    fs.writeFileSync(filePath, JSON.stringify(state, null, 2), "utf8");
  } catch {
    // Ignore disk write failure on read-only serverless file systems
  }
}

export class SandboxPortalRepository implements PortalRepository {
  private readonly filePath: string;
  private memoryState: SandboxDatabaseState | null = null;

  constructor(filePath = SANDBOX_STORE_FILE) {
    this.filePath = filePath;
  }

  private read(): SandboxDatabaseState {
    if (this.filePath === ":memory:") {
      if (!this.memoryState) {
        this.memoryState = createInitialSandboxState();
      }
      return this.memoryState;
    }
    return loadState(this.filePath);
  }

  private commit(state: SandboxDatabaseState): void {
    if (this.filePath === ":memory:") {
      this.memoryState = state;
      return;
    }
    saveState(this.filePath, state);
  }

  private appendActivity(
    state: SandboxDatabaseState,
    event: Omit<ActivityEvent, "id" | "createdAt">
  ): void {
    state.activities.unshift({
      ...event,
      id: `act-${randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
    });
  }

  private listAllStudios(state: SandboxDatabaseState): Studio[] {
    const map = new Map<string, Studio>();
    if (state.studio) map.set(state.studio.id, state.studio);
    for (const s of Object.values(state.studios ?? {})) {
      map.set(s.id, s);
    }
    return Array.from(map.values());
  }

  private resolveStudioForProject(state: SandboxDatabaseState, projectId: string): Studio {
    const project = state.projects.find((p) => p.id === projectId);
    if (project) {
      const matched = state.studios?.[project.studioId];
      if (matched) return matched;
    }
    return state.studio;
  }

  findLocalAccountByEmail(email: string): LocalSandboxAccount | null {
    const state = this.read();
    return state.localAccounts[email.trim().toLowerCase()] ?? null;
  }

  async registerLocalAccount(input: {
    userId: string;
    email: string;
    passwordHash: string;
    passwordSalt: string;
    studioName: string;
    studioSlug: string;
  }): Promise<{ account: LocalSandboxAccount; studio: Studio }> {
    const state = this.read();
    const normalizedEmail = input.email.trim().toLowerCase();
    if (
      normalizedEmail === DEV_FREELANCER_ACCOUNT.email ||
      state.localAccounts[normalizedEmail]
    ) {
      throw new Error("An account with this studio email already exists.");
    }

    const baseSlug = input.studioSlug.trim().toLowerCase() || `studio-${input.userId.slice(0, 8)}`;
    const existingSlugs = new Set(
      this.listAllStudios(state).map((s) => s.slug.toLowerCase())
    );
    const uniqueSlug = existingSlugs.has(baseSlug)
      ? `${baseSlug}-${randomUUID().slice(0, 4)}`
      : baseSlug;

    const now = new Date().toISOString();
    const studio: Studio = {
      id: `studio-${randomUUID().slice(0, 8)}`,
      ownerUserId: input.userId,
      slug: uniqueSlug,
      customDomain: null,
      studioName: input.studioName.trim(),
      tagline: "Independent Client Portal Hub",
      logoUrl: null,
      accentHex: "#2F5D50",
      welcomeMessage: `Welcome to the ${input.studioName.trim()} client hub. Track milestones, review deliverables, and pay invoices here.`,
      contactEmail: normalizedEmail,
      billingAddress: "",
      createdAt: now,
      updatedAt: now,
    };

    const account: LocalSandboxAccount = {
      userId: input.userId,
      email: normalizedEmail,
      passwordHash: input.passwordHash,
      passwordSalt: input.passwordSalt,
      studioId: studio.id,
    };

    state.studios[studio.id] = studio;
    state.localAccounts[normalizedEmail] = account;
    this.commit(state);
    return { account, studio };
  }

  async getStudioForOwner(ownerUserId?: string): Promise<Studio> {
    const state = this.read();
    const targetOwner = ownerUserId?.trim();
    if (!targetOwner || targetOwner === DEV_FREELANCER_ACCOUNT.id) {
      return state.studios[DEV_FREELANCER_ACCOUNT.studioId] ?? state.studio;
    }

    const existing = this.listAllStudios(state).find(
      (s) => s.ownerUserId === targetOwner
    );
    if (existing) {
      return existing;
    }

    const now = new Date().toISOString();
    const freshStudio: Studio = {
      id: `studio-${randomUUID().slice(0, 8)}`,
      ownerUserId: targetOwner,
      slug: `studio-${targetOwner.replace(/[^a-zA-Z0-9]/g, "").slice(0, 10).toLowerCase() || randomUUID().slice(0, 6)}`,
      customDomain: null,
      studioName: "My Studio",
      tagline: "Private Client Delivery Hub",
      logoUrl: null,
      accentHex: "#2F5D50",
      welcomeMessage:
        "Welcome to your client hub. Track milestones, inspect deliverables, and download invoices here.",
      contactEmail: "",
      billingAddress: "",
      createdAt: now,
      updatedAt: now,
    };

    state.studios[freshStudio.id] = freshStudio;
    this.commit(state);
    return freshStudio;
  }

  async getStudioBySlug(slug: string): Promise<Studio | null> {
    const state = this.read();
    return (
      this.listAllStudios(state).find(
        (s) => s.slug.toLowerCase() === slug.toLowerCase()
      ) ?? null
    );
  }

  async getStudioByCustomDomain(domain: string): Promise<Studio | null> {
    const state = this.read();
    const target = domain.toLowerCase();
    const studios = this.listAllStudios(state);
    const exact = studios.find((s) => s.customDomain?.toLowerCase() === target);
    if (exact) return exact;
    const subdomain = target.split(".")[0];
    if (subdomain) {
      return studios.find((s) => s.slug.toLowerCase() === subdomain) ?? null;
    }
    return null;
  }

  async updateStudio(studioId: string, input: UpdateStudioInput): Promise<Studio> {
    const state = this.read();
    const target = state.studios[studioId] ?? (state.studio.id === studioId ? state.studio : null);
    if (!target) {
      throw new Error("Studio not found.");
    }
    const updated: Studio = {
      ...target,
      studioName: input.studioName,
      slug: input.slug,
      customDomain: input.customDomain,
      tagline: input.tagline,
      logoUrl: input.logoUrl,
      accentHex: normalizeAccentHex(input.accentHex),
      welcomeMessage: input.welcomeMessage,
      contactEmail: input.contactEmail,
      billingAddress: input.billingAddress,
      updatedAt: new Date().toISOString(),
    };
    state.studios[studioId] = updated;
    if (state.studio.id === studioId) {
      state.studio = updated;
    }
    this.commit(state);
    return updated;
  }

  async listProjects(studioId: string): Promise<Project[]> {
    const state = this.read();
    return state.projects.filter((p) => p.studioId === studioId);
  }

  async getProjectBundleById(projectId: string): Promise<ProjectBundle | null> {
    const state = this.read();
    const project = state.projects.find((p) => p.id === projectId);
    if (!project) return null;
    return this.assembleBundle(state, project);
  }

  async getProjectBundleBySlugs(
    studioSlug: string,
    projectSlug: string
  ): Promise<ProjectBundle | null> {
    const state = this.read();
    const studio = this.listAllStudios(state).find(
      (s) => s.slug.toLowerCase() === studioSlug.toLowerCase()
    );
    if (!studio) {
      return null;
    }
    const project = state.projects.find(
      (p) =>
        p.studioId === studio.id &&
        p.slug.toLowerCase() === projectSlug.toLowerCase()
    );
    if (!project) return null;
    return this.assembleBundle(state, project, studio);
  }

  private assembleBundle(
    state: SandboxDatabaseState,
    project: Project,
    studioOverride?: Studio
  ): ProjectBundle {
    const ownerStudio =
      studioOverride ??
      state.studios?.[project.studioId] ??
      state.studio;
    return {
      studio: ownerStudio,
      project,
      milestones: state.milestones
        .filter((m) => m.projectId === project.id)
        .sort((a, b) => a.sortOrder - b.sortOrder),
      deliverables: state.deliverables.filter((d) => d.projectId === project.id),
      invoices: state.invoices.filter((i) => i.projectId === project.id),
      activities: state.activities
        .filter((a) => a.projectId === project.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    };
  }

  async createProject(studioId: string, input: CreateProjectInput): Promise<Project> {
    const state = this.read();
    const activeCount = state.projects.filter(
      (p) => p.studioId === studioId && p.status !== "archived"
    ).length;
    if (activeCount >= MAX_ACTIVE_PROJECTS_PER_STUDIO) {
      throw new Error(
        `Zero-cost plan limit reached: maximum ${MAX_ACTIVE_PROJECTS_PER_STUDIO} active portals per studio.`
      );
    }
    const duplicate = state.projects.find(
      (p) => p.studioId === studioId && p.slug.toLowerCase() === input.slug.toLowerCase()
    );
    if (duplicate) {
      throw new Error("A project with this URL slug already exists.");
    }
    const ownerStudio = state.studios?.[studioId] ?? state.studio;
    const now = new Date().toISOString();
    const project: Project = {
      id: `proj-${randomUUID().slice(0, 8)}`,
      studioId,
      slug: input.slug,
      title: input.title,
      summary: input.summary,
      clientName: input.clientName,
      clientCompany: input.clientCompany,
      clientEmail: input.clientEmail,
      status: "active",
      passcodeHash: input.passcodeHash,
      passcodeSalt: input.passcodeSalt,
      passcodeVersion: 1,
      passcodeHint: input.passcodeHint,
      targetLaunchDate: input.targetLaunchDate,
      createdAt: now,
      updatedAt: now,
    };
    state.projects.unshift(project);
    this.appendActivity(state, {
      projectId: project.id,
      type: "project_created",
      actorName: ownerStudio.studioName,
      actorRole: "freelancer",
      message: `Initialized client portal for ${project.clientCompany}.`,
    });
    this.commit(state);
    return project;
  }

  async updateProject(input: UpdateProjectInput): Promise<Project> {
    const state = this.read();
    const project = state.projects.find((p) => p.id === input.projectId);
    if (!project) throw new Error("Project not found.");
    project.title = input.title;
    project.summary = input.summary;
    project.clientName = input.clientName;
    project.clientCompany = input.clientCompany;
    project.clientEmail = input.clientEmail;
    project.status = input.status;
    project.targetLaunchDate = input.targetLaunchDate;
    project.updatedAt = new Date().toISOString();
    this.appendActivity(state, {
      projectId: project.id,
      type: "milestone_updated",
      actorName: state.studio.studioName,
      actorRole: "freelancer",
      message: `Updated workspace settings for "${project.title}" (${project.status}).`,
    });
    this.commit(state);
    return project;
  }

  async deleteProject(projectId: string): Promise<void> {
    const state = this.read();
    const exists = state.projects.some((p) => p.id === projectId);
    if (!exists) throw new Error("Project not found.");
    state.projects = state.projects.filter((p) => p.id !== projectId);
    state.milestones = state.milestones.filter((m) => m.projectId !== projectId);
    state.deliverables = state.deliverables.filter((d) => d.projectId !== projectId);
    state.invoices = state.invoices.filter((i) => i.projectId !== projectId);
    state.activities = state.activities.filter((a) => a.projectId !== projectId);
    this.commit(state);
  }

  async rotateProjectPasscode(
    projectId: string,
    passcodeHash: string,
    passcodeSalt: string,
    passcodeHint: string | null
  ): Promise<Project> {
    const state = this.read();
    const project = state.projects.find((p) => p.id === projectId);
    if (!project) throw new Error("Project not found.");
    project.passcodeHash = passcodeHash;
    project.passcodeSalt = passcodeSalt;
    project.passcodeVersion += 1;
    project.passcodeHint = passcodeHint;
    project.updatedAt = new Date().toISOString();
    this.appendActivity(state, {
      projectId: project.id,
      type: "passcode_rotated",
      actorName: state.studio.studioName,
      actorRole: "freelancer",
      message: "Rotated portal password and revoked prior guest sessions.",
    });
    this.commit(state);
    return project;
  }

  async createMilestone(input: CreateMilestoneInput): Promise<Milestone> {
    const state = this.read();
    const existing = state.milestones.filter((m) => m.projectId === input.projectId);
    const now = new Date().toISOString();
    const milestone: Milestone = {
      id: `ms-${randomUUID().slice(0, 8)}`,
      projectId: input.projectId,
      title: input.title,
      description: input.description,
      weightPct: input.weightPct,
      status: "planned",
      sortOrder: existing.length + 1,
      dueDate: input.dueDate,
      createdAt: now,
      updatedAt: now,
    };
    state.milestones.push(milestone);
    this.appendActivity(state, {
      projectId: input.projectId,
      type: "milestone_updated",
      actorName: state.studio.studioName,
      actorRole: "freelancer",
      message: `Added milestone "${milestone.title}" (${milestone.weightPct}% weight).`,
    });
    this.commit(state);
    return milestone;
  }

  async updateMilestone(input: UpdateMilestoneInput): Promise<Milestone> {
    const state = this.read();
    const milestone = state.milestones.find(
      (m) => m.id === input.milestoneId && m.projectId === input.projectId
    );
    if (!milestone) throw new Error("Milestone not found.");
    milestone.title = input.title;
    milestone.description = input.description;
    milestone.weightPct = input.weightPct;
    milestone.dueDate = input.dueDate;
    milestone.updatedAt = new Date().toISOString();
    this.appendActivity(state, {
      projectId: input.projectId,
      type: "milestone_updated",
      actorName: state.studio.studioName,
      actorRole: "freelancer",
      message: `Edited milestone "${milestone.title}" (${milestone.weightPct}% weight).`,
    });
    this.commit(state);
    return milestone;
  }

  async deleteMilestone(projectId: string, milestoneId: string): Promise<void> {
    const state = this.read();
    const milestone = state.milestones.find(
      (m) => m.id === milestoneId && m.projectId === projectId
    );
    if (!milestone) throw new Error("Milestone not found.");
    state.milestones = state.milestones.filter((m) => m.id !== milestoneId);
    for (const del of state.deliverables) {
      if (del.milestoneId === milestoneId) {
        del.milestoneId = null;
      }
    }
    this.appendActivity(state, {
      projectId,
      type: "milestone_updated",
      actorName: state.studio.studioName,
      actorRole: "freelancer",
      message: `Removed milestone "${milestone.title}".`,
    });
    this.commit(state);
  }

  async updateMilestoneStatus(
    projectId: string,
    milestoneId: string,
    status: MilestoneStatus
  ): Promise<Milestone> {
    const state = this.read();
    const milestone = state.milestones.find(
      (m) => m.id === milestoneId && m.projectId === projectId
    );
    if (!milestone) throw new Error("Milestone not found.");
    milestone.status = status;
    milestone.updatedAt = new Date().toISOString();
    this.appendActivity(state, {
      projectId,
      type: "milestone_updated",
      actorName: state.studio.studioName,
      actorRole: "freelancer",
      message: `Updated milestone "${milestone.title}" to ${status.replace("_", " ")}.`,
    });
    this.commit(state);
    return milestone;
  }

  async createDeliverable(input: CreateDeliverableInput): Promise<Deliverable> {
    const state = this.read();
    const now = new Date().toISOString();
    const deliverableId = `del-${randomUUID().slice(0, 8)}`;
    const versionId = `ver-${randomUUID().slice(0, 8)}`;
    const deliverable: Deliverable = {
      id: deliverableId,
      projectId: input.projectId,
      milestoneId: input.milestoneId,
      title: input.title,
      summary: input.summary,
      kind: input.kind,
      status: "in_review",
      currentVersion: 1,
      versions: [
        {
          id: versionId,
          deliverableId,
          versionNumber: 1,
          assetUrl: input.assetUrl,
          assetPublicId: input.assetPublicId,
          externalUrl: input.externalUrl,
          previewType: input.kind,
          releaseNotes: input.releaseNotes,
          fileSizeBytes: input.fileSizeBytes,
          createdAt: now,
        },
      ],
      approvals: [],
      comments: [],
      createdAt: now,
      updatedAt: now,
    };
    state.deliverables.unshift(deliverable);
    this.appendActivity(state, {
      projectId: input.projectId,
      type: "deliverable_published",
      actorName: state.studio.studioName,
      actorRole: "freelancer",
      message: `Published deliverable "${deliverable.title}" (v1) for client review.`,
    });
    this.commit(state);
    return deliverable;
  }

  async publishDeliverableVersion(input: PublishVersionInput): Promise<Deliverable> {
    const state = this.read();
    const deliverable = state.deliverables.find(
      (d) => d.id === input.deliverableId && d.projectId === input.projectId
    );
    if (!deliverable) throw new Error("Deliverable not found.");

    if (deliverable.status === "changes_requested" || deliverable.status === "draft") {
      assertDeliverableTransition(deliverable.status, "in_review");
    } else if (deliverable.status === "approved") {
      throw new Error("Approved deliverables are locked. Create a new deliverable instead.");
    }

    const nextVersion = deliverable.currentVersion + 1;
    const now = new Date().toISOString();
    deliverable.versions.push({
      id: `ver-${randomUUID().slice(0, 8)}`,
      deliverableId: deliverable.id,
      versionNumber: nextVersion,
      assetUrl: input.assetUrl,
      assetPublicId: input.assetPublicId,
      externalUrl: input.externalUrl,
      previewType: deliverable.kind,
      releaseNotes: input.releaseNotes,
      fileSizeBytes: input.fileSizeBytes,
      createdAt: now,
    });
    deliverable.currentVersion = nextVersion;
    deliverable.status = "in_review";
    deliverable.updatedAt = now;

    this.appendActivity(state, {
      projectId: input.projectId,
      type: "deliverable_version_added",
      actorName: state.studio.studioName,
      actorRole: "freelancer",
      message: `Uploaded v${nextVersion} of "${deliverable.title}".`,
    });
    this.commit(state);
    return deliverable;
  }

  async deleteDeliverable(projectId: string, deliverableId: string): Promise<void> {
    const state = this.read();
    const deliverable = state.deliverables.find(
      (d) => d.id === deliverableId && d.projectId === projectId
    );
    if (!deliverable) throw new Error("Deliverable not found.");
    if (deliverable.status === "approved") {
      throw new Error("Approved deliverables are permanently signed off and cannot be deleted.");
    }
    state.deliverables = state.deliverables.filter((d) => d.id !== deliverableId);
    this.appendActivity(state, {
      projectId,
      type: "deliverable_published",
      actorName: state.studio.studioName,
      actorRole: "freelancer",
      message: `Removed deliverable "${deliverable.title}".`,
    });
    this.commit(state);
  }

  async submitDeliverableDecision(input: SubmitDecisionInput): Promise<Deliverable> {
    const state = this.read();
    const deliverable = state.deliverables.find(
      (d) => d.id === input.deliverableId && d.projectId === input.projectId
    );
    if (!deliverable) throw new Error("Deliverable not found.");

    const version = deliverable.versions.find((v) => v.id === input.deliverableVersionId);
    if (!version) throw new Error("Deliverable version not found.");

    assertDeliverableTransition(deliverable.status, input.decision);

    const now = new Date().toISOString();
    deliverable.status = input.decision;
    deliverable.updatedAt = now;
    deliverable.approvals.unshift({
      id: `app-${randomUUID().slice(0, 8)}`,
      deliverableId: deliverable.id,
      deliverableVersionId: version.id,
      versionNumber: version.versionNumber,
      decision: input.decision,
      reviewerName: input.reviewerName,
      reviewerEmail: input.reviewerEmail,
      feedbackNote: input.feedbackNote,
      decidedAt: now,
    });

    this.appendActivity(state, {
      projectId: input.projectId,
      type:
        input.decision === "approved"
          ? "deliverable_approved"
          : "deliverable_changes_requested",
      actorName: input.reviewerName,
      actorRole: "client",
      message:
        input.decision === "approved"
          ? `Approved v${version.versionNumber} of "${deliverable.title}".`
          : `Requested revisions on v${version.versionNumber} of "${deliverable.title}".`,
    });

    this.commit(state);
    return deliverable;
  }

  async addDeliverableComment(input: AddCommentInput): Promise<DeliverableComment> {
    const state = this.read();
    const deliverable = state.deliverables.find(
      (d) => d.id === input.deliverableId && d.projectId === input.projectId
    );
    if (!deliverable) throw new Error("Deliverable not found.");

    const comment: DeliverableComment = {
      id: `cmt-${randomUUID().slice(0, 8)}`,
      deliverableId: deliverable.id,
      authorRole: input.authorRole,
      authorName: input.authorName,
      body: input.body,
      createdAt: new Date().toISOString(),
    };
    deliverable.comments.push(comment);
    deliverable.updatedAt = comment.createdAt;

    this.appendActivity(state, {
      projectId: input.projectId,
      type: "comment_posted",
      actorName: input.authorName,
      actorRole: input.authorRole,
      message: `Commented on "${deliverable.title}".`,
    });
    this.commit(state);
    return comment;
  }

  async listInvoicesForStudio(
    studioId: string
  ): Promise<Array<Invoice & { projectTitle: string; clientCompany: string }>> {
    const state = this.read();
    const projectMap = new Map(
      state.projects.filter((p) => p.studioId === studioId).map((p) => [p.id, p])
    );

    return state.invoices
      .filter((inv) => projectMap.has(inv.projectId))
      .map((inv) => {
        const project = projectMap.get(inv.projectId)!;
        return {
          ...inv,
          projectTitle: project.title,
          clientCompany: project.clientCompany,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getInvoiceWithContext(
    invoiceId: string
  ): Promise<{ invoice: Invoice; project: Project; studio: Studio } | null> {
    const state = this.read();
    const invoice = state.invoices.find((i) => i.id === invoiceId);
    if (!invoice) return null;
    const project = state.projects.find((p) => p.id === invoice.projectId);
    if (!project) return null;
    return {
      invoice,
      project,
      studio: this.resolveStudioForProject(state, project.id),
    };
  }

  async createInvoice(input: CreateInvoiceInput): Promise<Invoice> {
    const state = this.read();
    const ownerStudio = this.resolveStudioForProject(state, input.projectId);
    const totals = calculateInvoiceTotals(input.lineItems, input.taxBps);
    const now = new Date().toISOString();
    const seq = 101 + state.invoices.length;
    const prefix = ownerStudio.studioName
      .split(/\s+/)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("")
      .slice(0, 3) || "INV";

    const invoice: Invoice = {
      id: `inv-${randomUUID().slice(0, 8)}`,
      projectId: input.projectId,
      invoiceNumber: `${prefix}-${new Date().getUTCFullYear()}-${seq}`,
      title: input.title,
      status: input.status,
      currency: input.currency,
      subtotalCents: totals.subtotalCents,
      taxBps: totals.taxBps,
      taxCents: totals.taxCents,
      totalCents: totals.totalCents,
      lineItems: totals.lineItems,
      notes: input.notes,
      stripeInvoiceId: input.stripeInvoiceId ?? null,
      stripeHostedUrl: input.stripeHostedUrl ?? null,
      stripePdfUrl: input.stripePdfUrl ?? null,
      issueDate: now.slice(0, 10),
      dueDate: input.dueDate,
      paidAt: null,
      paymentMethodNote: null,
      createdAt: now,
      updatedAt: now,
    };

    state.invoices.unshift(invoice);
    this.appendActivity(state, {
      projectId: input.projectId,
      type: input.status === "sent" ? "invoice_sent" : "invoice_created",
      actorName: ownerStudio.studioName,
      actorRole: "freelancer",
      message: `${input.status === "sent" ? "Issued" : "Drafted"} invoice ${invoice.invoiceNumber}.`,
    });
    this.commit(state);
    return invoice;
  }

  async updateInvoiceStatus(
    invoiceId: string,
    status: InvoiceStatus,
    meta?: { paymentMethodNote?: string | null; paidAt?: string | null }
  ): Promise<Invoice> {
    const state = this.read();
    const invoice = state.invoices.find((i) => i.id === invoiceId);
    if (!invoice) throw new Error("Invoice not found.");

    const ownerStudio = this.resolveStudioForProject(state, invoice.projectId);
    assertInvoiceTransition(invoice.status, status);
    const now = new Date().toISOString();
    invoice.status = status;
    invoice.updatedAt = now;
    if (status === "paid") {
      invoice.paidAt = meta?.paidAt ?? now;
      invoice.paymentMethodNote = meta?.paymentMethodNote ?? "Recorded by studio";
    }

    this.appendActivity(state, {
      projectId: invoice.projectId,
      type:
        status === "paid"
          ? "invoice_paid"
          : status === "void"
            ? "invoice_voided"
            : "invoice_sent",
      actorName: ownerStudio.studioName,
      actorRole: "freelancer",
      message: `Marked invoice ${invoice.invoiceNumber} as ${status}.`,
    });
    this.commit(state);
    return invoice;
  }

  async deleteInvoice(invoiceId: string): Promise<void> {
    const state = this.read();
    const invoice = state.invoices.find((i) => i.id === invoiceId);
    if (!invoice) throw new Error("Invoice not found.");
    if (invoice.status === "paid") {
      throw new Error("Settled invoices cannot be deleted. Keep them for accounting history.");
    }
    const ownerStudio = this.resolveStudioForProject(state, invoice.projectId);
    state.invoices = state.invoices.filter((i) => i.id !== invoiceId);
    this.appendActivity(state, {
      projectId: invoice.projectId,
      type: "invoice_voided",
      actorName: ownerStudio.studioName,
      actorRole: "freelancer",
      message: `Deleted draft/unpaid invoice ${invoice.invoiceNumber}.`,
    });
    this.commit(state);
  }

  async markInvoicePaidByStripeId(stripeInvoiceId: string): Promise<Invoice | null> {
    const state = this.read();
    const invoice = state.invoices.find((i) => i.stripeInvoiceId === stripeInvoiceId);
    if (!invoice || invoice.status === "paid") return invoice ?? null;

    const now = new Date().toISOString();
    invoice.status = "paid";
    invoice.paidAt = now;
    invoice.paymentMethodNote = "Paid via Stripe Invoicing";
    invoice.updatedAt = now;

    this.appendActivity(state, {
      projectId: invoice.projectId,
      type: "invoice_paid",
      actorName: "Stripe",
      actorRole: "system",
      message: `Invoice ${invoice.invoiceNumber} settled via Stripe.`,
    });
    this.commit(state);
    return invoice;
  }

  async listRecentStudioActivities(
    studioId: string,
    limit = 12
  ): Promise<ActivityEvent[]> {
    const state = this.read();
    const projectIds = new Set(
      state.projects.filter((p) => p.studioId === studioId).map((p) => p.id)
    );
    return state.activities
      .filter((a) => projectIds.has(a.projectId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }
}
