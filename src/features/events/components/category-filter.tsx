import Link from "next/link"

import { CATEGORY_COLOR, CATEGORY_LABEL, type EventCategory } from "../types"
import { cn } from "@/shared/lib/utils"

interface Props {
  /** 현재 선택된 카테고리들 (검은색 활성). 비어있으면 전체. */
  active: EventCategory[]
  /** href base */
  basePath: string
  /** 추가 쿼리 보존 */
  searchParams?: Record<string, string | undefined>
  /** 노출할 카테고리 칩. 기본 3개. 관리자 페이지에선 상담 카테고리 추가 가능. */
  categories?: EventCategory[]
  singleSelect?: boolean
}

// 필터 칩에는 기본 3개만 노출. 'custom' 은 자유 입력이라 필터 단위로 의미가 없음.
const DEFAULT_CATEGORIES: EventCategory[] = ["volunteer", "event", "closed"]

export function CategoryFilter({
  active,
  basePath,
  searchParams = {},
  categories: CATEGORIES = DEFAULT_CATEGORIES,
  singleSelect = false,
}: Props) {
  const isAll = active.length === 0 || (!singleSelect && active.length === CATEGORIES.length)

  function buildHref(next: EventCategory[]): string {
    const sp = new URLSearchParams()
    if (next.length > 0 && (singleSelect || next.length < CATEGORIES.length)) {
      sp.set("cat", next.join(","))
    }
    for (const [k, v] of Object.entries(searchParams)) {
      if (v) sp.set(k, v)
    }
    const qs = sp.toString()
    return qs ? `${basePath}?${qs}` : basePath
  }

  function toggle(c: EventCategory): EventCategory[] {
    if (singleSelect) return [c]
    if (isAll) return CATEGORIES.filter((x) => x !== c)
    if (active.includes(c)) {
      const next = active.filter((x) => x !== c)
      return next.length === 0 ? [] : next
    }
    return [...active, c]
  }

  return (
    <nav aria-label="일정 유형" className={cn(
      "mb-4 items-center gap-2",
      singleSelect
        ? "grid grid-cols-4 sm:flex"
        : "-mx-3 flex overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden"
    )}>
      <Link
        href={buildHref([])}
        aria-current={isAll ? "true" : undefined}
        className={cn(
          "inline-flex min-h-touch min-w-touch shrink-0 items-center justify-center rounded-full px-3 py-1.5 text-sm font-semibold transition-colors",
          !singleSelect && "sm:py-1 md:min-h-0 md:min-w-0 md:text-xs",
          isAll
            ? "bg-foreground text-background"
            : "bg-secondary text-muted-foreground hover:text-foreground"
        )}
      >
        전체
      </Link>
      {CATEGORIES.map((c) => {
        const isActive = !isAll && active.includes(c)
        const color = CATEGORY_COLOR[c]
        return (
          <Link
            key={c}
            href={buildHref(toggle(c))}
            aria-current={isActive ? "true" : undefined}
            className={cn(
              "inline-flex min-h-touch shrink-0 items-center justify-center gap-1 rounded-full px-2 py-1.5 text-sm font-semibold transition-colors sm:gap-2 sm:px-3",
              !singleSelect && "sm:py-1 md:min-h-0 md:gap-1.5 md:text-xs",
              isActive
                ? singleSelect ? "bg-foreground text-background" : cn(color.soft, color.softText)
                : "bg-secondary text-muted-foreground hover:text-foreground"
            )}
          >
            <span aria-hidden className={cn("size-2 rounded-full", color.dot)} />
            {CATEGORY_LABEL[c]}
          </Link>
        )
      })}
    </nav>
  )
}
