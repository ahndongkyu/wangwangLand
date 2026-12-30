import type { Metadata } from "next"
import { Download } from "lucide-react"

import { getDog } from "@/features/dogs"
import { getCat } from "@/features/cats"
import { AdoptionForm } from "@/features/applications"
import { getCurrentProfile } from "@/features/members"
import { TERMS_VERSION } from "@/features/legal"
import { SITE } from "@/shared/constants/site"
import { requireMemberPage } from "@/features/members/lib/member-gate"

export const metadata: Metadata = {
  title: "입양 신청",
  description: `${SITE.name}의 아이를 가족으로 맞이하려는 분들을 위한 안내와 신청 페이지입니다.`,
}

export default async function AdoptPage({
  searchParams,
}: {
  searchParams: Promise<{ dogId?: string; catId?: string }>
}) {
  const { dogId, catId } = await searchParams
  const profile = await getCurrentProfile()
  requireMemberPage(profile, `/adopt${dogId ? `?dogId=${dogId}` : catId ? `?catId=${catId}` : ""}`)
  const selected = dogId && !catId ? await getDog(dogId) : catId && !dogId ? await getCat(catId) : null
  const available = selected && ["보호중", "임시보호중"].includes(selected.status)
  const initialAnimal = available ? {
    id: selected.id, name: selected.name, kind: dogId ? "dog" as const : "cat" as const,
    image: selected.images[selected.thumbnail_index] ?? selected.images[0] ?? null,
  } : null

  const termsAlreadyAgreed =
    !!profile?.terms_agreed_at && profile.terms_version === TERMS_VERSION

  return (
    <div className="mx-auto w-full max-w-3xl px-gutter py-section md:px-6 md:py-12">
      <header className="mb-section md:mb-7">
        <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
          입양 신청
        </h1>
        <p className="mt-3 text-base leading-6 text-muted-foreground md:text-sm">
          아이와 함께할 생활을 들려주세요. 확인 후 상담을 도와드립니다.
        </p>
      </header>

      <section className="mb-4 md:mb-7" aria-label="입양 절차">
        <p className="text-sm leading-relaxed text-muted-foreground">
          신청서를 작성하면 상담과 보호소 방문을 거쳐 입양을 결정해요. 입양 후에도 아이의 소식을 나눠 주세요.
        </p>
      </section>

      <section className="mb-section" aria-labelledby="adoption-documents">
        <h2 id="adoption-documents" className="text-section-title font-semibold">입양·임시보호 서류 안내</h2>
        <p className="mt-1 mb-3 text-sm leading-relaxed text-muted-foreground">
          신청 전 유의사항을 읽어 주세요. 방문 상담에 필요한 서류도 내려받을 수 있어요.
        </p>

        <div className="grid grid-cols-2 gap-2">
          <DocCard
            file="/documents/adoption-notice.pdf"
            title="입양 유의사항"
            desc="PDF · 1장"
          />
          <DocCard
            file="/documents/foster-notice.pdf"
            title="임시보호 유의사항"
            desc="PDF · 1장"
          />
          <DocCard
            file="/documents/adoption-application.pdf"
            title="입양 신청서"
            desc="PDF · 2장"
          />
          <DocCard
            file="/documents/foster-application.pdf"
            title="임시보호 신청서"
            desc="PDF · 2장"
          />
        </div>
      </section>

      <AdoptionForm
        initialAnimal={initialAnimal}
        unavailableAnimal={Boolean((dogId || catId) && !initialAnimal)}
        profilePhone={profile.phone ?? ""}
        termsAlreadyAgreed={termsAlreadyAgreed}
      />
    </div>
  )
}

function DocCard({
  file,
  title,
  desc,
}: {
  file: string
  title: string
  desc: string
}) {
  return (
    <a
      href={file}
      download
      className="group flex min-h-control items-center justify-between gap-1 rounded-panel border border-border bg-card px-3 py-2.5 transition-colors hover:border-primary/40 hover:bg-secondary/30"
    >
      <span className="min-w-0">
        <span className="block text-sm font-semibold leading-5 text-foreground">{title}</span>
        <span className="mt-1 block text-xs text-muted-foreground">{desc}</span>
      </span>
      <Download className="size-4 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden />
    </a>
  )
}
