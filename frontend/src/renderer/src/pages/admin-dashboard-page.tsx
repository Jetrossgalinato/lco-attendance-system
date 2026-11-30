import { useCallback, useEffect, useMemo, useState } from "react"

import {
  AttendanceStatusChart,
  BorrowsByCollegeChart,
  TopOrganizationsChart,
  WeeklyAttendanceChart,
} from "@/components/admin/admin-charts"
import { AdminActivityTable } from "@/components/admin/admin-activity-table"
import { AdminDashboardSkeleton } from "@/components/admin/admin-dashboard-skeleton"
import { AdminKpiCards } from "@/components/admin/admin-kpi-cards"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { AdminActivityRow, AdminDashboardData } from "@/data/admin"
import { toDateInputValue, weekToDateRange } from "@/data/attendance"
import { fetchAdminActivity, fetchAdminDashboard } from "@/lib/api"

const RECENT_ACTIVITY_LIMIT = 10

function formatRangeSubtitle(from: string, to: string): string {
  if (from === to) return from
  return `${from} → ${to}`
}

export function AdminDashboardPage() {
  const today = toDateInputValue()
  const defaultRange = weekToDateRange()
  const [fromDate, setFromDate] = useState(defaultRange.from)
  const [toDate, setToDate] = useState(defaultRange.to)
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null)
  const [activity, setActivity] = useState<AdminActivityRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const statsRange = useMemo(
    () => ({ from: fromDate, to: toDate }),
    [fromDate, toDate]
  )
  const rangeSubtitle = useMemo(
    () => formatRangeSubtitle(fromDate, toDate),
    [fromDate, toDate]
  )

  const loadDashboard = useCallback(
    async (force = false) => {
      setLoading(true)
      setError(null)
      // Recent activity keeps its own client-side From/To; load a week window.
      const activityRange = weekToDateRange()
      try {
        const [nextDashboard, nextActivity] = await Promise.all([
          fetchAdminDashboard(statsRange, { force }),
          fetchAdminActivity(activityRange, { force }),
        ])
        setDashboard(nextDashboard)
        setActivity(nextActivity.slice(0, RECENT_ACTIVITY_LIMIT))
      } catch (err) {
        setDashboard(null)
        setActivity([])
        setError(
          err instanceof Error ? err.message : "Failed to load dashboard."
        )
      } finally {
        setLoading(false)
      }
    },
    [statsRange]
  )

  useEffect(() => {
    void loadDashboard(false)
  }, [loadDashboard])

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-2 py-4 sm:px-4 md:px-6 md:py-6">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2.5">
          <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
            Admin · Overview
          </p>
          <h1 className="text-4xl font-black tracking-[-0.05em] text-foreground md:text-5xl">
            Admin Dashboard
          </h1>
          <p className="font-serif max-w-2xl text-lg text-foreground/80 italic">
            Live overview from attendance and borrowing.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <label className="w-fit space-y-1">
            <span className="block text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              From
            </span>
            <Input
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={(event) => setFromDate(event.target.value)}
              className="block h-9 w-[9.5rem] cursor-pointer px-2"
            />
          </label>
          <label className="w-fit space-y-1">
            <span className="block text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              To
            </span>
            <Input
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={(event) => setToDate(event.target.value)}
              className="block h-9 w-[9.5rem] cursor-pointer px-2"
            />
          </label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 cursor-pointer"
            onClick={() => {
              setFromDate(today)
              setToDate(today)
            }}
          >
            Today
          </Button>
        </div>
      </header>

      {error ? (
        <div className="surface-card flex flex-col items-start gap-3 px-5 py-6">
          <p className="text-sm font-medium text-destructive" role="alert">
            {error}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="cursor-pointer"
            onClick={() => void loadDashboard(true)}
          >
            Retry
          </Button>
        </div>
      ) : loading || !dashboard ? (
        <AdminDashboardSkeleton />
      ) : (
        <>
          <AdminKpiCards kpis={dashboard.kpis} />

          <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
            <WeeklyAttendanceChart
              data={dashboard.weeklyAttendance}
              subtitle={`Present vs late · ${rangeSubtitle}`}
            />
            <BorrowsByCollegeChart
              data={dashboard.borrowsByCollege}
              subtitle={`Calculator loans · ${rangeSubtitle}`}
            />
          </div>

          <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)]">
            <AttendanceStatusChart
              data={dashboard.attendanceStatus}
              subtitle={`Present vs late · ${rangeSubtitle}`}
            />
            <TopOrganizationsChart
              data={dashboard.topOrganizations}
              subtitle={`Borrow volume · ${rangeSubtitle}`}
            />
          </div>

          <AdminActivityTable rows={activity} />
        </>
      )}
    </main>
  )
}
