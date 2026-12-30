import Link from "next/link"

import { NoticeForm } from "@/features/notices"

export default function AdminNoticeNewPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-gutter py-section md:px-6 md:py-8">
      <nav className="mb-4 hidden text-sm text-muted-foreground md:block">
        <Link href="/admin/notices" className="hover:text-foreground">
          ← 공지 목록
        </Link>
      </nav>
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-foreground md:text-3xl">
          새 공지 작성
        </h1>
      </header>
      <NoticeForm />
    </div>
  )
}
