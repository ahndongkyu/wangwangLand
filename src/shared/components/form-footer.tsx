"use client"

import { Button } from "@/shared/components/ui/button"

interface Props {
  pending: boolean
  /** 제출 버튼 라벨 (예: "입양 신청하기", "후원 등록하기") */
  submitLabel: string
  /** 제출 진행 중 표시할 라벨 (기본: "처리 중...") */
  pendingLabel?: string
  /** 취소 버튼 클릭 핸들러 (보통 router.back()) */
  onCancel: () => void
  /** 취소 버튼 라벨 (기본: "취소") */
  cancelLabel?: string
  /** 제출 버튼 disabled 추가 조건 */
  disabled?: boolean
}

/**
 * 신청·후원 폼 공통 푸터.
 * 취소와 제출을 한 줄에 배치하고 제출 버튼에 더 넓은 영역을 배정한다.
 */
export function FormFooter({
  pending,
  submitLabel,
  pendingLabel = "처리 중...",
  onCancel,
  cancelLabel = "취소",
  disabled = false,
}: Props) {
  return (
    <div className="flex flex-row gap-2 pt-2">
      <Button
        type="button"
        variant="outline"
        size="lg"
        onClick={onCancel}
        disabled={pending}
        className="min-h-touch flex-1"
      >
        {cancelLabel}
      </Button>
      <Button
        type="submit"
        size="lg"
        disabled={pending || disabled}
        className="min-h-control flex-[2] text-base font-semibold"
      >
        {pending ? pendingLabel : submitLabel}
      </Button>
    </div>
  )
}
