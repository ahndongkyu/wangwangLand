import test from "node:test"
import assert from "node:assert/strict"
import { load } from "./helpers/page-review-fixtures.mjs"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
const { getVolunteerTimeOptions, validateVolunteerSchedule } = load("src/features/applications/lib/volunteer-operating-hours.ts")

test("both schedules expose only approved half-hour slots", () => {
  const hours = load("src/features/applications/lib/volunteer-operating-hours.ts")
  const afternoon = ["13:00", "13:30", "14:00", "14:30", "15:00", "15:30", "16:00"]
  const now = new Date("2026-10-01T00:00:00Z")
  assert.deepEqual(Array.from(hours.getVolunteerTimeOptions(["2099-10-10"], now)), ["10:00", "10:30", "11:00", ...afternoon])
  assert.deepEqual(Array.from(hours.getAdoptionTimeOptions(["2099-10-10"], now)), ["11:00", ...afternoon])
  for (const time of ["10:10", "11:30", "12:00", "12:30", "16:10", "16:30", "17:00"]) assert.ok(validateVolunteerSchedule(["2099-10-10"], time, now))
})

test("시간 버튼은 선택한 날짜 전체의 제한을 합쳐 차단하고 공개 사유를 보여준다", () => {
  const hours = load("src/features/applications/lib/volunteer-operating-hours.ts")
  const { VolunteerTimeField } = load("src/features/applications/components/volunteer-time-field.tsx", {
    "../lib/volunteer-operating-hours": hours,
  })
  const selectedDates = ["2099-10-10", "2099-10-11"]
  const limits = [
    {day: selectedDates[0], start_time: "10:00", end_time: "11:00", reason: "단체봉사"},
    {day: selectedDates[1], start_time: "14:00", end_time: "16:00", reason: "보호소 정비"},
  ]
  const options = getVolunteerTimeOptions(selectedDates, new Date(), limits)
  const html = renderToStaticMarkup(React.createElement(VolunteerTimeField, { selectedDates, limits, options, value: "11:00" }))
  assert.match(html, /단체봉사/)
  assert.match(html, /보호소 정비/)
  assert.equal(html.match(/disabled=""/g).length, 8)
  assert.match(html, /name="available_time" value=""/)
  assert.deepEqual(Array.from(options), ["13:00", "13:30"])
  assert.equal(getVolunteerTimeOptions([selectedDates[0]], new Date(), limits).length, 7)
})

test("today's volunteer slots exclude the current and past minute in KST", () => {
  const now = new Date("2026-10-08T04:30:00Z")
  assert.match(validateVolunteerSchedule(["2026-10-08"], "13:00", now), /지난 시간/)
  assert.match(validateVolunteerSchedule(["2026-10-08"], "13:30", now), /지난 시간/)
  assert.equal(validateVolunteerSchedule(["2026-10-08"], "14:00", now), null)
  assert.equal(getVolunteerTimeOptions(["2026-10-08"], now)[0], "14:00")
  assert.equal(getVolunteerTimeOptions(["2026-10-08", "2026-10-09"], now)[0], "14:00")
  assert.equal(getVolunteerTimeOptions(["2026-10-09"], now)[0], "10:00")
})

test("final 16:00 slot closes at exactly 16:00 and KST date rollover remains valid", () => {
  assert.equal(validateVolunteerSchedule(["2026-10-08"], "16:00", new Date("2026-10-08T06:59:59Z")), null)
  assert.equal(getVolunteerTimeOptions(["2026-10-08"], new Date("2026-10-08T07:00:00Z")).length, 0)
  assert.match(validateVolunteerSchedule(["2026-10-08"], "16:00", new Date("2026-10-08T15:00:00Z")), /지난 날짜/)
  assert.equal(validateVolunteerSchedule(["2026-10-09"], "10:00", new Date("2026-10-08T15:00:00Z")), null)
})
