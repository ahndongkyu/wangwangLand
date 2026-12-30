import Link from "next/link"
import { Paperclip, Pin } from "lucide-react"
import { UserName } from "@/shared/components/user-name"
import { cn, formatShortDate } from "@/shared/lib/utils"

const columns = "grid min-w-0 items-center gap-2 px-gutter md:grid-cols-[4rem_minmax(0,1fr)_6rem_4rem_3.5rem] md:gap-3"

export function BoardListHeader() {
  return <div aria-hidden="true" className={cn(columns, "hidden min-h-10 border-b border-border bg-muted text-center text-xs font-medium text-muted-foreground md:grid")}>
    <span>유형</span><span className="text-left">제목</span><span>작성자</span><span>작성일</span><span>조회수</span>
  </div>
}

interface Props {
  href: string
  title: string
  category?: string
  author?: { nickname: string; role: string } | null
  date?: string | null
  viewCount?: number
  commentCount?: number
  attachmentCount?: number
  pinned?: boolean
  newAfter?: string | null
}

/** 모바일에서는 제목에 한 행을 온전히 쓰고 글 정보를 아래에 배치한다. */
export function BoardListRow({ href, title, category = "일반", author, date, viewCount = 0, commentCount = 0, attachmentCount = 0, pinned, newAfter }: Props) {
  const published = date ? new Date(date).getTime() : 0
  const fresh = !!published && !!newAfter && published > new Date(newAfter).getTime()
  return <Link href={href} title={title} className={cn(columns, "group min-h-control grid-cols-1 py-3 text-xs transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none md:py-2")}>
    <span className="min-w-0 font-medium text-primary [overflow-wrap:anywhere] md:truncate md:text-center md:text-muted-foreground">
      <span className="sr-only">유형 </span>{category}
    </span>
    <span className="min-w-0 text-base font-semibold leading-6 text-foreground [overflow-wrap:anywhere] group-hover:text-primary md:text-sm md:font-medium">
      {title}
    </span>
    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground md:contents">
      <span className="min-w-0 max-w-full md:truncate md:text-center" title={author?.nickname ?? "왕왕랜드"}>
        <span className="sr-only">작성자 </span>
        <UserName nickname={author?.nickname ?? "왕왕랜드"} role={author?.role} className="[&>span]:break-normal [&>span]:[overflow-wrap:anywhere] md:[&>span]:truncate" />
      </span>
      <span className="whitespace-nowrap tabular-nums md:text-center" title={date ?? undefined}>
        <span className="sr-only">작성일 </span>{date ? formatShortDate(date) : "—"}
      </span>
      <span className="tabular-nums md:text-center" title={`조회 ${viewCount.toLocaleString()}회`}>
        <span className="md:sr-only">조회 </span>{viewCount.toLocaleString()}
      </span>
      {(pinned || fresh || commentCount > 0 || attachmentCount > 0) && (
        <span className="flex flex-wrap items-center gap-1.5 md:col-start-2 md:row-start-2">
          {pinned && <Pin className="size-3.5 text-primary" aria-label="상단 고정" />}
          {fresh && <span className="font-semibold text-primary" aria-label="새 글">N</span>}
          {commentCount > 0 && <span className="text-primary">댓글 {commentCount}</span>}
          {attachmentCount > 0 && <span className="inline-flex items-center gap-1" aria-label={`첨부파일 ${attachmentCount}개`}><Paperclip className="size-3.5" aria-hidden />{attachmentCount}</span>}
        </span>
      )}
    </span>
  </Link>
}
