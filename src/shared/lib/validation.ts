// 공용 입력 검증 유틸 — 서버·클라 양쪽에서 동일 규칙 적용용.
// - validateName: 개인 이름 (한글·영문·공백, 2~20자)
// - validateOrgOrPersonName: 단체명/회사명까지 허용 (한·영·숫자·공백·· · - · _, 2~30자)
// - validateNickname: 닉네임 (한·영·숫자·_, 2~20자)
// - validateKoreanPhone: 한국 전화번호
// - validatePartySize: 인원수 1~30
// - validateGroupPartySize: 단체 봉사 인원수 2~30

export interface FieldValidation {
  valid: boolean
  error?: string
}

// ─── 정규식 (HTML pattern attribute 와 동일하게 쓸 수 있도록 ^ $ 포함) ─────────
export const NAME_PATTERN_RAW = "[가-힣A-Za-z]+(?:\\s[가-힣A-Za-z]+)*"
export const NAME_PATTERN = new RegExp(`^${NAME_PATTERN_RAW}$`)

export const ORG_OR_PERSON_PATTERN_RAW =
  "[가-힣A-Za-z0-9]+(?:[\\s·\\-_][가-힣A-Za-z0-9]+)*"
export const ORG_OR_PERSON_PATTERN = new RegExp(`^${ORG_OR_PERSON_PATTERN_RAW}$`)

export const NICKNAME_PATTERN_RAW = "[가-힣A-Za-z0-9_]+"
export const NICKNAME_PATTERN = new RegExp(`^${NICKNAME_PATTERN_RAW}$`)

export const KOREAN_PHONE_PATTERN_RAW = "0\\d{1,2}-?\\d{3,4}-?\\d{4}"
export const KOREAN_PHONE_PATTERN = new RegExp(`^${KOREAN_PHONE_PATTERN_RAW}$`)
export const MOBILE_PHONE_PATTERN_RAW = "010-?\\d{4}-?\\d{4}"
export const MOBILE_PHONE_PATTERN = new RegExp(
  `^${MOBILE_PHONE_PATTERN_RAW}$`
)

// ─── 안내 문구 (input title 속성 등에 재사용) ────────────────────────────────
export const NAME_HINT = "한글·영문만 사용 가능합니다 (2~20자)"
export const ORG_OR_PERSON_HINT =
  "한글·영문·숫자·공백·하이픈만 사용 가능합니다 (2~30자)"
export const NICKNAME_HINT = "한글·영문·숫자·_ 만 사용 가능합니다 (2~20자)"
export const PHONE_HINT = "예: 010-1234-5678"
export const MOBILE_PHONE_HINT = "010으로 시작하는 11자리 번호를 입력해주세요."

// ─── 함수 ────────────────────────────────────────────────────────────────────

/**
 * 한국 전화번호를 하이픈 포함 형식으로 포맷.
 * - 02-XXXX-XXXX (서울 유선)
 * - 010/011/016~019-XXXX-XXXX (휴대폰, 3-4-4)
 * - 0XX-XXX-XXXX (기타 지역, 3-3-4)
 */
