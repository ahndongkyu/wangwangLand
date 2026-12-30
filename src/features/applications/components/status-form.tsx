"use client"
import { useOperatingContact } from "@/features/settings/components/operating-provider"

import Link from "next/link"
import { useRef, useState, useTransition } from "react"
import { useVolunteerRevision } from "../lib/use-volunteer-revision"
import { deleteAdoptionApplication, deleteVolunteerApplication, updateAdoptionApplication, updateVolunteerApplication } from "../api/mutations"
import { Button } from "@/shared/components/ui/button"
import { Textarea } from "@/shared/components/ui/textarea"
import { formatKoreanPhone } from "@/shared/lib/validation"
import { useSaveFeedback } from "@/shared/lib/use-save-feedback"
import type { ApplicationStatus } from "@/shared/types/database"
import { applicationDate, validDate } from "../lib/admin-list"
import { approveVolunteerAndContinue } from "../api/processing"
import { applicationBackLabel } from "../lib/detail-navigation"
import { buildDetailedVolunteerSms, buildVolunteerDecisionSms, buildVolunteerSms, type VolunteerSmsMode } from "../lib/volunteer-sms"

const VOLUNTEER_DEFAULT_NOTE = "안녕하세요! 왕왕랜드 봉사에 함께해주셔서 진심으로 감사드립니다 🐾\n\n야외 견사에서 진행되는 활동이라, 편하게 움직일 수 있는 복장으로 와주시면 좋아요.\n\n• 오염되어도 괜찮은 헌옷과 편한 신발을 추천드려요. 장화도 좋아요!\n• 목장갑이 있다면 함께 챙겨와 주세요.\n• 먼지나 오물이 묻을 수 있어 아끼는 옷은 피해주시면 좋습니다.\n• 현장 물품 지원이 어려울 수 있는 점 너른 양해 부탁드립니다.\n\n그리고 가능하시다면 보호소 청소에 사용할 100L 쓰레기봉투 한 장을 후원해주셔도 큰 도움이 됩니다.\n\n물론 필수는 아니며, 부담 없이 마음이 닿으실 때만 함께해 주세요 🙏\n\n궁금한 점은 카카오톡 상담으로 편하게 문의해 주세요. 감사합니다^^"
const STATUS_OPTIONS: ApplicationStatus[] = ["접수", "검토중", "승인", "반려", "취소"]
const REASONS = ["보호소 사정", "일정 겹침", "정원 초과", "신청자 요청"]

function reasonChoice(reason: string) {
  return !reason || REASONS.includes(reason) ? reason : "custom"
}

interface Props {
  id: string
  kind: "adoption" | "volunteer"
  currentStatus: ApplicationStatus
  currentUpdatedAt?: string
  currentNote: string | null
  applicantName: string
  applicantPhone?: string
  hint?: { availableDates?: string[]; availableTime?: string | null }
  linkedEventCount?: number
  linkedEvents?: Array<{ starts_at: string }>
  rescheduleInfo?: { dates: string[]; time: string | null }
  approvalInfo?: { nickname: string; role: string; approvedAt: string } | null
  returnHref?: string
  currentCancelReason?: string | null
  partySize?: number
  compactVolunteer?: boolean
  detailHref?: string
}

