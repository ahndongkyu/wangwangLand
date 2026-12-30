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

  const accountBody = account
    ? <><p className="font-semibold">{account.bankName} {account.accountNumber}</p><p className="mt-2 text-sm text-muted-foreground">예금주: {account.accountHolder}</p><div className="mt-3"><CopyButton value={account.accountNumber} label="계좌번호" textLabel="계좌번호 복사" className="min-h-11 px-3" /></div></>
    : <p className="text-sm">계좌 정보를 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.</p>

  return <section className="order-1 mt-section rounded-panel border border-border bg-card p-gutter md:mt-5 md:p-6" aria-label="후원 안내">
    <h2 className="text-lg font-semibold">아이들의 일상을 함께 지켜주세요</h2>
    {cmsUrl ? <>
      <p className="mt-2 text-sm text-muted-foreground">매달 정기후원으로 함께해 주시면 아이들을 꾸준히 돌볼 수 있어요.</p>
      {/* 주: 정기후원 */}
      <section className="mt-5 flex min-w-0 flex-col gap-4 rounded-xl border border-primary/30 bg-accent p-gutter md:p-6 lg:flex-row lg:items-center lg:justify-between" aria-label="정기후원">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-primary">정기후원</p>
          <h3 className="mt-1 text-xl font-bold">매달 {SITE.donation.regularMinimum.toLocaleString()}원부터 함께해 주세요</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">매달 자동으로 후원돼요. 작은 금액도 아이들에게 큰 힘이 돼요.</p>
        </div>
        <CmsDonationActions url={cmsUrl} qrSvg={cmsQr} className="shrink-0" />
      </section>
      {/* 보조: 일시 후원 · 물품 후원 */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="min-w-0 rounded-xl bg-muted/40 p-gutter md:p-5 [overflow-wrap:anywhere]" aria-label="후원 계좌">
          <p className="text-xs font-medium text-muted-foreground">일시 후원</p><h3 className="mt-1 mb-3 text-base font-semibold">계좌로 한 번 보내기</h3>
          {accountBody}
        </section>
        <DeliveryCard data={settings.delivery.data} />
      </div>
    </> : <>
      <p className="mt-2 text-sm text-muted-foreground">계좌 후원과 물품 후원으로 함께하실 수 있습니다.</p>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <section className="min-w-0 rounded-xl bg-muted/40 p-gutter md:p-5 [overflow-wrap:anywhere]" aria-label="후원 계좌">
          <p className="text-xs font-medium text-muted-foreground">계좌 후원</p><h3 className="mt-1 mb-4 text-lg font-semibold">후원금 보내실 곳</h3>
          {accountBody}
        </section>
        <DeliveryCard data={settings.delivery.data} />
      </div>
    </>}
  </section>
}
