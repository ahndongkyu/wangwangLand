"use server"

import { requireAdmin } from "@/shared/lib/auth"
import { createAdminClient } from "@/shared/lib/supabase/admin"
import { validateKoreanPhone } from "@/shared/lib/validation"
import { validId } from "@/features/operation-logs/diagnostics"
import { sendRecordedApplicationSms } from "./index"
import { prepareSmsMessage } from "./message"

export async function sendApplicantSms(input: {
  applicationType: "volunteer" | "adoption"
  applicationId: string
  expectedPhone: string
  text: string
  requestId: string
}) {
  const auth = await requireAdmin()
  if (!auth.ok) return { ok: false, error: auth.error }
  if (!validId(input?.requestId) || !validId(input.applicationId) ||
    !["volunteer", "adoption"].includes(input.applicationType) || typeof input.text !== "string" || input.text.length > 2000) {
    return { ok: false, error: "발송 요청을 확인해 주세요." }
  }
  const message = prepareSmsMessage(input.text)
  if (message.error) return { ok: false, error: message.error }

  const table = input.applicationType === "volunteer" ? "volunteer_applications" : "adoption_applications"
  const { data: applicant, error } = await createAdminClient().from(table)
    .select("applicant_name, phone").eq("id", input.applicationId).maybeSingle()
  if (error || !applicant?.phone || !validateKoreanPhone(applicant.phone).valid) {
    return { ok: false, error: "신청자의 연락처를 확인해 주세요." }
  }
  if (applicant.phone !== input.expectedPhone) {
    return { ok: false, error: "연락처가 변경됐습니다. 신청 상세를 새로고침한 뒤 확인해 주세요." }
  }
  return sendRecordedApplicationSms(applicant.phone, message.text, auth.userId, {
    applicationId: input.applicationId,
    applicationType: input.applicationType,
    recipientName: applicant.applicant_name,
    messageType: message.type,
    requestId: input.requestId,
  })
}
