import Link from "next/link"
import { getOperatingInfo } from "@/features/settings/api/operating-queries"
import { DeliveryCard } from "@/features/settings/components/delivery-card"
import type { Metadata } from "next"
import { Heart, Home, Stethoscope, UtensilsCrossed, type LucideIcon } from "lucide-react"

import { listRecentApprovedDonations, DonationTicker, CmsDonationActions } from "@/features/donations"
import { createCmsQrSvg } from "@/features/donations/lib/cms-qr"
import { BrandIcon } from "@/shared/components/brand-icon"
import { CopyButton } from "@/shared/components/copy-button"
import { buttonVariants } from "@/shared/components/ui/button"
import { SITE } from "@/shared/constants/site"
import { cn } from "@/shared/lib/utils"

export const metadata: Metadata = {
  title: "후원 안내",
  description: `${SITE.name}은 여러분의 후원으로 운영됩니다. 정기후원 신청, 계좌 이체와 후원품으로 참여하실 수 있습니다.`,
}

export const revalidate = 60

export default async function DonatePage() {
  const operating = await getOperatingInfo()
  const d = operating.account.data
  const recentThanks = await listRecentApprovedDonations(8)
  const cmsUrl = d?.cmsUrl || null
  const cmsQr = await createCmsQrSvg(cmsUrl)

  return (
    <div className="mx-auto w-full max-w-4xl px-gutter py-section sm:px-6 md:py-12">
      <header className="mb-section md:mb-10">
        <h1 className="text-2xl font-bold text-foreground md:text-3xl">
          후원 안내
        </h1>
        <p className="mt-3 text-muted-foreground">
          {SITE.name}는 여러분의 후원으로 아이들을 돌보고 있어요.
          <br />
          보내주신 후원은 사료와 치료비, 보호소 운영에 쓰입니다.
        </p>
      </header>

      {d ? <section className="mb-6 rounded-panel border border-primary/25 bg-card p-gutter md:p-7">
        <div className="mb-5 flex items-baseline justify-between gap-2">
          <h2 className="text-xl font-semibold text-foreground">계좌 후원</h2>
          <span className="text-xs text-muted-foreground">{cmsUrl ? "일시 후원" : "일시·정기 후원 공용"}</span>
        </div>

        <div className="space-y-2 text-sm md:text-base">
          <Row label="은행" value={d.bankName} />
          <Row
            label="계좌번호"
            value={
              <span className="flex flex-wrap items-center gap-2">
                <span className="select-all font-mono tracking-wide">
                  {d.accountNumber}
                </span>
                <CopyButton
                  value={d.accountNumber}
                  label="계좌번호"
                />
              </span>
            }
          />
          <Row label="예금주" value={d.accountHolder} />
        </div>

        <div className="mt-5 rounded-lg bg-background/70 p-4 text-sm text-foreground/90">
          <p className="flex items-center gap-1.5 font-semibold text-foreground">
            <BrandIcon name="heart" size={20} decorative />
            정기 후원 안내
          </p>
          {cmsUrl ? <>
            <p className="mt-1.5 leading-relaxed text-muted-foreground">
              월 <span className="font-semibold text-foreground">
                {SITE.donation.regularMinimum.toLocaleString()}원
              </span>부터 매달 자동으로 후원돼요. 작은 금액도 아이들에게
              큰 힘이 돼요.
            </p>
            <CmsDonationActions url={cmsUrl} qrSvg={cmsQr} className="mt-4" />
          </> : <p className="mt-1.5 leading-relaxed text-muted-foreground">
            월 <span className="font-semibold text-foreground">
              {SITE.donation.regularMinimum.toLocaleString()}원
            </span>부터 자유롭게 책정하실 수 있습니다. 위 {d.bankName} 계좌로
            자동이체를 등록해 주세요.
          </p>}
        </div>
      </section> : <p className="mb-6 text-sm">계좌 정보를 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.</p>}

      <div id="delivery" className="mb-6 scroll-mt-topbar"><DeliveryCard data={operating.delivery.data} /></div>

      {/* 후원 등록 안내 */}
      <section className="mb-6 rounded-panel border border-primary/40 bg-card p-gutter text-center md:p-6">
        <p className="text-sm font-semibold text-foreground">
          입금·물품 발송 후 후원 내역을 등록해주세요.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          입금/물품 발송 후 아래 폼에 등록해주시면
          <br />
          기록으로 보관하고, 추후 영수증 발급이 가능해지면 가장 먼저 안내드립니다.
        </p>
        {cmsUrl && <p className="mt-2 text-xs text-muted-foreground">정기후원을 신청하신 분은 매달 따로 등록하지 않으셔도 됩니다.</p>}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Link href="/donate/register" className={cn(buttonVariants())}>
            후원 등록하기
          </Link>
          <Link
            href="/my/donations"
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            내 후원 내역
          </Link>
        </div>
      </section>

      <section className="mb-section md:mb-10">
        <h2 className="mb-4 text-xl font-semibold text-foreground">
          후원금은 이렇게 쓰여요
        </h2>
        <ul className="grid gap-3 md:grid-cols-2">
          <UsageItem Icon={UtensilsCrossed} title="사료 · 간식" desc="아이들의 한 끼" />
          <UsageItem Icon={Stethoscope} title="의료비" desc="예방 접종, 치료, 수술" />
          <UsageItem Icon={Home} title="보호 환경" desc="시설 유지 및 개선" />
          <UsageItem Icon={Heart} title="구조 활동" desc="버려진 아이들을 찾아가는 비용" />
        </ul>
      </section>

      <section className="mb-8 rounded-xl border border-border bg-card p-5"><h2 className="text-lg font-semibold">후원금 사용 내역</h2><p className="mt-2 text-sm text-muted-foreground">공개된 지출 내역에서 보호소 운영에 사용된 내용을 확인할 수 있습니다.</p><Link href="/expenses" className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">지출 내역 보기</Link></section>

      <p className="text-center text-xs text-muted-foreground">
        * 카드·간편 결제는 추후 지원 예정입니다.
      </p>

      {/* 최근 후원 현황 티커 */}
      {recentThanks.length > 0 && (
        <section className="mt-12">
          <p className="mb-2 text-xs font-semibold text-muted-foreground">
            최근 후원해주신 분들
          </p>
          <DonationTicker items={recentThanks} />
        </section>
      )}
    </div>
  )
}

function UsageItem({
  Icon,
  title,
  desc,
}: {
  Icon: LucideIcon
  title: string
  desc: string
}) {
  return (
    <li className="flex items-start gap-3 rounded-lg border border-border bg-card p-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="size-5" aria-hidden />
      </span>
      <div>
        <p className="font-semibold text-foreground">{title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{desc}</p>
      </div>
    </li>
  )
}

function Row({
  label,
  value,
}: {
  label: string
  value: React.ReactNode
}) {
  return (
    <div className="flex items-center gap-4">
      <span className="w-20 shrink-0 text-muted-foreground">{label}</span>
      <span className="font-medium text-foreground">{value}</span>
    </div>
  )
}
