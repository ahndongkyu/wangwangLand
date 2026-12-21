"use server"

import { requireTopAdmin } from "@/shared/lib/auth"
import { TERMS_VERSION, PRIVACY_VERSION } from "@/features/legal/versions"
import { isAssignableMemberRole, type MemberRole } from "@/shared/lib/member-role"
import { put } from "@vercel/blob"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { cookies } from "next/headers"
import { KAKAO_STATE_COOKIE, LOGIN_RETURN_COOKIE, loginReturnPath } from "../lib/login-return"
import { createClient } from "@/shared/lib/supabase/server"
import { createServiceClient } from "@/shared/lib/supabase/service"
import {
  formatKoreanPhone,
  validateKoreanMobilePhone,
  validateNickname,
} from "@/shared/lib/validation"
import {
  HOME_FAVORITE_OPTIONS,
  isHomeFavoriteKey,
  type HomeFavoriteKey,
} from "@/shared/constants/home-navigation"

const DUPLICATE_NICKNAME = "이미 사용 중인 닉네임이에요. 다른 닉네임을 입력해 주세요."

/** 카카오 OAuth URL 반환 — Supabase를 거치지 않고 카카오 직접 연동 */
export async function getKakaoLoginUrl(returnTo?: string): Promise<string | null> {
  const cookieStore = await cookies()
  cookieStore.set(LOGIN_RETURN_COOKIE, loginReturnPath(returnTo), {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "lax", path: "/", maxAge: 600,
  })
  const state = crypto.randomUUID()
  cookieStore.set(KAKAO_STATE_COOKIE, state, {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "lax", path: "/", maxAge: 600,
  })
  const params = new URLSearchParams({
    client_id: process.env.NEXT_PUBLIC_KAKAO_REST_API_KEY!,
    redirect_uri: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/kakao/callback`,
    response_type: "code",
    scope: "profile_nickname profile_image",
    state,
  })
  return `https://kauth.kakao.com/oauth/authorize?${params.toString()}`
}

/** 이메일/비밀번호 로그인 (테스트 계정용) */
export async function signInWithEmail(
  _prev: { error: string | null },
  formData: FormData
): Promise<{ error: string | null }> {
  const email = (formData.get("email") as string | null)?.trim() ?? ""
  const password = (formData.get("password") as string | null) ?? ""

  if (!email || !password) return { error: "이메일과 비밀번호를 입력해주세요." }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) return { error: "이메일 또는 비밀번호가 올바르지 않습니다." }

  // 프로필 확인 후 리다이렉트
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return { error: "로그인에 실패했습니다." }

  const { data: profile } = await supabase
    .from("profiles")
    .select("status")
    .eq("id", session.user.id)
    .maybeSingle()

  if (!profile) redirect("/onboarding")
  if (profile.status === "pending") redirect("/pending")
  if (profile.status === "rejected") redirect("/rejected")
  redirect("/")
}

/** 로그아웃 */
export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect("/")
}

/** 온보딩: 닉네임 + 약관/개인정보 동의 (필수) + 마케팅 수신(선택) */
/** field·nickname: 닉네임 칸 바로 아래에 보여줄 오류와, 그 오류가 난 닉네임 */
export type OnboardingState = { error: string | null; field?: "nickname"; nickname?: string }

