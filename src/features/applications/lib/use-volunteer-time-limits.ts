"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/shared/lib/supabase/client"
import { getVolunteerTimeOptions, volunteerFormLastDate, volunteerToday, type VolunteerTimeLimit } from "./volunteer-operating-hours"

export function useVolunteerTimeLimits(from: string, to: string) {
  const key = from + ":" + to
  const [result, setResult] = useState<{ key: string; limits: VolunteerTimeLimit[]; error: boolean }>()
  useEffect(() => {
    let request = 0
    async function refresh() {
      const current = ++request
      try {
        const { data, error } = await createClient().from("volunteer_time_limits")
          .select("day,start_time,end_time,reason,revision").gte("day", from).lte("day", to)
        if (error) throw error
        if (current === request) setResult({ key, limits: data, error: false })
      } catch {
        if (current === request) setResult({ key, limits: [], error: true })
      }
    }
    void refresh()
    window.addEventListener("focus", refresh)
    return () => {
      request++
      window.removeEventListener("focus", refresh)
    }
  }, [from, to, key])
  return result?.key === key ? { ...result, pending: false } : { limits: [], pending: true, error: false }
}

export function useVolunteerSchedule(initialDates: string[], initialTime = "") {
  const [selectedDates, setSelectedDates] = useState(initialDates)
  const [selectedTime, setSelectedTime] = useState(initialTime)
  // 날짜 선택기는 이번 달과 다음 달을 표시한다. 수정 시 이전에 저장한 날짜도 조회한다.
  const today = volunteerToday()
  const last = volunteerFormLastDate(today)
  const dates = [today.slice(0, 7) + "-01", last, ...selectedDates].sort()
  const { limits, pending, error } = useVolunteerTimeLimits(dates[0], dates[dates.length - 1])
  const options = pending || error ? [] : getVolunteerTimeOptions(selectedDates, new Date(), limits)
  const visitTime = options.includes(selectedTime) ? selectedTime : ""

  function changeDates(next: string[]) {
    setSelectedDates(next)
    if (!getVolunteerTimeOptions(next, new Date(), limits).includes(visitTime)) setSelectedTime("")
  }

  return { selectedDates, changeDates, visitTime, setSelectedTime, limits, options, pending, error }
}
