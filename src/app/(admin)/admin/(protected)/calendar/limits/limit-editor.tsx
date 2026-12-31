"use client"

import { useRef, useState, useTransition } from "react"
import { cn } from "@/shared/lib/utils"
import {
  isFullDayLimit,
  limitLabel,
  REGULAR_TIME_OPTIONS,
  type VolunteerTimeLimit,
} from "@/features/applications/lib/volunteer-operating-hours"
import { VolunteerLimitNotice } from "@/features/applications/components/volunteer-time-field"
import { saveVolunteerLimit } from "./actions"

const presets = [
  { label: "오전", start: "10:00", end: "11:00" },
  { label: "오후", start: "13:00", end: "16:00" },
  { label: "하루 전체", start: "10:00", end: "16:00" },
  { label: "직접 지정", start: "10:30", end: "14:00" },
]
const weekdays = ["일", "월", "화", "수", "목", "금", "토"]
const dayLabel = (day: string) => {
  const [, month, date] = day.split("-")
  return `${Number(month)}월 ${Number(date)}일(${weekdays[new Date(day).getUTCDay()]})`
}
const panel = "min-w-0 space-y-4 rounded-panel border border-border bg-card p-gutter md:p-5"

interface Props {
  days: string[]
  today: string
  initial: string
  limits: VolunteerTimeLimit[]
}

export function LimitEditor({ days, today, initial, limits }: Props) {
  const [day, setDay] = useState(initial)
  const [pending, startTransition] = useTransition()
  const [feedback, setFeedback] = useState<{ text: string; error: boolean }>()
  const editor = useRef<HTMLDivElement>(null)
  const byDay = new Map(limits.map(limit => [limit.day, limit]))
  const current = byDay.get(day)
  const month = initial.slice(0, 7)
  function selectDay(date: string) {
    setDay(date)
    setFeedback(undefined)
  }
  function save(value: { start: string; end: string; reason: string } | null) {
    setFeedback(undefined)
    startTransition(async () => {
      try {
        const { error } = await saveVolunteerLimit(day, current?.revision ?? null, value)
        setFeedback({ text: error ?? `${dayLabel(day)} 제한을 ${value ? "저장" : "해제"}했어요.`, error: !!error })
      } catch {
        setFeedback({ text: "저장 결과를 확인하지 못했습니다. 새로고침해 주세요.", error: true })
      }
    })
  }

  return (
    <div className="grid items-start gap-gutter lg:grid-cols-2 lg:gap-5">
      <section className={cn(panel, "order-last lg:order-first")}>
        <div className="grid grid-cols-7 gap-1 text-center">
          {weekdays.map(label => <span key={label} className="py-1 text-sm text-muted-foreground">{label}</span>)}
          {days.map(date => {
            if (!date.startsWith(month)) return <span key={date} />
            const limit = byDay.get(date)
            const full = limit && isFullDayLimit(limit)
            return (
              <button key={date} type="button" disabled={pending || date < today} aria-pressed={date === day}
                aria-label={dayLabel(date) + (limit ? " · " + limitLabel(limit) + " 제한" : "")}
                onClick={() => {
                  selectDay(date)
                  if (window.matchMedia("(width < 64rem)").matches) editor.current?.scrollIntoView({ block: "start" })
                }}
                className={cn("relative min-h-touch rounded-lg text-sm font-semibold disabled:opacity-40",
                  full && "bg-muted text-muted-foreground line-through",
                  limit && !full && "bg-primary/10 text-primary",
                  date === day && "bg-primary/10 ring-2 ring-inset ring-primary")}>
                {Number(date.slice(-2))}
                {limit && !full && <span aria-hidden className="absolute bottom-1 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-primary" />}
              </button>
            )
          })}
        </div>
        <p className="text-sm text-muted-foreground"><span className="text-primary">●</span> 시간 제한 · <span className="line-through">날짜</span> 하루 전체 제한</p>
        <div className="hidden space-y-2 border-t border-border pt-4 lg:block">
          <h2 className="font-semibold">현재 설정</h2>
          {current ? <VolunteerLimitNotice limit={current} /> : <p className="text-sm text-muted-foreground">등록된 제한이 없어요.</p>}
        </div>
      </section>
      <div className={cn(panel, "scroll-mt-topbar")} ref={editor}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="hidden text-section-title font-semibold lg:block">{dayLabel(day)}</h2>
          <select aria-label="제한 날짜" className="min-h-touch min-w-0 rounded-lg border border-border bg-card px-3 font-semibold lg:hidden"
            value={day} disabled={pending} onChange={e => selectDay(e.target.value)}>
            {days.filter(date => date.startsWith(month) && date >= today).map(date => <option key={date} value={date}>{dayLabel(date)}</option>)}
          </select>
          <span className="text-sm text-muted-foreground">{current ? "제한 수정" : "제한 추가"}</span>
        </div>
        <LimitFields key={day + current?.revision} current={current} pending={pending} save={save} clearFeedback={() => setFeedback(undefined)} />
        {feedback && <p role="status" className={cn("text-sm font-medium", feedback.error ? "text-destructive" : "text-primary")}>{feedback.text}</p>}
      </div>
    </div>
  )
}

