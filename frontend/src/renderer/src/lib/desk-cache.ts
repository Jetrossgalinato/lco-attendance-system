import { toDateInputValue } from "@/data/attendance"

const STORAGE_KEY = "lco-desk-cache"
const TTL_MS = 45 * 60_000

type CacheEntry = {
  day: string
  expiresAt: number
  value: unknown
}

type CacheStore = Record<string, CacheEntry>

function todayKey(date = new Date()): string {
  return toDateInputValue(date)
}

function readStore(): CacheStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as CacheStore
    return parsed && typeof parsed === "object" ? parsed : {}
  } catch {
    return {}
  }
}

function writeStore(store: CacheStore): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
  } catch {
    // Quota / private mode — ignore persistence failures.
  }
}

function isSameDay(entry: CacheEntry, day = todayKey()): boolean {
  return entry.day === day
}

/** Soft hit: same calendar day and within TTL. */
export function deskCacheGet<T>(key: string): T | undefined {
  const store = readStore()
  const entry = store[key]
  if (!entry) return undefined
  const day = todayKey()
  if (!isSameDay(entry, day) || entry.expiresAt <= Date.now()) {
    delete store[key]
    writeStore(store)
    return undefined
  }
  return entry.value as T
}

/**
 * Offline fallback: same calendar day only (ignores TTL).
 * Yesterday’s rows are never returned.
 */
export function deskCacheGetSameDay<T>(key: string): T | undefined {
  const store = readStore()
  const entry = store[key]
  if (!entry) return undefined
  const day = todayKey()
  if (!isSameDay(entry, day)) {
    delete store[key]
    writeStore(store)
    return undefined
  }
  return entry.value as T
}

export function deskCacheSet(
  key: string,
  value: unknown,
  ttlMs = TTL_MS
): void {
  const store = readStore()
  store[key] = {
    day: todayKey(),
    expiresAt: Date.now() + ttlMs,
    value,
  }
  writeStore(store)
}

export function invalidateDeskCaches(): void {
  writeStore({})
}

/** Drop any entries stamped for a day other than today. */
export function clearStaleDeskCaches(): void {
  const store = readStore()
  const day = todayKey()
  let changed = false
  for (const key of Object.keys(store)) {
    if (!isSameDay(store[key], day)) {
      delete store[key]
      changed = true
    }
  }
  if (changed) writeStore(store)
}

export function attendanceScansCacheKey(from?: string, to?: string): string {
  return `attendance-scans:${from ?? "*"}:${to ?? "*"}`
}

export function attendanceSummaryCacheKey(from?: string, to?: string): string {
  return `attendance-summary:${from ?? "*"}:${to ?? "*"}`
}

export function attendanceRankingCacheKey(
  from?: string,
  to?: string,
  limit = 5
): string {
  return `attendance-ranking:${from ?? "*"}:${to ?? "*"}:${limit}`
}

export function borrowScansCacheKey(from?: string, to?: string): string {
  return `borrow-scans:${from ?? "*"}:${to ?? "*"}`
}

export const BORROW_SUMMARY_CACHE_KEY = "borrow-summary"

export function borrowRankingCacheKey(
  groupBy: "college" | "organization",
  from?: string,
  to?: string,
  limit = 5
): string {
  return `borrow-ranking:${groupBy}:${from ?? "*"}:${to ?? "*"}:${limit}`
}
