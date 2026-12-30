"use client"

import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useRef, useState, useTransition } from "react"
import {
  CirclePlus,
  LogOut,
} from "lucide-react"

import type { Profile } from "@/features/members"
import type { UserNotification } from "@/features/notifications/api/queries"
import { signOut, updateHomeFavorites } from "@/features/members/api/actions"
import { LogoutForm } from "@/features/push/components/logout-form"
import {
  HOME_FAVORITE_OPTIONS,
  type HomeFavoriteKey,
} from "@/shared/constants/home-navigation"
import type { PendingCounts } from "@/shared/lib/pending-counts"
import { cn } from "@/shared/lib/utils"

interface Props {
  profile: Profile | null
  initialFavorites: HomeFavoriteKey[]
  pendingCounts?: PendingCounts | null
  userNotifications?: UserNotification[]
  unreadNotificationCount?: number
  variant?: "desktop" | "mobile"
}

export function HomeSidebar({
  profile,
  initialFavorites,
  variant = "desktop",
}: Props) {
  const router = useRouter()
  const [favorites, setFavorites] = useState(initialFavorites)
  const [draft, setDraft] = useState(initialFavorites)
  const [editing, setEditing] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const sidebarRef = useRef<HTMLElement>(null)
  const [fitsViewport, setFitsViewport] = useState(false)

  useEffect(() => {
    if (variant !== "desktop") return
    const sidebar = sidebarRef.current
    if (!sidebar) return

    function updateFit() {
      if (!sidebar) return
      const height = sidebar.getBoundingClientRect().height
      const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
      // 상단 헤더와 여백 7rem, 하단 여백 1rem을 확보한다.
      setFitsViewport(height > 0 && height <= window.innerHeight - rem * 8)
    }

    const observer = new ResizeObserver(updateFit)
    observer.observe(sidebar)
    window.addEventListener("resize", updateFit)
    updateFit()
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", updateFit)
    }
  }, [variant])

  const selectedItems = favorites
    .map((key) => HOME_FAVORITE_OPTIONS.find((item) => item.key === key))
    .filter((item): item is (typeof HOME_FAVORITE_OPTIONS)[number] => !!item)
  const mobile = variant === "mobile"
  const favoriteHrefs = new Set<string>(mobile ? selectedItems.map(item => item.href) : [])

  function openEditor() {
    setDraft(favorites)
    setMessage(null)
    setEditing(true)
  }

  function toggleDraft(key: HomeFavoriteKey) {
    setDraft((current) =>
      current.includes(key)
        ? current.filter((item) => item !== key)
        : [...current, key]
    )
  }

  function saveFavorites() {
    if (draft.length === 0) {
      setMessage("즐겨찾기를 한 개 이상 선택해주세요.")
      return
    }

    startTransition(async () => {
      const result = await updateHomeFavorites(draft)
      if (result.error) {
        setMessage(result.error)
        return
      }
      setFavorites(result.items ?? draft)
      setEditing(false)
      setMessage(null)
      router.refresh()
    })
  }

  const idPrefix = mobile ? "mobile-" : ""

  const favoriteEditor = editing ? (
    <div className="mt-3 rounded-panel border border-border bg-card p-3">
      <p className="mb-2 text-sm font-semibold text-foreground">
        즐겨찾기에 표시할 메뉴
      </p>
      <div
        className={cn(
          "grid gap-1",
          variant === "desktop" && "sm:grid-cols-2 lg:grid-cols-1"
        )}
      >
        {HOME_FAVORITE_OPTIONS.map((item) => (
          <label
            key={item.key}
            className="flex min-h-touch cursor-pointer items-center gap-2 rounded-panel px-2 text-sm text-foreground transition-colors hover:bg-primary/5"
          >
            <input
              type="checkbox"
              checked={draft.includes(item.key)}
              onChange={() => toggleDraft(item.key)}
              className="size-5 shrink-0 accent-primary"
            />
            <span>{item.label}</span>
          </label>
        ))}
      </div>
      {message && (
        <p className="mt-2 text-sm text-destructive" role="alert">
          {message}
        </p>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="min-h-control flex-1 rounded-panel border border-border px-3 text-sm font-semibold"
        >
          취소
        </button>
        <button
          type="button"
          onClick={saveFavorites}
          disabled={pending}
          className="min-h-control flex-1 rounded-panel bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {pending ? "저장 중" : "저장"}
        </button>
      </div>
    </div>
  ) : null

  const content = (
    <div className={mobile ? "space-y-section" : "space-y-8"}>
      <section aria-labelledby={`${idPrefix}favorite-menu-heading`}>
        <div className="flex items-center justify-between">
          <h2
            id={`${idPrefix}favorite-menu-heading`}
            className={mobile ? "text-section-title font-bold" : "px-2 text-xs font-bold text-foreground/70"}
          >
            내 즐겨찾기
          </h2>
          {profile && (
            <button
              type="button"
              onClick={editing ? () => setEditing(false) : openEditor}
              className="inline-flex min-h-touch min-w-touch items-center justify-center rounded-panel text-sm font-medium text-primary hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={editing ? "즐겨찾기 편집 닫기" : "즐겨찾기 추가 및 편집"}
              aria-expanded={editing}
            >
              {mobile ? (editing ? "닫기" : "편집") : <CirclePlus className="size-5" aria-hidden />}
            </button>
          )}
        </div>
        <nav className={mobile ? "grid grid-cols-2 gap-2" : "mt-2 grid gap-1 pl-3"} aria-label="즐겨찾기 목록">
          {selectedItems.map((item) => (
            <SidebarLink key={item.key} href={item.href} label={item.label} shortcut={mobile} />
          ))}
        </nav>
        {favoriteEditor}
      </section>

      <SidebarMenu mobile={mobile} favoriteHrefs={favoriteHrefs} />
      {profile && <LogoutForm action={signOut}><button type="submit" className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl text-sm text-muted-foreground transition-colors hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><LogOut className="size-4" aria-hidden />로그아웃</button></LogoutForm>}
    </div>
  )

  if (mobile) {
    return <div className="mt-3">{content}</div>
  }

  return (
    <aside
      ref={sidebarRef}
      className={cn(
        "hidden self-start rounded-[26px] border border-sidebar-border bg-sidebar p-4 shadow-[0_16px_35px_rgba(88,76,68,0.11)] lg:block",
        fitsViewport && "sticky top-28"
      )}
      aria-label="회원 및 게시판 메뉴"
    >
      {content}
    </aside>
  )
}

const MENU_GROUPS = [
  { label: "소식·이야기", items: [["/notice", "공지사항"], ["/daily", "왕왕랜드 이야기"]] },
  { label: "아이들·입양", items: [["/dogs", "입양 대기 강아지"], ["/cats", "보호 중인 고양이"], ["/adopt", "입양 문의"]] },
  { label: "봉사", items: [["/volunteer", "봉사 신청하기"], ["/calendar", "활동 일정"]] },
  { label: "후원", items: [["/donate", "후원하기"], ["/expenses", "지출 내역"]] },
  { label: "보호소 안내", items: [["/about", "센터 소개"], ["/contact", "오시는 길"]] },
] as const

function SidebarMenu({ mobile, favoriteHrefs }: { mobile: boolean; favoriteHrefs: Set<string> }) {
  return MENU_GROUPS.map((group, index) => {
    const items = group.items.filter(([href]) => !favoriteHrefs.has(href))
    if (!items.length) return null
    const headingId = `${mobile ? "mobile-" : ""}menu-group-${index}`
    return (
      <section key={group.label} aria-labelledby={headingId}>
        <h2 id={headingId} className={mobile ? "text-section-title font-bold" : "px-2 text-xs font-bold text-foreground/70"}>
          {group.label}
        </h2>
        <nav className={mobile ? "mt-2 grid grid-cols-2 gap-2" : "mt-2 grid gap-1 pl-3"} aria-label={group.label}>
          {items.map(([href, label]) => (
            <SidebarLink key={href} href={href} label={label} highlight={href === "/volunteer"} shortcut={mobile} />
          ))}
        </nav>
      </section>
    )
  })
}

function SidebarLink({
  href,
  label,
  highlight = false,
  shortcut = false,
}: {
  href: string
  label: string
  highlight?: boolean
  shortcut?: boolean
}) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [targetPath, targetQuery] = href.split("?")
  const targetParams = new URLSearchParams(targetQuery ?? "")
  const queryMatches = Array.from(targetParams.entries()).every(
    ([key, value]) => searchParams.get(key) === value
  )
  const isActive =
    (pathname === targetPath || pathname.startsWith(`${targetPath}/`)) &&
    queryMatches

  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "relative flex min-h-11 items-center rounded-xl border border-transparent px-3 text-sm transition-[color,background-color,border-color,box-shadow] duration-200 hover:border-primary/20 hover:bg-card hover:text-primary hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar active:bg-primary/10 motion-reduce:transition-none",
        shortcut && "min-h-control justify-center border-border bg-card py-2 text-center text-foreground last:odd:col-span-full",
        isActive
          ? "border-primary/20 bg-card font-semibold text-primary shadow-sm before:absolute before:inset-y-3 before:left-0 before:w-0.5 before:rounded-full before:bg-primary"
          : "text-foreground/80",
        highlight && "volunteer-menu-link"
      )}
    >
      <span className={cn(shortcut ? "break-keep [overflow-wrap:anywhere]" : "truncate", highlight && "volunteer-menu-label font-medium text-primary")}>{label}</span>
    </Link>
  )
}
