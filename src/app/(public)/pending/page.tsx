import { redirect } from "next/navigation"
import Link from "next/link"
import type { Metadata } from "next"
import { getCurrentProfile } from "@/features/members"
import { buttonVariants } from "@/shared/components/ui/button"
import { cn } from "@/shared/lib/utils"
import { Clock } from "lucide-react"
import { INCOMPLETE_SIGNUP_DAYS } from "@/features/members/lib/incomplete-signup"

export const metadata: Metadata = { title: "가입 마무리" }

export default async function PendingPage() {
  const profile = await getCurrentProfile()
  if (!profile) redirect("/login")
  if (profile.status === "approved") redirect("/")
  if (profile.status === "rejected") redirect("/rejected")

  // 가입 미완료 정리(매일 새벽)는 카카오 로그인 4일 뒤 대상이 된다.
  const deadline = new Date(new Date(profile.created_at).getTime() + INCOMPLETE_SIGNUP_DAYS * 86_400_000)
    .toLocaleDateString("ko-KR", { month: "long", day: "numeric", timeZone: "Asia/Seoul" })

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 py-20 text-center">
      <div className="w-full rounded-2xl border border-border bg-card p-8 shadow-sm">
        <p className="text-4xl">🐾</p>
        <h1 className="mt-4 text-2xl font-bold text-foreground">
          거의 다 왔어요!
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          <span className="font-semibold text-foreground">{profile.nickname ?? "회원"}</span>님, 닉네임·연락처 입력과
          <br />
          약관 동의만 남았어요.
        </p>
        <div className="mt-6 rounded-xl bg-secondary px-4 py-3.5 text-left">
          <p className="flex items-center gap-1.5 text-sm font-bold text-primary">
            <Clock className="size-4 shrink-0" aria-hidden />
            {deadline}까지 마무리해 주세요
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            기한이 지나면 가입 전 정보가 자동으로 삭제돼요.
            <br />
            삭제돼도 카카오로 언제든 다시 시작할 수 있어요.
          </p>
        </div>
        <Link
          href="/onboarding"
          className={cn(buttonVariants(), "mt-4 w-full")}
        >
          가입 마무리하기
        </Link>
        <Link
          href="/"
          className="mt-2 inline-block text-xs text-muted-foreground hover:text-foreground"
        >
          홈으로 돌아가기
        </Link>
      </div>
    </div>
  )
}
