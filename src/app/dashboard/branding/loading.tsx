import {
  SkeletonCard,
  SkeletonShimmer,
  SkeletonText,
} from "@/components/ui/SkeletonShimmer";

export default function BrandingLoading() {
  return (
    <div className="w-full space-y-8">
      <div className="space-y-2">
        <SkeletonShimmer className="h-3 w-40 rounded-full" />
        <SkeletonShimmer className="h-9 w-72 rounded-full" />
        <SkeletonShimmer className="h-4 w-96 rounded-full" />
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <SkeletonCard className="space-y-4">
            <SkeletonText lines={6} />
            <SkeletonShimmer className="h-12 w-full rounded-2xl" />
          </SkeletonCard>
        </div>
        <div className="lg:col-span-5">
          <SkeletonCard className="space-y-4">
            <SkeletonText lines={5} />
          </SkeletonCard>
        </div>
      </div>
    </div>
  );
}
