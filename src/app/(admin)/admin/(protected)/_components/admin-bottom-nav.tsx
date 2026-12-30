"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  Users,
  type LucideIcon,
} from "lucide-react"
import { cn } from "@/shared/lib/utils"
import type { PendingCounts } from "@/shared/lib/pending-counts"

interface Props {
  counts: PendingCounts
}

const HOME_TAB = { label: "대시보드", icon: LayoutDashboard, href: "/admin", exact: true } as const
const REST_TABS = [
  { label: "신청", icon: ClipboardList, href: "/admin/applications", exact: false },
  { label: "일정", icon: CalendarDays, href: "/admin/calendar", exact: false },
  { label: "회원", icon: Users, href: "/admin/members", exact: false },
] as const

export function AdminBottomNav({ counts }: Props) {
  const pathname = usePathname()

  function renderTabLink<T extends { label: string; icon: LucideIcon; href: string }>(
    tab: T,
    isActive: boolean,
    badge = 0
  ) {
    const Icon = tab.icon
    return (
      <Link
        href={tab.href}
        className={cn(
          "flex min-h-control flex-col items-center justify-center gap-1 rounded-lg px-1 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring",
          isActive
            ? "bg-white/10 text-[#efa085]"
            : "text-white/60 hover:bg-white/[0.07] hover:text-white"
        )}
      >
        <span className="relative">
          <Icon className="size-6" />
          {badge > 0 && (
            <span className="absolute -right-1.5 -top-1 flex min-w-[14px] items-center justify-center rounded-full bg-destructive px-0.5 text-[9px] font-bold leading-none text-destructive-foreground">
              {badge > 9 ? "9+" : badge}
            </span>
          )}
        </span>
        {tab.label}
      </Link>
    )
  }

  return (
    <nav aria-label="관리자 하단 메뉴" className="fixed inset-x-0 bottom-0 h-[var(--mobile-bottom-inset)] z-40 border-t border-[#3c5145] bg-[#26382f]/95 px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(10,24,16,0.22)] backdrop-blur md:hidden dark:border-[#32463a] dark:bg-[#17241d]/95">
      <ul className="grid h-full grid-cols-4 items-center gap-1">
        {/* 대시보드 (항상 첫 칸) */}
        <li>{renderTabLink(HOME_TAB, pathname === HOME_TAB.href)}</li>

        {/* 나머지 메인 탭들 */}
        {REST_TABS.map((tab) => {
          const isActive = pathname === tab.href || pathname.startsWith(tab.href + "/")
          const badge = tab.href === "/admin/applications" ? counts.total : 0
          return <li key={tab.href}>{renderTabLink(tab, isActive, badge)}</li>
        })}
      </ul>
    </nav>
  )
}
