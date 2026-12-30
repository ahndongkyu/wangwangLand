import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { requireMemberPage } from "@/features/members/lib/member-gate"

import {
  getMyEditableVolunteerApplication,
  VolunteerEditForm,
} from "@/features/applications"
import { getCurrentProfile } from "@/features/members"

export const dynamic = "force-dynamic"

export const metadata: Metadata = { title: "봉사 일정 변경" }

export default async function VolunteerApplicationEditPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const profile = await getCurrentProfile()
  const { id } = await params
  requireMemberPage(profile, `/my/applications/volunteer/${id}/edit`)
  const application = await getMyEditableVolunteerApplication(id, profile.id)
  if (!application) notFound()

  const isReschedule = application.status === "승인" || application.status === "일정변경요청"
  const title = isReschedule ? "봉사 일정변경 요청" : "봉사 일정 변경"
  const description = isReschedule
    ? "희망 날짜를 선택하면 운영진이 확인 후 일정을 확정해드려요."
    : "취소·반려된 신청은 변경할 수 없어요."

  return (
    <div className="mx-auto w-full max-w-2xl px-gutter py-section md:px-6 md:py-12">
      <nav className="mb-4 hidden text-sm text-muted-foreground md:block">
        <Link href="/my/applications" className="inline-flex min-h-touch items-center hover:text-foreground">
          ← 내 신청 내역
        </Link>
      </nav>
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-foreground md:text-3xl">{title}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
      </header>
      <VolunteerEditForm
        application={application}
        isReschedule={isReschedule}
      />
    </div>
  )
}
