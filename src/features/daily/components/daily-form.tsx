"use client"

import Link from "next/link"
import { usePostDraftKey, clearPostDraft } from "@/shared/hooks/use-post-draft-key"
import { useSaveFeedback } from "@/shared/lib/use-save-feedback"
import { useRef, useState } from "react"

import { createDailyPost, updateDailyPost } from "../api/mutations"
import { RichTextEditor } from "@/shared/components/rich-text-editor"
import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import { cn } from "@/shared/lib/utils"
import type { DailyPost, DailyCategory } from "@/shared/types/database"
import { COMMUNITY_TYPES, communityType } from "../lib/community-category"

const selectClass =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"

interface Props {
  post?: DailyPost
  cancelHref?: string
  returnTo?: string
  defaultCategory?: DailyCategory
}

function toDateValue(iso?: string) {
  if (!iso) return ""
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  // Convert to YYYY-MM-DD in local timezone
  const tzOffset = d.getTimezoneOffset() * 60000
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 10)
}

export function DailyForm({
  post,
  cancelHref = "/admin/daily",
  returnTo,
  defaultCategory,
}: Props) {
  const [error, setError] = useState<string | null>(null)
  const draftKey = usePostDraftKey("daily", post?.id)
  const [imagesUploading, setImagesUploading] = useState(false)
  const imagesUploadingRef = useRef(false)
  const { save, pending, completed } = useSaveFeedback(setError)
  const isEdit = Boolean(post)
  const contentRef = useRef<string>(post?.content ?? "")
  const originalType = communityType(post?.category ?? defaultCategory)
  const [selectedType, setSelectedType] = useState(originalType)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (imagesUploadingRef.current) {
      setError("이미지 업로드가 끝난 후 저장해주세요.")
      return
    }
    const formData = new FormData(e.currentTarget)
    formData.set("content", contentRef.current)
    const date = String(formData.get("posted_at") ?? "")
    if (date) {
      formData.set("posted_at", new Date(`${date}T12:00:00`).toISOString())
    } else {
      formData.delete("posted_at")
    }
    await save(() => isEdit && post
      ? updateDailyPost(post.id, formData)
      : createDailyPost(formData), "게시글이 저장되었습니다.", returnTo ?? cancelHref, () => clearPostDraft(draftKey))
  }

  if (completed) return <p role="status">저장되었습니다. 목록으로 이동합니다.</p>

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {returnTo && <input type="hidden" name="_returnTo" value={returnTo} />}

      {/* 상단 저장 버튼 */}
      <div className="hidden items-center justify-end gap-2 border-b border-border pb-4 md:flex">
        <Link href={cancelHref} className="inline-flex min-h-touch flex-1 items-center justify-center rounded-panel border border-border px-3 text-sm hover:bg-muted md:flex-none">
          취소
        </Link>
        <Button type="submit" className="min-h-control flex-[2] rounded-panel text-base font-semibold md:flex-none md:px-6" disabled={pending || imagesUploading}>
          {imagesUploading ? "이미지 업로드 중…" : pending ? "저장 중..." : isEdit ? "수정" : "등록"}
        </Button>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="title">제목 *</Label>
        <Input
          id="title"
          name="title"
          required
          defaultValue={post?.title ?? ""}
          placeholder="편하게 제목을 입력해주세요"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="category">이야기 유형</Label>
        <input type="hidden" name="category" value={post && selectedType === originalType ? post.category ?? "일상" : selectedType} />
        <select
          id="category"
          name="community_category"
          value={selectedType}
          onChange={(event) => setSelectedType(communityType(event.target.value))}
          className={cn(selectClass, "max-w-[200px]")}
        >
          {COMMUNITY_TYPES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="posted_at">날짜</Label>
        <Input
          id="posted_at"
          name="posted_at"
          type="date"
          defaultValue={toDateValue(post?.posted_at)}
        />
        <p className="text-xs text-muted-foreground">
          비워두면 오늘 날짜로 등록됩니다.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label>본문</Label>
        <RichTextEditor
          draftKey={draftKey}
          name="content"
          defaultValue={post?.content ?? ""}
          placeholder="오늘 봉사 활동, 아이들 근황 등을 자유롭게 적어주세요."
          folder="daily"
          onUploadingChange={(value) => { imagesUploadingRef.current = value; setImagesUploading(value) }}
          onChange={(html) => { contentRef.current = html }}
        />
        <p className="text-xs text-muted-foreground">
          본문에 삽입된 첫 번째 이미지가 목록 썸네일로 자동 사용됩니다.
        </p>
      </div>

      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <Link
          href={cancelHref}
          className="inline-flex min-h-touch flex-1 items-center justify-center rounded-panel border border-border px-3 text-sm hover:bg-muted md:flex-none"
        >
          취소
        </Link>
        <Button type="submit" className="min-h-control flex-[2] rounded-panel text-base font-semibold md:flex-none md:px-6" disabled={pending || imagesUploading}>
          {imagesUploading ? "이미지 업로드 중…" : pending ? "저장 중..." : isEdit ? "수정" : "등록"}
        </Button>
      </div>
    </form>
  )
}
