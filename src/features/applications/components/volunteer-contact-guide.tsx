"use client"
import { useOperatingContact } from "@/features/settings/components/operating-provider"


export function VolunteerContactGuide() {
  const contact = useOperatingContact()
  return (
    <section className="border-t border-border pt-4 text-left text-sm leading-relaxed md:rounded-panel md:border md:bg-card md:p-5">
      <h3 className="mb-3 font-semibold">변경·문의 안내</h3>
      <p className="font-medium">일정 변경 및 취소</p>
      <p className="mt-1 text-muted-foreground">홈페이지 마이페이지 → 신청 내역에서 요청해 주세요.</p>
      <p className="mt-4 font-medium">봉사 활동·방문 일정 문의</p>
      <p className="mt-1 text-muted-foreground">봉사 활동과 방문 일정에 관한 문의는 카카오톡 채널로 부탁드립니다.</p>
      <a href={contact?.kakaoChannel || "/contact"} target="_blank" rel="noopener noreferrer"
        className="mt-3 inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-4 py-2 font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        카카오톡 채널 문의
      </a>
    </section>
  )
}
