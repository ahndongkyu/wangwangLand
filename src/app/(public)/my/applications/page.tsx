import { redirect } from "next/navigation"
import Link from "next/link"
import { applicationDate } from "@/features/applications/lib/admin-list"
import { adoptionStatusLabel } from "@/features/applications/lib/adoption-workflow"
import { volunteerToday } from "@/features/applications/lib/volunteer-operating-hours"
import { VolunteerPreparationGuide } from "@/features/applications/components/volunteer-preparation-guide"
import { VolunteerContactGuide } from "@/features/applications/components/volunteer-contact-guide"

import { CancelMyApplicationButton } from "./cancel-button"
import { getActiveMember } from "@/shared/lib/auth"
import { Badge } from "@/shared/components/ui/badge"
import { cn } from "@/shared/lib/utils"
import { listStaffOnDates } from "@/features/staff-schedule"
import { StaffAvailabilityDisplay } from "@/features/staff-schedule"
import type { ApplicationStatus } from "@/shared/types/database"

export const dynamic = "force-dynamic"

type AnimalRelation = { name: string } | { name: string }[] | null
function relatedAnimalName(animal: AnimalRelation) {
  return Array.isArray(animal) ? animal[0]?.name : animal?.name
}

function statusBadgeClass(status: ApplicationStatus) {
  switch (status) {
    case "접수":
      return "bg-primary/20 text-primary"
    case "검토중":
      return "bg-amber-500/20 text-amber-800 dark:text-amber-300"
    case "승인":
      return "bg-emerald-600/20 text-emerald-800 dark:text-emerald-300"
    case "반려":
      return "bg-muted text-muted-foreground"
    case "취소":
      return "bg-muted text-muted-foreground/60"
    case "일정변경요청":
      return "bg-blue-500/20 text-blue-700 dark:text-blue-400"
  }
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "long",
    day: "numeric",
  })
}

/** 봉사 날짜 요약 표시: "05/20 (화)" 또는 "05/20 외 2일" */
function volunteerDateLabel(dates: string[], days: string[]): string {
  if (dates.length > 0) {
    const first = dates[0]
    const wd = ["일", "월", "화", "수", "목", "금", "토"][new Date(first).getDay()]
    const label = `${first.slice(5).replace("-", "/")} (${wd})`
    return dates.length > 1 ? `${label} 외 ${dates.length - 1}일` : label
  }
  if (days.length > 0) return `${days.join(", ")}요일`
  return "봉사 신청"
}

