import {
  SkeletonCard,
  SkeletonShimmer,
  SkeletonText,
} from "@/components/ui/SkeletonShimmer";

export default function ProjectDetailLoading() {
  return (
    <div className="w-full space-y-6">
      <SkeletonShimmer className="h-9 w-32 rounded-full" />
      <SkeletonCard className="flex flex-col justify-between gap-6 rounded-[2rem] p-7 lg:flex-row lg:items-center">
        <div className="flex-1 space-y-3">
          <SkeletonShimmer className="h-6 w-32 rounded-full" />
          <SkeletonShimmer className="h-8 w-80 rounded-lg" />
          <SkeletonText lines={2} />
        </div>
        <SkeletonShimmer className="h-28 w-28 rounded-full shrink-0" />
      </SkeletonCard>
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <SkeletonCard>
            <SkeletonText lines={3} />
          </SkeletonCard>
          <SkeletonCard>
            <SkeletonText lines={3} />
          </SkeletonCard>
        </div>
        <div className="lg:col-span-4">
          <SkeletonCard>
            <SkeletonText lines={4} />
          </SkeletonCard>
        </div>
      </div>
    </div>
  );
}
