import type { User } from "@supabase/supabase-js"

/** 카카오 로그인은 카카오 아이디로 만든 이메일 계정이라 이 주소로 끝난다. */
export const KAKAO_EMAIL_DOMAIN = "@kakao.wangwangland.internal"

/** 가입 방법: 카카오 회원은 provider가 "email"로 남으므로 따로 판별한다. */
export function signupProviderOf(user: Pick<User, "email" | "user_metadata" | "app_metadata">): string {
  if (user.user_metadata?.kakao_id || user.email?.endsWith(KAKAO_EMAIL_DOMAIN)) return "kakao"
  return (user.app_metadata?.provider as string | undefined) ?? "email"
}
