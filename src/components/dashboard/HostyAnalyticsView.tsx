"use client";

import React, { useMemo, useState, useRef, useEffect } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  Activity,
  ArrowUpRight,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  DollarSign,
  ExternalLink,
  FileCheck2,
  Layers,
  Search,
  Sparkles,
  User,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { BreakdownSegment, SplineSeriesPoint, StudioAnalyticsPayload } from "@/domain/analytics";
import { formatCurrencyCents } from "@/domain/money";
import type { ActivityEvent } from "@/domain/types";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { AppArchitectureModal } from "@/components/dashboard/AppArchitectureModal";

interface HostyAnalyticsViewProps {
  initialData: StudioAnalyticsPayload;
  activities?: ActivityEvent[];
  studioName?: string;
}

const TOKEN_HEX: Record<BreakdownSegment["colorToken"], string> = {
  lime: "#A3E635",
  sky: "#38BDF8",
  peach: "#FB923C",
  slate: "#64748B",
};

const ANALYTICS_TABS = [
  { id: "Revenue", label: "Revenue & Billing", icon: DollarSign },
  { id: "Approvals", label: "Deliverables & Approvals", icon: FileCheck2 },
  { id: "Milestones", label: "Milestone Velocity", icon: Layers },
  { id: "Activity", label: "Client Response Speed", icon: Clock },
] as const;

type AnalyticsTabId = (typeof ANALYTICS_TABS)[number]["id"];