export function ApplicationStatusForm({
  id, kind, currentStatus, currentUpdatedAt, currentNote, applicantName, applicantPhone, hint, linkedEventCount = 0,
  linkedEvents = [], rescheduleInfo, approvalInfo, returnHref = "/admin/applications",
  currentCancelReason, partySize, compactVolunteer = false, detailHref,
}: Props) {
  const contact = useOperatingContact()
  const reschedule = kind === "volunteer" && currentStatus === "일정변경요청"
  const [editing, setEditing] = useState(reschedule || !["승인", "반려", "취소"].includes(currentStatus))
  const freshVolunteer = kind === "volunteer" && ["접수", "검토중"].includes(currentStatus)
  const [smsMode, setSmsMode] = useState<VolunteerSmsMode>("short")
  const [status, setStatus] = useState<ApplicationStatus>(reschedule || freshVolunteer ? "승인" : currentStatus)
  const [advanced, setAdvanced] = useState(false)
  const [editNote, setEditNote] = useState(false)
  const [decision, setDecision] = useState<"accept" | "reject">("accept")
  const [approvalMode, setApprovalMode] = useState<"with_schedule" | "approval_only">(linkedEventCount ? "approval_only" : "with_schedule")
  const [adminNote, setAdminNote] = useState(currentNote ?? (kind === "volunteer" && (freshVolunteer || currentStatus === "승인" || reschedule) ? VOLUNTEER_DEFAULT_NOTE : ""))
  const drafts = useRef<Partial<Record<ApplicationStatus, string>>>({})
  const [cancelReason, setCancelReason] = useState(currentCancelReason ?? "")
  const [choice, setChoice] = useState(reasonChoice(currentStatus === "취소" ? cancelReason : currentNote ?? ""))
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { save, pending, completed } = useSaveFeedback(setError)
  const [deleting, startDelete] = useTransition()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const revision = useVolunteerRevision(id, currentStatus, currentUpdatedAt, kind === "volunteer" && !pending && !completed && !deleting)
  const busy = pending || completed || deleting || revision.stale || revision.unavailable
  const dates = [...new Set(reschedule ? rescheduleInfo?.dates ?? [] : hint?.availableDates ?? [])].sort()
  const time = reschedule ? rescheduleInfo?.time : hint?.availableTime
  const addsSchedule = kind === "volunteer" && status === "승인" && (reschedule ? decision === "accept" : approvalMode === "with_schedule")
  const removesSchedule = kind === "volunteer" && status !== "승인" && linkedEventCount > 0
  const quickApproval = freshVolunteer && !reschedule && status === "승인" && approvalMode === "with_schedule" && !linkedEventCount && !advanced
  const needsConfirmation = (addsSchedule && !quickApproval && !reschedule) || removesSchedule
  const validSchedule = dates.length > 0 && dates.every(validDate) && !!time && /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
  const newDates = dates.filter(date => !linkedEvents.some(event => Date.parse(event.starts_at) === Date.parse(date + "T" + time + ":00+09:00")))
  const showSmsChoice = freshVolunteer && addsSchedule
  const decisionKind = kind !== "volunteer" ? null : status === "취소" ? "cancelled" : status === "반려" ? "rejected" : null
  const decisionLabel = status === "취소" ? "취소" : "거절"
  const reason = status === "취소" ? cancelReason : adminNote
  const notifyApplicant = decisionKind && status !== currentStatus && Boolean(applicantPhone)
  const decisionPreview = decisionKind && notifyApplicant && reason.trim()
    ? buildVolunteerDecisionSms(decisionKind, reason) : null
  const previewStarts = validSchedule ? dates.map(date => `${date}T${time}:00+09:00`) : []
  const approvalPreview = showSmsChoice && previewStarts.length && smsMode !== "none"
    ? smsMode === "short" ? buildVolunteerSms("confirmed", previewStarts, partySize ?? 1)
      : buildDetailedVolunteerSms(applicantName, previewStarts, partySize ?? 1, contact?.kakaoChannel || "문의 채널을 불러오지 못했습니다.") : null
  const changePreview = reschedule && addsSchedule && previewStarts.length
    ? buildVolunteerSms("rescheduled", previewStarts, partySize ?? 1) : null
  const smsPreview = decisionPreview ?? changePreview ?? approvalPreview
  function changeStatus(next: ApplicationStatus) {
    drafts.current[status] = adminNote
    setStatus(next)
    const note = drafts.current[next] ?? (kind === "volunteer" && next === "승인" ? VOLUNTEER_DEFAULT_NOTE : "")
    setAdminNote(note)
    setChoice(reasonChoice(next === "취소" ? cancelReason : note))
    setConfirmed(false); setError(null)
  }
  function updateReason(value: string) {
    if (status === "취소") setCancelReason(value)
    else setAdminNote(value)
    setError(null)
  }
  async function handleSave(continueNext = false) {
    if (busy) return
    if (addsSchedule && !validSchedule) { setError("날짜 또는 시간을 확인해 주세요. 일정 정보가 없으면 자동 등록할 수 없습니다."); return }
    if (needsConfirmation && !confirmed) { setError("변경될 캘린더 일정을 확인해 주세요."); return }
    if (status === "반려" && !adminNote.trim()) { setError("거절 사유를 입력해 주세요."); return }
    if (status === "취소" && !cancelReason.trim()) { setError("취소 사유를 입력해 주세요."); return }
    const formData = new FormData()
    formData.set("status", status)
    if (kind === "volunteer") {
      formData.set("expected_status", currentStatus)
      formData.set("expected_updated_at", currentUpdatedAt ?? "")
    }
    formData.set("admin_note", adminNote)
    formData.set("cancel_reason", cancelReason)
    formData.set("schedule_mode", reschedule ? "with_schedule" : approvalMode)
    if (showSmsChoice) formData.set("sms_mode", smsMode)
    if (reschedule && decision === "reject") formData.set("reject_reschedule", "true")
    await save(async () => {
      const result = await (continueNext && quickApproval ? approveVolunteerAndContinue(id, formData, returnHref) : kind === "volunteer" ? updateVolunteerApplication(id, formData) : updateAdoptionApplication(id, formData))
      if (result.conflict) revision.markStale()
      return result
    },
      reschedule ? (decision === "accept" ? "변경 일정으로 승인했습니다." : "기존 일정을 유지했습니다.") : addsSchedule ? "승인 완료 · 캘린더에 일정이 등록되었습니다." : "신청 처리 내용이 저장되었습니다.", continueNext && quickApproval ? undefined : compactVolunteer ? detailHref : returnHref)
  }
  const actionLabel = notifyApplicant ? `${decisionLabel} 및 문자 발송`
    : reschedule ? (decision === "accept" ? "승인 및 일정 교체" : "변경 거절 · 기존 일정 유지")
    : showSmsChoice ? smsMode === "none" ? "문자 없이 승인" : `승인 및 ${smsMode === "short" ? "간단" : "상세"} 문자 발송`
    : addsSchedule ? "승인 및 일정 등록" : "저장"
  return <section className="w-full min-w-0 rounded-panel border border-border bg-card p-gutter md:p-5">
    {(revision.stale || revision.unavailable) && <div role="alert" className="mb-4 rounded-lg border border-border bg-secondary p-4 text-sm leading-6">
      <p className="font-semibold">{revision.stale ? "신청 내용이 변경되었습니다." : "최신 상태를 확인하지 못했습니다."}</p>
      <p>{revision.stale ? "다른 담당자의 처리 또는 신청자의 변경이 있어 처리를 잠갔습니다. 아래 정보는 이전 내용입니다." : "연결과 로그인 상태를 확인해 주세요. 확인될 때까지 처리를 잠시 잠갔습니다."}</p>
      <p className="mt-1 text-muted-foreground">최신 내용을 불러오면 현재 작성 중인 내용은 초기화됩니다.</p>
      <Button type="button" variant="outline" onClick={revision.reload} className="mt-3 min-h-11">최신 내용 확인</Button>
    </div>}
    <div className={`${compactVolunteer ? "mb-2" : "mb-4"} flex items-center justify-between gap-3`}>
      <h2 className="text-base font-semibold">{compactVolunteer && !editing ? "처리 내역" : "신청 처리"}</h2>
      {!editing && <Button type="button" variant="outline" disabled={busy} onClick={() => setEditing(true)}>처리 수정</Button>}
    </div>
    {!compactVolunteer && approvalInfo && <p className="mb-4 text-xs leading-6 text-muted-foreground break-all">승인 담당: {approvalInfo.nickname} · {applicationDate(approvalInfo.approvedAt, true)}</p>}
    {completed ? <p role="status" className="py-6 text-sm">저장되었습니다. 화면을 이동합니다.</p> : !editing ? <div className="space-y-2">
      {!compactVolunteer && <p className="font-semibold">{currentStatus} 처리 완료</p>}
      {currentStatus === "취소" && currentCancelReason && <p className="whitespace-pre-wrap text-sm leading-6">취소 사유 · {currentCancelReason}</p>}
      {kind === "volunteer" && !compactVolunteer && <p className="text-sm text-muted-foreground">캘린더에 등록된 일정 {linkedEventCount}건</p>}
      {currentStatus === "반려" && currentNote && <p className="whitespace-pre-wrap break-words text-sm leading-6">거절 사유 · {currentNote}</p>}
      {currentStatus !== "반려" && currentNote && (
        <section className="border-t border-border pt-4">
          <h3 className="mb-2 font-semibold">신청자에게 전달한 안내</h3>
          <p className="whitespace-pre-wrap text-sm leading-6 [overflow-wrap:anywhere]">{currentNote}</p>
        </section>
      )}
      {!compactVolunteer && <Link href={returnHref} className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">{applicationBackLabel(returnHref)}</Link>}
    </div> : <form onSubmit={event => { event.preventDefault(); void handleSave() }} className="flex flex-col gap-4">
      <fieldset disabled={busy} className={`min-w-0 space-y-4 disabled:opacity-60 ${compactVolunteer && quickApproval ? "order-2" : ""}`}>
        {reschedule ? <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-semibold">일정변경 요청 처리</legend>
          <p className="mb-3 text-xs leading-5 text-muted-foreground">검토 중에는 저장하지 않고 나가면 요청이 유지됩니다.</p>
          {(["accept", "reject"] as const).map(value => <label key={value} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-border p-3 text-sm has-checked:border-primary has-checked:bg-primary/5">
            <input type="radio" name="decision" checked={decision === value} onChange={() => { setDecision(value); setConfirmed(false); setError(null) }} className="mt-1 accent-primary" />
            {value === "accept" ? "변경 승인 · 요청한 일정으로 교체" : "변경 거절 · 기존 일정 유지"}
          </label>)}
        </fieldset> : <div hidden={freshVolunteer && !advanced}>
          <label htmlFor="application-status" className="mb-2 block text-sm font-semibold">처리 상태</label>
          <select id="application-status" value={status} onChange={event => changeStatus(event.target.value as ApplicationStatus)} className="min-h-control w-full rounded-lg border border-input bg-background px-3 text-base md:text-sm">
            {STATUS_OPTIONS.map(value => <option key={value} value={value}>{kind === "volunteer" && value === "반려" ? "거절" : value}</option>)}
          </select>
        </div>}
        {kind === "volunteer" && status === "승인" && !reschedule && <fieldset hidden={freshVolunteer && !advanced} className="space-y-2">
          <legend className="mb-2 text-sm font-semibold">캘린더 등록</legend>
          {(["with_schedule", "approval_only"] as const).map(value => <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border p-3 text-sm has-checked:border-primary has-checked:bg-primary/5">
            <input type="radio" name="approval-mode" checked={approvalMode === value} onChange={() => { setApprovalMode(value); setConfirmed(false) }} className="accent-primary" />
            {value === "with_schedule" ? "승인 및 일정 등록" : "승인만 · 일정은 등록하지 않음"}
          </label>)}
        </fieldset>}
        {kind === "volunteer" && !(compactVolunteer && (quickApproval || reschedule)) && <div className="rounded-xl bg-muted/50 p-4 text-sm leading-6">
          <p className="font-semibold">{quickApproval ? "승인할 일정" : addsSchedule ? (reschedule ? `기존 ${linkedEventCount}건 → 요청 일정 ${dates.length}건으로 교체` : `기존 ${linkedEventCount}건 유지 · ${newDates.length}건 추가`) : removesSchedule ? `등록된 일정 ${linkedEventCount}건 삭제` : `기존 일정 ${linkedEventCount}건 유지`}</p>
          {addsSchedule && <><ul className="mt-2 space-y-1">{dates.map(date => <li key={date}>{applicationDate(date)} · {time || "시간 미입력"}</li>)}</ul>
            {!validSchedule && <p className="mt-2 text-destructive">등록할 날짜와 시간을 확인해 주세요.</p>}
            {quickApproval && <p className="mt-2 text-sm">{partySize ? `${partySize}명 · ` : ""}캘린더에 {dates.length}건 등록</p>}
            {!reschedule && !quickApproval && <p className="mt-2 text-xs text-muted-foreground">같은 날짜·시간에 등록된 일정은 중복 추가하지 않습니다.</p>}
          </>}
          {removesSchedule && <p className="mt-2 text-xs text-destructive">승인 외 상태로 변경하면 연결된 캘린더 일정이 삭제됩니다.</p>}
          {status === "승인" && !addsSchedule && !linkedEventCount && <p className="mt-2 text-xs text-muted-foreground">승인만 처리됩니다. 캘린더에는 일정이 표시되지 않습니다.</p>}
        </div>}
        {kind === "adoption" && <p className="rounded-lg bg-muted/50 p-3 text-xs leading-5 text-muted-foreground">입양 신청의 상태만 변경합니다. 방문 일정은 자동으로 캘린더에 등록되지 않습니다.</p>}
        {decisionKind && <div className="space-y-3">
          <label htmlFor="decision-reason" className="block text-sm font-semibold">{decisionLabel} 사유 (필수)</label>
          <select id="decision-reason" required value={choice}
            onChange={event => {
              const value = event.target.value
              setChoice(value)
              updateReason(value === "custom" ? "" : value)
            }}
            className="min-h-control w-full rounded-lg border border-input bg-background px-3 text-base md:text-sm">
            <option value="">사유를 선택해 주세요</option>
            {REASONS.map(item => <option key={item} value={item}>{item}</option>)}
            <option value="custom">직접 입력</option>
          </select>
          {choice === "custom" && <label className="block text-sm">
            신청자에게 전달할 사유
            <Textarea id="custom-reason" className="mt-2" rows={3} required value={reason} onChange={event => updateReason(event.target.value)} />
          </label>}
          {status !== currentStatus && !applicantPhone && <p className="text-sm text-muted-foreground">신청자 연락처가 없어 문자 없이 처리합니다.</p>}
        </div>}
        {kind === "adoption" && status === "취소" && <div><label htmlFor="cancel-reason" className="mb-2 block text-sm font-semibold">취소 사유 (필수)</label><Textarea id="cancel-reason" required value={cancelReason} onChange={e => setCancelReason(e.target.value)} /></div>}
        {decisionKind !== "rejected" && (
          <div>
            {quickApproval && (
              <button type="button" aria-expanded={editNote} aria-controls="application-note-area"
                onClick={() => setEditNote(!editNote)} className="min-h-touch text-sm font-medium text-primary">
                {editNote ? "수정 마치기" : "기본 안내 확인·수정"}
              </button>
            )}
            <div id="application-note-area" hidden={quickApproval && !editNote}>
              <label htmlFor="application-note" className="mb-2 block text-sm font-semibold">{status === "반려" ? "반려 사유 (필수)" : "신청자 안내"}</label>
              <Textarea id="application-note" value={adminNote} onChange={e => setAdminNote(e.target.value)} rows={6} required={status === "반려"} className="min-h-36" />
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">신청자가 마이페이지에서 확인할 수 있는 내용입니다. 내부 메모를 입력하지 마세요.</p>
            </div>
          </div>
        )}
        {needsConfirmation && <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-border p-3 text-sm leading-6">
          <input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} className="mt-1.5 size-4 shrink-0 accent-primary" />
          위 일정의 {removesSchedule ? "삭제" : reschedule ? "교체" : "등록"} 내용을 확인했습니다.
        </label>}
      </fieldset>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className={`space-y-2 ${compactVolunteer && quickApproval ? "order-1" : "border-t border-border pt-4"}`}>
        {showSmsChoice && <fieldset disabled={busy} className="mb-4 min-w-0 space-y-3">
          <legend className="mb-2 text-sm font-semibold">승인 문자</legend>
          <div className="grid grid-cols-3 gap-2">{(["short", "full", "none"] as const).map(mode => <label key={mode} className="flex min-h-touch cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border px-1 text-sm has-checked:border-primary has-checked:bg-primary/5"><input type="radio" name="sms-mode" checked={smsMode === mode} onChange={() => setSmsMode(mode)} className="accent-primary" />{mode === "short" ? "간단" : mode === "full" ? "상세" : "미발송"}</label>)}</div>
          {smsMode === "none" && <p className="text-sm text-muted-foreground">운영진 선택으로 미발송 기록이 남습니다.</p>}
          {smsMode === "full" && <p className="text-xs text-primary">상세 안내는 장문(LMS) 요금이 적용됩니다.</p>}
          {smsMode === "none" && <p className="text-sm text-muted-foreground">승인과 일정 등록, 홈페이지 알림은 그대로 처리됩니다.</p>}
        </fieldset>}
        {smsPreview && applicantPhone && (
          <section aria-live="polite" className="mb-4 space-y-2 rounded-panel bg-muted/50 p-gutter text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">발송 문구 미리보기 · {smsPreview.type}</h3>
              {decisionPreview && <span className="text-xs text-muted-foreground">{decisionPreview.bytes} / 90바이트</span>}
            </div>
            <p className="text-muted-foreground [overflow-wrap:anywhere]">
              {applicantName} <span className="inline-block tabular-nums">{formatKoreanPhone(applicantPhone)}</span>
            </p>
            <p className="whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">{smsPreview.text}</p>
            {decisionPreview && !decisionPreview.includeReason && <p className="text-muted-foreground">사유 전문은 마이페이지에 표시됩니다.</p>}
          </section>
        )}
        {compactVolunteer && quickApproval && !validSchedule && <p role="alert" className="text-sm text-destructive">등록할 날짜와 시간을 확인해 주세요.</p>}
        <Button type="submit" disabled={busy || (compactVolunteer && quickApproval && !validSchedule) || Boolean(decisionKind && !reason.trim())} className="min-h-control w-full whitespace-normal">{pending ? "저장 중…" : actionLabel}</Button>
        {compactVolunteer && quickApproval && <p className="text-sm leading-relaxed text-muted-foreground">확인한 일정 {dates.length}건을 캘린더에 등록하고 기본 안내를 함께 저장합니다.</p>}
        {!compactVolunteer && quickApproval && <Button type="button" variant="outline" disabled={busy || !validSchedule} className="min-h-11 w-full whitespace-normal" onClick={() => void handleSave(true)}>승인 후 다음 접수 보기</Button>}
        {freshVolunteer && <Button type="button" variant="ghost" disabled={busy} className="min-h-11 w-full whitespace-normal" onClick={() => { setAdvanced(!advanced); setConfirmed(false); setError(null); if (advanced) { changeStatus("승인"); setApprovalMode(linkedEventCount ? "approval_only" : "with_schedule") } }}> {advanced ? "빠른 승인으로 돌아가기" : "다른 처리 · 검토중·거절·취소"}</Button>}
        <Link href={returnHref} className={`${compactVolunteer ? "hidden md:flex" : "flex"} min-h-11 items-center justify-center rounded-lg text-sm text-muted-foreground hover:bg-muted`}>저장하지 않고 돌아가기</Link>
      </div>
    </form>}
    {!completed && <section className="mt-4 border-t border-border pt-2">
      {!confirmDelete ? <Button type="button" variant="ghost" className="min-h-touch text-sm text-muted-foreground" disabled={busy} onClick={() => setConfirmDelete(true)}>신청 삭제</Button> : <div className="space-y-3">
        <p className="text-sm leading-6 [overflow-wrap:anywhere]">{applicantName}님의 신청과 연결된 일정을 삭제합니다. 되돌릴 수 없습니다.</p>
        <div className="flex gap-2"><Button type="button" variant="destructive" disabled={busy} onClick={() => startDelete(async () => {
          const result = kind === "volunteer" ? await deleteVolunteerApplication(id) : await deleteAdoptionApplication(id)
          if (result?.error) setError(result.error)
        })}>{deleting ? "삭제 중…" : "영구 삭제"}</Button><Button type="button" variant="outline" disabled={busy} onClick={() => setConfirmDelete(false)}>닫기</Button></div>
      </div>}
      {!editing && error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    </section>}
  </section>
}
