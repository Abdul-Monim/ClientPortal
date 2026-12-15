import {
  SkeletonCard,
  SkeletonMetricsGrid,
  SkeletonShimmer,
  SkeletonText,
} from "@/components/ui/SkeletonShimmer";

export default function ProjectsLoading() {
  return (
    <div className="w-full space-y-8">
      <div className="space-y-2">
        <SkeletonShimmer className="h-3 w-40 rounded-full" />
        <SkeletonShimmer className="h-9 w-64 rounded-full" />
        <SkeletonShimmer className="h-4 w-96 rounded-full" />
      </div>

      <SkeletonMetricsGrid />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <SkeletonCard className="space-y-4">
          <SkeletonShimmer className="h-6 w-24 rounded-full" />
          <SkeletonShimmer className="h-7 w-64 rounded-lg" />
          <SkeletonText lines={2} />
          <SkeletonShimmer className="h-16 w-full rounded-2xl" />
        </SkeletonCard>
        <SkeletonCard className="space-y-4">
          <SkeletonShimmer className="h-6 w-24 rounded-full" />
          <SkeletonShimmer className="h-7 w-64 rounded-lg" />
          <SkeletonText lines={2} />
          <SkeletonShimmer className="h-16 w-full rounded-2xl" />
        </SkeletonCard>
      </div>
    </div>
  );
}
