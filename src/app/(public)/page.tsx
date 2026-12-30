import { parseNoticePrefix, stripNoticePrefix } from "@/features/notices/components/notice-type-badge"
import Image from "next/image"
import Link from "next/link"
import { ChevronRight, PenLine } from "lucide-react"

import { fetchCommentCounts } from "@/features/comments"
import { listCommunityPosts } from "@/features/daily/api/community-queries"
import { HomePostRow, HomePostHeader } from "@/shared/components/home-post-row"
import { HomeStoryCard } from "@/shared/components/home-story-card"
import { DogCard, listDogsForHome } from "@/features/dogs"
import { getCurrentProfile } from "@/features/members"
import { listEventsInRange, MonthGrid, MonthNav } from "@/features/events"
import { monthRange, todayKst, yearMonthKst } from "@/features/events/lib/date"
import { listNotices } from "@/features/notices"
import { HomeSupport } from "@/features/settings/components/home-support"
import { getHomepageSettings } from "@/features/settings/api/homepage-queries"
import { getCalendarApplicationLinks } from "@/features/events/api/calendar-links"
import { validDate } from "@/features/applications/lib/admin-list"

export const revalidate = 60

const RECENT_POST_COUNT = 5
const YM_RE = /^\d{4}-(0[1-9]|1[0-2])$/

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ ym?: string; date?: string }>
}) {
  const params = await searchParams
  const scheduleYearMonth =
    params.ym && YM_RE.test(params.ym)
      ? params.ym
      : yearMonthKst(todayKst())
  const scheduleRange = monthRange(scheduleYearMonth)

  const [dogs, noticeResult, dailyResult, scheduleEvents, expenseResult, profile, homepage] = await Promise.all([
    listDogsForHome(4),
    listNotices({ limit: RECENT_POST_COUNT }),
    listCommunityPosts({ limit: 3 }),
    listEventsInRange({
      from: scheduleRange.from,
      to: scheduleRange.to,
      categories: ["volunteer", "regular_volunteer", "closed"],
    }),
    listNotices({ boardType: "expense", publicOnly: true, limit: RECENT_POST_COUNT }),
    getCurrentProfile(),
    getHomepageSettings(),
  ])

  const applicationLinks = await getCalendarApplicationLinks(scheduleEvents, "/", scheduleYearMonth)
  const dailyPostIds = dailyResult.posts.filter(post => post.source === "daily").map((post) => post.id)
  const [dailyCommentCounts, noticeCommentCounts, expenseCommentCounts, storyCommentCounts] = await Promise.all([
    fetchCommentCounts("daily", dailyPostIds),
    fetchCommentCounts(
      "notice",
      noticeResult.notices.map((notice) => notice.id)
    ),
    fetchCommentCounts("notice", expenseResult.notices.map((post) => post.id)),
    fetchCommentCounts("story", dailyResult.posts.filter(post => post.source === "story").map(post => post.id)),
  ])

  return (
    <div className="flex min-w-0 flex-col text-foreground">
      <section className="grid gap-4 md:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="relative isolate aspect-[2/1] overflow-hidden rounded-panel bg-muted md:aspect-auto md:min-h-[320px] md:rounded-2xl">
              <Image
                src={homepage.photos.banner.src}
                alt={homepage.photos.banner.alt}
                fill
                sizes="(max-width: 1024px) 100vw, 1050px"
                className="object-cover object-center"
                style={{ objectPosition: `${homepage.photos.banner.x}% ${homepage.photos.banner.y}%` }}
                priority
              />
              <div className="absolute inset-0 hidden bg-gradient-to-t from-black/65 via-transparent to-transparent md:block" />
              <div className="absolute inset-x-0 bottom-0 hidden px-6 py-7 text-white md:block">
                <p className="mb-1 text-sm">우리의 일상</p>
                <h2 className="text-2xl font-bold">함께 돌보고, 일상을 나눠요</h2>
              </div>
        </div>
        <div className="flex flex-col justify-center md:rounded-2xl md:bg-secondary md:p-7">
          <p className="hidden text-xs text-muted-foreground md:block">함께하는 방법</p>
          <h1 className="text-3xl font-bold tracking-tight md:mt-3">왕왕랜드의 오늘</h1>
          <p className="mt-1 text-base leading-relaxed text-muted-foreground md:mt-3 md:text-sm">처음 방문하시는 분도 함께할 수 있어요.</p>
          <div className="mt-4 flex items-center gap-3 md:grid md:grid-cols-2 md:gap-2">
            <Link href="/volunteer" className="inline-flex min-h-control flex-1 items-center justify-center rounded-panel bg-primary px-3 text-base font-semibold text-primary-foreground transition-colors hover:bg-brand-action-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-touch md:text-sm">봉사 신청하기</Link>
            <Link href="#volunteer-calendar" className="hidden min-h-touch items-center justify-center rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted md:inline-flex">봉사 일정 확인</Link>
            <Link href="/about" className="inline-flex min-h-touch items-center px-2 text-sm font-medium text-muted-foreground hover:text-primary md:col-span-2 md:w-fit md:px-0">첫 방문 안내</Link>
          </div>
        </div>
      </section>

            <HomeSupport />

            <section className="order-2 mt-section md:mt-10" aria-labelledby="recent-community-heading">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 md:mb-4">
                <div>
                  <h2
                    id="recent-community-heading"
                    className="scroll-mt-28 text-xl font-bold tracking-tight text-foreground sm:text-2xl"
                  >
                    왕왕랜드 이야기
                  </h2>
                  <p className="mt-1 hidden text-sm text-muted-foreground md:block">
                    아이들 소식과 함께한 경험을 나눠요.
                  </p>
                </div>
                <div className="flex items-center gap-3 text-sm font-medium text-primary">
                  <Link href="/daily/new" className="inline-flex min-h-touch items-center gap-1 hover:underline">
                    <PenLine className="size-4" aria-hidden />
                    글쓰기
                  </Link>
                  <Link href="/daily" className="inline-flex min-h-touch items-center hover:underline">전체 보기</Link>
                </div>
              </div>
              <div className="grid gap-6">
                <article>
                  <h3 className="mb-3 hidden text-sm text-muted-foreground md:block">일상 · 자유 · 후기 · 후원</h3>
                  <div className="grid gap-4 md:grid-cols-3">{dailyResult.posts.map(post => <HomeStoryCard key={`${post.source}-${post.id}`} href={post.href} title={post.title} category={post.category} thumbnail={post.images[0]} author={post.author} date={post.date} viewCount={post.viewCount} commentCount={post.source === "thanks" ? 0 : (post.source === "daily" ? dailyCommentCounts : storyCommentCounts)[post.id] ?? 0} />)}</div>
                  {dailyResult.posts.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">나누고 싶은 이야기가 있다면 편하게 남겨주세요.</p>}
                </article>
                <div className="grid gap-6 xl:grid-cols-2">
                <RecentBoard
                  title="공지사항"
                  href="/notice"
                  posts={noticeResult.notices.map((notice) => ({
                    id: notice.id,
                    title: stripNoticePrefix(notice.title),
                    category: parseNoticePrefix(notice.title) ?? "공지",
                    href: `/notice/${notice.id}`,
                    author: notice.author,
                    date: notice.published_at ?? notice.created_at,
                    pinned: notice.is_pinned,
                    attachmentCount: notice.attachments?.length ?? 0,
                    viewCount: notice.view_count ?? 0,
                    commentCount: noticeCommentCounts[notice.id] ?? 0,
                  }))}
                />
                <RecentBoard
                  title="지출 내역"
                  emptyMessage={!profile ? "로그인 후 공개된 지출 내역을 확인할 수 있어요." : undefined}
                  href="/expenses"
                  posts={expenseResult.notices.map((post) => ({
                    id: post.id,
                    title: post.title,
                    category: "지출",
                    href: `/expenses/${post.id}`,
                    author: post.author,
                    date: post.published_at ?? post.created_at,
                    attachmentCount: post.attachments?.length ?? 0,
                    viewCount: post.view_count ?? 0,
                    commentCount: expenseCommentCounts[post.id] ?? 0,
                  }))}
                />
                </div>
              </div>
      </section>

            <section className="order-3 mt-section md:mt-10" aria-labelledby="waiting-dogs-heading">
              <SectionHeading
                id="waiting-dogs-heading"
                title="가족을 기다리는 아이들"
                description="아이의 사진을 눌러 자세한 이야기를 확인하세요."
                href="/dogs"
                linkLabel="전체 보기"
              />
              {dogs.length > 0 ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {dogs.map((dog) => (
                    <DogCard key={dog.id} dog={dog} variant="home" />
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-border bg-card/80 p-10 text-center text-sm text-muted-foreground">
                  등록된 입양 대기 아이가 없습니다.
                </div>
              )}
            </section>

      <section
        id="volunteer-calendar"
        className="order-4 mt-section md:mt-10 scroll-mt-24"
        aria-labelledby="volunteer-calendar-heading"
      >
        <SectionHeading
          id="volunteer-calendar-heading"
          title="봉사 일정"
          description="월별 봉사 일정과 휴무일을 확인하세요."
          href="/calendar"
          linkLabel="전체 일정"
        />
        <div className="rounded-2xl border border-border bg-secondary/35 p-3 shadow-[0_10px_28px_rgba(88,76,68,0.06)] sm:p-5">
          <MonthNav yearMonth={scheduleYearMonth} basePath="/" />
          <MonthGrid
            key={`${scheduleYearMonth}-${params.date ?? ""}`}
            yearMonth={scheduleYearMonth}
            events={scheduleEvents}
            hrefBase="/calendar"
            maskNames
            readOnly
            returnPath="/"
            initialSelectedDate={params.date && validDate(params.date) ? params.date : undefined}
            applicationLinks={applicationLinks}
          />
        </div>
      </section>
    </div>
  )
}

function SectionHeading({
  id,
  title,
  description,
  href,
  linkLabel,
}: {
  id: string
  title: string
  description: string
  href: string
  linkLabel: string
}) {
  return (
    <div className="mb-3 flex items-end justify-between gap-4">
      <div>
        <h2
          id={id}
          className="text-xl font-bold tracking-tight text-foreground sm:text-2xl"
        >
          {title}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {description}
        </p>
      </div>
      <Link
        href={href}
        className="inline-flex min-h-touch shrink-0 items-center gap-2 text-sm md:min-h-10 md:gap-1 font-semibold text-primary hover:underline"
      >
        {linkLabel}
        <ChevronRight className="size-4" aria-hidden />
      </Link>
    </div>
  )
}

function RecentBoard({
  title,
  href,
  posts,
  emptyMessage = "아직 등록된 글이 없습니다.",
}: {
  title: string
  href: string
  posts: RecentPostPreview[]
  emptyMessage?: string
}) {

  return (
    <article
      className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border px-gutter py-1 md:px-5">
        <h3 className="flex min-h-11 items-center font-semibold text-foreground">
          {title}
        </h3>
        <Link href={href} className="inline-flex min-h-touch items-center text-sm font-medium text-primary hover:underline">
          전체 보기
        </Link>
      </div>
      {posts.length > 0 && <HomePostHeader />}
      <div className="flex-1 divide-y divide-border">
        {posts.slice(0, RECENT_POST_COUNT).map(post => <HomePostRow key={post.id} {...post} category={undefined} />)}
        {posts.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">{emptyMessage}</p>}
      </div>
    </article>
  )
}

interface RecentPostPreview {
  id: string
  title: string
  category: string
  href: string
  author: { nickname: string; role: string } | null
  date: string
  pinned?: boolean
  attachmentCount?: number
  viewCount: number
  commentCount: number
}
