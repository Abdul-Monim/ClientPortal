import {
  SkeletonCard,
  SkeletonChart,
  SkeletonMetricsGrid,
  SkeletonShimmer,
} from "@/components/ui/SkeletonShimmer";

export default function DashboardLoading() {
  return (
    <div className="w-full space-y-8 animate-in fade-in duration-150">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <SkeletonShimmer className="h-7 w-56 rounded-full" />
          <SkeletonShimmer className="h-3.5 w-80 rounded-full" />
        </div>
        <div className="flex items-center gap-2">
          <SkeletonShimmer className="h-9 w-36 rounded-full" />
          <SkeletonShimmer className="h-10 w-10 rounded-full" />
        </div>
      </div>

      <SkeletonCard className="space-y-6 rounded-[2.5rem] p-6 sm:p-8">
        <SkeletonMetricsGrid />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <SkeletonChart />
          </div>
          <div className="lg:col-span-5">
            <SkeletonChart />
          </div>
        </div>
      </SkeletonCard>
    </div>
  );
}