export function formatKoreanPhone(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11)
  if (!digits) return ""

  // 서울 유선: 02-XXXX-XXXX
  if (digits.startsWith("02")) {
    if (digits.length <= 2) return digits
    if (digits.length <= 6) return `${digits.slice(0, 2)}-${digits.slice(2)}`
    return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6, 10)}`
  }

  // 휴대폰 (010/011/016/017/018/019): 3-4-4
  const mobilePrefixes = ["010", "011", "016", "017", "018", "019"]
  const isMobile = mobilePrefixes.some((p) => digits.startsWith(p))

  if (digits.length <= 3) return digits

  if (isMobile) {
    if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7, 11)}`
  }

  // 지역 유선 (031, 032 등): 3-3-4
  if (digits.length <= 6) return `${digits.slice(0, 3)}-${digits.slice(3)}`
  if (digits.length <= 10) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`
}

/** 한국 휴대폰/유선 번호: 숫자만 10~11자리, 0으로 시작. */
export function validateKoreanPhone(phone: string): FieldValidation {
  const digits = phone.replace(/\D/g, "")
  if (digits.length < 10 || digits.length > 11 || !digits.startsWith("0")) {
    return {
      valid: false,
      error: "올바른 연락처 형식이 아닙니다. (예: 010-1234-5678)",
    }
  }
  return { valid: true }
}

/** 회원 정보용 휴대폰 번호: 010으로 시작하는 숫자 11자리. */
export function validateKoreanMobilePhone(phone: string): FieldValidation {
  const digits = phone.replace(/\D/g, "")
  if (digits.length !== 11 || !digits.startsWith("010")) {
    return {
      valid: false,
      error: MOBILE_PHONE_HINT,
    }
  }
  return { valid: true }
}

/** 개인 이름: 2~20자, 한글·영문·공백만. 숫자·특수문자 불가. */
export function validateName(name: string): FieldValidation {
  const trimmed = name.trim()
  if (trimmed.length < 2) {
    return { valid: false, error: "이름은 2자 이상 입력해주세요." }
  }
  if (trimmed.length > 20) {
    return { valid: false, error: "이름은 20자 이하로 입력해주세요." }
  }
  if (!NAME_PATTERN.test(trimmed)) {
    return {
      valid: false,
      error: "이름은 한글·영문만 입력 가능합니다. (숫자·특수문자 불가)",
    }
  }
  return { valid: true }
}

/**
 * 단체명/회사명/인솔자명까지 허용하는 느슨한 이름 검증.
 * - 한글·영문·숫자·공백·· · - · _ 만 허용 (2~30자)
 * - 사용처: 봉사 단체 신청, 후원자명 (회사 후원 가능)
 */
export function validateOrgOrPersonName(name: string): FieldValidation {
  const trimmed = name.trim()
  if (trimmed.length < 2) {
    return { valid: false, error: "2자 이상 입력해주세요." }
  }
  if (trimmed.length > 30) {
    return { valid: false, error: "30자 이하로 입력해주세요." }
  }
  if (!ORG_OR_PERSON_PATTERN.test(trimmed)) {
    return {
      valid: false,
      error:
        "한글·영문·숫자·공백·하이픈만 입력 가능합니다. (이모지·특수문자 불가)",
    }
  }
  return { valid: true }
}

/** 닉네임: 2~20자, 한글·영문·숫자·_. */
/**
 * 카카오 이름 등 외부 이름을 닉네임 규칙에 맞게 정리한다.
 * 띄어쓰기·이모지·특수문자를 빼고 20자로 자른다. 2자 미만이면 빈 문자열.
 */
export function sanitizeNickname(raw: string): string {
  const cleaned = raw.replace(/[^가-힣A-Za-z0-9_]/g, "").slice(0, 20)
  return cleaned.length >= 2 ? cleaned : ""
}

export function validateNickname(name: string): FieldValidation {
  const trimmed = name.trim()
  if (trimmed.length < 2) {
    return { valid: false, error: "닉네임은 2자 이상 입력해주세요." }
  }
  if (trimmed.length > 20) {
    return { valid: false, error: "닉네임은 20자 이하로 입력해주세요." }
  }
  if (!NICKNAME_PATTERN.test(trimmed)) {
    return {
      valid: false,
      error:
        "닉네임은 한글·영문·숫자·_ 만 사용 가능합니다.",
    }
  }
  return { valid: true }
}

/** 봉사 신청 인원수: 1~30 사이 정수. 파싱 결과 동봉. */
export function validatePartySize(value: string | number): FieldValidation & {
  partySize?: number
} {
  const n = typeof value === "string" ? Number(value) : value
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1 || n > 30) {
    return {
      valid: false,
      error: "인원수는 1~30 사이의 숫자로 입력해주세요.",
    }
  }
  return { valid: true, partySize: n }
}

/** 단체 봉사 신청 인원수: 2~30 사이 정수. */
export function validateGroupPartySize(value: string | number): FieldValidation & {
  partySize?: number
} {
  const result = validatePartySize(value)
  if (!result.valid) return result
  if ((result.partySize ?? 0) < 2) {
    return {
      valid: false,
      error: "단체 인원수는 2~30 사이의 숫자로 입력해주세요.",
    }
  }
  return result
}
