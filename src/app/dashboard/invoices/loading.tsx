import {
  SkeletonCard,
  SkeletonMetricsGrid,
  SkeletonShimmer,
} from "@/components/ui/SkeletonShimmer";

export default function InvoicesLoading() {
  return (
    <div className="w-full space-y-8">
      <div className="space-y-2">
        <SkeletonShimmer className="h-3 w-40 rounded-full" />
        <SkeletonShimmer className="h-9 w-64 rounded-full" />
        <SkeletonShimmer className="h-4 w-96 rounded-full" />
      </div>
      <SkeletonMetricsGrid />
      <SkeletonCard className="space-y-4">
        <SkeletonShimmer className="h-7 w-48 rounded-full" />
        <SkeletonShimmer className="h-48 w-full rounded-2xl" />
      </SkeletonCard>
    </div>
  );
}
