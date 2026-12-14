"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  ExternalLink,
  FolderKanban,
  Search,
  X,
} from "lucide-react";
import { calculateProjectProgressPct } from "@/domain/milestones";
import type { ProjectBundle } from "@/domain/types";
import { StatusPill } from "@/components/ui/StatusPill";
import { CreateProjectForm } from "@/components/dashboard/CreateProjectForm";

interface ProjectsCatalogProps {
  bundles: ProjectBundle[];
  studioSlug: string;
  studioCustomDomain: string | null;
}

type ProjectFilter = "all" | "active" | "in_review" | "completed" | "archived";

export function ProjectsCatalog({
  bundles,
  studioSlug,
  studioCustomDomain,
}: ProjectsCatalogProps) {
  const [filter, setFilter] = useState<ProjectFilter>("all");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    const active = bundles.filter((b) => b.project.status === "active").length;
    const inReview = bundles.filter((b) =>
      b.deliverables.some((d) => d.status === "in_review")
    ).length;
    const completed = bundles.filter((b) => b.project.status === "completed").length;
    const archived = bundles.filter((b) => b.project.status === "archived").length;
    return {
      all: bundles.length,
      active,
      inReview,
      completed,
      archived,
    };
  }, [bundles]);

  const filteredBundles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bundles.filter((b) => {
      if (filter === "active" && b.project.status !== "active") return false;
      if (filter === "completed" && b.project.status !== "completed") return false;
      if (filter === "archived" && b.project.status !== "archived") return false;
      if (
        filter === "in_review" &&
        !b.deliverables.some((d) => d.status === "in_review")
      ) {
        return false;
      }

      if (!q) return true;
      return (
        b.project.title.toLowerCase().includes(q) ||
        b.project.clientCompany.toLowerCase().includes(q) ||
        b.project.clientName.toLowerCase().includes(q) ||
        b.project.slug.toLowerCase().includes(q)
      );
    });
  }, [bundles, filter, query]);

  const filterTabs: Array<{ id: ProjectFilter; label: string; count: number }> = [
    { id: "all", label: "All Portals", count: counts.all },
    { id: "active", label: "Active", count: counts.active },
    { id: "in_review", label: "Needs Review", count: counts.inReview },
    { id: "completed", label: "Completed", count: counts.completed },
    { id: "archived", label: "Archived", count: counts.archived },
  ];

  return (
    <div className="space-y-8">
      {/* Interactive Search & Filter Header Bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {filterTabs.map((tab) => {
            const isSelected = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  isSelected
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-white text-neutral-600 hover:bg-neutral-100 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700 ring-1 ring-neutral-200 dark:ring-neutral-700"
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by client or project..."
            className="field-input has-leading-icon has-trailing-icon py-2 text-xs rounded-full"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 dark:hover:text-white"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Portals Grid or Empty State */}
      {bundles.length === 0 ? (
        <div className="rounded-3xl border border-neutral-200/80 bg-white p-10 text-center dark:border-neutral-800 dark:bg-[#0E131F] space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 shadow-xs">
            <FolderKanban className="h-7 w-7" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="font-ui text-xl font-bold text-neutral-900 dark:text-white">
              No Client Workspaces Yet
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Ready to invite your first client? Use the creation form below to launch a private, password-protected hub with custom milestones and deliverables.
            </p>
          </div>
        </div>
      ) : filteredBundles.length === 0 ? (
        <div className="rounded-3xl border border-neutral-200/80 bg-white p-10 text-center dark:border-neutral-800 dark:bg-[#0E131F] space-y-3">
          <p className="text-sm font-semibold text-neutral-900 dark:text-white">
            No matching workspaces found
          </p>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Try clearing your search filter or switching tabs.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter("all");
              setQuery("");
            }}
            className="pill-btn pill-btn-outline px-4 py-2 text-xs"
          >
            <span>Reset Filters</span>
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredBundles.map(({ project, milestones, deliverables, invoices }) => {
            const pct = calculateProjectProgressPct(milestones);
            const portalPath = studioCustomDomain
              ? `https://${studioCustomDomain}/${project.slug}`
              : `/p/${studioSlug}/${project.slug}`;

            return (
              <article
                key={project.id}
                className="flex flex-col justify-between rounded-3xl border border-neutral-200/80 bg-white p-6 sm:p-7 shadow-sm transition hover:shadow-md dark:border-neutral-800 dark:bg-[#0E131F]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <StatusPill status={project.status} />
                    {project.targetLaunchDate && (
                      <span className="inline-flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                        <Calendar className="h-3.5 w-3.5" />
                        <span>Target: {project.targetLaunchDate}</span>
                      </span>
                    )}
                  </div>

                  <h2 className="mt-4 font-ui text-2xl font-bold text-neutral-900 dark:text-white tracking-tight">
                    {project.title}
                  </h2>
                  <div className="mt-1 flex items-center gap-2 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                    <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                      {project.clientCompany}
                    </span>
                    <span>&bull;</span>
                    <span>{project.clientName}</span>
                  </div>

                  {project.summary && (
                    <p className="mt-3 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400 line-clamp-2">
                      {project.summary}
                    </p>
                  )}

                  <div className="mt-6 space-y-2 rounded-2xl bg-neutral-50 dark:bg-neutral-800/40 p-4 ring-1 ring-neutral-200/60 dark:ring-neutral-800">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-neutral-500 dark:text-neutral-400">
                        Milestone Completion
                      </span>
                      <span className="font-bold text-neutral-900 dark:text-white tabular-nums">
                        {pct}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700">
                      <div
                        className="h-full rounded-full bg-neutral-900 dark:bg-white transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between pt-1 text-[11px] text-neutral-500 dark:text-neutral-400 font-mono">
                      <span>{milestones.length} milestones</span>
                      <span>{deliverables.length} deliverables</span>
                      <span>{invoices.length} invoices</span>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-neutral-100 dark:border-neutral-800/80">
                  <Link
                    href={portalPath}
                    target="_blank"
                    className="rounded-full border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-4 py-2 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition flex items-center gap-1.5 shadow-xs"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Client View</span>
                  </Link>

                  <Link
                    href={`/dashboard/projects/${project.id}`}
                    className="rounded-full bg-neutral-950 dark:bg-white px-5 py-2 text-xs font-semibold text-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-neutral-200 transition flex items-center gap-2 shadow-sm"
                  >
                    <span>Open Workbench</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Create New Client Hub Form */}
      <section className="pt-4">
        <CreateProjectForm studioSlug={studioSlug} />
      </section>
    </div>
  );
}
