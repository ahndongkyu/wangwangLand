import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { CalendarDays, List } from "lucide-react"

import {
  CategoryFilter,
  listEventsInRange,
  MonthGrid,
  MonthNav,
  type EventCategory,
} from "@/features/events"
import { monthRange, yearMonthKst, todayKst } from "@/features/events/lib/date"
import { createClient } from "@/shared/lib/supabase/server"
import { getCalendarApplicationLinks } from "@/features/events/api/calendar-links"
import { validDate } from "@/features/applications/lib/admin-list"
import { loginHref } from "@/features/members/lib/login-return"

export const metadata: Metadata = {
  title: "일정",
  description: "왕왕랜드의 월별 봉사·행사 일정을 확인하세요.",
}
export const dynamic = "force-dynamic"

const VALID_CATS: EventCategory[] = [
  "volunteer",
  "regular_volunteer",
  "event",
  "closed",
  "custom",
]
const YM_RE = /^\d{4}-\d{2}$/

function parseCategories(raw: string | undefined): EventCategory[] {
  if (!raw) return []
  return raw
    .split(",")
    .map((value) => value.trim() as EventCategory)
    .filter((category) => VALID_CATS.includes(category))
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ ym?: string; cat?: string; date?: string }>
}) {
  const params = await searchParams
  const yearMonth =
    params.ym && YM_RE.test(params.ym) ? params.ym : yearMonthKst(todayKst())
  const categories = parseCategories(params.cat)
  const eventCategories: EventCategory[] = categories.length === 1 && categories[0] === "volunteer"
    ? ["volunteer", "regular_volunteer"]
    : categories

  const supabase = await createClient()
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session?.user) redirect(loginHref("/calendar"))

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", session.user.id)
    .maybeSingle()
  const isStaff = profile?.role === "admin" || profile?.role === "staff"

  const { from, to } = monthRange(yearMonth)
  const events = await listEventsInRange({
    from,
    to,
    categories: eventCategories.length > 0 ? eventCategories : undefined,
    includeInternal: isStaff,
  })

  const applicationLinks = await getCalendarApplicationLinks(events, "/calendar", yearMonth)
  return (
    <div className="mx-auto w-full max-w-5xl px-gutter py-section md:py-8">
      <header className="mb-4 flex items-center justify-between gap-3 sm:mb-6 sm:flex-wrap">
        <div>
          <h1 className="flex items-center gap-2 text-page-title font-bold text-foreground md:text-3xl">
            <CalendarDays className="size-6 text-primary sm:size-7" aria-hidden />
            일정
          </h1>
          <p className="mt-1 text-sm text-muted-foreground sm:mt-2">
            날짜를 선택해 일정을 확인하세요.
          </p>
        </div>
        <Link
          href="/calendar/list"
          className="inline-flex min-h-touch shrink-0 items-center gap-2 rounded-panel border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-secondary"
        >
          <List className="size-3.5" aria-hidden />
          내 일정
        </Link>
      </header>

      <MonthNav
        yearMonth={yearMonth}
        basePath="/calendar"
        searchParams={{
          cat: categories.length > 0 ? categories.join(",") : undefined,
        }}
      />

      <CategoryFilter
        singleSelect
        active={categories}
        basePath="/calendar"
        searchParams={{ ym: yearMonth }}
      />

      <MonthGrid
        key={`${yearMonth}-${params.date ?? ""}-${categories.join(",")}`}
        yearMonth={yearMonth}
        events={events}
        hrefBase={isStaff ? "/admin/calendar" : "/calendar"}
        maskNames={!isStaff}
        readOnly={!isStaff}
        returnPath="/calendar"
        categoryFilter={categories.join(",")}
        initialSelectedDate={params.date && validDate(params.date) ? params.date : undefined}
        applicationLinks={applicationLinks}
      />
    </div>
  )
}
