import Link from "next/link"
import { getOperatingInfo } from "../api/operating-queries"
import { DeliveryCard } from "./delivery-card"
import { CopyButton } from "@/shared/components/copy-button"
import { CmsDonationActions } from "@/features/donations/components/cms-donation-actions"
import { createCmsQrSvg } from "@/features/donations/lib/cms-qr"
import { SITE } from "@/shared/constants/site"

export async function HomeSupport() {
  const settings = await getOperatingInfo()
  const account = settings.account.data
  const cmsUrl = account?.cmsUrl || null
  const cmsQr = await createCmsQrSvg(cmsUrl)

  return <section className="order-1 mt-section grid gap-3 md:mt-5 md:gap-4 md:rounded-panel md:border md:border-border md:bg-card md:p-6 lg:grid-cols-2" aria-label="후원 안내">
    <h2 className="hidden text-lg font-semibold md:block lg:col-span-2">아이들의 일상을 함께 지켜주세요</h2>
    {cmsUrl && (
      <section className="order-2 flex min-w-0 flex-col gap-4 md:order-none md:rounded-xl md:border md:border-primary/30 md:bg-accent md:p-6 lg:col-span-2 lg:flex-row lg:items-center lg:justify-between" aria-label="정기후원">
        <div className="hidden min-w-0 md:block">
          <p className="text-xs font-semibold text-primary">정기후원</p>
          <h3 className="mt-1 text-xl font-bold">매달 {SITE.donation.regularMinimum.toLocaleString()}원부터 함께해 주세요</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">매달 자동으로 후원돼요. 작은 금액도 아이들에게 큰 힘이 돼요.</p>
        </div>
        <CmsDonationActions url={cmsUrl} qrSvg={cmsQr} className="hidden shrink-0 md:flex" />
        <div className="flex items-center justify-evenly gap-2 text-sm font-semibold md:hidden">
          <a href={cmsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-touch items-center px-2">정기후원 신청하기</a>
          <Link href="/donate#delivery" className="inline-flex min-h-touch items-center px-2">물품 후원</Link>
        </div>
      </section>
    )}
    <section className="min-w-0 rounded-panel bg-emerald-50 px-gutter pb-gutter pt-2 text-emerald-950 [overflow-wrap:anywhere] dark:bg-emerald-950/40 dark:text-emerald-100 md:p-5" aria-label="후원 계좌">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <h3 className="text-base font-semibold">{cmsUrl ? "일시 후원" : "후원"} 계좌</h3>
        {account && <CopyButton value={account.accountNumber} label="계좌번호" textLabel="계좌번호 복사" className="min-h-touch border-0 bg-transparent px-0 text-inherit shadow-none" />}
      </div>
      {account ? <>
        <p className="text-lg font-semibold tabular-nums">{account.bankName} <span className="inline-block max-w-full">{account.accountNumber}</span></p>
        <p className="mt-1 text-sm">예금주 {account.accountHolder}</p>
      </> : <p className="mt-2 text-sm">계좌 정보를 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.</p>}
    </section>
    <div className={cmsUrl ? "hidden md:block" : undefined}>
      <DeliveryCard data={settings.delivery.data} />
    </div>
  </section>
}
