import React from "react";

export type ShimmerVariant =
  | "card"
  | "row"
  | "video"
  | "table"
  | "calendar"
  | "viewer"
  | "panel"
  | "compact";

export interface ShimmerSkeletonProps {
  /** Number of skeleton items/rows to display */
  count?: number | string;
  /** Structural preset matching the destination layout to prevent layout shift */
  variant?: ShimmerVariant;
  /** Optional extra CSS classes applied to each skeleton item or wrapper */
  className?: string;
}

const ShimmerBlock: React.FC<{ className?: string }> = ({ className = "" }) => (
  <div aria-hidden="true" className={`shimmer-block rounded-lg ${className}`} />
);

const DocumentCardSkeleton: React.FC<{ className?: string }> = ({ className = "" }) => (
  <div
    aria-hidden="true"
    className={`bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-2xl p-5 flex flex-col justify-between space-y-4 min-h-[190px] ${className}`}
  >
    <div className="space-y-3">
      {/* Top category / module & badge row */}
      <div className="flex items-center justify-between gap-3">
        <ShimmerBlock className="h-4 w-28 rounded-md" />
        <ShimmerBlock className="h-5 w-16 rounded-full" />
      </div>

      {/* Document title (2 lines) */}
      <div className="space-y-2 pt-1">
        <ShimmerBlock className="h-5 w-11/12 rounded-md" />
        <ShimmerBlock className="h-4 w-3/4 rounded-md" />
      </div>

      {/* Metadata strip */}
      <div className="flex items-center gap-2 pt-1">
        <ShimmerBlock className="h-3.5 w-20 rounded" />
        <ShimmerBlock className="h-3.5 w-24 rounded" />
      </div>
    </div>

    {/* Bottom divider & action buttons */}
    <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between gap-3">
      <ShimmerBlock className="h-4 w-24 rounded" />
      <ShimmerBlock className="h-8 w-28 rounded-xl" />
    </div>
  </div>
);

const ManagementRowSkeleton: React.FC<{ className?: string }> = ({ className = "" }) => (
  <div
    aria-hidden="true"
    className={`bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${className}`}
  >
    <div className="flex items-start gap-4 flex-1 min-w-0">
      <ShimmerBlock className="w-11 h-11 rounded-xl shrink-0" />
      <div className="space-y-2.5 flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <ShimmerBlock className="h-4 w-24 rounded-md" />
          <ShimmerBlock className="h-4 w-20 rounded-md" />
          <ShimmerBlock className="h-4 w-16 rounded-md" />
        </div>
        <ShimmerBlock className="h-5 w-2/3 max-w-md rounded-md" />
        <div className="flex items-center gap-3">
          <ShimmerBlock className="h-3.5 w-28 rounded" />
          <ShimmerBlock className="h-3.5 w-32 rounded" />
          <ShimmerBlock className="h-3.5 w-20 rounded" />
        </div>
      </div>
    </div>

    <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
      <ShimmerBlock className="h-9 w-24 rounded-xl" />
      <ShimmerBlock className="h-9 w-9 rounded-xl" />
      <ShimmerBlock className="h-9 w-9 rounded-xl" />
    </div>
  </div>
);

const VideoCardSkeleton: React.FC<{ className?: string }> = ({ className = "" }) => (
  <div
    aria-hidden="true"
    className={`bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-2xl overflow-hidden flex flex-col justify-between ${className}`}
  >
    {/* 16:9 thumbnail placeholder */}
    <ShimmerBlock className="w-full aspect-video rounded-none" />

    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <ShimmerBlock className="h-4 w-24 rounded-md" />
        <ShimmerBlock className="h-4 w-14 rounded-md" />
      </div>
      <div className="space-y-2">
        <ShimmerBlock className="h-4 w-11/12 rounded" />
        <ShimmerBlock className="h-3.5 w-2/3 rounded" />
      </div>
      <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between">
        <ShimmerBlock className="h-3.5 w-20 rounded" />
        <ShimmerBlock className="h-8 w-24 rounded-xl" />
      </div>
    </div>
  </div>
);

const CompactItemSkeleton: React.FC<{ className?: string }> = ({ className = "" }) => (
  <div
    aria-hidden="true"
    className={`bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-xl p-3.5 flex items-center justify-between gap-3 ${className}`}
  >
    <div className="space-y-2 flex-1">
      <ShimmerBlock className="h-4 w-3/4 rounded" />
      <ShimmerBlock className="h-3 w-1/2 rounded" />
    </div>
    <ShimmerBlock className="h-6 w-16 rounded-lg shrink-0" />
  </div>
);