export async function updateNickname(
  _prev: OnboardingState,
  formData: FormData
): Promise<OnboardingState> {
  const nickname = (formData.get("nickname") as string | null)?.trim() ?? ""
  const phone = (formData.get("phone") as string | null)?.trim() ?? ""
  const ageOk = formData.get("age_agree") === "on"
  const termsOk = formData.get("terms_agree") === "on"
  const privacyOk = formData.get("privacy_agree") === "on"
  const marketingOk = formData.get("marketing_agree") === "on"

  const nicknameCheck = validateNickname(nickname)
  if (!nicknameCheck.valid) return { error: nicknameCheck.error!, field: "nickname", nickname }
  const phoneCheck = validateKoreanMobilePhone(phone)
  if (!phoneCheck.valid) return { error: phoneCheck.error! }
  const phoneFormatted = formatKoreanPhone(phone)
  if (!ageOk) return { error: "만 14세 이상 동의가 필요합니다." }
  if (!termsOk) return { error: "이용약관 동의가 필요합니다." }
  if (!privacyOk) return { error: "개인정보 처리방침 동의가 필요합니다." }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "로그인이 필요합니다." }

  // 중복 확인 — service role 로 RLS 우회 (anon 키로는 타인 프로필 조회 불가)
  const { data: dup } = await createServiceClient()
    .from("profiles")
    .select("id")
    .eq("nickname", nickname)
    .neq("id", user.id)
    .maybeSingle()

  if (dup) return { error: DUPLICATE_NICKNAME, field: "nickname", nickname }

  const { data: existing } = await supabase.from("profiles").select("status,is_banned").eq("id", user.id).maybeSingle()
  if (!existing || existing.is_banned !== false || existing.status === "rejected") return { error: "가입 정보를 변경할 수 없습니다." }
  const now = new Date().toISOString()
  // 승인 상태는 브라우저 DB 권한으로 수정하지 않는다. 재검증한 본인 행만 변경한다.
  const { data: savedProfile, error } = await createServiceClient()
    .from("profiles")
    .update({
      nickname,
      phone: phoneFormatted,
      status: "approved",
      terms_agreed_at: now,
      // 동의한 약관 버전은 폼 값이 아니라 서버 기준값으로 기록한다.
      terms_version: TERMS_VERSION,
      privacy_agreed_at: now,
      privacy_version: PRIVACY_VERSION,
      marketing_agreed_at: marketingOk ? now : null,
      updated_at: now,
    })
    .eq("id", user.id)
    .eq("is_banned", false)
    .neq("status", "rejected")
    .select("id")
    .maybeSingle()

  // 동시에 같은 닉네임으로 가입한 경우 (닉네임 유니크 제약)
  if (error?.code === "23505") return { error: DUPLICATE_NICKNAME, field: "nickname", nickname }
  if (error || !savedProfile) return { error: "저장에 실패했습니다." }

  // 가입 전에 보던 화면이 있으면 그리로 돌아간다 (카카오 로그인 때 보관한 값).
  const cookieStore = await cookies()
  const returnPath = loginReturnPath(cookieStore.get(LOGIN_RETURN_COOKIE)?.value)
  cookieStore.delete(LOGIN_RETURN_COOKIE)
  redirect(returnPath)
}

/** 프로필 업데이트 — 닉네임 + 아바타 + 핸드폰번호 */
export async function updateProfile(
  _prev: { error: string | null; success?: boolean; avatarUrl?: string | null },
  formData: FormData
): Promise<{ error: string | null; success?: boolean; avatarUrl?: string | null }> {
  const nickname = (formData.get("nickname") as string | null)?.trim() ?? ""
  const phoneRaw = (formData.get("phone") as string | null)?.trim() ?? ""
  const avatarFile = formData.get("avatar") as File | null

  const nicknameCheck = validateNickname(nickname)
  if (!nicknameCheck.valid) return { error: nicknameCheck.error! }

  // 핸드폰번호: 필수
  if (!phoneRaw) return { error: "핸드폰번호를 입력해 주세요." }
  const phoneCheck = validateKoreanMobilePhone(phoneRaw)
  if (!phoneCheck.valid) return { error: phoneCheck.error! }
  const phone = formatKoreanPhone(phoneRaw)

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "로그인이 필요합니다." }

  // 닉네임 중복 확인 — service role 로 RLS 우회
  const { data: dup } = await createServiceClient()
    .from("profiles")
    .select("id")
    .eq("nickname", nickname)
    .neq("id", user.id)
    .maybeSingle()
  if (dup) return { error: "이미 사용 중인 닉네임입니다." }

  // 아바타 업로드
  let avatarUrl: string | undefined
  if (avatarFile && avatarFile.size > 0) {
    if (avatarFile.size > 5 * 1024 * 1024) {
      return { error: "이미지는 5MB 이하만 가능합니다." }
    }
    // 타임스탬프로 매번 다른 URL 생성 → 캐시 무효화
    const filename = `avatars/${user.id}/avatar-${Date.now()}.jpg`
    const contentType = avatarFile.type || "image/jpeg"
    try {
      const blob = await put(filename, avatarFile, {
        access: "public",
        contentType,
      })
      avatarUrl = blob.url
    } catch (e) {
      console.error("[updateProfile] avatar upload failed:", e)
      return { error: "이미지 업로드에 실패했습니다. 다시 시도해 주세요." }
    }
  }

  const updates: Record<string, unknown> = {
    nickname,
    phone,
    updated_at: new Date().toISOString(),
  }
  if (avatarUrl) updates.avatar_url = avatarUrl

  const { error } = await supabase.from("profiles").update(updates).eq("id", user.id)
  if (error) return { error: "저장에 실패했습니다." }

  revalidatePath("/profile")
  revalidatePath("/my")
  revalidatePath("/", "layout")
  return { error: null, success: true, avatarUrl: avatarUrl ?? null }
}

