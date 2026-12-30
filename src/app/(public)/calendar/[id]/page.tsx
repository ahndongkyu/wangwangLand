import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { Calendar, MapPin } from "lucide-react"

import {
  CATEGORY_COLOR,
  customColorStyle,
  eventDisplayLabel,
  getEventWithMySignup,
  publicEventTitle,
} from "@/features/events"
import { formatKoreanDayLabel } from "@/features/events/lib/date"
import { createClient } from "@/shared/lib/supabase/server"
import { cn } from "@/shared/lib/utils"
import { loginHref } from "@/features/members/lib/login-return"

export const dynamic = "force-dynamic"

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  // 로그인하지 않은 사용자는 일정 페이지 접근 불가.
  const supabase = await createClient()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.user) redirect(loginHref(`/calendar/${id}`))

  const event = await getEventWithMySignup(id)
  if (!event) notFound()

  // 봉사 신청으로 생성된 일정 — 본인 신청이면 신청 내역으로, 남의 일정이면 캘린더로
  if (event.source_application_id && event.source_application_type === "volunteer") {
    if (session.user) {
      const { data: myApp } = await supabase
        .from("volunteer_applications")
        .select("id")
        .eq("id", event.source_application_id)
        .eq("created_by", session.user.id)
        .maybeSingle()
      if (myApp) redirect(`/my/applications?application=${myApp.id}#volunteer-${myApp.id}`)
    }
    redirect("/calendar")
  }

  const isCustom = event.category === "custom"
  const color = CATEGORY_COLOR[event.category]
  const customStyle = isCustom ? customColorStyle(event.custom_color) : null

  return (
    <div className="mx-auto w-full max-w-2xl px-gutter py-section md:py-14">
      <nav className="mb-4 text-sm text-muted-foreground">
        <Link href="/calendar" className="inline-flex min-h-touch items-center hover:text-foreground">
          ← 캘린더
        </Link>
      </nav>

      <header className="mb-6">
        <span
          style={customStyle?.soft}
          className={cn(
            "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold",
            !isCustom && color.soft,
            !isCustom && color.softText
          )}
        >
          {eventDisplayLabel(event)}
        </span>
        <h1 className="mt-2 text-2xl font-bold text-foreground md:text-3xl">
          {publicEventTitle(event)}
        </h1>
      </header>

      <section className="mb-6 space-y-2 rounded-lg border border-border bg-card p-5 text-sm">
        <Row icon={Calendar} label="일시">
          <span>{formatKoreanDayLabel(event.starts_at, event.all_day)}</span>
          {!event.all_day && event.starts_at !== event.ends_at && (
            <span className="text-muted-foreground">
              {" "}
              ~ {formatKoreanDayLabel(event.ends_at, false)}
            </span>
          )}
        </Row>
        {event.location && (
          <Row icon={MapPin} label="장소">
            <span>{event.location}</span>
          </Row>
        )}
      </section>

      {/* 봉사 신청 자동 이벤트의 description 은 신청자 사적 정보(활동·메모·시간대 등)를 포함하므로 공개 화면에서는 숨김. */}
      {event.description && event.source_application_type !== "volunteer" && (
        <section className="mb-6 rounded-lg border border-border bg-card p-5">
          <h2 className="mb-2 text-sm font-semibold text-foreground">상세 안내</h2>
          <p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere] text-foreground/90">
            {event.description}
          </p>
        </section>
      )}

    </div>
  )
}

function Row({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Calendar
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex w-16 shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="size-3.5" aria-hidden />
        {label}
      </span>
      <span className="min-w-0 flex-1 text-foreground [overflow-wrap:anywhere]">{children}</span>
    </div>
  )
}
