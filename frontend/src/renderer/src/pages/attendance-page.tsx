import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { AppHeaderActions } from "@/components/app-header-actions"
import { AttendanceRanking } from "@/components/attendance/attendance-ranking"
import { AttendanceSummaryCards } from "@/components/attendance/attendance-summary"
import { AttendanceTable } from "@/components/attendance/attendance-table"
import { IdScanInput } from "@/components/attendance/id-scan-input"
import { QrScanner } from "@/components/attendance/qr-scanner"
import { DeskSyncChip } from "@/components/desk-sync-chip"
import {
  SCAN_COOLDOWN_MS,
  SCAN_FEEDBACK_MS,
  toDateInputValue,
  weekToDateRange,
  type AttendanceRank,
  type AttendanceRecord,
  type AttendanceSummary,
  type AttendanceType,
} from "@/data/attendance"
import {
  fetchAttendanceRanking,
  fetchAttendanceScans,
  fetchAttendanceSummary,
} from "@/lib/api"
import {
  attendanceRankingCacheKey,
  attendanceScansCacheKey,
  attendanceSummaryCacheKey,
  clearStaleDeskCaches,
  deskCacheGetSameDay,
  deskCacheSet,
  invalidateDeskCaches,
} from "@/lib/desk-cache"
import {
  bumpAttendanceRank,
  drainOutbox,
  ensureDeskSnapshot,
  getDeskSyncStatus,
  loadMergedAttendance,
  mergeAttendanceRecords,
  rankAttendanceLocal,
  recordAttendanceScan,
  subscribeConnectivity,
  subscribeSyncStatus,
  summarizeAttendanceLocal,
  withTimeout,
  type DeskSyncStatus,
} from "@/lib/offline"
import { playScanSuccessSound } from "@/lib/scan-sound"

type AttendancePageProps = {
  onChangeMode: () => void
  onLoginClick: () => void
}

const EMPTY_SUMMARY: AttendanceSummary = {
  present: 0,
  late: 0,
  total: 0,
  rate: 0,
}

const EMPTY_SYNC: DeskSyncStatus = {
  online: true,
  pendingCount: 0,
  syncing: false,
  lastError: null,
  hasSnapshot: false,
}

