import Link from "next/link"
import { notFound } from "next/navigation"

import { DailyForm, DailyDeleteButton, getDailyPost } from "@/features/daily"

export const dynamic = "force-dynamic"

export default async function AdminDailyEditPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const post = await getDailyPost(id)

  if (!post) notFound()

  return (
    <div className="mx-auto w-full max-w-3xl px-gutter py-section md:px-6 md:py-8">
      <nav className="mb-4 hidden text-sm text-muted-foreground md:block">
        <Link href="/admin/daily" className="hover:text-foreground">
          ← 일상 목록
        </Link>
      </nav>
      <header className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-foreground md:text-3xl">
          일상 수정
        </h1>
        <DailyDeleteButton id={id} title={post.title} redirectTo="/admin/daily" />
      </header>
      <DailyForm post={post} cancelHref="/admin/daily" returnTo="/admin/daily" />
    </div>
  )
}
