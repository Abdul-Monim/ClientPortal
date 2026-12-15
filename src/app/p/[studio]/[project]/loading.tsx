import {
  SkeletonCard,
  SkeletonMetricsGrid,
  SkeletonShimmer,
  SkeletonText,
} from "@/components/ui/SkeletonShimmer";

export default function ClientPortalLoading() {
  return (
    <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#070A0F] p-4 sm:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <SkeletonCard className="flex flex-col justify-between gap-6 rounded-[2.5rem] p-8 lg:flex-row lg:items-center">
          <div className="flex-1 space-y-3">
            <SkeletonShimmer className="h-6 w-48 rounded-full" />
            <SkeletonShimmer className="h-10 w-80 rounded-lg" />
            <SkeletonText lines={2} />
          </div>
          <SkeletonShimmer className="h-32 w-32 rounded-full shrink-0" />
        </SkeletonCard>
        <SkeletonMetricsGrid />
      </div>
    </div>
  );
}
