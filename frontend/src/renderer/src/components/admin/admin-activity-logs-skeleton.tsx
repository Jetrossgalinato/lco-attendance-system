import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

const ROW_COUNT = 10

const ROW_WIDTHS = [
  ["w-28", "w-20", "w-28", "w-20", "w-24", "w-16"],
  ["w-24", "w-20", "w-24", "w-16", "w-28", "w-14"],
  ["w-28", "w-20", "w-32", "w-20", "w-20", "w-16"],
  ["w-24", "w-20", "w-28", "w-16", "w-24", "w-14"],
  ["w-28", "w-20", "w-24", "w-20", "w-28", "w-16"],
  ["w-24", "w-20", "w-32", "w-16", "w-20", "w-14"],
  ["w-28", "w-20", "w-28", "w-20", "w-24", "w-16"],
  ["w-24", "w-20", "w-24", "w-16", "w-28", "w-14"],
  ["w-28", "w-20", "w-32", "w-20", "w-20", "w-16"],
  ["w-24", "w-20", "w-28", "w-16", "w-24", "w-14"],
] as const

export function AdminActivityLogsSkeleton() {
  return (
    <section
      className="surface-card flex flex-col overflow-hidden"
      aria-busy="true"
      aria-label="Loading activity"
    >
      <div className="flex shrink-0 flex-col gap-3 border-b border-border/80 px-5 py-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-3 w-24" />
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <div className="min-w-[12rem] flex-1 space-y-1 sm:max-w-[16rem]">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-9 w-full" />
          </div>
          <div className="space-y-1">
            <Skeleton className="h-3 w-10" />
            <Skeleton className="h-9 w-[9.5rem]" />
          </div>
          <div className="space-y-1">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-9 w-[9.5rem]" />
          </div>
          <div className="space-y-1">
            <Skeleton className="h-3 w-10" />
            <Skeleton className="h-9 w-[9.5rem]" />
          </div>
          <div className="space-y-1">
            <Skeleton className="h-3 w-8" />
            <Skeleton className="h-9 w-[9.5rem]" />
          </div>
          <Skeleton className="h-9 w-16" />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-5">
        <div className="grid grid-cols-6 gap-3 border-b border-border/60 py-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-3 w-14" />
          ))}
        </div>
        <div className="divide-y divide-border/60">
          {Array.from({ length: ROW_COUNT }, (_, rowIndex) => {
            const widths = ROW_WIDTHS[rowIndex]
            return (
              <div
                key={rowIndex}
                className="grid grid-cols-6 items-center gap-3 py-3.5"
              >
                <Skeleton className={cn("h-4", widths[0])} />
                <Skeleton className={cn("h-4", widths[1])} />
                <Skeleton className={cn("h-4", widths[2])} />
                <Skeleton className={cn("h-5 rounded-full", widths[3])} />
                <Skeleton className={cn("h-4", widths[4])} />
                <Skeleton className={cn("h-5 rounded-full", widths[5])} />
              </div>
            )
          })}
        </div>
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border/80 px-5 py-3.5">
        <Skeleton className="h-3 w-24" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-8 w-20" />
        </div>
      </div>
    </section>
  )
}