export default async function MyApplicationsPage({ searchParams }: { searchParams: Promise<{ application?: string }> }) {
  const selectedApplication = (await searchParams).application
  const member = await getActiveMember()
  if (!member) redirect("/login?next=%2Fmy%2Fapplications")

  const { createAdminClient } = await import("@/shared/lib/supabase/admin")
  const admin = createAdminClient()

  const [adoptionRes, volunteerRes] = await Promise.all([
    admin
      .from("adoption_applications")
      .select("id, status, submitted_at, admin_note, cancel_reason, preferred_animal, completed_at, dog:dogs(name), cat:cats(name)")
      .eq("created_by", member.id)
      .order("submitted_at", { ascending: false }),
    admin
      .from("volunteer_applications")
      .select("id, status, submitted_at, admin_note, cancel_reason, available_days, available_dates, available_time, party_size, reschedule_dates, reschedule_time, reschedule_party_size")
      .eq("created_by", member.id)
      .order("submitted_at", { ascending: false }),
  ])

  if (adoptionRes.error || volunteerRes.error) throw new Error("신청 내역을 불러오지 못했습니다.", { cause: adoptionRes.error ?? volunteerRes.error })
  const adoptions = (adoptionRes.data ?? []) as Array<{
    completed_at: string | null
    id: string
    status: ApplicationStatus
    submitted_at: string
    admin_note: string | null
    cancel_reason: string | null
    dog: AnimalRelation
    preferred_animal: string | null
    cat: AnimalRelation
  }>

  const volunteers = (volunteerRes.data ?? []) as Array<{
    id: string
    status: ApplicationStatus
    submitted_at: string
    admin_note: string | null
    cancel_reason: string | null
    available_days: string[]
    available_dates: string[]
    available_time: string | null
    party_size: number
    reschedule_dates: string[] | null
    reschedule_time: string | null
    reschedule_party_size: number | null
  }>

  const activeVolunteers = volunteers.filter((v) => v.status !== "취소")
  const cancelledVolunteers = volunteers.filter((v) => v.status === "취소")
  const activeAdoptions = adoptions.filter((a) => a.status !== "취소")
  const cancelledAdoptions = adoptions.filter((a) => a.status === "취소")

  const hasAny = volunteers.length > 0 || adoptions.length > 0

  const ids = volunteers.map(v => v.id)
  const eventRes = ids.length ? await admin.from("events").select("source_application_id, starts_at").eq("source_application_type", "volunteer").in("source_application_id", ids).order("starts_at", { ascending: true }) : { data: [], error: null }
  const schedules: Record<string, string[]> = {}
  for (const event of eventRes.data ?? []) {
    if (event.source_application_id) (schedules[event.source_application_id] ??= []).push(event.starts_at)
  }
  function visitDates(v: typeof volunteers[number]) {
    if (schedules[v.id]?.length) return schedules[v.id].map(iso => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" }))
    return ["접수", "검토중"].includes(v.status) ? v.available_dates : []
  }
  const allDates = Array.from(new Set(volunteers.flatMap(visitDates)))
  const staffByDate = allDates.length > 0 ? await listStaffOnDates(allDates) : {}

  const today = volunteerToday()

  /** 모든 날짜가 오늘 이전 → 일정변경 불가 */
  function allDatesPast(dates: string[]): boolean {
    return dates.length > 0 && dates.every((d) => d < today)
  }

  return (
    <div className="mx-auto w-full max-w-4xl [overflow-wrap:anywhere] px-gutter py-section sm:px-6 md:py-12">
      <header className="mb-section md:mb-8">
        <Link href="/my" className="mb-3 inline-flex min-h-touch items-center text-sm text-muted-foreground hover:text-primary">마이페이지</Link>
        <h1 className="text-2xl font-bold text-foreground md:text-3xl">나의 신청 내역</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          확정 일정과 준비 안내를 확인하고, 필요한 경우 변경을 요청하세요.
        </p>
      </header>
      {(adoptionRes.error || volunteerRes.error || eventRes.error) && <p role="alert" className="mb-5 rounded-lg border border-destructive/30 p-4 text-sm text-destructive">일부 신청 또는 확정 일정을 불러오지 못했습니다. 새로고침 후 다시 확인해주세요.</p>}

      {!hasAny ? (
        <div className="rounded-lg border border-dashed border-border p-12 text-center text-muted-foreground">
          아직 신청 내역이 없습니다.
          <div className="mt-4 flex justify-center gap-3">
            <Link href="/adopt" className="inline-flex min-h-touch items-center text-sm font-medium text-primary hover:underline md:min-h-0">
              입양 신청
            </Link>
            <Link href="/volunteer" className="inline-flex min-h-touch items-center text-sm font-medium text-primary hover:underline md:min-h-0">
              봉사 신청
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-section md:space-y-8">
          {/* ── 봉사 신청 ───────────────────────────────────── */}
          {activeVolunteers.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-semibold text-foreground">봉사 신청</h2>
              <div className="space-y-4">
                {activeVolunteers.map((v) => {
                  const confirmed = schedules[v.id] ?? []
                  const isPast = allDatesPast(visitDates(v))
                  const showEdit = v.status !== "반려" && v.status !== "일정변경요청"
                  const canRequestEdit = showEdit && !isPast && !eventRes.error
                  const editBtnLabel = v.status === "승인" ? "일정 변경 요청" : "일정 변경"

                  return (
                    <article key={v.id} id={`volunteer-${v.id}`} aria-current={selectedApplication === v.id ? "true" : undefined}
                      className="scroll-mt-topbar space-y-4 rounded-panel border border-border bg-card p-gutter aria-[current=true]:border-primary md:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge className={cn("h-auto rounded-lg border-0 px-2.5 py-1 font-semibold", statusBadgeClass(v.status))}>
                          {v.status === "일정변경요청" ? "일정 변경 검토 중" : v.status}
                        </Badge>
                        <p className="text-sm text-muted-foreground">
                          {v.party_size}명 · <span className="inline-block">신청 {formatDate(v.submitted_at)}</span>
                        </p>
                      </div>

                      <section className="rounded-panel bg-muted/50 p-gutter">
                        <h3 className="text-sm font-semibold">{confirmed.length ? "확정 봉사 일정" : "일정 안내"}</h3>
                        {confirmed.length ? (
                          <ul className="mt-1 space-y-1 font-semibold tabular-nums">
                            {confirmed.map(iso => <li key={iso}>{applicationDate(iso, true)}</li>)}
                          </ul>
                        ) : (
                          <>
                            {["접수", "검토중"].includes(v.status) && (
                              <p className="mt-1 font-semibold tabular-nums">
                                {volunteerDateLabel(v.available_dates, v.available_days)} · <span className="inline-block">{v.available_time || "시간 미입력"}</span>
                              </p>
                            )}
                            <p className="mt-1 text-sm text-muted-foreground">
                              {eventRes.error ? "확정 일정을 불러오지 못했습니다." : v.status === "승인" ? "방문 전 운영진에게 확정 일정을 확인해주세요." : ["접수", "검토중"].includes(v.status) ? "운영진 확인 후 일정이 확정됩니다." : "등록된 확정 일정이 없습니다."}
                            </p>
                          </>
                        )}
                      </section>
                      {v.status === "일정변경요청" && (
                        <section className="rounded-panel bg-secondary p-gutter">
                          <h3 className="text-sm font-semibold">변경 요청 일정</h3>
                          <p className="mt-1 flex flex-wrap gap-x-2 font-semibold tabular-nums">
                            {v.reschedule_dates?.length ? v.reschedule_dates.map(date => (
                              <span key={date}>{applicationDate(date)}</span>
                            )) : <span>날짜 미입력</span>}
                          </p>
                          <p className="mt-1 text-sm">방문 시간 {v.reschedule_time || "미입력"}</p>
                          <p className="mt-1 text-sm">요청 {v.reschedule_party_size ?? v.party_size}명 (현재 {v.party_size}명)</p>
                          <p className="mt-1 text-sm text-muted-foreground">승인 전까지 기존 확정 일정이 유지됩니다.</p>
                        </section>
                      )}
                      {v.admin_note && (
                        <section className="border-t border-border pt-4">
                          <h3 className="font-semibold">{v.status === "반려" ? "거절 사유" : "운영진 안내"}</h3>
                          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{v.admin_note}</p>
                        </section>
                      )}
                      {/* 날짜별 출근 예정 운영진 */}
                      {visitDates(v).length > 0 && (
                        <div className="border-t border-border pt-4">
                          <p className="font-semibold">봉사일 운영진 출근 예정</p>
                          <div className="mt-2 space-y-2">
                            {visitDates(v).map((date) => {
                              const list = staffByDate[date] ?? []
                              const wd = ["일", "월", "화", "수", "목", "금", "토"][new Date(date).getDay()]
                              return (
                                <div key={date}>
                                  <p className="text-sm font-medium">
                                    {date.slice(5).replace("-", "/")} ({wd})
                                  </p>
                                  <div className="mt-1">
                                    <StaffAvailabilityDisplay items={list} showNote />
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )}

                      {/* ── 버튼 행 ── */}
                      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                        {/* 일정 변경 / 일정변경 요청 */}
                        {canRequestEdit ? (
                          <Link
                            href={`/my/applications/volunteer/${v.id}/edit`}
                            className="inline-flex min-h-touch items-center justify-center rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground hover:bg-secondary"
                          >
                            {editBtnLabel}
                          </Link>
                        ) : showEdit ? (
                          <span aria-disabled="true" className="inline-flex min-h-touch items-center rounded-lg border border-border bg-muted px-3 text-sm text-muted-foreground">
                            {editBtnLabel}
                          </span>
                        ) : null}

                        {/* 신청 취소 */}
                        <CancelMyApplicationButton
                          id={v.id}
                          kind="volunteer"
                          triggerClassName="inline-flex min-h-touch items-center justify-center rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-muted-foreground hover:border-destructive/40 hover:text-destructive"
                        />
                      </div>
                    </article>
                  )
                })}
              </div>
              <div className="mt-section space-y-4">
                <VolunteerPreparationGuide showApprovalNotice={activeVolunteers.some(v => ["접수", "검토중"].includes(v.status))} />
                <VolunteerContactGuide />
              </div>
            </section>
          )}

          {/* ── 입양 신청 ───────────────────────────────────── */}
          {activeAdoptions.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-semibold text-foreground">입양 신청</h2>
              <div className="space-y-4">
                {activeAdoptions.map((a) => {
                  const animalName = relatedAnimalName(a.dog) ?? relatedAnimalName(a.cat) ?? a.preferred_animal
                  return (
                    <article key={a.id} className="space-y-4 rounded-panel border border-border bg-card p-gutter md:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <h3 className="font-semibold">{animalName ? `${animalName} 입양 신청` : "입양 신청"}</h3>
                          <p className="mt-1 text-sm text-muted-foreground">{formatDate(a.submitted_at)} 신청</p>
                        </div>
                        <Badge className={cn("h-auto rounded-lg border-0 px-2.5 py-1 font-semibold", statusBadgeClass(a.status))}>
                          {adoptionStatusLabel(a.status, a.completed_at)}
                        </Badge>
                      </div>
                      {a.admin_note && (
                        <div className="rounded-panel bg-muted/50 p-gutter text-sm">
                          <span className="font-semibold text-muted-foreground">운영진 안내</span>
                          <p className="mt-1 whitespace-pre-line leading-relaxed">{a.admin_note}</p>
                        </div>
                      )}

                      {/* ── 버튼 행 ── */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                        <Link href={`/my/applications/adoption/${a.id}`} className="inline-flex min-h-11 items-center rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground">신청 상세 · 방문 서류</Link>
                        {!a.completed_at && ["접수", "검토중", "승인"].includes(a.status) &&
                        <CancelMyApplicationButton
                          id={a.id}
                          kind="adoption"
                          triggerClassName="inline-flex min-h-11 items-center rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-muted-foreground hover:border-destructive/40 hover:text-destructive"
                        />}
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ── 취소된 신청 내역 ────────────────────────────────── */}
      {(cancelledVolunteers.length > 0 || cancelledAdoptions.length > 0) && (
        <div className="mt-10 space-y-4">
          <h2 className="text-sm font-semibold text-muted-foreground">취소된 신청</h2>
          <div className="space-y-3">
            {[
              ...cancelledVolunteers.map((v) => ({ ...v, kind: "volunteer" as const })),
              ...cancelledAdoptions.map((a) => ({ ...a, kind: "adoption" as const })),
            ]
              .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))
              .map((item) => {
                const title = item.kind === "volunteer"
                  ? `${volunteerDateLabel((item as typeof cancelledVolunteers[0]).available_dates, (item as typeof cancelledVolunteers[0]).available_days)} 봉사`
                  : (() => {
                      const a = item as typeof cancelledAdoptions[0]
                      const name = relatedAnimalName(a.dog) ?? relatedAnimalName(a.cat) ?? a.preferred_animal
                      return name ? `${name} 입양 신청` : "입양 신청"
                    })()

                return (
                  <article key={item.id} className="rounded-panel border border-border bg-card p-gutter">
                    <h3 className="font-medium">{title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{formatDate(item.submitted_at)} 신청</p>
                    {item.cancel_reason && (
                      <div className="mt-3 border-t border-border pt-3 text-sm">
                        <h4 className="font-medium">취소 사유</h4>
                        <p className="mt-1 whitespace-pre-line leading-relaxed">{item.cancel_reason}</p>
                      </div>
                    )}
                  </article>
                )
              })}
          </div>
        </div>
      )}
    </div>
  )
}