/** 마케팅 수신 동의 토글 — 동의 시 현재 시각, 미동의 시 null */
export async function updateMarketingConsent(agree: boolean): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "로그인이 필요합니다." }

  const { error } = await supabase
    .from("profiles")
    .update({
      marketing_agreed_at: agree ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id)

  if (error) {
    console.error("[updateMarketingConsent]", error)
    return { error: "저장에 실패했습니다." }
  }

  revalidatePath("/", "layout")
  return {}
}

export async function updateHomeFavorites(
  items: string[]
): Promise<{ error?: string; items?: HomeFavoriteKey[] }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: "로그인이 필요합니다." }

  const uniqueItems = [...new Set(items)]
  if (
    uniqueItems.length === 0 ||
    uniqueItems.length > HOME_FAVORITE_OPTIONS.length ||
    !uniqueItems.every(isHomeFavoriteKey)
  ) {
    return { error: "즐겨찾기는 한 개 이상 선택해주세요." }
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      favorite_menu_items: uniqueItems,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id)

  if (error) return { error: "즐겨찾기 저장에 실패했습니다." }

  revalidatePath("/")
  return { items: uniqueItems }
}

/** 약관 재동의 — 기존 회원이 약관 미동의 또는 버전 불일치 시 동의 시각/버전 갱신 */
export async function acceptAgreements(
  _prev: { error: string | null },
  formData: FormData
): Promise<{ error: string | null }> {
  const termsOk = formData.get("terms_agree") === "on"
  const privacyOk = formData.get("privacy_agree") === "on"
  const marketingOk = formData.get("marketing_agree") === "on"
  const termsVersion = (formData.get("terms_version") as string | null) ?? null
  const privacyVersion = (formData.get("privacy_version") as string | null) ?? null

  if (!termsOk) return { error: "이용약관 동의가 필요합니다." }
  if (!privacyOk) return { error: "개인정보 처리방침 동의가 필요합니다." }
  if (termsVersion !== TERMS_VERSION || privacyVersion !== PRIVACY_VERSION) {
    return { error: "약관 정보가 변경되었습니다. 페이지를 새로고침한 후 다시 동의해 주세요." }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "로그인이 필요합니다." }

  const now = new Date().toISOString()
  const { data: saved, error } = await supabase
    .from("profiles")
    .update({
      terms_agreed_at: now,
      terms_version: TERMS_VERSION,
      privacy_agreed_at: now,
      privacy_version: PRIVACY_VERSION,
      // 마케팅: 체크면 시각 기록, 미체크면 null 로 명시 (이전 동의 철회 효과)
      marketing_agreed_at: marketingOk ? now : null,
      updated_at: now,
    })
    .eq("id", user.id)
    .select("id, terms_agreed_at, terms_version, privacy_agreed_at, privacy_version")
    .maybeSingle()

  if (error || !saved || saved.id !== user.id || !saved.terms_agreed_at || !saved.privacy_agreed_at || saved.terms_version !== TERMS_VERSION || saved.privacy_version !== PRIVACY_VERSION) {
    return { error: "약관 동의가 저장되지 않았습니다. 다시 시도해 주세요. 반복되면 관리자에게 문의해 주세요." }
  }

  revalidatePath("/", "layout")
  redirect("/")
}

/** 어드민: 회원 승인 (상태 + 권한 동시 설정) */
export async function approveMember(
  id: string,
  role: MemberRole
): Promise<{ error?: string }> {
  const auth = await requireTopAdmin()
  if (!auth.ok) return { error: auth.error }
  if (!isAssignableMemberRole(role)) return { error: "올바르지 않은 회원 권한입니다." }

  // admin 이었던 회원을 다른 권한으로 재승인하면 admin 강등 → 마지막 admin 보호
  if (role !== "admin") {
    const guardError = await ensureNotLastAdmin(id)
    if (guardError) return { error: guardError }
  }

  const { createAdminClient } = await import("@/shared/lib/supabase/admin")
  const admin = createAdminClient()
  const { error } = await admin
    .from("profiles")
    .update({ status: "approved", role })
    .eq("id", id)

  if (error) return { error: error.message }
  revalidatePath("/admin/members")
  return {}
}

/** 어드민: 회원 거절 */
export async function rejectMember(
  id: string
): Promise<{ error?: string }> {
  const auth = await requireTopAdmin()
  if (!auth.ok) return { error: auth.error }
  // admin 거절은 사실상 어드민 권한 박탈 → 마지막 admin 보호
  const guardError = await ensureNotLastAdmin(id)
  if (guardError) return { error: guardError }

  const { createAdminClient } = await import("@/shared/lib/supabase/admin")
  const admin = createAdminClient()
  const { error } = await admin
    .from("profiles")
    .update({ status: "rejected" })
    .eq("id", id)

  if (error) return { error: error.message }
  revalidatePath("/admin/members")
  return {}
}

