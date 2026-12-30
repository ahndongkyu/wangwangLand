"use client"

import { useActionState, useEffect, useRef, useState } from "react"

import { updateNickname, type OnboardingState } from "../api/actions"
import {
  AgreementModal,
  PrivacyContent,
  TermsContent,
} from "@/features/legal"
import {
  MOBILE_PHONE_HINT,
  MOBILE_PHONE_PATTERN_RAW,
  validateKoreanMobilePhone,
  validateNickname,
} from "@/shared/lib/validation"
import { PhoneInput } from "@/shared/components/phone-input"

const initialState: OnboardingState = { error: null }

interface Props {
  defaultNickname?: string
  termsVersion: string
  privacyVersion: string
}

export function OnboardingForm({
  defaultNickname,
  termsVersion,
  privacyVersion,
}: Props) {
  const [state, action, pending] = useActionState(updateNickname, initialState)
  const inputRef = useRef<HTMLInputElement>(null)

  // 제출 후 오류가 나도 입력한 닉네임이 지워지지 않도록 직접 관리한다.
  const [nickname, setNickname] = useState(defaultNickname ?? "")
  const [composing, setComposing] = useState(false)
  const [phone, setPhone] = useState("")
  const [age, setAge] = useState(false)
  const [terms, setTerms] = useState(false)
  const [privacy, setPrivacy] = useState(false)
  const [marketing, setMarketing] = useState(false)
  const agreeAll = age && terms && privacy && marketing
  const [openModal, setOpenModal] = useState<null | "terms" | "privacy">(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  function handleAgreeAll(checked: boolean) {
    setAge(checked)
    setTerms(checked)
    setPrivacy(checked)
    setMarketing(checked)
  }

  const remaining = [age, terms, privacy].filter(checked => !checked).length
  const phoneValid = validateKoreanMobilePhone(phone).valid
  const nicknameCheck = validateNickname(nickname)
  const hasSpaces = nickname !== nickname.trim()
  // 서버 오류(중복 등)는 그 닉네임 그대로일 때만 보여준다. 고치기 시작하면 사라진다.
  const nicknameError = !nickname || composing
    ? null
    : hasSpaces
      ? "닉네임에 공백을 넣을 수 없어요."
      : nicknameCheck.error ?? (state.field === "nickname" && state.nickname === nickname ? state.error : null)
  const nicknameHint = defaultNickname && nickname === defaultNickname
    ? "카카오 이름으로 채워 두었어요. 원하는 닉네임으로 바꿔도 돼요."
    : "닉네임을 한글·영문·숫자·_로 2~20자 입력해 주세요."
  const inputClass = "mt-2 min-h-control w-full rounded-panel border border-border bg-background px-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 aria-invalid:border-destructive"

  return (
    <form action={action} className="space-y-4">
      {/* 닉네임 */}
      <div>
        <label htmlFor="nickname" className="block text-sm font-medium text-foreground">
          닉네임 <span className="text-destructive">*</span>
        </label>
        <input
          ref={inputRef}
          id="nickname"
          name="nickname"
          type="text"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={() => setComposing(false)}
          minLength={2}
          maxLength={20}
          required
          aria-invalid={!!nicknameError}
          aria-describedby="nickname-help"
          className={inputClass}
          placeholder="예: 강아지러버"
        />
        <p
          id="nickname-help"
          role={nicknameError ? "alert" : undefined}
          className={nicknameError ? "mt-2 text-sm text-destructive" : "mt-2 text-sm text-muted-foreground"}
        >
          {nicknameError ?? nicknameHint}
        </p>
      </div>

      {/* 핸드폰번호 */}
      <div>
        <label htmlFor="phone" className="block text-sm font-medium text-foreground">
          핸드폰번호 <span className="text-destructive">*</span>
        </label>
        <PhoneInput
          id="phone"
          name="phone"
          pattern={MOBILE_PHONE_PATTERN_RAW}
          title={MOBILE_PHONE_HINT}
          maxLength={13}
          required
          onValueChange={setPhone}
          aria-invalid={!!phone && !phoneValid}
          aria-describedby="phone-help"
          className={inputClass}
        />
        <p id="phone-help" className="mt-2 text-sm text-muted-foreground">
          {!phoneValid && (
            <span className={phone ? "block text-destructive" : "block"}>{MOBILE_PHONE_HINT}</span>
          )}
          봉사·입양 상담 연락에만 쓰여요. 운영진만 볼 수 있어요.
        </p>
      </div>

      {/* 약관 동의 */}
      <fieldset className="min-w-0 rounded-panel border border-border bg-card px-3 pb-3" aria-describedby="agreement-help">
        <legend className="px-1 text-section-title font-semibold text-foreground">약관 동의</legend>

        {/* 전체 동의 */}
        <label className="flex min-h-touch cursor-pointer items-center gap-2 border-b border-border py-2 text-sm font-semibold text-foreground">
          <input
            type="checkbox"
            checked={agreeAll}
            onChange={(e) => handleAgreeAll(e.target.checked)}
            className="size-5 shrink-0 accent-primary"
          />
          <span>전체 동의 <span className="font-normal text-muted-foreground">(선택 항목 포함)</span></span>
        </label>

        <AgreeRow
          name="age_agree"
          required
          checked={age}
          onChange={setAge}
          label="만 14세 이상입니다"
        />
        <AgreeRow
          name="terms_agree"
          required
          checked={terms}
          onChange={setTerms}
          label="이용약관 동의"
          onView={() => setOpenModal("terms")}
        />
        <AgreeRow
          name="privacy_agree"
          required
          checked={privacy}
          onChange={setPrivacy}
          label="개인정보 처리방침 동의"
          onView={() => setOpenModal("privacy")}
        />
        <AgreeRow
          name="marketing_agree"
          checked={marketing}
          onChange={setMarketing}
          label="마케팅 정보 수신 동의"
        />
        <p id="agreement-help" className="mt-2 text-sm text-muted-foreground" aria-live="polite">
          {remaining > 0 ? `필수 항목 ${remaining}개에 동의해 주세요.` : "필수 항목에 모두 동의했어요."}
        </p>

        {/* 버전 정보 hidden */}
        <input type="hidden" name="terms_version" value={termsVersion} />
        <input type="hidden" name="privacy_version" value={privacyVersion} />
      </fieldset>

      {state.error && state.field !== "nickname" && (
        <p className="text-sm text-destructive" role="alert">{state.error}</p>
      )}

      <button
        type="submit"
        disabled={pending || composing || remaining > 0 || !nicknameCheck.valid || !!nicknameError || !phoneValid}
        className="min-h-control w-full rounded-panel bg-primary text-base font-bold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "저장 중..." : "가입 완료"}
      </button>

      <AgreementModal
        open={openModal === "terms"}
        onClose={() => setOpenModal(null)}
        title="이용약관"
      >
        <TermsContent embedded />
      </AgreementModal>
      <AgreementModal
        open={openModal === "privacy"}
        onClose={() => setOpenModal(null)}
        title="개인정보 처리방침"
      >
        <PrivacyContent embedded />
      </AgreementModal>
    </form>
  )
}

function AgreeRow({
  name,
  required,
  checked,
  onChange,
  label,
  onView,
}: {
  name: string
  required?: boolean
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  onView?: () => void
}) {
  return (
    <div className="flex items-center text-sm">
      <label className="flex min-h-touch min-w-0 flex-1 cursor-pointer items-center gap-2 py-2">
        <input
          type="checkbox"
          name={name}
          required={required}
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="size-5 shrink-0 accent-primary"
        />
        <span className={required ? "shrink-0 font-semibold text-destructive" : "shrink-0 text-muted-foreground"}>
          {required ? "필수" : "선택"}
        </span>
        <span className="break-keep">{label}</span>
      </label>
      {onView && (
        <button
          type="button"
          onClick={onView}
          aria-label={`${label} 내용 보기`}
          className="min-h-touch min-w-touch text-primary underline underline-offset-4"
        >
          보기
        </button>
      )}
    </div>
  )
}
