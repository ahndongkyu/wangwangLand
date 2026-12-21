export const LOGIN_RETURN_COOKIE = "login_return_to"
/** 카카오 로그인 요청 확인값 (로그인 버튼에서 만들고 콜백에서 대조) */
export const KAKAO_STATE_COOKIE = "kakao_oauth_state"

// 로그인·가입 흐름 자체와 관리자 화면으로는 돌려보내지 않는다.
const BLOCKED_PREFIXES = ["/login", "/auth", "/onboarding", "/pending", "/rejected", "/agreement", "/api", "/admin", "/maintenance"]
const BASE = "https://wangwangland.invalid"

/** 로그인 뒤 돌아갈 곳: 우리 사이트 안의 일반 화면만 허용하고, 나머지는 홈으로. */
export function loginReturnPath(value: unknown): string {
  if (typeof value !== "string" || value.length > 300) return "/"
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/"
  let url: URL
  try {
    url = new URL(value, BASE)
  } catch {
    return "/"
  }
  if (url.origin !== BASE) return "/"
  if (BLOCKED_PREFIXES.some((p) => url.pathname === p || url.pathname.startsWith(`${p}/`))) return "/"
  return `${url.pathname}${url.search}`
}

/** 로그인 화면 주소. 돌아갈 곳이 홈이면 next를 붙이지 않는다. */
export function loginHref(path: string): string {
  const next = loginReturnPath(path)
  return next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`
}
