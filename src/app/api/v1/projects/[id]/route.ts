import type { NextRequest } from "next/server";
import { updateProjectSchema } from "@/domain/schemas";
import {
  apiError,
  apiOk,
  requireApiFreelancer,
  sanitizeProject,
  sanitizeProjectBundle,
} from "@/infrastructure/http/api-response";
import { OwnershipError, requireOwnedProject } from "@/services/ownership";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { freelancer, unauthorizedResponse } = await requireApiFreelancer();
  if (unauthorizedResponse || !freelancer) return unauthorizedResponse!;

  try {
    const { id } = await context.params;
    const { bundle } = await requireOwnedProject(id, freelancer);
    return apiOk(sanitizeProjectBundle(bundle));
  } catch (error) {
    if (error instanceof OwnershipError) {
      return apiError(error.message, error.status);
    }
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
    const { repo } = await requireOwnedProject(id, freelancer);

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
    if (error instanceof OwnershipError) {
      return apiError(error.message, error.status);
    }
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
    const { repo } = await requireOwnedProject(id, freelancer);

    await repo.deleteProject(id);
    return apiOk({ deleted: true, projectId: id });
  } catch (error) {
    if (error instanceof OwnershipError) {
      return apiError(error.message, error.status);
    }
    return apiError(
      error instanceof Error ? error.message : "Could not delete project.",
      400
    );
  }
}
