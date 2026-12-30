import Link from "next/link"
import { HeartHandshake } from "lucide-react"
import type { ReactNode } from "react"

import { LikeButton } from "@/shared/components/like-button"
import { PhotoGallery } from "@/shared/components/photo-gallery"
import { ShareButton } from "@/shared/components/share-button"
import { ViewTracker } from "@/shared/components/view-tracker"
import { buttonVariants } from "@/shared/components/ui/button"
import { formatAge } from "@/shared/lib/age"
import { cn } from "@/shared/lib/utils"
import type { Cat, Dog, DogStatus } from "@/shared/types/database"

const statusMessages: Record<DogStatus, string> = {
  보호중: "새 가족과의 만남을 기다리고 있어요.",
  임시보호중: "임시 보호 가정에서 새 가족을 기다리고 있어요.",
  입양완료: "새 가족을 만나 함께 지내고 있어요.",
  무지개다리: "함께했던 시간을 기억합니다.",
}

export function animalStatusText(status: DogStatus) {
  return statusMessages[status]
}

interface Props {
  kind: "dog" | "cat"
  animal: Dog | Cat
  likedByUser?: boolean
  children: ReactNode[]
}

export function AnimalDetail({ kind, animal, likedByUser, children }: Props) {
  const { id, name, status } = animal
  const isAdoptable = status === "보호중" || status === "임시보호중"
  const listPath = kind === "dog" ? "/dogs" : "/cats"
  const facts = [
    ["성별", animal.gender !== "미상" ? animal.gender : null],
    ["나이", formatAge(animal)],
    ["크기", "size" in animal && animal.size ? `${animal.size}형` : null],
    ["몸무게", animal.weight_kg != null ? `${animal.weight_kg}kg` : null],
    ["중성화", animal.neutered == null ? null : animal.neutered ? "완료" : "미완료"],
  ].filter(([, value]) => value)
  const stories = [
    [`${name} 이야기`, animal.description],
    ["성격과 생활", animal.personality],
    ["건강 상태", animal.health_info],
  ].filter(([, content]) => content)

  return (
    <div className="mx-auto w-full max-w-6xl px-gutter py-section md:px-6 md:py-10">
      <ViewTracker kind={kind} id={id} />
      <nav className="mb-4 hidden md:block" aria-label="현재 위치">
        <Link href={listPath} className="inline-flex min-h-touch items-center text-sm text-muted-foreground hover:text-primary">
          ← {kind === "dog" ? "강아지" : "고양이"} 목록
        </Link>
      </nav>

      <div className="grid items-start gap-4 lg:grid-cols-[1.15fr_1fr] lg:gap-8">
        <PhotoGallery
          images={animal.images}
          thumbnailIndex={animal.thumbnail_index}
          alt={name}
          fallback={<span className="text-sm text-muted-foreground">사진을 준비하고 있어요</span>}
        />
        <section className="min-w-0 space-y-4 rounded-panel border border-border bg-card p-gutter md:p-6" aria-label="아이 소개">
          <div className="flex items-center justify-between gap-3">
            <span className="rounded-full bg-secondary px-3 py-1 text-sm font-medium">{status}</span>
            <span className="text-sm tabular-nums text-muted-foreground">조회 {(animal.view_count ?? 0).toLocaleString()}</span>
          </div>
          <div className="[overflow-wrap:anywhere]">
            <h1 className="text-page-title font-bold tracking-tight md:text-3xl">{name}</h1>
            {animal.breed && <p className="mt-1 text-sm text-muted-foreground">{animal.breed}</p>}
            <p className="mt-2 text-base leading-relaxed">{animalStatusText(status)}</p>
          </div>
          {facts.length > 0 && (
            <dl className="grid grid-cols-2 gap-4 border-y border-border py-4 sm:grid-cols-3">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="mt-1 font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="flex flex-wrap gap-2">
            <LikeButton kind={kind} id={id} initialCount={animal.like_count ?? 0} initialLiked={likedByUser} className="min-h-touch flex-1" />
            <ShareButton
              title={`${name} · 왕왕랜드`}
              text={`왕왕랜드의 ${name}을 소개합니다. ${animalStatusText(status)}`}
              path={`${listPath}/${id}`}
              label="공유하기"
              className="min-h-touch flex-1 text-sm"
            />
          </div>
          {isAdoptable && (
            <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 px-gutter pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] backdrop-blur md:static md:border-0 md:bg-transparent md:p-0">
              <Link
                href={`/adopt?${kind}Id=${id}`}
                className={cn(buttonVariants({ size: "lg" }), "min-h-control w-full rounded-panel text-base font-semibold")}
              >
                <HeartHandshake className="size-5" aria-hidden />
                입양 문의하기
              </Link>
            </div>
          )}
        </section>
      </div>

      {stories.length > 0 && (
        <section className="mt-section grid gap-4 md:grid-cols-2" aria-label="아이에 대해 알아보기">
          {stories.map(([title, content]) => (
            <div key={title} className="rounded-panel border border-border bg-card p-gutter [overflow-wrap:anywhere] only:col-span-full md:p-6">
              <h2 className="mb-2 text-section-title font-bold">{title}</h2>
              <p className="whitespace-pre-wrap leading-relaxed">{content}</p>
            </div>
          ))}
        </section>
      )}
      {isAdoptable && (
        <section className="mt-section rounded-panel border border-border bg-secondary/40 p-gutter md:p-6">
          <h2 className="mb-4 text-section-title font-bold">입양 절차</h2>
          <ol className="grid gap-4 sm:grid-cols-3">
            <Step n={1} title="입양 문의" desc="기본 정보와 함께 생활할 환경을 알려주세요." />
            <Step n={2} title="운영진 상담" desc="전화·방문 상담으로 서로를 알아가요." />
            <Step n={3} title="입양 확정" desc="가정 점검 후 새로운 시작을 준비해요." />
          </ol>
        </section>
      )}
      {children.length > 0 && (
        <section className="mt-section">
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 className="text-section-title font-bold">함께 만나보세요</h2>
            <Link href={listPath} className="inline-flex min-h-touch items-center text-sm text-primary hover:underline">전체 보기 →</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{children}</div>
        </section>
      )}
    </div>
  )
}

function Step({ n, title, desc }: { n: number; title: string; desc: string }) {
  return (
    <li className="flex items-start gap-3">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{n}</span>
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{desc}</p>
      </div>
    </li>
  )
}
