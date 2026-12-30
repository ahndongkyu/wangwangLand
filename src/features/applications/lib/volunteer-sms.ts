import { prepareSmsMessage } from "../../sms/message"

export type VolunteerSmsKind = "confirmed" | "rescheduled" | "cancelled" | "rejected"
export type VolunteerSmsMode = "short" | "full" | "none"

export function volunteerSmsKind(previous: string, next: string, createdSchedules: number, rejectReschedule: boolean): VolunteerSmsKind | null {
  if (rejectReschedule) return null
  if (next === "취소" && previous !== next) return "cancelled"
  if (next === "반려" && previous !== next) return "rejected"
  if (next !== "승인" || createdSchedules < 1) return null
  return previous === "일정변경요청" ? "rescheduled" : "confirmed"
}

function visitDates(starts: string[]) {
  if (!starts.length) throw new Error("확정 일정이 없는 승인 문자는 발송할 수 없습니다.")
  return [...new Set(starts)].sort().map(start => new Date(new Date(start).getTime() + 9 * 60 * 60 * 1000))
}

export function buildVolunteerDecisionSms(kind: "cancelled" | "rejected", reason: string) {
  const title = kind === "cancelled" ? "[왕왕랜드] 봉사 일정이 취소됐어요." : "[왕왕랜드] 봉사 신청이 거절됐어요."
  const message = prepareSmsMessage(`${title}\n사유: ${reason.trim()}`)
  const includeReason = Boolean(reason.trim()) && message.type === "SMS" && !message.error
  const text = includeReason ? message.text : `${title}\n사유는 마이페이지에서 확인해 주세요.`
  return { type: "SMS" as const, text, includeReason, bytes: includeReason ? message.bytes : prepareSmsMessage(text).bytes }
}

export function buildVolunteerSms(kind: VolunteerSmsKind, starts: string[], partySize: number, reason = "") {
  const type = "SMS" as const
  if (kind === "cancelled" || kind === "rejected") {
    return buildVolunteerDecisionSms(kind, reason)
  }
  const visits = visitDates(starts)
  const first = visits[0]
  const date = `${first.getUTCMonth() + 1}/${first.getUTCDate()} ${first.toISOString().slice(11, 16)}`
  const title = kind === "confirmed" ? "봉사 승인" : "봉사 일정 변경"
  if (visits.length > 1) {
    return { type, text: `[왕왕랜드] ${title} ${date} 외 ${visits.length - 1}일\n전체 일정은 마이페이지에서 확인해 주세요.` }
  }
  const party = kind === "confirmed" ? ` (${partySize}명)` : ""
  return { type, text: `[왕왕랜드] ${title} ${date}${party}\n문의는 카카오톡 채널로 부탁드려요.` }
}

export function buildDetailedVolunteerSms(name: string, starts: string[], partySize: number, kakaoChannel: string) {
  const weekdays = ["일", "월", "화", "수", "목", "금", "토"]
  const visits = visitDates(starts).map(local => {
    const iso = local.toISOString()
    return `${iso.slice(0, 10).replaceAll("-", ".")}(${weekdays[local.getUTCDay()]}) ${iso.slice(11, 16)}`
  })
  return {
    type: "LMS" as const,
    text: `[왕왕랜드 봉사 안내]\n${name}님, 봉사 신청이 승인되었습니다.\n\n방문 일정: ${visits.join("\n")}\n참여 인원: ${partySize}명\n\n준비물·신청 내역 확인과 일정 변경·취소 요청은 홈페이지에서 가능합니다.\nhttps://wangwangland.kr/my/applications\n\n그 외 문의는 카카오톡 채널로 부탁드립니다.\n${kakaoChannel}`,
  }
}
