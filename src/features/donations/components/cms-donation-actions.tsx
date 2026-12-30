"use client"

import { Dialog } from "@base-ui/react/dialog"
import { ExternalLink, QrCode, X } from "lucide-react"

import { CopyButton } from "@/shared/components/copy-button"
import { Button, buttonVariants } from "@/shared/components/ui/button"
import { cn } from "@/shared/lib/utils"

interface Props {
  /** 효성 CMS 정기후원 신청 링크 */
  url: string
  /** 서버에서 만든 QR SVG. 없으면 QR 버튼을 숨긴다. */
  qrSvg: string | null
  /** compact: 홈 카드처럼 신청 버튼만 보여줄 때 */
  compact?: boolean
  className?: string
}

/**
 * 정기후원 신청 버튼과 "QR코드 보기" 버튼.
 * - 모바일은 같은 화면의 QR을 스캔할 수 없으므로 신청 버튼을 넓게, QR 버튼은 보조로 둔다.
 * - PC는 휴대폰으로 넘겨 신청하는 경우가 많아 두 버튼을 같은 크기로 둔다.
 */
export function CmsDonationActions({ url, qrSvg, compact = false, className }: Props) {
  return (
    <div className={cn("flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center", className)}>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(buttonVariants(), "min-h-control w-full px-4 text-sm font-semibold sm:w-auto md:min-h-11")}
      >
        정기후원 신청하기
        <ExternalLink aria-hidden />
        <span className="sr-only">(새 창)</span>
      </a>
      {!compact && qrSvg && <CmsQrDialog url={url} qrSvg={qrSvg} />}
    </div>
  )
}

export function CmsQrDialog({ url, qrSvg, triggerClassName }: { url: string; qrSvg: string; triggerClassName?: string }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger
        render={
          <Button
            variant="outline"
            className={cn(
              "min-h-11 w-full px-4 sm:w-auto",
              // 모바일에서는 보조 동작으로 낮춰 보여준다.
              "max-sm:border-transparent max-sm:bg-transparent max-sm:text-muted-foreground max-sm:underline max-sm:underline-offset-4",
              triggerClassName
            )}
          />
        }
      >
        <QrCode aria-hidden />
        QR코드 보기
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-[80] bg-black/45 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Viewport className="fixed inset-0 z-[80] flex items-end justify-center px-3 pt-[max(12px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))] sm:items-center">
          <Dialog.Popup className="relative w-full max-w-[360px] rounded-2xl border border-border bg-card p-6 text-center text-card-foreground shadow-2xl transition duration-200 data-ending-style:translate-y-4 data-ending-style:opacity-0 data-starting-style:translate-y-4 data-starting-style:opacity-0">
            <Dialog.Close
              render={<Button variant="ghost" size="icon" className="absolute top-3 right-3 size-11" />}
              aria-label="닫기"
            >
              <X className="size-5" aria-hidden />
            </Dialog.Close>
            <p className="text-xs font-medium text-primary">왕왕랜드 정기후원</p>
            <Dialog.Title className="mt-1 text-lg font-bold">휴대폰으로 스캔해 주세요</Dialog.Title>
            <Dialog.Description className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              카메라로 QR을 비추면 정기후원 신청 화면이 열려요.
            </Dialog.Description>
            {/* 다크 모드에서도 스캔되도록 QR 영역은 흰 배경을 유지한다. */}
            <div
              role="img"
              aria-label="정기후원 신청 링크 QR 코드"
              className="mx-auto mt-5 w-full max-w-[240px] rounded-xl border border-border bg-white p-3 [&_svg]:block [&_svg]:h-auto [&_svg]:w-full"
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
            <div className="mt-5 flex flex-col gap-2">
              <CopyButton value={url} label="정기후원 신청 링크" textLabel="링크 복사" className="min-h-11 w-full px-3" />
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                이 기기에서 바로 열기
                <ExternalLink className="size-4" aria-hidden />
              </a>
            </div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