export const ShimmerSkeleton: React.FC<ShimmerSkeletonProps> = ({
  count = 3,
  variant = "card",
  className = ""
}) => {
  const safeCount = Math.max(1, Math.min(24, Number(count) || 3));
  const indices = Array.from({ length: safeCount }, (_, i) => i);

  if (variant === "table") {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Chargement des données en cours"
        className={`bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden w-full ${className}`}
      >
        <span className="sr-only">Chargement en cours...</span>
        <div className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 px-4 py-3.5 grid grid-cols-5 gap-4">
          <ShimmerBlock className="h-3.5 w-24 rounded" />
          <ShimmerBlock className="h-3.5 w-20 rounded" />
          <ShimmerBlock className="h-3.5 w-28 rounded" />
          <ShimmerBlock className="h-3.5 w-16 rounded" />
          <ShimmerBlock className="h-3.5 w-16 rounded ml-auto" />
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-700">
          {indices.map((i) => (
            <div key={i} className="px-4 py-4 grid grid-cols-5 gap-4 items-center">
              <ShimmerBlock className="h-4 w-28 rounded" />
              <ShimmerBlock className="h-4 w-20 rounded" />
              <ShimmerBlock className="h-4 w-36 rounded" />
              <ShimmerBlock className="h-5 w-20 rounded-full" />
              <ShimmerBlock className="h-7 w-20 rounded-lg ml-auto" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === "calendar") {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Chargement du calendrier en cours"
        className={`grid grid-cols-1 lg:grid-cols-12 gap-6 w-full ${className}`}
      >
        <span className="sr-only">Chargement en cours...</span>
        <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {indices.map((i) => (
            <div
              key={i}
              className="bg-white dark:bg-slate-800 rounded-xl p-4 border border-slate-200 dark:border-slate-700 space-y-3"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-700">
                <ShimmerBlock className="h-4 w-24 rounded" />
                <ShimmerBlock className="h-4 w-10 rounded" />
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: 21 }).map((_, d) => (
                  <ShimmerBlock key={d} className="h-5 w-full rounded" />
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="lg:col-span-4 space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <CompactItemSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (variant === "viewer") {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Chargement du document en cours"
        className={`bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 sm:p-8 space-y-5 w-full ${className}`}
      >
        <span className="sr-only">Chargement en cours...</span>
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-700">
          <div className="space-y-2 flex-1">
            <ShimmerBlock className="h-4 w-32 rounded" />
            <ShimmerBlock className="h-6 w-2/3 max-w-lg rounded-md" />
          </div>
          <ShimmerBlock className="h-9 w-28 rounded-xl shrink-0" />
        </div>
        <div className="space-y-3 pt-2">
          <ShimmerBlock className="h-4 w-full rounded" />
          <ShimmerBlock className="h-4 w-11/12 rounded" />
          <ShimmerBlock className="h-4 w-10/12 rounded" />
          <ShimmerBlock className="h-4 w-full rounded" />
          <ShimmerBlock className="h-4 w-4/5 rounded" />
        </div>
        <ShimmerBlock className="h-48 w-full rounded-xl" />
        <div className="space-y-3">
          <ShimmerBlock className="h-4 w-11/12 rounded" />
          <ShimmerBlock className="h-4 w-9/12 rounded" />
          <ShimmerBlock className="h-4 w-3/5 rounded" />
        </div>
      </div>
    );
  }

  if (variant === "panel") {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Chargement du panneau en cours"
        className={`bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-6 w-full ${className}`}
      >
        <span className="sr-only">Chargement en cours...</span>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-700">
          <div className="space-y-2">
            <ShimmerBlock className="h-6 w-56 rounded-md" />
            <ShimmerBlock className="h-3.5 w-80 max-w-full rounded" />
          </div>
          <div className="flex items-center gap-2">
            <ShimmerBlock className="h-9 w-28 rounded-xl" />
            <ShimmerBlock className="h-9 w-28 rounded-xl" />
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <CompactItemSkeleton key={i} />
            ))}
          </div>
          <div className="lg:col-span-8 space-y-4">
            <ShimmerBlock className="h-10 w-full rounded-xl" />
            <ShimmerBlock className="h-32 w-full rounded-xl" />
            <div className="grid grid-cols-2 gap-4">
              <ShimmerBlock className="h-12 w-full rounded-xl" />
              <ShimmerBlock className="h-12 w-full rounded-xl" />
            </div>
            <ShimmerBlock className="h-24 w-full rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <span role="status" aria-live="polite" className="sr-only">
        Chargement en cours...
      </span>
      {indices.map((i) => {
        if (variant === "row") {
          return <ManagementRowSkeleton key={i} className={className} />;
        }
        if (variant === "video") {
          return <VideoCardSkeleton key={i} className={className} />;
        }
        if (variant === "compact") {
          return <CompactItemSkeleton key={i} className={className} />;
        }
        return <DocumentCardSkeleton key={i} className={className} />;
      })}
    </>
  );
};

export default ShimmerSkeleton;
