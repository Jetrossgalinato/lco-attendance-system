const TTL_MS = 60_000

type CacheEntry = {
  expiresAt: number
  value: unknown
}

const store = new Map<string, CacheEntry>()

export function adminCacheGet<T>(key: string): T | undefined {
  const entry = store.get(key)
  if (!entry) return undefined
  if (entry.expiresAt <= Date.now()) {
    store.delete(key)
    return undefined
  }
  return entry.value as T
}

export function adminCacheSet(key: string, value: unknown, ttlMs = TTL_MS): void {
  store.set(key, { expiresAt: Date.now() + ttlMs, value })
}

export function invalidateAdminCaches(): void {
  for (const key of [...store.keys()]) {
    if (
      key === "dashboard" ||
      key.startsWith("dashboard:") ||
      key === "currently-out" ||
      key.startsWith("activity:") ||
      key.startsWith("attendance-employees") ||
      key.startsWith("members:")
    ) {
      store.delete(key)
    }
  }
}

export function dashboardCacheKey(from?: string, to?: string): string {
  return `dashboard:${from ?? "*"}:${to ?? "*"}`
}

export function activityCacheKey(from?: string, to?: string): string {
  return `activity:${from ?? "*"}:${to ?? "*"}`
}

export function attendanceEmployeesCacheKey(
  from?: string,
  to?: string
): string {
  return `attendance-employees:${from ?? "*"}:${to ?? "*"}`
}

export function membersCacheKey(
  active: "all" | "true" | "false" = "all"
): string {
  return `members:${active}`
}

export const CURRENTLY_OUT_CACHE_KEY = "currently-out"
