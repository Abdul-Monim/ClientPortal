import type { NextRequest } from "next/server";
import { updateProjectSchema } from "@/domain/schemas";
import {
  apiError,
  apiOk,
  requireApiFreelancer,
  sanitizeProject,
  sanitizeProjectBundle,
} from "@/infrastructure/http/api-response";
import { getPortalRepository } from "@/infrastructure/repositories";

export const dynamic = "force-dynamic";

async function loadOwnedBundle(projectId: string, freelancerId: string, mode: "cloud" | "sandbox") {
  const repo = getPortalRepository();
  const bundle = await repo.getProjectBundleById(projectId);
  if (!bundle) {
    return { repo, bundle: null, forbidden: false };
  }
  const isOwner =
    bundle.studio.ownerUserId === freelancerId ||
    (mode === "sandbox" && bundle.studio.ownerUserId === "sandbox-owner-01");
  return { repo, bundle, forbidden: !isOwner };
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { freelancer, unauthorizedResponse } = await requireApiFreelancer();
  if (unauthorizedResponse || !freelancer) return unauthorizedResponse!;

  try {
    const { id } = await context.params;
    const { bundle, forbidden } = await loadOwnedBundle(id, freelancer.id, freelancer.mode);
    if (!bundle) {
      return apiError("Project not found.", 404);
    }
    if (forbidden) {
      return apiError("You do not have permission to access this project.", 403);
    }
    return apiOk(sanitizeProjectBundle(bundle));
  } catch (error) {
    return apiError(
      error instanceof Error ? error.message : "Could not load project details.",
      500
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { freelancer, unauthorizedResponse } = await requireApiFreelancer();
  if (unauthorizedResponse || !freelancer) return unauthorizedResponse!;

  try {
    const { id } = await context.params;
    const { repo, bundle, forbidden } = await loadOwnedBundle(id, freelancer.id, freelancer.mode);
    if (!bundle) return apiError("Project not found.", 404);
    if (forbidden) return apiError("Forbidden.", 403);

    const body = await request.json();
    const parsed = updateProjectSchema.safeParse({ ...body, projectId: id });
    if (!parsed.success) {
      return apiError(
        parsed.error.issues[0]?.message ?? "Invalid project update payload.",
        400,
        parsed.error.issues
      );
    }

    const updated = await repo.updateProject({
      projectId: id,
      title: parsed.data.title,
      summary: parsed.data.summary,
      clientName: parsed.data.clientName,
      clientCompany: parsed.data.clientCompany,
      clientEmail: parsed.data.clientEmail,
      status: parsed.data.status,
      targetLaunchDate: parsed.data.targetLaunchDate || null,
    });
    return apiOk(sanitizeProject(updated));
  } catch (error) {
    return apiError(
      error instanceof Error ? error.message : "Could not update project.",
      400
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { freelancer, unauthorizedResponse } = await requireApiFreelancer();
  if (unauthorizedResponse || !freelancer) return unauthorizedResponse!;

  try {
    const { id } = await context.params;
    const { repo, bundle, forbidden } = await loadOwnedBundle(id, freelancer.id, freelancer.mode);
    if (!bundle) return apiError("Project not found.", 404);
    if (forbidden) return apiError("Forbidden.", 403);

    await repo.deleteProject(id);
    return apiOk({ deleted: true, projectId: id });
  } catch (error) {
    return apiError(
      error instanceof Error ? error.message : "Could not delete project.",
      400
    );
  }
}
