import { redirect } from "next/navigation";
import {
  ArrowUpRight,
  Clock,
  FolderKanban,
  Layers,
  Receipt,
} from "lucide-react";
import { ProjectsCatalog } from "@/components/dashboard/ProjectsCatalog";
import { getPortalRepository } from "@/infrastructure/repositories";
import { getAuthenticatedFreelancer } from "@/services/auth";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const freelancer = await getAuthenticatedFreelancer();
  if (!freelancer) {
    redirect("/login");
  }
  const repo = getPortalRepository();
  const studio = await repo.getStudioForOwner(freelancer.id);
  const projects = await repo.listProjects(studio.id);
  const bundles = (
    await Promise.all(projects.map((p) => repo.getProjectBundleById(p.id)))
  ).filter((b): b is NonNullable<typeof b> => Boolean(b));

  const totalDeliverables = bundles.reduce(
    (sum, b) => sum + b.deliverables.length,
    0
  );
  const awaitingReviewCount = bundles.reduce(
    (sum, b) =>
      sum + b.deliverables.filter((d) => d.status === "in_review").length,
    0
  );
  const totalInvoices = bundles.reduce((sum, b) => sum + b.invoices.length, 0);

  return (
    <div className="w-full space-y-8">
      {/* 1. TOP HEADER & BREADCRUMB */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] font-semibold text-neutral-400">
            <span>Workspaces</span>
            <span>&bull;</span>
            <span className="text-neutral-900 dark:text-white">Client Portals</span>
          </div>
          <h1 className="mt-1 font-ui text-3xl font-bold tracking-tight sm:text-4xl text-neutral-900 dark:text-white">
            Client Workspaces
          </h1>
          <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400 max-w-xl">
            Each project has a dedicated, password-protected hub under{" "}
            <span className="font-mono text-xs font-semibold text-neutral-800 dark:text-neutral-200">
              {studio.customDomain ? studio.customDomain : `/p/${studio.slug}/[project]`}
            </span>{" "}
            where clients inspect Figma designs, Loom videos, staging links, and sign off.
          </p>
        </div>
      </section>

      {/* 2. FOUR PASTEL KPI STATS CARDS */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#DDF0F8] p-5 text-[#133E53] shadow-xs dark:bg-[#162738] dark:text-[#BAE6FD]">
          <div className="flex items-center justify-between">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-200/60 text-[#133E53] dark:bg-sky-900/50 dark:text-sky-300">
              <FolderKanban className="h-4 w-4" />
            </div>
            <span className="inline-flex items-center gap-0.5 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200">
              <ArrowUpRight className="h-3 w-3 text-emerald-600" />
              Portals
            </span>
          </div>
          <div className="mt-4 text-3xl font-bold tracking-tight">{projects.length}</div>
          <div className="mt-1 text-xs font-medium text-neutral-600 dark:text-neutral-300">
            Total Client Portals
          </div>
        </div>

        <div className="rounded-2xl bg-[#E6F7D8] p-5 text-[#1F4E24] shadow-xs dark:bg-[#1A3320] dark:text-[#BBF7D0]">
          <div className="flex items-center justify-between">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-lime-200/60 text-[#1F4E24] dark:bg-lime-900/50 dark:text-lime-300">
              <Layers className="h-4 w-4" />
            </div>
            <span className="inline-flex items-center gap-0.5 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200">
              <ArrowUpRight className="h-3 w-3 text-emerald-600" />
              Assets
            </span>
          </div>
          <div className="mt-4 text-3xl font-bold tracking-tight">{totalDeliverables}</div>
          <div className="mt-1 text-xs font-medium text-neutral-600 dark:text-neutral-300">
            Published Deliverables
          </div>
        </div>

        <div className="rounded-2xl bg-[#FED7AA] p-5 text-[#7C2D12] shadow-xs dark:bg-[#3D2516] dark:text-[#FED7AA]">
          <div className="flex items-center justify-between">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-300/60 text-[#7C2D12] dark:bg-amber-900/50 dark:text-amber-300">
              <Clock className="h-4 w-4" />
            </div>
            <span className="inline-flex items-center gap-0.5 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-neutral-900 dark:bg-neutral-800 dark:text-neutral-200">
              Pending
            </span>
          </div>
          <div className="mt-4 text-3xl font-bold tracking-tight">{awaitingReviewCount}</div>
          <div className="mt-1 text-xs font-medium text-neutral-600 dark:text-neutral-300">
            Awaiting Client Sign-Off
          </div>
        </div>

        <div className="rounded-2xl bg-[#F1EEFE] p-5 text-[#4C1D95] shadow-xs dark:bg-[#251D3A] dark:text-[#DDD6FE]">
          <div className="flex items-center justify-between">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-200/70 text-[#4C1D95] dark:bg-purple-900/60 dark:text-purple-300">
              <Receipt className="h-4 w-4" />
            </div>
            <span className="inline-flex items-center gap-0.5 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-neutral-900 dark:bg-neutral-800 dark:text-neutral-200 shadow-xs">
              Billing
            </span>
          </div>
          <div className="mt-4 text-3xl font-bold tracking-tight">{totalInvoices}</div>
          <div className="mt-1 text-xs font-medium text-neutral-600 dark:text-neutral-300">
            Linked Invoices
          </div>
        </div>
      </section>

      {/* 3. INTERACTIVE FILTERABLE PORTAL CARDS GRID & FORM */}
      <ProjectsCatalog
        bundles={bundles}
        studioSlug={studio.slug}
        studioCustomDomain={studio.customDomain}
      />
    </div>
  );
}
