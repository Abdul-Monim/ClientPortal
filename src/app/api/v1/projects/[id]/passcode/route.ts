import type { NextRequest } from "next/server";
import { rotatePasscodeSchema } from "@/domain/schemas";
import {
  apiError,
  apiOk,
  requireApiFreelancer,
  sanitizeProject,
} from "@/infrastructure/http/api-response";
import { hashPasscode } from "@/infrastructure/security/passcode";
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
    const parsed = rotatePasscodeSchema.safeParse({ ...body, projectId });
    if (!parsed.success) {
      return apiError(
        parsed.error.issues[0]?.message ?? "Invalid passcode payload.",
        400,
        parsed.error.issues
      );
    }

    const { repo } = await requireOwnedProject(projectId, freelancer);
    const { hash, salt } = hashPasscode(parsed.data.newPasscode);
    const updated = await repo.rotateProjectPasscode(
      projectId,
      hash,
      salt,
      parsed.data.passcodeHint || null
    );
    return apiOk(sanitizeProject(updated));
  } catch (error) {
    if (error instanceof OwnershipError) {
      return apiError(error.message, error.status);
    }
    return apiError(
      error instanceof Error ? error.message : "Could not rotate portal passcode.",
      400
    );
  }
}