export function HostyAnalyticsView({
  initialData,
  activities = [],
  studioName,
}: HostyAnalyticsViewProps) {
  const [activeTab, setActiveTab] = useState<AnalyticsTabId>("Revenue");
  const [selectedPointKey, setSelectedPointKey] = useState<string | null>(null);
  const [selectedSegmentKey, setSelectedSegmentKey] = useState<string | null>(null);

  // Interactive Search & Notification Popover state
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
      }
    }
    if (notificationsOpen) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [notificationsOpen]);

  // Derived real metrics from StudioAnalyticsPayload
  const kpiMap = useMemo(() => {
    const map = new Map(initialData.kpis.map((k) => [k.id, k]));
    return map;
  }, [initialData.kpis]);

  const activePortalsKpi = kpiMap.get("active_portals");
  const approvalRateKpi = kpiMap.get("approval_rate");
  const pendingReviewKpi = kpiMap.get("pending_reviews");
  const avgProgressKpi = kpiMap.get("avg_progress");

  const revenueChartData = useMemo(
    () =>
      initialData.activitySpline.map((pt) => ({
        ...pt,
        billedDollars: Math.round(pt.revenueCents / 100),
      })),
    [initialData.activitySpline]
  );

  const selectedPoint = useMemo(
    () =>
      revenueChartData.find((p) => p.dateKey === selectedPointKey) ??
      revenueChartData[revenueChartData.length - 1] ??
      null,
    [revenueChartData, selectedPointKey]
  );

  // Switch gauge segments based on active tab (Revenue -> invoices, otherwise -> deliverables)
  const activeBreakdown =
    activeTab === "Revenue" ? initialData.invoiceBreakdown : initialData.deliverableBreakdown;

  const gaugeSegments = useMemo(() => {
    return activeBreakdown.segments.map((seg) => ({
      ...seg,
      color: TOKEN_HEX[seg.colorToken],
      chartValue: seg.count > 0 ? seg.count : 0,
    }));
  }, [activeBreakdown]);

  const selectedSegment = useMemo(
    () => gaugeSegments.find((s) => s.key === selectedSegmentKey) ?? null,
    [gaugeSegments, selectedSegmentKey]
  );

  const hasGaugeData = activeBreakdown.total > 0;

  const matchingProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return initialData.projectProgressSummary.slice(0, 4);
    return initialData.projectProgressSummary.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.clientCompany.toLowerCase().includes(q)
    );
  }, [initialData.projectProgressSummary, searchQuery]);

  const matchingActivities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activities.slice(0, 5);
    return activities
      .filter(
        (a) =>
          a.message.toLowerCase().includes(q) ||
          a.actorName.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [activities, searchQuery]);

  const clientEventsCount = activities.filter((a) => a.actorRole === "client").length;

  return (
    <div className="w-full space-y-6 font-ui">
      {/* Top Header Row with Studio Title, Architecture Modal & 1-Click Theme Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600/10 text-blue-600 dark:text-blue-400 ring-1 ring-blue-500/20 shadow-xs">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-white">
                {studioName ? `${studioName} Analytics` : "ClientPortal Analytics"}
              </h1>
              <InfoTooltip
                title="Live Studio Telemetry"
                content="Computed directly from your studio projects, milestone weights, deliverable approvals, and invoices."
                align="left"
              />
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Live billing totals, approval velocity, and client activity timelines. Click tabs or chart nodes to inspect.
            </p>
          </div>
        </div>

        {/* Action Controls: Platform Guide & 1-Click Theme Toggle Button */}
        <div className="flex items-center gap-2.5">
          <AppArchitectureModal />
          <ThemeToggle />
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MAIN ANALYTICS BOARD                                                      */}
      {/* ========================================================================= */}
      <div className="relative overflow-hidden rounded-[2.5rem] border border-neutral-200/90 bg-white text-neutral-900 dark:border-neutral-800 dark:bg-[#0B0F17] dark:text-white shadow-xl transition-colors duration-200">
        {/* TOP BAR: Title, Filter Pills, Search & Notifications Orbs */}
        <div className="flex flex-col gap-4 border-b border-neutral-100 dark:border-neutral-800/80 bg-neutral-50/60 dark:bg-[#0E131F] px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <div className="flex items-center gap-2">
              <h2 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-white">
                Overview
              </h2>
              <InfoTooltip
                title="Interactive Graph Views"
                content="Switch tabs to inspect Cash Flow & Invoices, Deliverable Sign-Offs, Milestone Progress per project, or Client Activity."
                align="left"
              />
            </div>

            {/* Clickable Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {ANALYTICS_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setSelectedSegmentKey(null);
                    }}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold transition flex items-center gap-1.5 ${
                      isActive
                        ? "bg-blue-600 text-white shadow-xs"
                        : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200/80 hover:text-neutral-900 dark:bg-neutral-800/80 dark:text-neutral-300 dark:hover:bg-neutral-700/80 dark:hover:text-white ring-1 ring-neutral-200 dark:ring-neutral-700/60"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Action Orbs */}
          <div className="flex items-center gap-2.5 self-end sm:self-auto">
            <button
              type="button"
              onClick={() => {
                setSearchOpen((prev) => !prev);
                setNotificationsOpen(false);
              }}
              aria-label="Search studio telemetry"
              title="Filter projects & events"
              className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                searchOpen
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200 hover:text-neutral-900 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700 dark:hover:text-white"
              }`}
            >
              <Search className="h-4 w-4" />
            </button>

            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen((prev) => !prev);
                  setSearchOpen(false);
                }}
                aria-label="Studio notifications"
                title="View recent client events"
                className={`relative flex h-9 w-9 items-center justify-center rounded-full transition ${
                  notificationsOpen
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200 hover:text-neutral-900 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700 dark:hover:text-white"
                }`}
              >
                <Bell className="h-4 w-4" />
                {activities.length > 0 && (
                  <span className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-blue-500" />
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 top-full mt-2 z-50 w-80 rounded-3xl border border-neutral-200/90 bg-white p-4 shadow-2xl dark:border-neutral-800 dark:bg-[#111726]">
                  <div className="flex items-center justify-between pb-2 border-b border-neutral-100 dark:border-neutral-800">
                    <span className="text-xs font-bold text-neutral-900 dark:text-white">
                      Recent Studio Activity ({activities.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      className="rounded-full p-1 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                      aria-label="Close notifications"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-2.5 max-h-64 overflow-y-auto space-y-2">
                    {activities.length === 0 ? (
                      <p className="py-6 text-center text-xs text-neutral-500 dark:text-neutral-400">
                        No client activity yet. Create your first workspace to begin tracking events.
                      </p>
                    ) : (
                      activities.slice(0, 6).map((act) => (
                        <div
                          key={act.id}
                          className="rounded-2xl bg-neutral-50 dark:bg-[#0B0F17] p-2.5 text-xs border border-neutral-100 dark:border-neutral-800/80"
                        >
                          <div className="flex items-center justify-between text-[10px] text-neutral-500">
                            <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                              {act.actorName}
                            </span>
                            <span className="rounded-full bg-blue-500/10 px-2 py-0.5 text-blue-600 dark:text-blue-400 font-medium">
                              {act.actorRole}
                            </span>
                          </div>
                          <p className="mt-1 text-neutral-600 dark:text-neutral-300 leading-snug">
                            {act.message}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/dashboard/branding"
              title="Studio Profile & Branding"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-tr from-amber-500 to-rose-400 text-white font-bold text-xs ring-2 ring-neutral-200 dark:ring-neutral-700 shadow-xs hover:scale-105 transition"
            >
              <User className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Collapsible Quick Search Filter Strip */}
        {searchOpen && (
          <div className="border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50/40 dark:bg-[#0D121C] px-6 py-4 sm:px-8 space-y-3">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Quick jump to project or activity..."
                className="w-full rounded-full border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#111726] pl-10 pr-9 py-2 text-xs text-neutral-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 dark:hover:text-white"
                  aria-label="Clear filter"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {matchingProjects.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {matchingProjects.map((proj) => (
                  <Link
                    key={proj.projectId}
                    href={`/dashboard/projects/${proj.projectId}`}
                    className="inline-flex items-center gap-2 rounded-full border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#111726] px-3.5 py-1.5 text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:border-blue-500 transition"
                  >
                    <span>{proj.clientCompany}: {proj.title}</span>
                    <span className="rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 px-2 py-0.5 text-[10px] font-bold">
                      {proj.progressPct}%
                    </span>
                    <ExternalLink className="h-3 w-3 text-neutral-400" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {/* DASHBOARD CONTENT BODY */}
        <div className="p-6 sm:p-8 space-y-7">
          {/* Eyebrow Label */}
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">
              Studio Performance Metrics
            </span>
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {activePortalsKpi?.value ?? "0"} active client workspaces
            </span>
          </div>

          {/* 4 PASTEL STUDIO KPI CARDS */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Card 1: Sky Pastel (Total Billed Revenue) */}
            <motion.div
              whileHover={{ y: -3, transition: { duration: 0.2 } }}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              onClick={() => setActiveTab("Revenue")}
              className="cursor-pointer rounded-2xl bg-[#DDF0F8] p-5 text-[#133E53] shadow-xs transition hover:shadow-md dark:bg-[#162738] dark:text-[#BAE6FD]"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-200/60 text-[#133E53] dark:bg-sky-900/50 dark:text-sky-300">
                  <DollarSign className="h-4 w-4" />
                </div>
                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-neutral-200">
                    <ArrowUpRight className="h-3 w-3 text-emerald-600" />
                    {initialData.invoiceBreakdown.total} inv
                  </span>
                  <InfoTooltip
                    title="Total Billed Revenue"
                    content="Total valid invoice volume across all active and settled client workspaces."
                  />
                </div>
              </div>
              <div className="mt-4 text-3xl font-extrabold tracking-tight tabular-nums">
                {formatCurrencyCents(initialData.invoiceBreakdown.totalBilledCents)}
              </div>
              <div className="mt-1 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                Total Billed Revenue
              </div>
            </motion.div>

            {/* Card 2: Lime Pastel (Client Approval Rate) */}
            <motion.div
              whileHover={{ y: -3, transition: { duration: 0.2 } }}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.06 }}
              onClick={() => setActiveTab("Approvals")}
              className="cursor-pointer rounded-2xl bg-[#E6F7D8] p-5 text-[#1F4E24] shadow-xs transition hover:shadow-md dark:bg-[#1A3320] dark:text-[#BBF7D0]"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-lime-200/60 text-[#1F4E24] dark:bg-lime-900/50 dark:text-lime-300">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-neutral-200">
                    {initialData.deliverableBreakdown.total} assets
                  </span>
                  <InfoTooltip
                    title="Client Approval Rate"
                    content="Percentage of reviewed deliverables signed off without needing additional revisions."
                  />
                </div>
              </div>
              <div className="mt-4 text-3xl font-extrabold tracking-tight tabular-nums">
                {initialData.deliverableBreakdown.total === 0
                  ? "0%"
                  : approvalRateKpi?.value ?? "0%"}
              </div>
              <div className="mt-1 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                Client Approval Rate
              </div>
            </motion.div>

            {/* Card 3: Peach Pastel (Awaiting Client Sign-Off) */}
            <motion.div
              whileHover={{ y: -3, transition: { duration: 0.2 } }}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.12 }}
              onClick={() => setActiveTab("Approvals")}
              className="cursor-pointer rounded-2xl bg-[#FFE4D6] p-5 text-[#7C2D12] shadow-xs transition hover:shadow-md dark:bg-[#3D2318] dark:text-[#FED7AA]"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-300/70 text-[#7C2D12] dark:bg-amber-800/50 dark:text-amber-200">
                  <Clock className="h-4 w-4" />
                </div>
                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-neutral-200">
                    {pendingReviewKpi?.value ?? "0"} In Queue
                  </span>
                  <InfoTooltip
                    title="Awaiting Client Sign-Off"
                    content="Deliverables currently marked 'in review' waiting for client approval or change requests."
                  />
                </div>
              </div>
              <div className="mt-4 text-3xl font-extrabold tracking-tight tabular-nums">
                {pendingReviewKpi?.value ?? "0"}
              </div>
              <div className="mt-1 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                Awaiting Client Sign-Off
              </div>
            </motion.div>

            {/* Card 4: Lavender Pastel (Avg. Milestone Progress) */}
            <motion.div
              whileHover={{ y: -3, transition: { duration: 0.2 } }}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.18 }}
              onClick={() => setActiveTab("Milestones")}
              className="cursor-pointer rounded-2xl bg-[#F1EEFE] p-5 text-[#4C1D95] shadow-xs transition hover:shadow-md dark:bg-[#251D3A] dark:text-[#DDD6FE]"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-200/70 text-[#4C1D95] dark:bg-purple-900/60 dark:text-purple-300">
                  <Activity className="h-4 w-4" />
                </div>
                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-neutral-200">
                    {activePortalsKpi?.value ?? "0"} Portals
                  </span>
                  <InfoTooltip
                    title="Avg. Milestone Completion"
                    content="Weighted average milestone progress across all active client workspaces."
                  />
                </div>
              </div>
              <div className="mt-4 text-3xl font-extrabold tracking-tight tabular-nums">
                {avgProgressKpi?.value ?? "0%"}
              </div>
              <div className="mt-1 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                Avg. Milestone Progress
              </div>
            </motion.div>
          </div>

          {/* 2-COLUMN INTERACTIVE CHARTS ROW */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* LEFT CHART (7 cols) - Changes dataset per active tab */}
            <div className="rounded-3xl p-6 shadow-sm border border-neutral-200/80 bg-neutral-50/70 dark:border-neutral-800 dark:bg-[#111726] text-neutral-900 dark:text-white lg:col-span-7 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <span className="text-base font-bold">
                      {activeTab === "Revenue"
                        ? "Rolling Invoicing & Activity"
                        : activeTab === "Approvals"
                        ? "Client vs. Studio Activity Spline"
                        : activeTab === "Milestones"
                        ? "Milestone Completion by Workspace"
                        : "Real-Time Collaboration Velocity"}
                    </span>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {activeTab === "Milestones"
                        ? "Progress percentage weighted across each active project's phases"
                        : "Click any point on the timeline below to inspect window details"}
                    </p>
                  </div>

                  {activeTab === "Revenue" ? (
                    <div className="flex items-center gap-4 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                      <span className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-sky-400" />
                        Billed ($)
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-lime-400" />
                        Studio Events
                      </span>
                    </div>
                  ) : activeTab === "Milestones" ? (
                    <div className="flex items-center gap-2 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                      <span className="h-2 w-2 rounded-full bg-blue-500" />
                      Completion (%)
                    </div>
                  ) : (
                    <div className="flex items-center gap-4 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                      <span className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-sky-400" />
                        Client Actions
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-lime-400" />
                        Studio Actions
                      </span>
                    </div>
                  )}
                </div>

                {/* Chart Render */}
                <div className="h-64 w-full cursor-pointer">
                  {activeTab === "Milestones" ? (
                    initialData.projectProgressSummary.length === 0 ? (
                      <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 text-xs text-neutral-500">
                        Create your first workspace to track milestone completion rates here.
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={initialData.projectProgressSummary}
                          margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                        >
                          <XAxis
                            dataKey="clientCompany"
                            stroke="#64748B"
                            fontSize={11}
                            tickLine={false}
                            axisLine={false}
                          />
                          <YAxis
                            domain={[0, 100]}
                            stroke="#64748B"
                            fontSize={11}
                            tickLine={false}
                            axisLine={false}
                            tickFormatter={(v) => `${v}%`}
                          />
                          <Tooltip
                            content={({ active, payload }) => {
                              if (active && payload && payload.length && payload[0]?.payload) {
                                const p = payload[0].payload as StudioAnalyticsPayload["projectProgressSummary"][0];
                                return (
                                  <div className="rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 p-3 text-xs shadow-xl">
                                    <div className="font-bold text-neutral-900 dark:text-white">{p.title}</div>
                                    <div className="text-neutral-500">{p.clientCompany}</div>
                                    <div className="mt-1.5 font-semibold text-blue-600 dark:text-blue-400">
                                      Progress: {p.progressPct}% &bull; {p.pendingReviewCount} awaiting review
                                    </div>
                                  </div>
                                );
                              }
                              return null;
                            }}
                          />
                          <Bar dataKey="progressPct" fill="#3B82F6" radius={[12, 12, 4, 4]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={revenueChartData}
                        margin={{ top: 10, right: 10, left: -12, bottom: 0 }}
                        onClick={(nextState: unknown) => {
                          const state = nextState as {
                            activePayload?: Array<{ payload: SplineSeriesPoint & { billedDollars: number } }>;
                          } | undefined;
                          const clicked = state?.activePayload?.[0]?.payload;
                          if (clicked?.dateKey) {
                            setSelectedPointKey(clicked.dateKey);
                          }
                        }}
                      >
                        <defs>
                          <linearGradient id="primaryWave" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.32} />
                            <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.0} />
                          </linearGradient>
                          <linearGradient id="secondaryWave" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#A3E635" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#A3E635" stopOpacity={0.0} />
                          </linearGradient>
                        </defs>
                        <XAxis
                          dataKey="label"
                          stroke="#64748B"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          stroke="#64748B"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={(v) => (activeTab === "Revenue" ? `$${v}` : String(v))}
                        />
                        <Tooltip
                          content={({ active, payload }) => {
                            if (active && payload && payload.length && payload[0]?.payload) {
                              const p = payload[0].payload as SplineSeriesPoint & { billedDollars: number };
                              return (
                                <div className="rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 p-3 text-neutral-900 dark:text-white shadow-xl">
                                  <div className="text-xs font-bold text-sky-600 dark:text-sky-400">
                                    Window ending {p.label}
                                  </div>
                                  <div className="mt-1 flex items-center justify-between gap-4 text-xs">
                                    <span className="text-neutral-500 dark:text-neutral-400">Billed:</span>
                                    <span className="font-bold">
                                      {formatCurrencyCents(p.revenueCents)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-4 text-xs">
                                    <span className="text-neutral-500 dark:text-neutral-400">Client Actions:</span>
                                    <span className="font-bold text-sky-500">{p.primaryValue}</span>
                                  </div>
                                  <div className="flex items-center justify-between gap-4 text-xs">
                                    <span className="text-neutral-500 dark:text-neutral-400">Studio Actions:</span>
                                    <span className="font-bold text-lime-500">{p.secondaryValue}</span>
                                  </div>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey={activeTab === "Revenue" ? "billedDollars" : "primaryValue"}
                          stroke="#38BDF8"
                          strokeWidth={2.5}
                          fill="url(#primaryWave)"
                        />
                        <Area
                          type="monotone"
                          dataKey="secondaryValue"
                          stroke="#A3E635"
                          strokeWidth={2}
                          strokeDasharray="4 4"
                          fill="url(#secondaryWave)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              {/* Interactive Selected Period Summary Footer */}
              <div className="mt-4 rounded-2xl bg-neutral-100/90 dark:bg-black/30 p-3.5 border border-neutral-200 dark:border-neutral-700/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <Calendar className="h-4 w-4 text-sky-500 shrink-0" />
                  <div>
                    {activeTab === "Milestones" ? (
                      <span className="font-bold text-neutral-900 dark:text-white">
                        {initialData.projectProgressSummary.length} Active Projects &bull; Avg{" "}
                        {avgProgressKpi?.value ?? "0%"}
                      </span>
                    ) : (
                      <>
                        <span className="font-bold text-neutral-900 dark:text-white">
                          Window: {selectedPoint?.label ?? "Current"}
                        </span>
                        <span className="text-neutral-500 dark:text-neutral-400 ml-2">
                          ({selectedPoint?.primaryValue ?? 0} client events, {selectedPoint?.secondaryValue ?? 0} studio updates)
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-semibold text-sky-600 dark:text-sky-400">
                    {formatCurrencyCents(selectedPoint?.revenueCents ?? 0)}
                  </span>
                  <span className="rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 px-2.5 py-0.5 text-[11px] font-bold">
                    {clientEventsCount} total client actions
                  </span>
                </div>
              </div>
            </div>

            {/* RIGHT CARD (5 cols) - Changes interactively by tab */}
            <div className="rounded-3xl p-6 shadow-sm border border-neutral-200/80 bg-neutral-50/70 dark:border-neutral-800 dark:bg-[#111726] text-neutral-900 dark:text-white lg:col-span-5 flex flex-col justify-between">
              {activeTab === "Milestones" ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold">Workspace Progress Directory</h3>
                    <Link
                      href="/dashboard/projects"
                      className="rounded-full bg-blue-600/10 text-blue-600 dark:text-blue-400 px-3 py-1 text-[11px] font-semibold hover:bg-blue-600/20 transition"
                    >
                      View All
                    </Link>
                  </div>
                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {initialData.projectProgressSummary.length === 0 ? (
                      <p className="text-xs text-neutral-500 py-8 text-center">
                        No workspaces created yet.
                      </p>
                    ) : (
                      initialData.projectProgressSummary.map((proj) => (
                        <Link
                          key={proj.projectId}
                          href={`/dashboard/projects/${proj.projectId}`}
                          className="block rounded-2xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-[#0B0F17] p-3.5 hover:border-blue-500/50 transition"
                        >
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="truncate pr-2">{proj.title}</span>
                            <span className="tabular-nums text-blue-600 dark:text-blue-400">
                              {proj.progressPct}%
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[11px] text-neutral-500">
                            <span>{proj.clientCompany}</span>
                            <span>{proj.pendingReviewCount} pending review</span>
                          </div>
                          <div className="mt-2 h-1.5 w-full rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-blue-600"
                              style={{ width: `${proj.progressPct}%` }}
                            />
                          </div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              ) : activeTab === "Activity" ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold">Recent Client & Studio Log</h3>
                    <span className="text-[11px] font-semibold text-neutral-500">
                      Latest {matchingActivities.length}
                    </span>
                  </div>
                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {matchingActivities.length === 0 ? (
                      <p className="text-xs text-neutral-500 py-8 text-center">
                        Activity events will appear here as clients approve work and pay invoices.
                      </p>
                    ) : (
                      matchingActivities.map((act) => (
                        <Link
                          key={act.id}
                          href={`/dashboard/projects/${act.projectId}`}
                          className="block rounded-2xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-[#0B0F17] p-3 text-xs hover:border-blue-500/50 transition"
                        >
                          <div className="flex items-center justify-between text-[10px] text-neutral-500">
                            <span className="font-bold text-neutral-900 dark:text-white">
                              {act.actorName}
                            </span>
                            <span className="font-mono">
                              {new Date(act.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="mt-1 text-neutral-600 dark:text-neutral-300">
                            {act.message}
                          </p>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                          {activeTab === "Revenue"
                            ? "Invoice Status Distribution"
                            : "Deliverable Distribution"}
                        </h3>
                        <InfoTooltip
                          title={
                            activeTab === "Revenue"
                              ? "Invoice Status Breakdown"
                              : "Deliverable Status Breakdown"
                          }
                          content="Click any colored wedge or legend button below to inspect exact counts."
                        />
                      </div>
                      <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                        {activeBreakdown.total} Total
                      </span>
                    </div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-4">
                      Click any slice or pill below to isolate category
                    </p>

                    <div className="relative h-48 w-full flex items-center justify-center">
                      {!hasGaugeData ? (
                        <div className="flex h-36 w-36 flex-col items-center justify-center rounded-full border-4 border-dashed border-neutral-300 dark:border-neutral-700 text-center">
                          <span className="text-xl font-bold text-neutral-400">0</span>
                          <span className="text-[10px] text-neutral-400">No items yet</span>
                        </div>
                      ) : (
                        <>
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={gaugeSegments.filter((s) => s.chartValue > 0)}
                                cx="50%"
                                cy="50%"
                                innerRadius={55}
                                outerRadius={80}
                                paddingAngle={3}
                                dataKey="chartValue"
                                nameKey="label"
                                cursor="pointer"
                                onClick={(entry: unknown) => {
                                  const item = entry as { key?: string; payload?: { key?: string } } | undefined;
                                  const clickedKey = item?.key ?? item?.payload?.key;
                                  if (clickedKey) {
                                    setSelectedSegmentKey((prev) => (prev === clickedKey ? null : clickedKey));
                                  }
                                }}
                              >
                                {gaugeSegments
                                  .filter((s) => s.chartValue > 0)
                                  .map((entry) => (
                                    <Cell
                                      key={entry.key}
                                      fill={entry.color}
                                      stroke={selectedSegment?.key === entry.key ? "#ffffff" : "transparent"}
                                      strokeWidth={2}
                                    />
                                  ))}
                              </Pie>
                              <Tooltip
                                content={({ active, payload }) => {
                                  if (active && payload && payload.length) {
                                    const p = payload[0];
                                    return (
                                      <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 p-2 text-xs text-neutral-900 dark:text-white shadow-xl">
                                        <span className="font-bold">{p?.name}:</span> {p?.value}
                                      </div>
                                    );
                                  }
                                  return null;
                                }}
                              />
                            </PieChart>
                          </ResponsiveContainer>

                          <div className="pointer-events-none absolute flex flex-col items-center justify-center text-center">
                            <span className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400">
                              {selectedSegment ? selectedSegment.label : "Total"}
                            </span>
                            <span className="text-2xl font-black tracking-tight text-neutral-900 dark:text-white">
                              {selectedSegment ? selectedSegment.count : activeBreakdown.total}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Clickable Legend Pills */}
                  <div className="mt-4 grid grid-cols-2 gap-2 pt-3 border-t border-neutral-200 dark:border-neutral-700/50">
                    {gaugeSegments.map((item) => {
                      const isSelected = selectedSegment?.key === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() =>
                            setSelectedSegmentKey(isSelected ? null : item.key)
                          }
                          className={`flex items-center justify-between rounded-full px-3 py-2 text-left transition ${
                            isSelected
                              ? "bg-neutral-200/80 dark:bg-white/10 ring-1 ring-neutral-300 dark:ring-white/30"
                              : "hover:bg-neutral-100 dark:hover:bg-white/5"
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: item.color }}
                            />
                            <div className="truncate">
                              <div className="text-xs font-semibold text-neutral-900 dark:text-white truncate">
                                {item.label}
                              </div>
                              <div className="text-[10px] text-neutral-500 dark:text-neutral-400">
                                {item.percentage}%
                              </div>
                            </div>
                          </div>
                          <span className="text-xs font-bold font-mono text-neutral-800 dark:text-neutral-200 pl-1">
                            {item.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
