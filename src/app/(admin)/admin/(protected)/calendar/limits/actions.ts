"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/shared/lib/auth"
import { createClient } from "@/shared/lib/supabase/server"
import { isValidVolunteerDate, REGULAR_TIME_OPTIONS, volunteerToday } from "@/features/applications/lib/volunteer-operating-hours"

export async function saveVolunteerLimit(
  day: string,
  revision: string | null,
  value: { start: string; end: string; reason: string } | null,
) {
  const auth = await requireAdmin()
  if (!auth.ok) return { error: auth.error }
  if (!isValidVolunteerDate(day) || day < volunteerToday()) return { error: "오늘 이후 날짜를 선택해 주세요." }
  if (value) {
    if (!REGULAR_TIME_OPTIONS.includes(value.start) || !REGULAR_TIME_OPTIONS.includes(value.end) || value.start > value.end) {
      return { error: "제한 시간을 확인해 주세요." }
    }
    if (!value.reason.trim() || value.reason.trim().length > 150) return { error: "공개 사유를 1~150자로 입력해 주세요." }
  }
  const client = await createClient()
  const { error } = await client.rpc("set_volunteer_time_limit", {
    p_day: day,
    p_start: value?.start ?? null,
    p_end: value?.end ?? null,
    p_reason: value?.reason.trim() ?? null,
    p_revision: revision,
  })
  if (error) {
    return { error: error.message.startsWith("제한 설정이 변경") ? error.message : "제한을 처리하지 못했습니다. 다시 시도해 주세요." }
  }
  revalidatePath("/admin/calendar/limits")
  revalidatePath("/admin/calendar")
  revalidatePath("/admin")
  revalidatePath("/calendar")
  revalidatePath("/")
  revalidatePath("/volunteer")
  return { error: null }
}
