"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { X } from "lucide-react"

import {
  CATEGORY_COLOR,
  customColorStyle,
  eventDisplayLabel,
  getEventTitle,
  publicEventTitle,
  type CalendarEvent,
} from "../types"
import {
  dateKey,
  formatTimeKst,
  isSameMonth,
  isToday,
  monthGridDays,
  KST_OFFSET_MS,
} from "../lib/date"
import { getHolidayName } from "../lib/holidays"
import { cn } from "@/shared/lib/utils"
import { calendarEventHref, calendarReturnHref } from "../lib/navigation"
import type { VisitSummary } from "../lib/visit-summary"
import { VisitSummaryPanel } from "./visit-summary"
import { useVolunteerTimeLimits } from "@/features/applications/lib/use-volunteer-time-limits"
import { getVolunteerTimeOptions, isFullDayLimit, limitLabel, volunteerFormLastDate, volunteerToday } from "@/features/applications/lib/volunteer-operating-hours"
import { VolunteerLimitNotice } from "@/features/applications/components/volunteer-time-field"
import { useApplicationDateLimits } from "@/shared/lib/use-application-date-limits"

interface Props {
  yearMonth: string
  events: CalendarEvent[]
  hrefBase?: string
  addHrefBase?: string
  maskNames?: boolean
  readOnly?: boolean
  initialSelectedDate?: string
  returnPath?: string
  categoryFilter?: string
  applicationLinks?: Record<string, { href: string; label: string; wholeRow?: boolean }>
  volunteerVisits?: Record<string, VisitSummary> | null
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"]

export function MonthGrid({
  yearMonth,
  events,
  hrefBase = "/admin/calendar",
  addHrefBase,
  maskNames = false,
  readOnly = false,
  initialSelectedDate,
  returnPath = hrefBase, categoryFilter, applicationLinks = {},
  volunteerVisits,
}: Props) {
  const router = useRouter()
  const days = monthGridDays(yearMonth)
  const publicView = returnPath === "/calendar" || returnPath === "/"
  const { limits, pending, error } = useVolunteerTimeLimits(dateKey(days[0]), dateKey(days[days.length - 1]))
  const byDay = new Map(limits.map(limit => [limit.day, limit]))
  const dayLimits = useApplicationDateLimits(publicView ? "volunteer" : undefined, yearMonth, 1)
  const [selectedKey, setSelectedKey] = useState<string | null>(initialSelectedDate ?? null)
  const selectedPanel = useRef<HTMLDivElement>(null)
  const selectedCell = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const panel = selectedPanel.current
    if (!panel || !window.matchMedia(publicView ? "(width < 64rem)" : "(width < 48rem)").matches) return
    const bottomInset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) || 0
    if (panel.getBoundingClientRect().top + 120 > window.innerHeight - bottomInset) {
      panel.scrollIntoView({ block: "start" })
    }
  }, [selectedKey, publicView])

  const byDate = new Map<string, CalendarEvent[]>()
  for (const ev of events) {
    const key = dateKey(new Date(ev.starts_at))
    const arr = byDate.get(key) ?? []
    arr.push(ev)
    byDate.set(key, arr)
  }

  const selectedEvents = selectedKey ? (byDate.get(selectedKey) ?? []) : []
  const limit = selectedKey ? byDay.get(selectedKey) : undefined
  const available = selectedKey ? getVolunteerTimeOptions([selectedKey], new Date(), limits) : []
  const eventHref = (event: CalendarEvent, day: string) => calendarEventHref(event, hrefBase, calendarReturnHref(returnPath, yearMonth, day, categoryFilter))

  // "5월 9일(금)" 형식
  function fullDayLabel(key: string) {
    const [y, m, d] = key.split("-").map(Number)
    const date = new Date(Date.UTC(y, m - 1, d) + KST_OFFSET_MS)
    const dow = ["일", "월", "화", "수", "목", "금", "토"][date.getUTCDay()]
    return `${m}월 ${d}일(${dow})`
  }

  function handleCellClick(cellKey: string, hasEvents: boolean, cell: HTMLDivElement) {
    if (publicView) {
      setSelectedKey(cellKey)
      return
    }
    if (selectedKey === cellKey) {
      setSelectedKey(null)
    } else {
      selectedCell.current = cell
      setSelectedKey(hasEvents ? cellKey : null)
      if (!hasEvents && addHrefBase) {
        router.push(`${addHrefBase}?date=${cellKey}`)
      }
    }
  }

  return (
    <div className={publicView ? "grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,30%)]" : "overflow-hidden rounded-panel border border-border bg-card"}>
      <div className={cn("min-w-0 overflow-hidden bg-card", publicView && "rounded-panel border border-border")}>
        {/* 요일 헤더 */}
        <div className="grid grid-cols-7 border-b border-border bg-secondary/50 text-center text-sm font-semibold text-muted-foreground sm:bg-secondary/40 sm:text-xs">
          {WEEKDAYS.map((w, i) => (
            <div
              key={w}
              className={cn(
                "py-2.5 sm:py-2",
                i === 0 && "text-destructive/80",
                i === 6 && "text-sky-600/80"
              )}
            >
              {w}
            </div>
          ))}
        </div>

        {/* 날짜 그리드 */}
        <div className="grid grid-cols-7 grid-rows-6">
          {days.map((d, i) => {
            const inMonth = isSameMonth(d, yearMonth)
            const today = isToday(d)
            const cellKey = dateKey(d)
            const dayEvents = byDate.get(cellKey) ?? []
            const restriction = byDay.get(cellKey)
            const dayNum = new Date(d.getTime() + 9 * 60 * 60 * 1000).getUTCDate()
            const dow = i % 7
            const isSelected = selectedKey === cellKey
            const holidayName = getHolidayName(cellKey)
            const isHolidayCell = !!holidayName

            return (
              <div
                key={d.toISOString()}
                role="button"
                aria-label={`${fullDayLabel(cellKey)}, 일정 ${dayEvents.length}건${restriction ? ", " + limitLabel(restriction) + " 봉사 신청 제한" : ""}`}
                aria-pressed={isSelected}
                tabIndex={0}
                onClick={e => handleCellClick(cellKey, dayEvents.length > 0 || !!restriction, e.currentTarget)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    handleCellClick(cellKey, dayEvents.length > 0 || !!restriction, e.currentTarget)
                  }
                }}
                className={cn(
                  "group border-r border-t border-border outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary",
                  // 데스크톱: 기존 높이 유지
                  publicView ? "sm:min-h-20 sm:p-1.5" : "sm:min-h-[110px] sm:p-1.5",
                  // 모바일: 날짜와 일정 표시가 읽히고 터치하기 쉬운 크기
                  "min-h-14 cursor-pointer p-1 sm:p-1.5",
                  (i + 1) % 7 === 0 && "border-r-0",
                  i < 7 && "border-t-0",
                  !inMonth && "bg-muted/30",
                  isSelected && "bg-primary/10 ring-2 ring-inset ring-primary/35",
                  addHrefBase && "sm:hover:bg-secondary/40 sm:focus-visible:bg-secondary/60"
                )}
              >
                {/* 날짜 숫자 */}
                <div className="flex items-center justify-between gap-1">
                  <div className="flex min-w-0 items-center gap-1">
                    <span
                      className={cn(
                        "inline-flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold sm:size-5 sm:text-[11px] sm:font-medium",
                        restriction && isFullDayLimit(restriction) && "bg-muted line-through",
                        today && "bg-foreground text-background",
                        !today && inMonth && (dow === 0 || isHolidayCell) && "text-destructive/80",
                        !today && inMonth && dow === 6 && !isHolidayCell && "text-sky-600/80",
                        !today && inMonth && dow !== 0 && dow !== 6 && !isHolidayCell && "text-foreground",
                        !inMonth && "text-muted-foreground/40"
                      )}
                    >
                      {dayNum}
                    </span>
                    {/* 공휴일 라벨 (날짜 바로 옆) */}
                    {isHolidayCell && inMonth && (
                      <span
                        className="hidden truncate text-[10px] font-semibold text-destructive/80 sm:inline"
                        title={holidayName ?? undefined}
                      >
                        {holidayName}
                      </span>
                    )}
                  </div>
                  {!isHolidayCell && addHrefBase && (
                    <span
                      aria-hidden
                      className="hidden text-[11px] text-muted-foreground/0 transition-opacity sm:block sm:group-hover:text-muted-foreground"
                    >
                      + 추가
                    </span>
                  )}
                </div>

                {/* 모바일: 컬러 도트 */}
                <div className="mt-1 flex min-h-2 items-center justify-center gap-1 sm:hidden">
                  {restriction && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-primary" />}
                  {dayEvents.slice(0, 2).map((ev) => {
                    const isCustom = ev.category === "custom"
                    const color = CATEGORY_COLOR[ev.category]
                    const customStyle = isCustom ? customColorStyle(ev.custom_color) : null
                    return (
                      <span
                        key={ev.id}
                        aria-hidden
                        style={customStyle?.dot}
                        className={cn(
                          "size-1.5 shrink-0 rounded-full ring-1 ring-background",
                          !isCustom && color.dot
                        )}
                      />
                    )
                  })}
                  {dayEvents.length > 0 && (
                    <span className="text-xs font-semibold leading-none text-muted-foreground">
                      {dayEvents.length}
                    </span>
                  )}
                </div>

                {/* 데스크톱: 텍스트 칩 — readOnly면 셀로 위임, 아니면 상세 페이지 */}
                <div className="mt-1 hidden space-y-0.5 sm:block">
                  {restriction && <p className="truncate rounded bg-primary/10 px-1 text-xs font-semibold text-primary" title={restriction.reason}>{isFullDayLimit(restriction) ? "봉사 제한" : limitLabel(restriction)}</p>}
                  {dayEvents.slice(0, 3).map((ev) => (
                    <EventChip
                      key={ev.id}
                      event={ev}
                      maskNames={maskNames}
                      readOnly={readOnly}
                      onClick={(e) => {
                        if (readOnly) {
                          // 공개 캘린더 — 셀 클릭으로 위임 (전파 막지 않음)
                          return
                        }
                        e.stopPropagation()
                        router.push(eventHref(ev, cellKey))
                      }}
                    />
                  ))}
                  {dayEvents.length > 3 && (
                    <p className="px-1 text-[10px] text-muted-foreground">
                      + {dayEvents.length - 3}개 더
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {limits.length > 0 && <p className="border-t border-border px-gutter py-2 text-sm text-muted-foreground"><span className="text-primary">●</span> 봉사 신청 제한 · <span className="line-through">날짜</span> 하루 전체 제한</p>}
        {error && <p role="alert" className="p-gutter text-sm text-destructive">봉사 신청 제한을 확인하지 못했습니다. 새로고침해 주세요.</p>}
      </div>
      {publicView && !selectedKey && (
        <p className="rounded-panel border border-border bg-card p-gutter text-sm text-muted-foreground">
          날짜를 선택하면 그날의 일정이 표시됩니다.
        </p>
      )}
      {selectedKey && (publicView || selectedEvents.length > 0 || limit) && (
        <div ref={selectedPanel} className={publicView ? "min-w-0 overflow-hidden rounded-panel border border-border bg-card" : "border-t border-border"} aria-live="polite">
          <div className="flex items-center justify-between bg-secondary/40 px-gutter py-2">
            <h3 className="text-base font-semibold text-foreground">
              {fullDayLabel(selectedKey)}
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                {selectedEvents.length}건
              </span>
            </h3>
            {!publicView && (
              <button
                type="button"
                onClick={() => {
                  setSelectedKey(null)
                  selectedCell.current?.focus()
                }}
                className="flex size-touch items-center justify-center rounded-full text-muted-foreground hover:bg-secondary focus-visible:ring-2 focus-visible:ring-primary"
                aria-label="닫기"
              >
                <X className="size-5" />
              </button>
            )}
          </div>
          {limit && <div className="space-y-3 p-gutter">
            <VolunteerLimitNotice limit={limit} />
            {publicView && (dayLimits.error ? <p role="alert" className="text-sm text-destructive">신청 가능 날짜를 확인하지 못했습니다.</p>
              : dayLimits.pending || pending ? <p className="text-sm text-muted-foreground">신청 가능 시간 확인 중…</p>
              : !selectedKey.startsWith(yearMonth) ? <Link className="inline-flex min-h-touch items-center text-primary" href={`${returnPath}?ym=${selectedKey.slice(0, 7)}&date=${selectedKey}`}>해당 월 일정 확인</Link>
              : dayLimits.dates.includes(selectedKey) || !available.length ? <p className="text-sm text-muted-foreground">이날은 봉사를 신청할 수 없어요.</p>
              : <>
                <p className="text-sm leading-6">신청 가능 · {available.join(" · ")}</p>
                {selectedKey <= volunteerFormLastDate(volunteerToday()) && (
                  <Link href={`/volunteer?date=${selectedKey}`} className="flex min-h-control items-center justify-center rounded-panel bg-primary font-semibold text-primary-foreground">봉사 신청하기</Link>
                )}
              </>)}
            {!publicView && <Link className="inline-flex min-h-touch items-center font-semibold text-primary" href={`/admin/calendar/limits?date=${selectedKey}`}>봉사 신청 제한 수정</Link>}
          </div>}
          {volunteerVisits !== undefined && <VisitSummaryPanel
            summary={volunteerVisits === null ? null : volunteerVisits[selectedKey] ?? { visits: 0, people: 0, unknown: 0 }}
            past={selectedKey < dateKey(new Date())}
          />}
          <ul className="divide-y divide-border">
            {selectedEvents.length === 0 && <li className="p-gutter text-sm text-muted-foreground">등록된 일정이 없습니다.</li>}
            {selectedEvents.map((ev) => {
              const isCustom = ev.category === "custom"
              const color = CATEGORY_COLOR[ev.category]
              const customStyle = isCustom ? customColorStyle(ev.custom_color) : null
              const displayTitle = maskNames ? publicEventTitle(ev) : getEventTitle(ev)

              const content = (
                <div className="flex min-h-control items-start gap-2 px-gutter py-3 sm:gap-3">
                  <span
                    style={customStyle?.soft}
                    className={cn(
                      "mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold",
                      !isCustom && color.soft,
                      !isCustom && color.softText
                    )}
                  >
                    {eventDisplayLabel(ev)}
                  </span>
                  <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <p className="text-base font-medium leading-6 text-foreground">
                      {displayTitle}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      <span className="inline-block tabular-nums">{ev.all_day ? "종일" : ev.starts_at === ev.ends_at ? formatTimeKst(ev.starts_at) : `${formatTimeKst(ev.starts_at)} – ${formatTimeKst(ev.ends_at)}`}</span>
                      {ev.location && <span className="block">{ev.location}</span>}
                    </p>
                  </div>
                  {!readOnly && (
                    <span className="mt-0.5 shrink-0 text-xs text-muted-foreground">→</span>
                  )}
                </div>
              )

              return (
                <li key={ev.id}>
                  {readOnly && applicationLinks[ev.id]?.wholeRow ? (
                    <Link
                      href={applicationLinks[ev.id].href}
                      aria-label={`${displayTitle} · ${applicationLinks[ev.id].label}`}
                      className="block transition-colors hover:bg-secondary/40 active:bg-secondary/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                    >
                      {content}
                    </Link>
                  ) : readOnly ? (
                    <div>{content}{applicationLinks[ev.id] && <div className="px-3 pb-3 sm:px-4"><Link href={applicationLinks[ev.id].href} className="inline-flex min-h-11 items-center rounded-lg border border-border px-3 text-sm text-primary hover:bg-primary/5">{applicationLinks[ev.id].label}</Link></div>}</div>
                  ) : (
                    <Link
                      href={eventHref(ev, selectedKey)}
                      className="block transition-colors hover:bg-secondary/40 active:bg-secondary/60"
                    >
                      {content}
                    </Link>
                  )}
                </li>
              )
            })}
            {addHrefBase && (
              <li>
                <Link
                  href={`${addHrefBase}?date=${selectedKey}`}
                  className="flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-semibold text-primary transition-colors hover:bg-primary/5"
                >
                  + 이 날 일정 추가
                </Link>
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}

function EventChip({
  event,
  onClick,
  maskNames,
  readOnly,
}: {
  event: CalendarEvent
  onClick: (e: React.MouseEvent) => void
  maskNames: boolean
  readOnly: boolean
}) {
  const isCustom = event.category === "custom"
  const color = CATEGORY_COLOR[event.category]
  const customStyle = isCustom ? customColorStyle(event.custom_color) : null
  const displayTitle = maskNames ? publicEventTitle(event) : getEventTitle(event)

  if (readOnly) {
    if (event.all_day) {
      return (
        <span
          title={displayTitle}
          style={customStyle?.background}
          className={cn(
            "block w-full truncate rounded-sm px-1.5 py-0.5 text-left text-[11px] font-medium",
            !isCustom && color.bg,
            !isCustom && color.text
          )}
        >
          {displayTitle}
        </span>
      )
    }
    return (
      <span
        title={`${formatTimeKst(event.starts_at)} ${displayTitle}`}
        className="flex w-full min-w-0 flex-col items-start gap-0.5 rounded-sm px-0.5 py-0.5 text-left text-xs"
      >
        <span
          style={customStyle?.soft}
          className={cn(
            "shrink-0 rounded px-1 py-px text-center text-xs font-semibold tabular-nums",
            !isCustom && color.soft,
            !isCustom && color.softText
          )}
        >
          {formatTimeKst(event.starts_at)}
        </span>
        <span className="min-w-0 max-w-full truncate text-foreground/85">{displayTitle}</span>
      </span>
    )
  }

  if (event.all_day) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={displayTitle}
        style={customStyle?.background}
        className={cn(
          "block w-full truncate rounded-sm px-1.5 py-0.5 text-left text-[11px] font-medium",
          !isCustom && color.bg,
          !isCustom && color.text
        )}
      >
        {displayTitle}
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={onClick}
      title={`${formatTimeKst(event.starts_at)} ${displayTitle}`}
      className="flex w-full min-w-0 items-center gap-1 rounded-sm px-0.5 py-0.5 text-left text-[11px] hover:bg-secondary"
    >
      <span
        style={customStyle?.soft}
        className={cn(
          "shrink-0 rounded px-1 py-px text-[10px] font-semibold tabular-nums",
          !isCustom && color.soft,
          !isCustom && color.softText
        )}
      >
        {formatTimeKst(event.starts_at)}
      </span>
      <span className="min-w-0 max-w-full truncate text-foreground/85">{displayTitle}</span>
    </button>
  )
}
