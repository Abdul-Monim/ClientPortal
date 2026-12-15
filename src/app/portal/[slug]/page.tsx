import { notFound, redirect } from "next/navigation";
import { DEV_FREELANCER_ACCOUNT } from "@/infrastructure/config/dev-accounts";
import { isDevTestModeEnabled } from "@/infrastructure/config/env";
import { getPortalRepository } from "@/infrastructure/repositories";
import { getAuthenticatedFreelancer } from "@/services/auth";

export const dynamic = "force-dynamic";

export default async function LegacyPortalSlugRedirect({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const freelancer = await getAuthenticatedFreelancer();
  const repo = getPortalRepository();

  if (freelancer) {
    const studio = await repo.getStudioForOwner(freelancer.id);
    const matched = await repo.getProjectBundleBySlugs(studio.slug, slug);
    if (matched) {
      redirect(`/p/${studio.slug}/${matched.project.slug}`);
    }
  }

  if (isDevTestModeEnabled()) {
    const devBundle = await repo.getProjectBundleBySlugs(
      DEV_FREELANCER_ACCOUNT.studioSlug,
      slug
    );
    if (devBundle) {
      redirect(`/p/${devBundle.studio.slug}/${devBundle.project.slug}`);
    }
  }

  notFound();
}
