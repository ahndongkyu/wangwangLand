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
} from "@/shared/lib/validation"
import { PhoneInput } from "@/shared/components/phone-input"

const initialState: OnboardingState = { error: null }

// 입력하는 즉시 보여줄 닉네임 안내. 한글 조합 중(ㄱ, ㅏ)에는 오류로 보지 않는다.
function nicknameProblem(value: string): string | null {
  if (/[^가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9_]/.test(value)) return "띄어쓰기·특수문자·이모지는 쓸 수 없어요. (한글·영문·숫자·_ 2~20자)"
  if (value.length === 1) return "2자 이상 입력해 주세요."
  return null
}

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

  const requiredOk = age && terms && privacy
  // 서버 오류(중복 등)는 그 닉네임 그대로일 때만 보여준다. 고치기 시작하면 사라진다.
  const nicknameError =
    nicknameProblem(nickname) ??
    (state.field === "nickname" && state.nickname === nickname.trim() ? state.error : null)
  const nicknameHint = defaultNickname
    ? "카카오 이름으로 채워 두었어요. 원하는 닉네임으로 바꿔도 돼요."
    : "한글·영문·숫자·_ 로 2~20자 입력해 주세요."

  return (
    <form action={action} className="space-y-5">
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
          minLength={2}
          maxLength={20}
          required
          aria-invalid={!!nicknameError}
          aria-describedby="nickname-help"
          className="mt-1.5 w-full rounded-lg border border-border bg-background px-4 py-2.5 text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20"
          placeholder="예: 강아지러버"
        />
        <p
          id="nickname-help"
          role={nicknameError ? "alert" : undefined}
          className={nicknameError ? "mt-1 text-[11px] font-semibold text-destructive" : "mt-1 text-[11px] text-muted-foreground/80"}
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
          className="mt-1.5 w-full rounded-lg border border-border bg-background px-4 py-2.5 text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus-visible:ring-0 focus-visible:ring-offset-0"
        />
        <p className="mt-1 text-[11px] text-muted-foreground/80">
          봉사·입양 상담 연락에만 쓰여요. 운영진만 볼 수 있어요.
        </p>
      </div>

      {/* 약관 동의 */}
      <fieldset className="space-y-2 rounded-xl border border-border bg-card p-4">
        <legend className="px-1 text-sm font-semibold text-foreground">약관 동의</legend>

        {/* 전체 동의 */}
        <label className="flex cursor-pointer items-center gap-2 border-b border-border/60 pb-2 text-sm font-semibold text-foreground">
          <input
            type="checkbox"
            checked={agreeAll}
            onChange={(e) => handleAgreeAll(e.target.checked)}
            className="size-4 accent-primary"
          />
          전체 동의 <span className="text-xs font-normal text-muted-foreground">(선택 항목 포함)</span>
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

        {/* 버전 정보 hidden */}
        <input type="hidden" name="terms_version" value={termsVersion} />
        <input type="hidden" name="privacy_version" value={privacyVersion} />
      </fieldset>

      {state.error && state.field !== "nickname" && (
        <p className="text-sm text-destructive" role="alert">{state.error}</p>
      )}

      <button
        type="submit"
        disabled={pending || !requiredOk || !!nicknameError || nickname.trim().length < 2}
        className="w-full rounded-xl bg-primary py-3 text-base font-bold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "저장 중..." : "가입 완료"}
      </button>
      {!requiredOk && (
        <p className="text-center text-xs text-muted-foreground">
          필수 항목 3개에 동의하면 가입할 수 있어요.
        </p>
      )}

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
    <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
      <input
        type="checkbox"
        name={name}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 accent-primary"
      />
      <span
        className={`shrink-0 rounded-full px-1.5 text-[10px] font-bold ${
          required
            ? "bg-destructive/15 text-destructive"
            : "bg-secondary text-muted-foreground"
        }`}
      >
        {required ? "필수" : "선택"}
      </span>
      <span className="flex-1">{label}</span>
      {onView && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            onView()
          }}
          className="text-xs text-muted-foreground underline hover:text-primary"
        >
          보기
        </button>
      )}
    </label>
  )
}
