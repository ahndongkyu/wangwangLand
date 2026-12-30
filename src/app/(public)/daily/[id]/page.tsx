import Link from "next/link"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { Pencil } from "lucide-react"

import { getDailyPost, getAdjacentDailyPosts, DailyDeleteButton } from "@/features/daily"
import { getCurrentProfile } from "@/features/members"
import { CommentSection } from "@/features/comments"
import { RichTextContent } from "@/shared/components/rich-text-content"
import { UserName } from "@/shared/components/user-name"
import { ViewCounter } from "@/shared/components/view-counter"
import { PostNavigation } from "@/shared/components/post-navigation"
import { ShareButton } from "@/shared/components/share-button"
import { formatPostDateTime } from "@/shared/lib/utils"

export const revalidate = 60

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const post = await getDailyPost(id)
  if (!post) return { title: "찾을 수 없는 일상" }
  const desc = post.content?.slice(0, 120) ?? post.title
  const cover = post.images[0]
  return {
    title: post.title,
    description: desc,
    openGraph: {
      title: `${post.title} · 일상`,
      description: desc,
      type: "article",
      publishedTime: post.posted_at,
      images: cover ? [{ url: cover, width: 1200, height: 630, alt: post.title }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: `${post.title} · 일상`,
      description: desc,
      images: cover ? [cover] : undefined,
    },
  }
}

export default async function DailyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [post, profile] = await Promise.all([
    getDailyPost(id),
    getCurrentProfile(),
  ])

  if (!post) notFound()

  const adjacent = await getAdjacentDailyPosts(id, post.posted_at)

  const isStaff = profile?.role === "staff" || profile?.role === "admin"
  const isAuthor = profile?.id === post.created_by
  const canEdit = isAuthor || isStaff
  // staff는 admin 수정 페이지로, 일반 작성자는 public 수정 페이지로
  const editHref = isStaff ? `/admin/daily/${id}/edit` : `/daily/${id}/edit`

  return (
    <div className="mx-auto w-full max-w-3xl px-gutter py-section md:px-6 md:py-16">
      <ViewCounter
        table="daily_posts"
        postId={post.id}
        authorId={post.created_by}
        currentUserId={profile?.id ?? null}
      />
      <nav className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <Link href="/daily" className="inline-flex min-h-touch items-center hover:text-foreground">
          ← 왕왕랜드 이야기 목록
        </Link>
        {canEdit && (
          <div className="flex items-center gap-2">
            <Link
              href={editHref}
              className="inline-flex min-h-touch items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:bg-secondary"
            >
              <Pencil className="size-3.5" />
              수정
            </Link>
            <DailyDeleteButton id={id} title={post.title} redirectTo="/daily" />
          </div>
        )}
      </nav>

      <header className="mb-section border-b border-border pb-gutter md:mb-8 md:pb-6">
        <h1 className="text-2xl font-bold text-foreground md:text-3xl">
          {post.title}
        </h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
          {post.author && (
            <UserName
              nickname={post.author.nickname}
              role={post.author.role}
            />
          )}
          <span>
            {formatPostDateTime(post.posted_at)}
          </span>
          <span>·</span>
          <span>조회 {post.view_count}</span>
        </div>
      </header>

      {post.content && (
        <article>
          <RichTextContent html={post.content} />
        </article>
      )}

      <div className="mt-8 flex justify-center">
        <ShareButton
          title={post.title}
          text={`${post.title} - 일상`}
          path={`/daily/${post.id}`}
          label="공유하기"
        />
      </div>

      <CommentSection postType="daily" postId={post.id} />

      <PostNavigation basePath="/daily" prev={adjacent.prev} next={adjacent.next} />
    </div>
  )
}
