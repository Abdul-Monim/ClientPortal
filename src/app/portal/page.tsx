import { redirect } from "next/navigation";
import { DEV_CLIENT_PORTAL } from "@/infrastructure/config/dev-accounts";
import { isDevTestModeEnabled } from "@/infrastructure/config/env";
import { getPortalRepository } from "@/infrastructure/repositories";
import { getAuthenticatedFreelancer } from "@/services/auth";

export const dynamic = "force-dynamic";

export default async function PortalIndexPage() {
  const freelancer = await getAuthenticatedFreelancer();
  if (freelancer) {
    const repo = getPortalRepository();
    const studio = await repo.getStudioForOwner(freelancer.id);
    const projects = await repo.listProjects(studio.id);
    if (projects.length > 0 && projects[0]) {
      redirect(`/p/${studio.slug}/${projects[0].slug}`);
    }
    redirect("/dashboard");
  }

  if (isDevTestModeEnabled()) {
    redirect(
      `/p/${DEV_CLIENT_PORTAL.studioSlug}/${DEV_CLIENT_PORTAL.projectSlug}`
    );
  }

  redirect("/login");
}
