"use client"

import Link from "next/link"
import { usePostDraftKey, clearPostDraft } from "@/shared/hooks/use-post-draft-key"
import { useSaveFeedback } from "@/shared/lib/use-save-feedback"
import { useRef, useState } from "react"

import { createNotice, updateNotice } from "../api/mutations"
import { ExpenseAttachmentUploader } from "./expense-attachment-uploader"
import { RichTextEditor } from "@/shared/components/rich-text-editor"
import { Button } from "@/shared/components/ui/button"
import { Checkbox } from "@/shared/components/ui/checkbox"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import { cn } from "@/shared/lib/utils"
import type { Notice, NoticeBoardType } from "@/shared/types/database"

interface Props {
  notice?: Notice
  boardType?: NoticeBoardType
  cancelHref?: string
}

const PRESET_TYPES = ["공지", "이벤트", "모집"] as const
type PresetType = (typeof PRESET_TYPES)[number]

/** 기존 제목에서 prefix 감지 후 분리 */
function splitPrefix(title: string): { type: string; body: string; customPrefix: string } {
  const match = title.match(/^\[(.+?)\]\s*/)
  if (!match) return { type: "", body: title, customPrefix: "" }
  const tag = match[1]
  const isPreset = PRESET_TYPES.includes(tag as PresetType)
  return {
    type: isPreset ? tag : "직접입력",
    customPrefix: isPreset ? "" : tag,
    body: title.slice(match[0].length),
  }
}

const selectClass =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"

function editorContent(content: string, isExpense: boolean) {
  if (!isExpense || /<\/?[a-z][\s\S]*>/i.test(content)) return content
  return content.split(/\r?\n/).map((line) => `<p>${line.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")}</p>`).join("")
}

