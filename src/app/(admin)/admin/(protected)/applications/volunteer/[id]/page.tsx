import Link from "next/link"
import { notFound } from "next/navigation"
import { CircleCheck, Phone } from "lucide-react"
import { ApplicantMessage } from "@/features/sms/applicant-message"
import { ApplicationStatusForm, formatVolunteerApplicantName, getVolunteerApplication } from "@/features/applications"
import { ApplicationScheduleTime } from "@/features/applications/components/application-schedule-time"
import { applicationDate } from "@/features/applications/lib/admin-list"
import { applicationBackLabel, volunteerDetailHref, volunteerReturnHref } from "@/features/applications/lib/detail-navigation"
import { listStaffOnDates, StaffAvailabilityDisplay } from "@/features/staff-schedule"
import { createAdminClient } from "@/shared/lib/supabase/admin"
import { formatKoreanPhone } from "@/shared/lib/validation"
import { cn } from "@/shared/lib/utils"
import { DeleteEventButton } from "@/features/events/components/delete-event-button"
import { getVolunteerSmsRecommendation } from "@/features/applications/lib/volunteer-sms"

export const dynamic = "force-dynamic"
const panel = "w-full min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5"

export default async function VolunteerApplicationDetailPage({ params, searchParams }: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ returnTo?: string | string[]; event?: string | string[] }>
}) {
  const { id } = await params, query = await searchParams
  const returnHref = volunteerReturnHref(query.returnTo)
  const app = await getVolunteerApplication(id)
  if (!app) notFound()
  const requestedDates = app.status === "일정변경요청" ? app.reschedule_dates ?? [] : app.available_dates
  const admin = createAdminClient()
  const [{ data, error }, staffByDate] = await Promise.all([
    admin.from("events").select("id, starts_at, ends_at, location, updated_at").eq("source_application_type", "volunteer").eq("source_application_id", id).order("starts_at", { ascending: true }),
    requestedDates.length ? listStaffOnDates(requestedDates) : Promise.resolve({}),
  ])
  if (error) throw new Error("등록된 일정을 불러오지 못했습니다. 새로고침해 주세요.")
  const events = data ?? []
  const selected = events.find(event => event.id === query.event)
  const isGroup = app.party_size > 1
  const detailHref = volunteerDetailHref(id, returnHref, selected?.id)
  const fresh = ["접수", "검토중"].includes(app.status) && !events.length
  const name = formatVolunteerApplicantName(app.applicant_name, app.group_name)
  const smsRecommendation = ["접수", "검토중"].includes(app.status)
    ? await getVolunteerSmsRecommendation(admin, app) : undefined

  return <div className="mx-auto w-full max-w-6xl px-4 py-3 md:px-6 md:py-8 [overflow-wrap:anywhere]">
    <Link href={returnHref} className="mb-3 hidden md:inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground">← {applicationBackLabel(returnHref)}</Link>
    <header className={cn("mb-4 hidden rounded-xl p-4 md:block sm:p-5", app.status === "승인" ? "bg-emerald-600/10 text-emerald-900 dark:text-emerald-200" : ["반려", "취소"].includes(app.status) ? "bg-muted text-foreground" : "bg-primary/10 text-primary")}>
      <p className="flex items-center gap-2 text-lg font-bold">{app.status === "승인" && <CircleCheck className="size-5 shrink-0" aria-hidden />}{app.status === "승인" ? "승인 완료" : app.status === "접수" ? "접수 · 승인 대기" : app.status === "검토중" ? "검토중 · 승인 대기" : app.status === "일정변경요청" ? "일정변경 요청" : app.status + " 처리 완료"}</p>
      <p className="mt-1 text-sm">{app.status === "승인" ? events.length ? `캘린더에 봉사 일정 ${events.length}건이 등록되었습니다.` : "신청은 승인됐지만 캘린더 일정은 없습니다." : app.status === "일정변경요청" ? "변경 승인 전까지 기존 일정이 유지됩니다." : ["접수", "검토중"].includes(app.status) ? "신청 내용을 확인하고 승인해 주세요." : "신청 정보와 처리 내용을 확인하세요."}</p>
    </header>
    <div className="flex flex-col gap-3 xl:gap-4 xl:flex-row xl:items-start">
      <div className="contents xl:flex xl:min-w-0 xl:flex-[1.4] xl:flex-col xl:gap-4">
      <section className={cn(panel, "order-1")}>
        <div className="mb-2 flex items-start justify-between gap-2"><h1 className="min-w-0 text-xl font-bold md:text-2xl">{app.group_name || app.applicant_name}</h1><span className={cn("shrink-0 rounded-md px-2 py-1 text-xs font-semibold md:hidden", app.status === "승인" ? "bg-emerald-600/10 text-emerald-800 dark:text-emerald-200" : "bg-primary/10 text-primary")}>{app.status === "승인" ? "승인 완료" : app.status}</span></div>
        <p className="mb-3 text-sm text-muted-foreground">{isGroup ? "단체" : "개인"} · {app.party_size}명{app.group_name ? ` · 대표 ${app.applicant_name}` : ""}</p>
        {app.status !== "일정변경요청" && <>
        <div className="mb-2 flex items-center justify-between gap-3"><h2 className="text-sm text-muted-foreground">{fresh ? "희망 봉사 일정" : "확정 봉사 일정"}</h2><span className="text-xs text-muted-foreground">{fresh ? app.available_dates.length : events.length}건</span></div>
        {selected && <p className="mb-3 text-xs text-primary">캘린더에서 선택한 일정</p>}
        {fresh ? <ul className="space-y-2 rounded-lg bg-muted/50 p-3">{app.available_dates.map(date => <li key={date}><ApplicationScheduleTime date={date} time={app.available_time} /></li>)}</ul> : events.length ? <>
          <ul className="space-y-2">{events.map(event => <li key={event.id} className={cn("flex flex-wrap items-center gap-2 border-b border-border py-2 last:border-b-0 md:rounded-lg md:border md:p-3", selected?.id === event.id && "bg-primary/5 border-primary/25")}>
            <div className="min-w-0 flex-1"><ApplicationScheduleTime date={event.starts_at} timestamp />{event.location && <p className="mt-1 text-xs text-muted-foreground">{event.location}</p>}{selected?.id === event.id && <p className="mt-1 text-xs text-primary">현재 확인 중인 일정</p>}</div>
<details className="ml-auto"><summary className="min-h-11 cursor-pointer content-center text-xs text-muted-foreground">일정 관리</summary><div className="flex flex-wrap gap-2"><Link href={`/admin/calendar/${event.id}/edit?${new URLSearchParams({ returnTo: detailHref })}`} className="inline-flex min-h-11 items-center rounded-lg border border-border px-3 text-xs hover:bg-muted">일정 수정</Link><DeleteEventButton id={event.id} updatedAt={event.updated_at} returnHref={detailHref} /></div></details>
          </li>)}</ul>
        </> : <p className="text-sm text-muted-foreground">확정된 일정이 없습니다.</p>}
        {app.status === "승인" && <p className={cn("mt-2 text-xs md:hidden", events.length ? "text-emerald-800 dark:text-emerald-200" : "text-primary")}>{events.length ? `캘린더 등록 완료 · ${events.length}건` : "신청은 승인됐지만 캘린더 일정은 없습니다."}</p>}
        {app.status === "승인" && <Link href={`/admin/calendar/new?from=${id}`} className="mt-2 inline-flex min-h-11 items-center text-sm text-primary hover:underline">{events.length ? "일정 추가" : "일정 등록"}</Link>}
        </>}
      {app.status === "일정변경요청" && <div className="mt-4 rounded-lg bg-primary/10 p-4"><h2 className="mb-4 text-lg font-semibold">일정변경 요청</h2><p className="mb-3 text-sm font-semibold">인원: 현재 {app.party_size}명 → 요청 {app.reschedule_party_size ?? app.party_size}명</p><div className="grid grid-cols-2 gap-3"><div><h3 className="mb-2 text-xs text-muted-foreground">현재 확정 일정 · {events.length}건</h3><ul className="space-y-2 text-sm">{events.map(event => <li key={event.id}><ApplicationScheduleTime date={event.starts_at} timestamp /></li>)}</ul></div><div><h3 className="mb-2 text-xs text-muted-foreground">요청 일정 · {requestedDates.length}건</h3><ul className="space-y-2 text-sm">{requestedDates.map(date => <li key={date}><ApplicationScheduleTime date={date} time={app.reschedule_time} /></li>)}</ul></div></div></div>}
        <div className="mt-3 border-t border-border pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm tabular-nums">{formatKoreanPhone(app.phone)}</span>
            <div className="flex gap-2">
              <Contact href={`tel:${app.phone}`} icon={Phone}>전화</Contact>
              <ApplicantMessage applicationType="volunteer" applicationId={app.id} name={app.applicant_name} phone={app.phone} />
            </div>
          </div>
          {app.message && <div className="mt-2 rounded-lg bg-muted/50 p-3"><p className="mb-1 text-xs text-muted-foreground">신청 메모</p><p className="whitespace-pre-wrap text-sm leading-6">{app.message}</p></div>}
        </div>

      </section>
      <details className={cn(panel, "order-3 !py-1")}><summary className="min-h-11 cursor-pointer py-3 text-sm">신청 희망 일정 · 운영진 출근 정보</summary><div className="mt-3 space-y-3 text-sm">{app.available_dates.map(date => <ApplicationScheduleTime key={date} date={date} time={app.available_time} />)}{!app.available_dates.length && <p>{app.available_days.join(", ") || "희망 날짜 없음"}</p>}<p className="text-xs text-muted-foreground">실제 방문 날짜와 시간은 확정 봉사 일정을 확인해 주세요.</p>{requestedDates.map(date => <div key={date}><p className="mb-2">{applicationDate(date)}</p><StaffAvailabilityDisplay items={(staffByDate as Record<string, React.ComponentProps<typeof StaffAvailabilityDisplay>["items"]>)[date] ?? []} showNote /></div>)}</div></details>
      <details className={cn(panel, "order-3 !py-1")}><summary className="min-h-11 cursor-pointer py-3 text-sm">동의 안내 · 가입 정보</summary><div className="mt-3 space-y-2 text-xs leading-6 text-muted-foreground"><p>안전 수칙 · 개인정보 수집·이용 · 이용약관</p><p>신청서에서 필수 확인한 항목입니다.</p><p>{app.created_by ? "회원 신청" : "비회원 신청"}{app.signup_provider ? ` · ${providerLabel(app.signup_provider)}` : ""}</p></div></details>
      </div>
      <aside id="application-processing" className="order-2 min-w-0 scroll-mt-20 xl:min-w-[300px] xl:flex-[.95]">
        <ApplicationStatusForm compactVolunteer detailHref={detailHref} key={`${app.id}:${app.status}:${app.admin_note}:${app.approved_at}:${events.map(event => event.id + event.starts_at).join(",")}`} id={app.id} kind="volunteer" returnHref={returnHref} currentStatus={app.status} currentNote={app.admin_note} applicantName={name} partySize={app.party_size} currentCancelReason={app.cancel_reason} linkedEventCount={events.length} linkedEvents={events}
          currentUpdatedAt={app.updated_at} smsRecommendation={smsRecommendation} smsApplicantName={app.applicant_name}
          hint={{ availableDates: requestedDates, availableTime: app.status === "일정변경요청" ? app.reschedule_time : app.available_time }}
          rescheduleInfo={app.status === "일정변경요청" ? { dates: requestedDates, time: app.reschedule_time ?? null } : undefined}
        />
      </aside>
    </div>
    <section className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground" aria-label="신청 처리 이력">
      <dl className="space-y-2"><Row label="신청 일시">{applicationDate(app.submitted_at, true)}</Row>{app.approved_by_profile && app.approved_at && <><Row label="승인자">{app.approved_by_profile.nickname}</Row><Row label="승인 일시">{applicationDate(app.approved_at, true)}</Row></>}</dl>
    </section>
  </div>
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid grid-cols-[80px_minmax(0,1fr)] gap-3"><dt className="text-muted-foreground">{label}</dt><dd>{children}</dd></div>
}
function Contact({ href, icon: Icon, children }: { href: string; icon: typeof Phone; children: React.ReactNode }) {
  return <a href={href} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm hover:bg-muted"><Icon className="size-4" aria-hidden />{children}</a>
}
function providerLabel(provider: string) {
  return ({ kakao: "카카오", google: "구글", naver: "네이버", apple: "애플", email: "이메일" } as Record<string, string>)[provider] || "기타 가입"
}
