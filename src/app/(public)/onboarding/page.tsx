import { redirect } from "next/navigation"
import type { Metadata } from "next"

import { createClient } from "@/shared/lib/supabase/server"
import { OnboardingForm } from "@/features/members"
import { TERMS_VERSION, PRIVACY_VERSION } from "@/features/legal"
import { sanitizeNickname } from "@/shared/lib/validation"

export const metadata: Metadata = { title: "회원가입 완료" }

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ name?: string }>
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const { name } = await searchParams
  // 예전에 가입을 시작한 회원은 카카오 이름이 정리되지 않은 채 저장돼 있을 수 있다.
  const defaultNickname = sanitizeNickname(
    name ?? (user.user_metadata?.full_name as string | undefined) ?? ""
  )

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 py-12 md:py-20">
      <div className="w-full rounded-2xl border border-border bg-card p-6 shadow-sm md:p-8">
        <div className="mb-6 text-center md:mb-8">
          <h1 className="text-xl font-bold text-foreground md:text-2xl">
            가입 정보 입력
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            카카오 로그인이 완료됐어요.
            <br />
            아래 정보만 입력하면 바로 활동할 수 있어요.
          </p>
        </div>

        <OnboardingForm
          defaultNickname={defaultNickname}
          termsVersion={TERMS_VERSION}
          privacyVersion={PRIVACY_VERSION}
        />
      </div>
    </div>
  )
}