export function AttendancePage({
  onChangeMode,
  onLoginClick,
}: AttendancePageProps) {
  const today = toDateInputValue()
  const [fromDate, setFromDate] = useState(today)
  const [toDate, setToDate] = useState(today)
  const [records, setRecords] = useState<AttendanceRecord[]>([])
  const [summary, setSummary] = useState<AttendanceSummary>(EMPTY_SUMMARY)
  const [ranks, setRanks] = useState<AttendanceRank[]>([])
  const [scanType, setScanType] = useState<AttendanceType>("Time In")
  const [scanValue, setScanValue] = useState("")
  const [message, setMessage] = useState<string | null>(null)
  const [messageTone, setMessageTone] = useState<"error" | "success" | null>(
    null
  )
  const [cooldownUntil, setCooldownUntil] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [scanning, setScanning] = useState(false)
  const [syncStatus, setSyncStatus] = useState<DeskSyncStatus>(EMPTY_SYNC)

  const scanTypeRef = useRef(scanType)
  const cooldownUntilRef = useRef(cooldownUntil)
  const scanningRef = useRef(false)
  const feedbackTimerRef = useRef<number | null>(null)
  const recordsRef = useRef(records)
  const ranksRef = useRef(ranks)

  useEffect(() => {
    scanTypeRef.current = scanType
  }, [scanType])

  useEffect(() => {
    cooldownUntilRef.current = cooldownUntil
  }, [cooldownUntil])

  useEffect(() => {
    recordsRef.current = records
  }, [records])

  useEffect(() => {
    ranksRef.current = ranks
  }, [ranks])

  useEffect(() => {
    if (cooldownUntil <= Date.now()) return
    const id = window.setInterval(() => setNow(Date.now()), 200)
    return () => window.clearInterval(id)
  }, [cooldownUntil])

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current)
      }
    }
  }, [])

  const refreshSyncStatus = useCallback(async () => {
    setSyncStatus(await getDeskSyncStatus())
  }, [])

  const coolingDown = now < cooldownUntil

  const showFeedback = useCallback(
    (text: string, tone: "error" | "success") => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current)
      }
      setMessage(text)
      setMessageTone(tone)
      feedbackTimerRef.current = window.setTimeout(() => {
        setMessage(null)
        setMessageTone(null)
        setScanValue("")
        feedbackTimerRef.current = null
      }, SCAN_FEEDBACK_MS)
    },
    []
  )

  const persistAttendanceDeskCache = useCallback(
    (
      from: string,
      to: string,
      nextRecords: AttendanceRecord[],
      nextSummary: AttendanceSummary,
      nextRanks: AttendanceRank[]
    ) => {
      const rankingRange = weekToDateRange()
      deskCacheSet(attendanceScansCacheKey(from, to), nextRecords)
      deskCacheSet(attendanceSummaryCacheKey(from, to), nextSummary)
      deskCacheSet(
        attendanceRankingCacheKey(rankingRange.from, rankingRange.to, 5),
        nextRanks
      )
    },
    []
  )

  const applyDeskState = useCallback(
    async (
      nextRecords: AttendanceRecord[],
      nextSummary: AttendanceSummary,
      nextRanks: AttendanceRank[]
    ) => {
      setRecords(nextRecords)
      setSummary(nextSummary)
      setRanks(nextRanks)
      await refreshSyncStatus()
    },
    [refreshSyncStatus]
  )

  const refreshDesk = useCallback(
    async (from: string, to: string, force = false) => {
      clearStaleDeskCaches()
      const range = { from, to }
      const rankingRange = weekToDateRange()
      const scansKey = attendanceScansCacheKey(from, to)
      const summaryKey = attendanceSummaryCacheKey(from, to)
      const rankingKey = attendanceRankingCacheKey(
        rankingRange.from,
        rankingRange.to,
        5
      )

      try {
        const [nextRecords, nextSummary, nextRanks] = await withTimeout(
          Promise.all([
            fetchAttendanceScans(range, { force }),
            fetchAttendanceSummary(range, { force }),
            fetchAttendanceRanking(rankingRange, 5, { force }),
          ])
        )
        const merged = await loadMergedAttendance(nextRecords)
        const summaryForUi =
          merged.length === nextRecords.length
            ? nextSummary
            : summarizeAttendanceLocal(merged)
        await applyDeskState(merged, summaryForUi, nextRanks)
        persistAttendanceDeskCache(from, to, nextRecords, nextSummary, nextRanks)
      } catch {
        const cachedScans =
          deskCacheGetSameDay<AttendanceRecord[]>(scansKey) ?? []
        const cachedSummary =
          deskCacheGetSameDay<AttendanceSummary>(summaryKey)
        const cachedRanks =
          deskCacheGetSameDay<AttendanceRank[]>(rankingKey)
        const merged = await loadMergedAttendance(cachedScans)
        const nextSummary =
          cachedSummary && merged.length === cachedScans.length
            ? cachedSummary
            : summarizeAttendanceLocal(merged)
        const nextRanks = cachedRanks ?? rankAttendanceLocal(merged, 5)
        await applyDeskState(merged, nextSummary, nextRanks)
      }
    },
    [applyDeskState, persistAttendanceDeskCache]
  )

  useEffect(() => {
    void ensureDeskSnapshot().then(async () => {
      await drainOutbox()
      await refreshDesk(fromDate, toDate, false)
    })
    const unsubOnline = subscribeConnectivity(() => {
      void drainOutbox().then(() => {
        invalidateDeskCaches()
        void refreshDesk(fromDate, toDate, true)
      })
    })
    const unsubSync = subscribeSyncStatus(() => {
      void refreshSyncStatus()
    })
    return () => {
      unsubOnline()
      unsubSync()
    }
  }, [fromDate, toDate, refreshDesk, refreshSyncStatus])

  const handleScan = useCallback(
    async (rawId: string) => {
      if (Date.now() < cooldownUntilRef.current || scanningRef.current) {
        return
      }

      scanningRef.current = true
      setScanning(true)
      try {
        const result = await recordAttendanceScan(rawId, scanTypeRef.current)
        if (!result.ok) {
          showFeedback(result.message, "error")
          return
        }

        void playScanSuccessSound()
        showFeedback(
          result.offline
            ? `Saved offline · ${result.record.name} · ${result.record.type}`
            : `Recorded ${result.record.name} · ${result.record.type}`,
          "success"
        )
        setCooldownUntil(Date.now() + SCAN_COOLDOWN_MS)
        setNow(Date.now())

        const merged = mergeAttendanceRecords(recordsRef.current, [
          result.record,
        ])
        const nextSummary = summarizeAttendanceLocal(merged)
        const nextRanks = bumpAttendanceRank(ranksRef.current, result.record, 5)
        await applyDeskState(merged, nextSummary, nextRanks)
        persistAttendanceDeskCache(
          fromDate,
          toDate,
          merged,
          nextSummary,
          nextRanks
        )
      } finally {
        scanningRef.current = false
        setScanning(false)
      }
    },
    [
      applyDeskState,
      fromDate,
      persistAttendanceDeskCache,
      showFeedback,
      toDate,
    ]
  )

  const sessionLabel = useMemo(() => {
    return new Date().toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    })
  }, [])

  return (
    <div className="app-shell text-foreground">
      <main className="relative z-[1] mx-auto flex min-h-full max-w-7xl flex-col gap-8 px-6 py-10 md:px-8">
        <header className="flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-2.5">
            <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              Session · {sessionLabel} · Live
            </p>
            <h1 className="text-4xl font-black tracking-[-0.05em] text-foreground md:text-5xl">
              LCO Attendance
            </h1>
            <p className="font-serif max-w-2xl text-lg text-foreground/80 italic">
              QR camera stays on — choose Time In or Time Out, then scan or type
              an ID.
            </p>
            <DeskSyncChip status={syncStatus} />
          </div>
          <AppHeaderActions
            onChangeMode={onChangeMode}
            onLoginClick={onLoginClick}
          />
        </header>

        <AttendanceSummaryCards summary={summary} />

        <section className="surface-card surface-elevated grid h-auto overflow-hidden md:h-[300px] md:grid-cols-[minmax(280px,380px)_minmax(0,1fr)]">
          <QrScanner
            paused={coolingDown || scanning}
            onReading={setScanValue}
            onScan={handleScan}
            className="h-[240px] border-b border-border/80 md:h-full md:border-r md:border-b-0"
          />
          <IdScanInput
            value={scanValue}
            scanType={scanType}
            message={message}
            messageTone={messageTone}
            coolingDown={coolingDown || scanning}
            onChange={setScanValue}
            onScanTypeChange={setScanType}
            onSubmitId={handleScan}
          />
        </section>

        <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <AttendanceTable
            records={records}
            fromDate={fromDate}
            toDate={toDate}
            onFromDateChange={setFromDate}
            onToDateChange={setToDate}
          />
          <AttendanceRanking ranks={ranks} />
        </div>
      </main>
    </div>
  )
}
