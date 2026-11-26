import type { DeskSyncStatus } from "@/lib/offline/types"
import { cn } from "@/lib/utils"

type DeskSyncChipProps = {
  status: DeskSyncStatus
  className?: string
}

type DotTone = "green" | "amber" | "red"

function resolveLabel(status: DeskSyncStatus): string {
  if (!status.hasSnapshot && !status.online) {
    return "Offline · no roster"
  }
  if (status.syncing) {
    return `Syncing… · ${status.pendingCount} pending`
  }
  if (!status.online && status.pendingCount > 0) {
    return `Offline · ${status.pendingCount} pending`
  }
  if (!status.online) {
    return "Offline"
  }
  if (status.pendingCount > 0) {
    return `Online · ${status.pendingCount} pending`
  }
  if (status.lastError) {
    return "Online · sync issue"
  }
  return "Online"
}

function resolveDotTone(status: DeskSyncStatus): DotTone {
  if (!status.online) return "red"
  if (status.syncing || status.pendingCount > 0 || status.lastError) {
    return "amber"
  }
  return "green"
}

export function DeskSyncChip({ status, className }: DeskSyncChipProps) {
  const label = resolveLabel(status)
  const tone = resolveDotTone(status)

  return (
    <p
      className={cn(
        "inline-flex items-center gap-2 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase",
        className
      )}
      title={status.lastError ?? undefined}
    >
      <span>{label}</span>
      <span
        aria-hidden
        className={cn(
          "inline-block size-2 shrink-0 rounded-full",
          tone === "green" && "animate-pulse bg-emerald-500",
          tone === "amber" && "bg-amber-500",
          tone === "red" && "bg-red-500"
        )}
      />
    </p>
  )
}
