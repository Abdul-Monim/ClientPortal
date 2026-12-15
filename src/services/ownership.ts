import type { ProjectBundle, Studio } from "@/domain/types";
import { getPortalRepository } from "@/infrastructure/repositories";
import type { AuthenticatedFreelancer } from "@/services/auth";

export class OwnershipError extends Error {
  readonly status: 403 | 404;

  constructor(message: string, status: 403 | 404) {
    super(message);
    this.name = "OwnershipError";
    this.status = status;
  }
}

export function isStudioOwnedByFreelancer(
  studio: Studio,
  freelancer: AuthenticatedFreelancer
): boolean {
  return studio.ownerUserId === freelancer.id;
}

export async function requireOwnedProject(
  projectId: string,
  freelancer: AuthenticatedFreelancer
) {
  const repo = getPortalRepository();
  const bundle = await repo.getProjectBundleById(projectId);
  if (!bundle) {
    throw new OwnershipError("Project not found.", 404);
  }
  if (!isStudioOwnedByFreelancer(bundle.studio, freelancer)) {
    throw new OwnershipError(
      "You do not have permission to access this project.",
      403
    );
  }
  return { repo, bundle };
}

export async function requireOwnedInvoice(
  invoiceId: string,
  freelancer: AuthenticatedFreelancer
) {
  const repo = getPortalRepository();
  const data = await repo.getInvoiceWithContext(invoiceId);
  if (!data) {
    throw new OwnershipError("Invoice not found.", 404);
  }
  if (!isStudioOwnedByFreelancer(data.studio, freelancer)) {
    throw new OwnershipError(
      "You do not have permission to access this invoice.",
      403
    );
  }
  return { repo, ...data };
}

export function verifyBundleOwner(
  bundle: ProjectBundle,
  freelancer: AuthenticatedFreelancer | null
): boolean {
  if (!freelancer) return false;
  return isStudioOwnedByFreelancer(bundle.studio, freelancer);
}
