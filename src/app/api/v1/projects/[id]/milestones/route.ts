import type { NextRequest } from "next/server";
import {
  createMilestoneSchema,
  updateMilestoneSchema,
  updateMilestoneStatusSchema,
} from "@/domain/schemas";
import {
  apiError,
  apiOk,
  requireApiFreelancer,
} from "@/infrastructure/http/api-response";
import { OwnershipError, requireOwnedProject } from "@/services/ownership";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { freelancer, unauthorizedResponse } = await requireApiFreelancer();
  if (unauthorizedResponse || !freelancer) return unauthorizedResponse!;

  try {
    const { id: projectId } = await context.params;
    const body = await request.json();
    const parsed = createMilestoneSchema.safeParse({ ...body, projectId });
    if (!parsed.success) {
      return apiError(
        parsed.error.issues[0]?.message ?? "Invalid milestone payload.",
        400,
        parsed.error.issues
      );
    }

    const { repo } = await requireOwnedProject(projectId, freelancer);
    const milestone = await repo.createMilestone({
      projectId,
      title: parsed.data.title,
      description: parsed.data.description,
      weightPct: parsed.data.weightPct,
      dueDate: parsed.data.dueDate || null,
    });
    return apiOk(milestone, 201);
  } catch (error) {
    if (error instanceof OwnershipError) {
      return apiError(error.message, error.status);
    }
    return apiError(
      error instanceof Error ? error.message : "Could not create milestone.",
      400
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
    const { id: projectId } = await context.params;
    const body = await request.json();
    const { repo } = await requireOwnedProject(projectId, freelancer);

    if (typeof body?.title === "string") {
      const parsed = updateMilestoneSchema.safeParse({ ...body, projectId });
      if (!parsed.success) {
        return apiError(
          parsed.error.issues[0]?.message ?? "Invalid milestone update.",
          400,
          parsed.error.issues
        );
      }
      const updated = await repo.updateMilestone({
        projectId,
        milestoneId: parsed.data.milestoneId,
        title: parsed.data.title,
        description: parsed.data.description,
        weightPct: parsed.data.weightPct,
        dueDate: parsed.data.dueDate || null,
      });
      return apiOk(updated);
    }

    const parsed = updateMilestoneStatusSchema.safeParse({ ...body, projectId });
    if (!parsed.success) {
      return apiError(
        parsed.error.issues[0]?.message ?? "Invalid milestone update.",
        400,
        parsed.error.issues
      );
    }

    const updated = await repo.updateMilestoneStatus(
      projectId,
      parsed.data.milestoneId,
      parsed.data.status
    );
    return apiOk(updated);
  } catch (error) {
    if (error instanceof OwnershipError) {
      return apiError(error.message, error.status);
    }
    return apiError(
      error instanceof Error ? error.message : "Could not update milestone.",
      400
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { freelancer, unauthorizedResponse } = await requireApiFreelancer();
  if (unauthorizedResponse || !freelancer) return unauthorizedResponse!;

  try {
    const { id: projectId } = await context.params;
    const milestoneId =
      request.nextUrl.searchParams.get("milestoneId") ||
      (await request.json().catch(() => ({})))?.milestoneId;

    if (!milestoneId || typeof milestoneId !== "string") {
      return apiError("milestoneId is required.", 400);
    }

    const { repo } = await requireOwnedProject(projectId, freelancer);
    await repo.deleteMilestone(projectId, milestoneId);
    return apiOk({ deleted: true, milestoneId });
  } catch (error) {
    if (error instanceof OwnershipError) {
      return apiError(error.message, error.status);
    }
    return apiError(
      error instanceof Error ? error.message : "Could not delete milestone.",
      400
    );
  }
}
