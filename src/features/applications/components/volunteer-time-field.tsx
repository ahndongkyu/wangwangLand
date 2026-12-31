import {
  limitLabel,
  REGULAR_TIME_OPTIONS,
  type VolunteerTimeLimit,
} from "../lib/volunteer-operating-hours"

export function VolunteerLimitNotice({ limit }: { limit: VolunteerTimeLimit }) {
  const [, month, day] = limit.day.split("-")
  return (
    <div className="rounded-lg bg-primary/10 p-3 text-sm leading-6 text-foreground [overflow-wrap:anywhere]">
      <p className="font-semibold text-primary">{Number(month)}월 {Number(day)}일 · {limitLabel(limit)} 신청 제한</p>
      <p className="whitespace-pre-wrap">{limit.reason}</p>
    </div>
  )
}

interface TimeFieldProps {
  selectedDates: string[]
  limits: VolunteerTimeLimit[]
  options: string[]
  value: string
  onChange: (time: string) => void
  error?: string
}

export function VolunteerTimeField({ selectedDates, limits, options, value, onChange, error }: TimeFieldProps) {
  return (
    <div id="available_time" tabIndex={-1} className="space-y-3 outline-none">
      <h3 className="text-section-title font-semibold">방문 시작 시간 <span className="text-destructive">*</span></h3>
      {limits.filter(limit => selectedDates.includes(limit.day)).map(limit => (
        <VolunteerLimitNotice key={limit.day} limit={limit} />
      ))}
      {selectedDates.length === 0 ? (
        <p className="text-sm text-muted-foreground">먼저 날짜를 선택해 주세요.</p>
      ) : (
        <>
          {selectedDates.length > 1 && <p className="text-sm text-muted-foreground">선택한 날짜에 모두 가능한 시간만 고를 수 있어요.</p>}
          <div className="grid grid-cols-3 gap-1.5 min-[370px]:grid-cols-4 md:grid-cols-5" role="group" aria-label="방문 시작 시간">
            {REGULAR_TIME_OPTIONS.map(time => (
              <button
                key={time}
                type="button"
                aria-pressed={value === time}
                disabled={!options.includes(time)}
                onClick={() => onChange(time)}
                className="min-h-touch rounded-lg border border-border bg-card text-sm font-semibold tabular-nums aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary disabled:bg-muted disabled:text-muted-foreground disabled:line-through"
              >
                {time}
              </button>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            {options.length === 0 ? "신청 가능한 시간이 없어요. 날짜를 다시 선택해 주세요." : "30분 단위로 방문 시작 시간을 선택해 주세요."}
          </p>
        </>
      )}
      <input type="hidden" name="available_time" value={options.includes(value) ? value : ""} />
      {error && <p className="text-sm font-medium text-destructive" role="alert">{error}</p>}
    </div>
  )
}
