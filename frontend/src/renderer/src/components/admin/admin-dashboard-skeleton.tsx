import type { ReactNode } from "react"

import { Skeleton } from "@/components/ui/skeleton"

function ChartCardSkeleton({ children }: { children: ReactNode }) {
  return (
    <section className="surface-card flex min-h-[320px] flex-col overflow-hidden px-5 py-5">
      <div className="mb-4 space-y-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-3 w-52" />
      </div>
      <div className="flex min-h-0 flex-1 items-end">{children}</div>
    </section>
  )
}

function KpiSkeleton() {
  return (
    <article className="surface-card px-5 py-5">
      <Skeleton className="h-3 w-20" />
      <Skeleton className="mt-3 h-9 w-16" />
      <Skeleton className="mt-3 h-3 w-28" />
    </article>
  )
}

export function AdminDashboardSkeleton() {
  return (
    <div
      className="flex flex-col gap-8"
      aria-busy="true"
      aria-label="Loading dashboard"
    >
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiSkeleton />
        <KpiSkeleton />
        <KpiSkeleton />
        <KpiSkeleton />
      </section>

      <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <ChartCardSkeleton>
          <div className="flex h-[240px] w-full items-end gap-3 px-1 pb-1">
            {Array.from({ length: 7 }, (_, index) => (
              <div
                key={index}
                className="flex flex-1 flex-col justify-end gap-1"
              >
                <Skeleton
                  className="w-full rounded-md"
                  style={{ height: `${42 + ((index * 17) % 50)}%` }}
                />
                <Skeleton className="mx-auto h-2 w-6" />
              </div>
            ))}
          </div>
        </ChartCardSkeleton>

        <ChartCardSkeleton>
          <div className="flex h-[240px] w-full items-end gap-3 px-2 pb-1">
            {Array.from({ length: 5 }, (_, index) => (
              <div
                key={index}
                className="flex flex-1 flex-col justify-end gap-1"
              >
                <Skeleton
                  className="w-full rounded-t-md"
                  style={{ height: `${35 + ((index * 23) % 55)}%` }}
                />
                <Skeleton className="mx-auto h-2 w-8" />
              </div>
            ))}
          </div>
        </ChartCardSkeleton>
      </div>

      <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)]">
        <ChartCardSkeleton>
          <div className="flex h-[240px] w-full flex-col items-center justify-center gap-4">
            <Skeleton className="size-40 rounded-full" />
            <div className="flex gap-4">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-3 w-12" />
            </div>
          </div>
        </ChartCardSkeleton>

        <ChartCardSkeleton>
          <div className="flex h-[240px] w-full flex-col justify-center gap-4 py-2">
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="flex items-center gap-3">
                <Skeleton className="h-3 w-24 shrink-0" />
                <Skeleton
                  className="h-4 rounded-md"
                  style={{ width: `${70 - index * 12}%` }}
                />
              </div>
            ))}
          </div>
        </ChartCardSkeleton>
      </div>

      <section className="surface-card flex flex-col overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border/80 px-5 py-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-3 w-24" />
          </div>
          <div className="flex flex-wrap items-end gap-2.5">
            <Skeleton className="h-9 w-[9.5rem]" />
            <Skeleton className="h-9 w-[9.5rem]" />
            <Skeleton className="h-9 w-16" />
          </div>
        </div>
        <div className="divide-y divide-border/60 px-5">
          {Array.from({ length: 5 }, (_, index) => (
            <div
              key={index}
              className="grid grid-cols-[7rem_1fr_5.5rem_1fr_5rem] items-center gap-3 py-3.5"
            >
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
