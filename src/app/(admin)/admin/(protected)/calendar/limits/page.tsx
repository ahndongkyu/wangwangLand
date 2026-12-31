import Link from "next/link"
import { createClient } from "@/shared/lib/supabase/server"
import { isValidVolunteerDate, volunteerToday } from "@/features/applications/lib/volunteer-operating-hours"
import { dateKey, monthGridDays } from "@/features/events/lib/date"
import { MonthNav } from "@/features/events"
import { LimitEditor } from "./limit-editor"

export const metadata = { title: "봉사 신청 제한" }
export const dynamic = "force-dynamic"

export default async function VolunteerLimitsPage({
  searchParams,
}: {
  searchParams: Promise<{ ym?: string; date?: string }>
}) {
  const { ym, date } = await searchParams
  const today = volunteerToday()
  const initial = date && isValidVolunteerDate(date) ? date : ym + "-01"
  const selected = isValidVolunteerDate(initial) && initial >= today ? initial : today
  const month = selected.slice(0, 7)
  const days = monthGridDays(month).map(dateKey)
  const client = await createClient()
  const { data, error } = await client.from("volunteer_time_limits")
    .select("day,start_time,end_time,reason,revision")
    .gte("day", month + "-01").lte("day", days[days.length - 1])

  return (
    <div className="mx-auto max-w-5xl px-gutter py-section md:px-6">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-page-title font-bold">봉사 신청 제한</h1>
        <Link className="inline-flex min-h-touch items-center text-sm font-medium text-primary" href={`/admin/calendar?ym=${month}`}>일정 관리</Link>
      </header>
      <MonthNav yearMonth={month} basePath="/admin/calendar/limits" />
      {error ? <p role="alert" className="text-destructive">제한 설정을 불러오지 못했습니다. 새로고침해 주세요.</p> : (
        <LimitEditor key={selected} days={days} today={today} initial={selected} limits={data} />
      )}
    </div>
  )
}
