"use client"

import { useMemo, useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { cn } from "@/shared/lib/utils"
import { useApplicationDateLimits } from "@/shared/lib/use-application-date-limits"
import { isFullDayLimit, limitLabel, type VolunteerTimeLimit } from "@/features/applications/lib/volunteer-operating-hours"
import { VolunteerLimitNotice } from "@/features/applications/components/volunteer-time-field"

interface Props {
  applicationKind?: "volunteer" | "adoption"
  partySize?: number
  timeLimits?: VolunteerTimeLimit[]
  checkingLimits?: boolean
  limitError?: boolean
  /** 오류 발생 시 포커스·접근성 연결에 사용할 id. */
  id?: string
  /** form data 의 name. 다중 hidden input 으로 직렬화. */
  name: string
  /** 초기 선택 날짜 (YYYY-MM-DD). */
  defaultValue?: string[]
  /** 이전 날짜 선택 가능 여부. 기본 false (오늘 이후만). */
  allowPast?: boolean
  /** 표시할 월 수 (현재 월부터). 기본 2 (이번 달 + 다음 달). */
  monthsAhead?: number
  /** 최대 선택 개수. 기본 무제한. */
  max?: number
  /** 선택 변경 콜백 — 선택된 날짜 배열(YYYY-MM-DD) 전달 */
  onChange?: (dates: string[]) => void
  /** 선택 불가 날짜 (YYYY-MM-DD). 예: 정기봉사로 단체 신청 차단. */
  disabledDates?: string[]
  /** 차단 날짜에 마우스 올렸을 때 안내 문구. */
  disabledTitle?: string
  /** 외부 폼 검증에서 오류 상태인지 여부. */
  invalid?: boolean
}

const KST_OFFSET = 9 * 60 * 60 * 1000
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"]

function todayKey(): string {
  const now = new Date()
  const kst = new Date(now.getTime() + KST_OFFSET)
  return formatKey(kst)
}

function formatKey(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`
}

function ymToYearMonth(y: number, m: number): string {
  return `${y}-${String(m).padStart(2, "0")}`
}

function shiftYm(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number)
  const total = y * 12 + (m - 1) + delta
  const ny = Math.floor(total / 12)
  const nm = (total % 12) + 1
  return ymToYearMonth(ny, nm)
}

/** 7×6 칸 (해당 월) — KST 기준 일요일 시작. */
function gridForMonth(ym: string): Date[] {
  // KST 1일 자정의 UTC ISO
  const firstUtc = new Date(`${ym}-01T00:00:00+09:00`)
  const firstKst = new Date(firstUtc.getTime() + KST_OFFSET)
  const dow = firstKst.getUTCDay()
  const start = new Date(firstUtc.getTime() - dow * 86400000)
  const days: Date[] = []
  for (let i = 0; i < 42; i++) {
    days.push(new Date(start.getTime() + i * 86400000 + KST_OFFSET))
  }
  return days
}

/**
 * 모바일 친화적인 날짜 다중 선택 픽커.
 * - 한 화면에 한 달 그리드, < > 버튼으로 이동
 * - 클릭 토글로 선택
 * - 선택된 날짜는 hidden input 으로 폼 데이터에 직렬화
 */
export function DateMultiPicker({
  id,
  name,
  defaultValue = [],
  allowPast = false,
  monthsAhead = 2,
  max,
  onChange,
  disabledDates = [],
  disabledTitle = "선택할 수 없는 날짜예요.",
  invalid = false,
  applicationKind, partySize = 1,
  timeLimits = [], checkingLimits = false, limitError = false,
}: Props) {
  const today = todayKey()
  const initialYm = today.slice(0, 7)
  const maxYm = useMemo(
    () => shiftYm(initialYm, Math.max(0, monthsAhead - 1)),
    [initialYm, monthsAhead]
  )

  const [ym, setYm] = useState(() => {
    const month = defaultValue[0]?.slice(0, 7)
    return month && month >= initialYm && month <= maxYm ? month : initialYm
  })
  const limits = useApplicationDateLimits(applicationKind, ym, partySize)
  const byDay = new Map(timeLimits.map(limit => [limit.day, limit]))
  const blockedSet = new Set([...disabledDates, ...limits.dates, ...timeLimits.filter(isFullDayLimit).map(limit => limit.day)])
  const [infoDay, setInfoDay] = useState("")
  const info = byDay.get(infoDay)
  const pending = checkingLimits || limits.pending
  const failed = limitError || limits.error
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(defaultValue)
  )

  const days = useMemo(() => gridForMonth(ym), [ym])
  const sortedSelected = useMemo(
    () => Array.from(selected).sort(),
    [selected]
  )

  const canPrev = ym > initialYm
  const canNext = ym < maxYm
  const [y, m] = ym.split("-").map(Number)

  function toggle(key: string, isPast: boolean, isOtherMonth: boolean) {
    if (isOtherMonth) return
    if (applicationKind && (pending || failed) && !selected.has(key)) return
    if (!allowPast && isPast) return
    const limit = byDay.get(key)
    setInfoDay(limit && blockedSet.has(key) ? key : "")
    if (blockedSet.has(key) && !selected.has(key)) return
    const next = new Set(selected)
    if (next.has(key)) {
      next.delete(key)
    } else {
      if (max && next.size >= max) return
      next.add(key)
    }
    setSelected(next)
    onChange?.(Array.from(next).sort())
  }

  return (
    <div
      id={id}
      tabIndex={-1}
      aria-invalid={invalid}
      className={cn(
        "rounded-lg border border-border bg-card outline-none",
        invalid && "border-destructive ring-3 ring-destructive/20"
      )}
    >
      {/* 헤더 */}
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <button
          type="button"
          onClick={() => canPrev && setYm(shiftYm(ym, -1))}
          disabled={!canPrev}
          className="flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary disabled:opacity-30"
          aria-label="이전 달"
        >
          <ChevronLeft className="size-4" />
        </button>
        <span className="text-sm font-semibold text-foreground">
          {y}년 {m}월
        </span>
        <button
          type="button"
          onClick={() => canNext && setYm(shiftYm(ym, 1))}
          disabled={!canNext}
          className="flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary disabled:opacity-30"
          aria-label="다음 달"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      {/* 요일 라인 */}
      {pending && <p role="status" className="px-3 text-sm text-muted-foreground">신청 가능 날짜 확인 중…</p>}
      {failed && <p role="alert" className="px-3 text-sm text-destructive">신청 가능 날짜를 확인하지 못했습니다. 새로고침해 주세요.</p>}
      {applicationKind && !pending && !failed && <p className="px-3 text-sm text-muted-foreground">휴무·행사 제한일은 선택할 수 없습니다. 제출 시 다시 확인합니다.</p>}
      <div className="grid grid-cols-7 px-2 pt-2 text-center text-[11px] font-medium text-muted-foreground">
        {WEEKDAYS.map((w, i) => (
          <span
            key={w}
            className={cn(
              i === 0 && "text-destructive/70",
              i === 6 && "text-sky-600/70"
            )}
          >
            {w}
          </span>
        ))}
      </div>

      {/* 그리드 */}
      <div className="grid grid-cols-7 gap-1 p-2">
        {days.map((d, i) => {
          const key = formatKey(d)
          const isOtherMonth = key.slice(0, 7) !== ym
          const isPast = key < today
          const isSelected = selected.has(key)
          const dow = i % 7
          const isToday = key === today
          const isBlocked = !isOtherMonth && blockedSet.has(key)
          const limit = !isOtherMonth ? byDay.get(key) : undefined
          const showReason = Boolean(limit && isBlocked && !isSelected)
          const disabled = isOtherMonth || (!allowPast && isPast) || ((pending || failed || (isBlocked && !showReason)) && !isSelected)
          const title = limit ? `${limitLabel(limit)} 신청 제한 · ${limit.reason}` : isBlocked ? disabledTitle : undefined

          return (
            <button
              key={key}
              type="button"
              onClick={() => toggle(key, isPast, isOtherMonth)}
              disabled={disabled}
              title={title}
              aria-label={`${key}${title ? `, ${title}` : ""}${showReason ? " · 사유 보기" : ""}${isBlocked && isSelected ? " 선택을 해제해 주세요." : ""}`}
              aria-pressed={isSelected}
              className={cn(
                "relative flex min-h-touch items-center justify-center rounded-md text-sm font-medium transition-colors",
                isOtherMonth && "text-muted-foreground/30",
                isBlocked && "bg-muted text-muted-foreground line-through",
                !isBlocked && !isOtherMonth && disabled && "text-muted-foreground/40 line-through",
                !disabled && !isSelected && !isBlocked && "text-foreground hover:bg-secondary",
                !disabled && !isSelected && !isBlocked && dow === 0 && "text-destructive/80",
                !disabled && !isSelected && !isBlocked && dow === 6 && "text-sky-600/80",
                limit && !isBlocked && !isSelected && "bg-primary/10 text-primary",
                isSelected && "bg-primary text-primary-foreground hover:bg-primary/90",
                isToday && !isSelected && "ring-1 ring-primary/40"
              )}
            >
              {d.getUTCDate()}
              {limit && !isBlocked && <span aria-hidden className={cn("absolute bottom-1 size-1.5 rounded-full", isSelected ? "bg-primary-foreground" : "bg-primary")} />}
            </button>
          )
        })}
      </div>

      {timeLimits.some(limit => limit.day.startsWith(ym)) && (
        <p className="px-3 pb-2 text-sm text-muted-foreground"><span className="text-primary">●</span> 시간 제한 · <span className="line-through">날짜</span> 신청 제한 (눌러서 사유 확인)</p>
      )}
      {info && info.day.startsWith(ym) && <div className="px-3 pb-3" aria-live="polite"><VolunteerLimitNotice limit={info} /></div>}
      {/* 선택 요약 + hidden inputs */}
      <div className="border-t border-border px-3 py-2 text-sm leading-relaxed text-muted-foreground md:text-xs">
        {applicationKind === "volunteer" && sortedSelected.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {sortedSelected.map(date => (
              <button key={date} type="button" onClick={() => toggle(date, false, false)}
                className="min-h-touch rounded-lg bg-primary/10 px-3 font-medium text-primary"
                aria-label={`${date} 선택 해제`}>
                {Number(date.slice(5, 7))}월 {Number(date.slice(8))}일 ×
              </button>
            ))}
          </div>
        ) : sortedSelected.length === 0 ? (
          "가능한 날짜를 선택해 주세요."
        ) : (
          <span>
            <span className="font-semibold text-foreground">
              {sortedSelected.length}일
            </span>{" "}
            선택됨 · {sortedSelected.map((d) => d.slice(5).replace("-", "/")).join(", ")}
          </span>
        )}
      </div>

      {sortedSelected.map((d) => (
        <input key={d} type="hidden" name={name} value={d} />
      ))}
    </div>
  )
}
