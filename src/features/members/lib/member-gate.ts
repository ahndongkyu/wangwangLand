import { redirect } from "next/navigation"
import type { Profile } from "../api/queries"
import { loginHref } from "./login-return"

/**
 * 회원 전용 화면 입구: 비로그인은 로그인(마치면 이 화면으로 복귀),
 * 가입을 마치지 않은 회원은 가입 마무리, 거절된 회원은 안내 화면으로.
 */
export function requireMemberPage(profile: Profile | null, path: string): asserts profile is Profile {
  if (!profile) redirect(loginHref(path))
  if (profile.status === "pending") redirect("/pending")
  if (profile.status === "rejected") redirect("/rejected")
}
