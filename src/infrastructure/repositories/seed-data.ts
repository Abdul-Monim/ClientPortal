import type {
  ActivityEvent,
  Deliverable,
  Invoice,
  Milestone,
  Project,
  Studio,
} from "@/domain/types";
import {
  DEV_CLIENT_PORTAL,
  DEV_FREELANCER_ACCOUNT,
} from "@/infrastructure/config/dev-accounts";
import { hashPasscode } from "@/infrastructure/security/passcode";

export interface LocalSandboxAccount {
  userId: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  studioId: string;
}

export interface SandboxDatabaseState {
  schemaVersion: number;
  studio: Studio;
  studios: Record<string, Studio>;
  localAccounts: Record<string, LocalSandboxAccount>;
  projects: Project[];
  milestones: Milestone[];
  deliverables: Deliverable[];
  invoices: Invoice[];
  activities: ActivityEvent[];
}

export function createInitialSandboxState(): SandboxDatabaseState {
  const now = "2026-12-10T10:00:00.000Z";
  const devClientPass = hashPasscode(DEV_CLIENT_PORTAL.passcode);

  const devStudio: Studio = {
    id: DEV_FREELANCER_ACCOUNT.studioId,
    ownerUserId: DEV_FREELANCER_ACCOUNT.id,
    slug: DEV_FREELANCER_ACCOUNT.studioSlug,
    customDomain: null,
    studioName: DEV_FREELANCER_ACCOUNT.studioName,
    tagline: "Dedicated Dev Testing Workspace for ClientPortal",
    logoUrl: null,
    accentHex: "#2F5D50",
    welcomeMessage:
      "Welcome to the Dev Client Testing Portal. Review milestones, inspect deliverables, post feedback, and test invoice settlement cleanly.",
    contactEmail: DEV_FREELANCER_ACCOUNT.email,
    billingAddress: "Dev Environment Workspace",
    createdAt: "2026-12-01T09:00:00.000Z",
    updatedAt: now,
  };

  const projects: Project[] = [
    {
      id: DEV_CLIENT_PORTAL.projectId,
      studioId: devStudio.id,
      slug: DEV_CLIENT_PORTAL.projectSlug,
      title: "SaaS Web Platform & Client Handoff",
      summary:
        "Dedicated dev testing client portal verifying weighted milestone progression, deliverable approvals, and cents-based invoicing.",
      clientName: "Client Test Reviewer",
      clientCompany: "Test Client Workspace",
      clientEmail: "client-dev@clientportal.local",
      status: "active",
      passcodeHash: devClientPass.hash,
      passcodeSalt: devClientPass.salt,
      passcodeVersion: 1,
      passcodeHint: `Dev Client Passcode: ${DEV_CLIENT_PORTAL.passcode}`,
      targetLaunchDate: "2026-12-28",
      createdAt: "2026-12-01T09:30:00.000Z",
      updatedAt: now,
    },
  ];

  const milestones: Milestone[] = [
    {
      id: "ms-dev-1",
      projectId: DEV_CLIENT_PORTAL.projectId,
      title: "Architecture & Wireframes",
      description: "Core system blueprint, ER schema, and interactive layouts.",
      weightPct: 40,
      status: "approved",
      sortOrder: 1,
      dueDate: "2026-12-05",
      createdAt: "2026-12-01T10:00:00.000Z",
      updatedAt: "2026-12-05T14:00:00.000Z",
    },
    {
      id: "ms-dev-2",
      projectId: DEV_CLIENT_PORTAL.projectId,
      title: "Core Build & Client Review",
      description: "Frontend views, API wiring, and deliverable inspection.",
      weightPct: 35,
      status: "in_review",
      sortOrder: 2,
      dueDate: "2026-12-18",
      createdAt: "2026-12-05T15:00:00.000Z",
      updatedAt: now,
    },
    {
      id: "ms-dev-3",
      projectId: DEV_CLIENT_PORTAL.projectId,
      title: "QA Verification & Production Launch",
      description: "Automated suite verification and Vercel release handoff.",
      weightPct: 25,
      status: "planned",
      sortOrder: 3,
      dueDate: "2026-12-28",
      createdAt: "2026-12-05T15:05:00.000Z",
      updatedAt: now,
    },
  ];

  const deliverables: Deliverable[] = [
    {
      id: "del-dev-spec",
      projectId: DEV_CLIENT_PORTAL.projectId,
      milestoneId: "ms-dev-1",
      title: "Interactive UI Specification",
      summary: "Verified component tokens and responsive layout specification.",
      kind: "figma",
      status: "approved",
      currentVersion: 1,
      versions: [
        {
          id: "ver-dev-spec-1",
          deliverableId: "del-dev-spec",
          versionNumber: 1,
          assetUrl: null,
          assetPublicId: null,
          externalUrl: "https://www.figma.com/community",
          previewType: "figma",
          releaseNotes: "Initial approved specification package.",
          fileSizeBytes: null,
          createdAt: "2026-12-04T11:00:00.000Z",
        },
      ],
      approvals: [
        {
          id: "app-dev-1",
          deliverableId: "del-dev-spec",
          deliverableVersionId: "ver-dev-spec-1",
          versionNumber: 1,
          decision: "approved",
          reviewerName: "Client Test Reviewer",
          reviewerEmail: "client-dev@clientportal.local",
          feedbackNote: "Approved baseline architecture and layout system.",
          decidedAt: "2026-12-05T13:30:00.000Z",
        },
      ],
      comments: [],
      createdAt: "2026-12-04T11:00:00.000Z",
      updatedAt: "2026-12-05T13:30:00.000Z",
    },
    {
      id: "del-dev-staging",
      projectId: DEV_CLIENT_PORTAL.projectId,
      milestoneId: "ms-dev-2",
      title: "Staging Release Candidate",
      summary: "Live Next.js staging deployment ready for client verification.",
      kind: "staging_url",
      status: "in_review",
      currentVersion: 1,
      versions: [
        {
          id: "ver-dev-staging-1",
          deliverableId: "del-dev-staging",
          versionNumber: 1,
          assetUrl: null,
          assetPublicId: null,
          externalUrl: "https://client-portal-three-bay.vercel.app/",
          previewType: "staging_url",
          releaseNotes: "Ready for stakeholder sign-off.",
          fileSizeBytes: null,
          createdAt: "2026-12-09T16:00:00.000Z",
        },
      ],
      approvals: [],
      comments: [],
      createdAt: "2026-12-09T16:00:00.000Z",
      updatedAt: now,
    },
  ];

  const invoices: Invoice[] = [
    {
      id: "inv-dev-01",
      projectId: DEV_CLIENT_PORTAL.projectId,
      invoiceNumber: "DEV-2026-101",
      title: "Milestone 1: Architecture Deposit",
      status: "paid",
      currency: "USD",
      subtotalCents: 120000,
      taxBps: 0,
      taxCents: 0,
      totalCents: 120000,
      lineItems: [
        {
          id: "li-dev-1",
          description: "System Architecture & Interactive Wireframes (40%)",
          quantity: 1,
          unitAmountCents: 120000,
          amountCents: 120000,
        },
      ],
      notes: "Milestone 1 settled.",
      stripeInvoiceId: null,
      stripeHostedUrl: null,
      stripePdfUrl: null,
      issueDate: "2026-12-01",
      dueDate: "2026-12-08",
      paidAt: "2026-12-06T12:00:00.000Z",
      paymentMethodNote: "Bank transfer settled",
      createdAt: "2026-12-01T12:00:00.000Z",
      updatedAt: "2026-12-06T12:00:00.000Z",
    },
    {
      id: "inv-dev-02",
      projectId: DEV_CLIENT_PORTAL.projectId,
      invoiceNumber: "DEV-2026-102",
      title: "Milestone 2: Build & Review Tranche",
      status: "sent",
      currency: "USD",
      subtotalCents: 105000,
      taxBps: 0,
      taxCents: 0,
      totalCents: 105000,
      lineItems: [
        {
          id: "li-dev-2",
          description: "Core Application Build & Staging Release (35%)",
          quantity: 1,
          unitAmountCents: 105000,
          amountCents: 105000,
        },
      ],
      notes: "Due upon staging deliverable approval.",
      stripeInvoiceId: null,
      stripeHostedUrl: null,
      stripePdfUrl: null,
      issueDate: "2026-12-09",
      dueDate: "2026-12-23",
      paidAt: null,
      paymentMethodNote: null,
      createdAt: "2026-12-09T17:00:00.000Z",
      updatedAt: now,
    },
  ];

  const activities: ActivityEvent[] = [
    {
      id: "act-dev-1",
      projectId: DEV_CLIENT_PORTAL.projectId,
      type: "deliverable_published",
      actorName: devStudio.studioName,
      actorRole: "freelancer",
      message: 'Published "Staging Release Candidate" (v1) for client review.',
      createdAt: "2026-12-09T16:05:00.000Z",
    },
    {
      id: "act-dev-2",
      projectId: DEV_CLIENT_PORTAL.projectId,
      type: "invoice_paid",
      actorName: "Test Client Workspace",
      actorRole: "client",
      message: "Settled Milestone 1 invoice DEV-2026-101.",
      createdAt: "2026-12-06T12:05:00.000Z",
    },
  ];

  return {
    schemaVersion: 2,
    studio: devStudio,
    studios: {
      [devStudio.id]: devStudio,
    },
    localAccounts: {},
    projects,
    milestones,
    deliverables,
    invoices,
    activities,
  };
}
