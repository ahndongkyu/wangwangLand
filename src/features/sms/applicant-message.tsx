"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { MessageSquare } from "lucide-react"
import { formatKoreanPhone } from "@/shared/lib/validation"
import { sendApplicantSms } from "./actions"
import { prepareSmsMessage } from "./message"

interface Props {
  applicationType: "volunteer" | "adoption"
  applicationId: string
  name: string
  phone: string
}

export function ApplicantMessage({ applicationType, applicationId, name, phone }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const requestId = useRef("")
  const [draft, setDraft] = useState("")
  const [step, setStep] = useState<"write" | "confirm" | "sending" | "result">("write")
  const [error, setError] = useState("")
  const message = prepareSmsMessage(draft)
  const sending = step === "sending"

  function open() {
    requestId.current = crypto.randomUUID()
    setDraft("")
    setError("")
    setStep("write")
    dialog.current?.showModal()
  }

  async function send() {
    if (step !== "confirm" || message.error) return
    setStep("sending")
    try {
      const result = await sendApplicantSms({
        applicationType, applicationId, expectedPhone: phone, text: message.text, requestId: requestId.current,
      })
      if (!result.ok) setError(result.error || "발송 결과를 확인해 주세요.")
    } catch {
      setError("발송 결과를 확인하지 못했습니다. 다시 보내기 전에 발송 내역을 확인해 주세요.")
    } finally {
      setStep("result")
    }
  }

  return <>
    <button type="button" onClick={open} disabled={!phone}
      className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm hover:bg-muted disabled:opacity-50">
      <MessageSquare className="size-4" aria-hidden />문자 보내기
    </button>
    <dialog ref={dialog} aria-labelledby="sms-title" onCancel={event => { if (sending) event.preventDefault() }}
      className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-panel border border-border bg-card p-gutter text-foreground md:p-5 shadow-xl backdrop:bg-black/50">
      <div className="flex items-center justify-between gap-3">
        <h2 id="sms-title" className="text-lg font-semibold">
          {step === "write" ? "문자 작성" : step === "result" ? "발송 결과" : "발송 내용 확인"}
        </h2>
        <button type="button" disabled={sending} onClick={() => dialog.current?.close()} className="min-h-11 px-3 text-sm">닫기</button>
      </div>
      <p className="mt-2 break-words text-sm">수신자 · {name} · {formatKoreanPhone(phone)}</p>
      {step === "write" ? <>
        <label className="mt-4 block text-sm font-medium">문자 내용
          <textarea rows={5} maxLength={2000} value={draft} onChange={event => setDraft(event.target.value)}
            className="mt-2 block w-full rounded-lg border border-input bg-background p-3 text-base" />
        </label>
        <p className="mt-2 text-sm text-muted-foreground" aria-live="polite">
          {message.type} · {message.bytes} / {message.type === "SMS" ? 90 : 2000}바이트
          {message.type === "LMS" && " · 장문 요금 적용"}
        </p>
        {draft && message.error && <p role="alert" className="mt-2 text-sm text-destructive">{message.error}</p>}
        <button type="button" disabled={Boolean(message.error)} onClick={() => setStep("confirm")}
          className="mt-4 min-h-control w-full rounded-lg bg-primary md:min-h-11 px-4 font-semibold text-primary-foreground disabled:opacity-50">
          발송 내용 확인
        </button>
      </> : step === "result" ? <>
        <p role="status" className="mt-4 text-sm leading-relaxed">{error || "솔라피가 발송 요청을 접수했습니다. 전달 결과는 발송 내역에서 확인해 주세요."}</p>
        <Link href="/admin/sms" className="mt-4 inline-flex min-h-11 items-center font-semibold text-primary">SMS 발송 내역 보기</Link>
      </> : <>
        <p className="mt-3 text-sm text-muted-foreground">솔라피 등록 발신번호로 {message.type} 문자를 보냅니다.</p>
        <p className="mt-3 whitespace-pre-wrap break-words rounded-lg bg-muted/60 p-3 text-sm leading-relaxed">{message.text}</p>
        <div className="mt-4 flex gap-3">
          <button type="button" disabled={sending} onClick={() => setStep("write")} className="min-h-11 rounded-lg border border-border px-5">수정</button>
          <button type="button" disabled={sending} onClick={send} className="min-h-control flex-1 rounded-lg bg-primary md:min-h-11 px-4 font-semibold text-primary-foreground disabled:opacity-50">
            {sending ? "발송 중…" : "문자 발송"}
          </button>
        </div>
      </>}
    </dialog>
  </>
}
