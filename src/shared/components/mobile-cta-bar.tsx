"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { BookOpen, CalendarDays, ClipboardList, House } from "lucide-react"

import { cn } from "@/shared/lib/utils"

const ITEMS = [
  { label: "홈", href: "/", icon: House },
  { label: "이야기", href: "/daily", icon: BookOpen },
  { label: "활동 일정", href: "/calendar", icon: CalendarDays },
  { label: "신청 내역", href: "/my/applications", icon: ClipboardList },
]

const FOCUSED_ROUTES = [
  "/adopt",
  "/agreement",
  "/login",
  "/onboarding",
  "/pending",
  "/privacy",
  "/profile",
  "/rejected",
  "/terms",
]

function shouldHide(pathname: string): boolean {
  const isFocused = FOCUSED_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  )
  const isAnimalDetail = /^\/(dogs|cats)\/[^/]+\/?$/.test(pathname)
  return pathname.startsWith("/admin") || isFocused || isAnimalDetail
}
/**
 * 모바일에서만 노출되는 하단 고정 내비게이션.
 * - 일반 화면: 4탭 (홈/이야기/일정/신청 내역)
 * - 집중형 화면·동물 상세·어드민 경로에서는 숨김.
 */
export function MobileCtaBar() {
  const pathname = usePathname()
  if (shouldHide(pathname)) return null

  return (
    <nav
      aria-label="하단 내비게이션"
      className="fixed inset-x-0 bottom-0 h-[var(--mobile-bottom-inset)] z-30 border-t border-border bg-card/95 px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_12px_rgba(0,0,0,0.06)] backdrop-blur md:hidden"
    >
      <ul className="grid h-full grid-cols-4 items-center gap-1">
        {ITEMS.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`)
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex min-h-control flex-col items-center justify-center gap-1 rounded-lg text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                <item.icon aria-hidden className="size-5" />
                <span>{item.label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
