import { notFound } from "next/navigation";
import { buildBrandThemeTokens } from "@/domain/theme";
import { ClientPortalHub } from "@/components/portal/ClientPortalHub";
import { PasscodeGate } from "@/components/portal/PasscodeGate";
import { DEV_CLIENT_PORTAL } from "@/infrastructure/config/dev-accounts";
import { isDevTestModeEnabled } from "@/infrastructure/config/env";
import { getPortalRepository } from "@/infrastructure/repositories";
import { verifyPasscode } from "@/infrastructure/security/passcode";
import { getVerifiedClientPortalSession, getAuthenticatedFreelancer } from "@/services/auth";
import { verifyBundleOwner } from "@/services/ownership";

export const dynamic = "force-dynamic";

export default async function ClientPortalPage({
  params,
  searchParams,
}: {
  params: Promise<{ studio: string; project: string }>;
  searchParams?: Promise<{ passcode?: string; unlock?: string; demo?: string }>;
}) {
  const { studio: studioSlug, project: projectSlug } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const repo = getPortalRepository();
  const bundle = await repo.getProjectBundleBySlugs(studioSlug, projectSlug);

  if (!bundle) {
    notFound();
  }

  const tokens = buildBrandThemeTokens(bundle.studio.accentHex);
  const [session, freelancer] = await Promise.all([
    getVerifiedClientPortalSession(bundle.project.id, bundle.project.passcodeVersion),
    getAuthenticatedFreelancer(),
  ]);

  const isDemoPortal = Boolean(
    isDevTestModeEnabled() &&
      bundle.studio.slug === DEV_CLIENT_PORTAL.studioSlug &&
      bundle.project.slug === DEV_CLIENT_PORTAL.projectSlug
  );

  const demoPasscode = isDemoPortal ? DEV_CLIENT_PORTAL.passcode : undefined;

  const isOwnerViewing = verifyBundleOwner(bundle, freelancer);

  const hasValidQueryPasscode = Boolean(
    resolvedSearchParams.passcode &&
      verifyPasscode(
        resolvedSearchParams.passcode,
        bundle.project.passcodeHash,
        bundle.project.passcodeSalt
      )
  );

  const isQueryUnlocked = Boolean(
    hasValidQueryPasscode ||
      (isDemoPortal &&
        (resolvedSearchParams.unlock === "1" || resolvedSearchParams.demo === "1"))
  );

  const brandStyle = {
    "--brand-accent": tokens.accentHex,
    "--brand-accent-fg": tokens.accentForegroundHex,
    "--brand-accent-soft": tokens.accentSoftRgba,
    "--brand-accent-border": tokens.accentBorderRgba,
  } as React.CSSProperties;

  if (!session && !isOwnerViewing && !isQueryUnlocked) {
    return (
      <div style={brandStyle}>
        <PasscodeGate
          studioName={bundle.studio.studioName}
          studioSlug={bundle.studio.slug}
          studioLogoUrl={bundle.studio.logoUrl}
          welcomeMessage={bundle.studio.welcomeMessage}
          contactEmail={bundle.studio.contactEmail}
          projectSlug={bundle.project.slug}
          projectTitle={bundle.project.title}
          clientCompany={bundle.project.clientCompany}
          passcodeHint={bundle.project.passcodeHint}
          demoPasscode={demoPasscode}
          isDemoPortal={isDemoPortal}
        />
      </div>
    );
  }

  return (
    <div style={brandStyle}>
      <ClientPortalHub bundle={bundle} isOwnerPreview={isOwnerViewing} />
    </div>
  );
}