export function NoticeForm({ notice, boardType = "notice", cancelHref = "/admin/notices" }: Props) {
  const [attachmentsUploading, setAttachmentsUploading] = useState(false)
  const [imagesUploading, setImagesUploading] = useState(false)
  const imagesUploadingRef = useRef(false)
  const attachmentsUploadingRef = useRef(false)
  const [homeVisible, setHomeVisible] = useState(notice?.home_visible ?? false)
  const [error, setError] = useState<string | null>(null)
  const draftKey = usePostDraftKey(boardType, notice?.id)
  const { save, pending, completed } = useSaveFeedback(setError)
  const isEdit = Boolean(notice)
  const isPublished = Boolean(notice?.published_at)
  const isExpense = boardType === "expense"

  // 공지 유형 초기값 (수정 모드: 기존 제목에서 파싱)
  const initial = notice && !isExpense ? splitPrefix(notice.title) : { type: "", body: notice?.title ?? "", customPrefix: "" }
  const [noticeType, setNoticeType] = useState(initial.type)   // "", "공지", "이벤트", "직접입력"
  const [customPrefix, setCustomPrefix] = useState(
    initial.customPrefix
  )

  // 실제 prefix 문자열
  const resolvedPrefix =
    noticeType === "직접입력"
      ? customPrefix.trim()
      : noticeType              // "공지" | "이벤트" | ""

  const initialContent = editorContent(notice?.content ?? "", isExpense)
  const contentRef = useRef<string>(initialContent)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (imagesUploadingRef.current || attachmentsUploadingRef.current) {
      setError("이미지와 첨부파일 업로드가 끝난 후 저장해주세요.")
      return
    }
    const formData = new FormData(e.currentTarget)
    formData.set("content", contentRef.current)
    await save(() => isEdit && notice
      ? updateNotice(notice.id, formData, boardType)
      : createNotice(formData, boardType), "게시글이 저장되었습니다.", cancelHref, () => clearPostDraft(draftKey))
  }

  if (completed) return <p role="status">저장되었습니다. 목록으로 이동합니다.</p>

  return (
    <form onSubmit={handleSubmit} className="space-y-6">

      {/* 상단 저장 버튼 */}
      <div className={cn("flex-wrap items-center justify-end gap-4 border-b border-border pb-4", isExpense ? "flex" : "hidden md:flex")}>
        {isExpense && (
          <div className="flex min-h-touch items-center gap-2.5">
            <Label htmlFor="home_visible">공개</Label>
            <button
              id="home_visible"
              type="button"
              role="switch"
              aria-checked={homeVisible}
              aria-label="지출 내역 공개"
              onClick={() => setHomeVisible((current) => !current)}
              className={cn(
                "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                homeVisible ? "bg-primary" : "bg-muted-foreground/30"
              )}
            >
              <span className={cn("pointer-events-none block size-5 rounded-full bg-white shadow-sm transition-transform", homeVisible ? "translate-x-5" : "translate-x-0.5")} />
            </button>
            <input type="hidden" name="home_visible" value={homeVisible ? "on" : "off"} />
          </div>
        )}
        <Link href={cancelHref} className="hidden min-h-touch items-center text-sm text-muted-foreground hover:text-foreground md:inline-flex">
          취소
        </Link>
        <Button type="submit" className="hidden min-h-touch md:inline-flex" disabled={pending || attachmentsUploading || imagesUploading}>
          {imagesUploading ? "이미지 업로드 중…" : attachmentsUploading ? "첨부파일 업로드 중…" : pending ? "저장 중..." : isEdit ? "수정" : "등록"}
        </Button>
      </div>

      {/* 공지 유형 */}
      {!isExpense && <div className="space-y-1.5">
        <Label htmlFor="notice_type">공지 유형</Label>
        <div className="flex items-center gap-2">
          <select
            id="notice_type"
            name="notice_type"
            value={noticeType}
            onChange={(e) => setNoticeType(e.target.value)}
            className={cn(selectClass, "max-w-[180px]")}
          >
            <option value="">없음</option>
            <option value="공지">공지</option>
            <option value="이벤트">이벤트</option>
            <option value="모집">모집</option>
            <option value="직접입력">직접입력</option>
          </select>
          {noticeType === "직접입력" && (
            <Input
              placeholder="유형 직접 입력 (예: 긴급)"
              value={customPrefix}
              onChange={(e) => setCustomPrefix(e.target.value)}
              className="max-w-[200px]"
            />
          )}
          {resolvedPrefix && (
            <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-bold text-primary">
              [{resolvedPrefix}]
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          선택 시 제목 앞에 <strong>[유형]</strong> 태그가 자동으로 붙습니다.
        </p>
      </div>}

      {/* 제목 */}
      <div className="space-y-1.5">
        <Label htmlFor="title">제목 *</Label>
        <div className="flex items-center gap-2">
          {!isExpense && resolvedPrefix && (
            <span className="shrink-0 rounded-md border border-border bg-secondary px-3 py-2 text-sm font-semibold text-foreground">
              [{resolvedPrefix}]
            </span>
          )}
          <Input
            id="title"
            name="title"
            required
            defaultValue={initial.body || (notice?.title ?? "")}
            placeholder={isExpense ? "예: 2026년 9월 지출 내역" : "공지 제목"}
            className="flex-1"
          />
        </div>
        {!isExpense && <input type="hidden" name="notice_prefix" value={resolvedPrefix} />}
      </div>

      {/* 내용 */}
      <div className="space-y-1.5">
        <Label>{isExpense ? "내용" : "내용 *"}</Label>
        <RichTextEditor
          draftKey={draftKey}
              name="content"
              defaultValue={initialContent}
              placeholder={isExpense ? "지출 내역 본문을 입력하세요." : "공지 본문을 입력하세요."}
              folder={isExpense ? "expense-reports" : "notices"}
              privateUpload={isExpense}
              onUploadingChange={(value) => { imagesUploadingRef.current = value; setImagesUploading(value) }}
              onChange={(html) => { contentRef.current = html }}
            />
            {!isExpense && (
            <p className="text-xs text-muted-foreground">
              본문에 삽입된 첫 번째 이미지가 목록 썸네일로 자동 사용됩니다.
            </p>
            )}
      </div>

      {isExpense && <ExpenseAttachmentUploader defaultValue={notice?.attachments ?? []} onUploadingChange={(value) => { attachmentsUploadingRef.current = value; setAttachmentsUploading(value) }} />}

      {/* 옵션 */}
      {!isExpense && <div className="flex flex-col gap-1 rounded-panel border border-border bg-secondary/30 p-gutter sm:flex-row sm:items-center sm:gap-6">
        <label htmlFor="is_pinned" className="flex min-h-touch cursor-pointer items-center gap-2 text-sm">
          <Checkbox
            id="is_pinned"
            name="is_pinned"
            defaultChecked={notice?.is_pinned ?? false}
          />
          상단 고정
        </label>
        <label htmlFor="publish" className="flex min-h-touch cursor-pointer items-center gap-2 text-sm">
          <Checkbox
            id="publish"
            name="publish"
            defaultChecked={isEdit ? isPublished : true}
          />
          {isEdit
            ? isPublished ? "공개 유지" : "공개로 전환"
            : "바로 공개 (체크 해제 시 임시저장)"}
        </label>
      </div>}

      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <Link href={cancelHref} className="inline-flex min-h-touch flex-1 items-center justify-center rounded-panel border border-border px-3 text-sm hover:bg-muted md:flex-none">
          취소
        </Link>
        <Button type="submit" className="min-h-control flex-[2] rounded-panel text-base font-semibold md:flex-none md:px-6" disabled={pending || attachmentsUploading || imagesUploading}>
          {imagesUploading ? "이미지 업로드 중…" : attachmentsUploading ? "첨부파일 업로드 중…" : pending ? "저장 중..." : isEdit ? "수정" : "등록"}
        </Button>
      </div>
    </form>
  )
}