function LimitFields({ current, pending, save, clearFeedback }: {
  current?: VolunteerTimeLimit
  pending: boolean
  save: (value: { start: string; end: string; reason: string } | null) => void
  clearFeedback: () => void
}) {
  const preset = presets.findIndex(p => p.start === current?.start_time && p.end === current?.end_time)
  const [kind, setKind] = useState(!current ? 0 : preset < 0 ? 3 : preset)
  const [start, setStart] = useState(current?.start_time ?? presets[0].start)
  const [end, setEnd] = useState(current?.end_time ?? presets[0].end)
  const [reason, setReason] = useState(current?.reason ?? "")
  const options = REGULAR_TIME_OPTIONS.filter(time => time < start || time > end)
  return (
    <fieldset disabled={pending} className="min-w-0 space-y-4" onChange={clearFeedback}>
      <div className="space-y-2">
        <h3 className="font-semibold">제한 시간</h3>
        <div className="grid grid-cols-2 gap-2">
          {presets.map((p, index) => (
            <button type="button" key={p.label} aria-pressed={kind === index}
              onClick={() => {
                clearFeedback()
                setKind(index)
                setStart(p.start)
                setEnd(p.end)
              }}
              className="min-h-control rounded-lg border border-border px-1 py-2 font-semibold aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary">
              {p.label}
              <span className="block text-sm font-normal text-muted-foreground">{index === 3 ? "시작·종료 선택" : index === 2 ? "모든 방문 시간" : p.start + "~" + p.end}</span>
            </button>
          ))}
        </div>
        {kind === 3 && <>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-sm font-medium">시작
              <select className="mt-1 block min-h-touch w-full rounded-lg border border-border bg-card px-2 text-base" value={start}
                onChange={e => {
                  setStart(e.target.value)
                  if (e.target.value > end) setEnd(e.target.value)
                }}>
                {REGULAR_TIME_OPTIONS.map(time => <option key={time}>{time}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium">종료
              <select className="mt-1 block min-h-touch w-full rounded-lg border border-border bg-card px-2 text-base" value={end} onChange={e => setEnd(e.target.value)}>
                {REGULAR_TIME_OPTIONS.filter(time => time >= start).map(time => <option key={time}>{time}</option>)}
              </select>
            </label>
          </div>
          <p className="text-sm text-muted-foreground">방문 시작 시간 기준으로 양 끝 시각을 포함해요.</p>
        </>}
      </div>
      <div className="space-y-2">
        <label htmlFor="limit-reason" className="font-semibold">공개 사유</label>
        <textarea id="limit-reason" required rows={2} maxLength={150} value={reason} placeholder="예시 · 오전 단체봉사가 예정되어 있어요."
          onChange={e => setReason(e.target.value)} className="block w-full rounded-lg border border-border bg-background p-3" />
        <p className="text-sm text-muted-foreground">활동 일정과 봉사 신청 화면에 표시됩니다.</p>
      </div>
      <div className="space-y-2 border-t border-border pt-4">
        <div className="flex items-center justify-between"><h3 className="font-semibold">신청 가능한 시간</h3><span className="text-sm text-muted-foreground">{options.length}개</span></div>
        <div className="grid grid-cols-3 gap-1.5 min-[370px]:grid-cols-5">
          {REGULAR_TIME_OPTIONS.map(time => <span key={time} className={cn("grid min-h-touch place-items-center rounded-lg text-sm font-semibold tabular-nums",
            options.includes(time) ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground line-through")}>{time}</span>)}
        </div>
      </div>
      <div className="flex gap-2">
        {current && <button type="button" className="min-h-control flex-1 rounded-panel border border-border font-semibold" onClick={() => save(null)}>제한 해제</button>}
        <button type="button" className="min-h-control flex-1 rounded-panel bg-primary font-semibold text-primary-foreground disabled:opacity-50"
          disabled={!reason.trim()} onClick={() => save({ start, end, reason })}>{pending ? "처리 중…" : "제한 저장"}</button>
      </div>
    </fieldset>
  )
}