/** 어드민: 회원 상태 변경 (레거시 — 하위 호환) */
export async function updateMemberStatus(
  id: string,
  status: "approved" | "rejected"
): Promise<{ error?: string }> {
  const auth = await requireTopAdmin()
  if (!auth.ok) return { error: auth.error }
  if (!["approved", "rejected"].includes(status)) return { error: "올바르지 않은 상태입니다." }
  if (status === "rejected") {
    const guardError = await ensureNotLastAdmin(id)
    if (guardError) return { error: guardError }
  }

  const { createAdminClient } = await import("@/shared/lib/supabase/admin")
  const admin = createAdminClient()
  const { error } = await admin
    .from("profiles")
    .update({ status })
    .eq("id", id)

  if (error) return { error: error.message }
  revalidatePath("/admin/members")
  return {}
}

/** 어드민: 회원 밴/밴 해제 */
export async function toggleMemberBan(
  id: string,
  is_banned: boolean
): Promise<{ error?: string }> {
  const auth = await requireTopAdmin()
  if (!auth.ok) return { error: auth.error }
  if (typeof is_banned !== "boolean") return { error: "올바르지 않은 요청입니다." }
  if (is_banned) {
    const guardError = await ensureNotLastAdmin(id)
    if (guardError) return { error: guardError }
  }
  const { createAdminClient } = await import("@/shared/lib/supabase/admin")
  const admin = createAdminClient()
  const { error } = await admin
    .from("profiles")
    .update({ is_banned })
    .eq("id", id)

  if (error) return { error: error.message }
  revalidatePath("/admin/members")
  return {}
}

/**
 * profiles.role 기준으로 시스템에 admin 이 1명만 남았는지 검증.
 * 마지막 admin 의 강등/거절을 막아 어드민 페이지 잠금을 방지.
 */
async function ensureNotLastAdmin(targetId: string): Promise<string | null> {
  const { createAdminClient } = await import("@/shared/lib/supabase/admin")
  const admin = createAdminClient()

  // 대상이 admin 인지 먼저 확인
  const { data: target } = await admin
    .from("profiles")
    .select("role, status")
    .eq("id", targetId)
    .maybeSingle()
  if (!target || target.role !== "admin") return null

  // approved 상태인 다른 admin 수
  const { count } = await admin
    .from("profiles")
    .select("*", { count: "exact", head: true })
    .eq("role", "admin")
    .eq("status", "approved")
    .eq("is_banned", false)
    .neq("id", targetId)

  if ((count ?? 0) === 0) {
    return "관리자는 최소 1명 이상 유지되어야 합니다. 다른 회원을 관리자로 임명한 뒤 다시 시도해주세요."
  }
  return null
}

/** 어드민: 회원 권한 변경 */
export async function updateMemberRole(
  id: string,
  role: MemberRole
): Promise<{ error?: string }> {
  const auth = await requireTopAdmin()
  if (!auth.ok) return { error: auth.error }
  if (!isAssignableMemberRole(role)) return { error: "올바르지 않은 회원 권한입니다." }

  // admin → 다른 권한 강등 시 마지막 admin 보호
  if (role !== "admin") {
    const guardError = await ensureNotLastAdmin(id)
    if (guardError) return { error: guardError }
  }

  const { createAdminClient } = await import("@/shared/lib/supabase/admin")
  const admin = createAdminClient()
  const { error } = await admin
    .from("profiles")
    .update({ role })
    .eq("id", id)

  if (error) return { error: error.message }
  revalidatePath("/admin/members")
  return {}
}

/**
 * 회원 본인이 직접 계정을 삭제(회원 탈퇴).
 * - auth.users 삭제 시 profiles 등 FK CASCADE 로 함께 정리.
 * - 마지막 admin 계정은 탈퇴 차단.
 */
export async function deleteAccount(): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "로그인이 필요합니다." }

  const userId = user.id

  // 마지막 admin 보호
  const { data: me } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle()

  if (me?.role === "admin") {
    const { createAdminClient } = await import("@/shared/lib/supabase/admin")
    const admin = createAdminClient()
    const { count } = await admin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin")
    if ((count ?? 0) <= 1) {
      return {
        error:
          "유일한 관리자 계정은 탈퇴할 수 없습니다. 다른 관리자에게 권한을 위임한 뒤 다시 시도해주세요.",
      }
    }
  }

  await supabase.auth.signOut()

  const { createAdminClient } = await import("@/shared/lib/supabase/admin")
  const admin = createAdminClient()
  const { error } = await admin.auth.admin.deleteUser(userId)
  if (error) {
    console.error("[deleteAccount]", error)
    return { error: `탈퇴 처리에 실패했습니다: ${error.message}` }
  }

  redirect("/")
}
