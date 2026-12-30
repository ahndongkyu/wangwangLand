import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import vm from "node:vm"
import crypto from "node:crypto"
import ts from "typescript"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { load } from "./helpers/page-review-fixtures.mjs"

function fixture({ authorized = true, configured = true, logFails = false, response, networkError = false } = {}) {
  const calls = []
  const requestIds = new Set()
  const exports = {}
  const imports = {
    "@/features/operation-logs/server": { recordOperationError: async () => {} },
    "server-only": {}, crypto: { default: crypto },
    "@/shared/lib/auth": { requireAdmin: async () => ({ ok: authorized, userId: "staff", error: "권한 없음" }) },
    "@/shared/lib/supabase/admin": { createAdminClient: () => ({ from(table) {
      assert.equal(table, "sms_delivery_logs")
      return {
        insert(value) { calls.push(["insert", value]); return this },
        select() { return this },
        single: async () => {
          const id = calls.at(-1)[1].id
          if (id && requestIds.has(id)) return { data: null, error: { code: "23505" } }
          if (id) requestIds.add(id)
          return { data: logFails ? null : { id: id || "log" }, error: logFails ? {} : null }
        },
        update(value) { calls.push(["update", value]); return this },
        eq: async () => ({ error: null }),
      }
    } }) },
  }
  const source = ts.transpileModule(fs.readFileSync("src/features/sms/index.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  vm.runInNewContext(source, {
    exports, Date, URLSearchParams, AbortSignal, console,
    process: { env: configured ? { SOLAPI_API_KEY: "test", SOLAPI_API_SECRET: "test", SOLAPI_SENDER_NUMBER: "01000000000" } : {} },
    require: name => { assert.ok(name in imports, name); return imports[name] },
    fetch: async (url, options) => {
      calls.push(["fetch", url, options])
      if (networkError) throw Error("Network interrupted")
      return typeof response === "function" ? response(url, options) : response ?? { ok: true, json: async () => ({ messageList: [{ messageId: "provider-id", statusCode: "2000" }] }) }
    },
  })
  return { api: exports, calls }
}

test("SMS never sends without permission or a persisted request record", async () => {
  for (const options of [{ authorized: false }, { logFails: true }, { configured: false }]) {
    const { api, calls } = fixture(options)
    assert.equal((await api.sendSms("010-0000-0000", "본문")).ok, false)
    assert.equal(calls.some(([kind]) => kind === "fetch"), false)
  }
})

test("manual messages verify staff and current applicant phone, then send a request only once", async () => {
  const { api, calls } = fixture()
  const input = {
    applicationType: "volunteer", applicationId: crypto.randomUUID(), requestId: crypto.randomUUID(),
    expectedPhone: "010-0000-0000", text: "봉사 일정 안내",
  }
  let authorized = false
  const { sendApplicantSms } = load("src/features/sms/actions.ts", {
    "@/shared/lib/auth": { requireAdmin: async () => ({ ok: authorized, userId: "staff", error: "권한 없음" }) },
    "@/shared/lib/supabase/admin": { createAdminClient: () => ({ from(table) {
      assert.equal(table, "volunteer_applications")
      return {
        select() { return this },
        eq(key, value) { assert.equal(key, "id"); assert.equal(value, input.applicationId); return this },
        maybeSingle: async () => ({ data: { applicant_name: "신청자", phone: input.expectedPhone } }),
      }
    } }) },
    "@/shared/lib/validation": load("src/shared/lib/validation.ts"),
    "@/features/operation-logs/diagnostics": { validId: value => typeof value === "string" && value.length === 36 },
    "./index": api, "./message": load("src/features/sms/message.ts"),
  })
  assert.equal((await sendApplicantSms(input)).ok, false)
  authorized = true
  for (const patch of [{ expectedPhone: "010-1111-1111" }, { text: "  " }, { text: "가".repeat(1001) }]) {
    assert.equal((await sendApplicantSms({ ...input, ...patch })).ok, false)
  }
  assert.equal(calls.length, 0)
  const results = await Promise.all([sendApplicantSms(input), sendApplicantSms(input)])
  assert.equal(results.filter(result => result.ok).length, 1)
  const requests = calls.filter(([kind]) => kind === "fetch")
  assert.equal(requests.length, 1)
  const message = JSON.parse(requests[0][2].body).messages[0]
  assert.equal(message.to, "01000000000")
  assert.equal(message.type, "SMS")
  assert.equal(calls[0][1].created_by, "staff")
  assert.equal(calls[0][1].application_id, input.applicationId)
})

test("manual message preview and send type agree at SMS and LMS limits", () => {
  const { prepareSmsMessage } = load("src/features/sms/message.ts")
  assert.equal(prepareSmsMessage("가".repeat(45)).type, "SMS")
  assert.equal(prepareSmsMessage("가".repeat(45) + "!").type, "LMS")
  assert.equal(prepareSmsMessage("가".repeat(1000)).error, "")
  assert.ok(prepareSmsMessage("가".repeat(1000) + "!").error)
  assert.equal(prepareSmsMessage("가\r\n나").bytes, 5)
})

test("SMS sends once and records provider ID, not delivery success", async () => {
  const { api, calls } = fixture()
  assert.equal((await api.sendSms("010-0000-0000", "본문", { applicationId: "app", applicationType: "volunteer", recipientName: "신청자" })).ok, true)
  assert.equal(calls[0][0], "insert")
  assert.equal(calls[0][1].application_id, "app")
  const requests = calls.filter(([kind]) => kind === "fetch")
  assert.equal(requests.length, 1)
  assert.equal(JSON.parse(requests[0][2].body).messages[0].to, "01000000000")
  assert.equal(calls.at(-1)[1].state, "accepted")
  assert.equal(calls.at(-1)[1].provider_message_id, "provider-id")
})

test("SMS distinguishes rejected and ambiguous requests without retries", async () => {
  for (const [options, state] of [
    [{ networkError: true }, "unknown"],
    [{ response: { ok: false, status: 403 } }, "failed"],
    [{ response: { ok: true, json: async () => ({ failedMessageList: [{ statusMessage: "발신번호 미등록" }] }) } }, "failed"],
    [{ response: { ok: true, json: async () => ({}) } }, "unknown"],
  ]) {
    const { api, calls } = fixture(options)
    assert.equal((await api.sendSms("01000000000", "본문")).ok, false)
    assert.equal(calls.at(-1)[1].state, state)
    assert.equal(calls.filter(([kind]) => kind === "fetch").length, 1)
  }
})

test("provider result lookup requires staff and does not write or send", async () => {
  const denied = fixture({ authorized: false })
  assert.ok((await denied.api.getSmsDeliveryReports(["message"])).error)
  assert.equal(denied.calls.length, 0)
  const allowed = fixture({ response: { ok: true, json: async () => ({ messageList: { message: { statusCode: "4000" } } }) } })
  assert.equal((await allowed.api.getSmsDeliveryReports(["message"])).reports.message.statusCode, "4000")
  assert.equal(allowed.calls.length, 1)
  assert.match(allowed.calls[0][1], /messages\/v4\/list/)
})

test("empty batch falls back to exact-ID reads and resolves delivery without writes", async () => {
  const { api, calls } = fixture({ response: async (url, options) => {
    const params = new URL(url).searchParams
    assert.equal(options.cache, "no-store")
    if (params.has("messageIds")) return { ok: true, json: async () => ({ messageList: {} }) }
    assert.equal(options.method, "GET")
    assert.equal(params.get("criteria"), "messageId")
    assert.equal(params.get("cond"), "eq")
    assert.equal(params.get("limit"), "1")
    const id = params.get("value")
    return { ok: true, json: async () => ({ messageList: { [id]: { messageId: id, statusCode: 4000 } } }) }
  } })
  const result = await api.getSmsDeliveryReports(["one", "two", "one"])
  assert.equal(result.error, undefined)
  assert.equal(result.reports.one.statusCode, "4000")
  assert.equal(result.reports.two.statusCode, "4000")
  assert.equal(calls.length, 3)
  assert.ok(calls.every(([kind]) => kind === "fetch"))
})

test("only missing results are queried and partial failures preserve known delivery", async () => {
  const { api, calls } = fixture({ response: async url => {
    const params = new URL(url).searchParams
    if (params.has("messageIds")) return { ok: true, json: async () => ({ messageList: { one: { statusCode: "4000" } } }) }
    assert.equal(params.get("value"), "two")
    throw Error("Timeout")
  } })
  const result = await api.getSmsDeliveryReports(["one", "two"])
  assert.equal(result.reports.one.statusCode, "4000")
  assert.equal(result.reports.two, undefined)
  assert.ok(result.error)
  assert.equal(calls.length, 2)
})

test("empty, unrelated, malformed or rejected single results stay unconfirmed", async () => {
  for (const single of [
    { ok: false }, { ok: true, json: async () => ({ messageList: {} }) },
    { ok: true, json: async () => ({ messageList: { other: { statusCode: "4000" } } }) },
    { ok: true, json: async () => ({ messageList: { one: { messageId: "other", statusCode: "4000" } } }) },
    { ok: true, json: async () => { throw Error("invalid json") } },
  ]) {
    const { api } = fixture({ response: url => new URL(url).searchParams.has("messageIds") ? { ok: true, json: async () => ({ messageList: {} }) } : single })
    const result = await api.getSmsDeliveryReports(["one"])
    assert.ok(result.error)
    assert.equal(result.reports.one, undefined)
  }
})

test("batch HTTP failure does not multiply authentication or provider errors into retries", async () => {
  const { api, calls } = fixture({ response: { ok: false, status: 401 } })
  assert.ok((await api.getSmsDeliveryReports(["one", "two"])).error)
  assert.equal(calls.length, 1)
})

test("fallback limits concurrent reads to four and caps a page at twenty unique IDs", async () => {
  let active = 0, peak = 0
  const { api, calls } = fixture({ response: async url => {
    const params = new URL(url).searchParams
    if (params.has("messageIds")) return { ok: true, json: async () => ({ messageList: {} }) }
    active++; peak = Math.max(peak, active)
    await new Promise(resolve => setImmediate(resolve))
    active--
    return { ok: true, json: async () => ({ messageList: { [params.get("value")]: { statusCode: "4000" } } }) }
  } })
  const result = await api.getSmsDeliveryReports(Array.from({ length: 25 }, (_, i) => `id${i}`))
  assert.equal(peak, 4)
  assert.equal(calls.length, 21)
  assert.equal(Object.keys(result.reports).length, 20)
})

test("SMS navigation belongs to system management for both member roles", () => {
  const source = fs.readFileSync("src/app/(admin)/admin/(protected)/_components/admin-header.tsx", "utf8") + "\nexports.groups = buildNavGroups;"
  const exports = {}
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, { exports, require: () => ({}) })
  for (const top of [true, false]) {
    const groups = exports.groups(top)
    assert.ok(!groups.find(g => g.label === "회원 관리").items.some(i => i.href === "/admin/sms"))
    assert.deepEqual(Array.from(groups.find(g => g.label === "시스템 관리").items, i => i.label), ["SMS 발송 내역", ...(top ? ["오류 로그", "점검 모드"] : [])])
  }
  assert.equal(fs.existsSync("src/features/sms/diagnose.ts"), false)
  assert.equal(fs.existsSync("src/features/sms/diagnostic-panel.tsx"), false)
})

test("approval template uses confirmed KST visits and the approved copy", () => {
  const { buildDetailedVolunteerSms } = load("src/features/applications/lib/volunteer-sms.ts")
  const message = buildDetailedVolunteerSms("홍길동", ["2026-10-18T04:00:00Z"], 3, "http://pf.kakao.com/_iTmxbX/chat")
  assert.equal(message.type, "LMS")
  assert.match(message.text, /2026\.10\.18\(일\) 13:00/)
  assert.match(message.text, /참여 인원: 3명/)
  assert.match(message.text, /일정 변경·취소 요청은 홈페이지에서 가능합니다/)
  assert.match(message.text, /https:\/\/wangwangland.kr\/my\/applications/)
  assert.match(message.text, /http:\/\/pf.kakao.com\/_iTmxbX\/chat$/)
  assert.throws(() => buildDetailedVolunteerSms("신청자", [], 1, ""))
})

test("SMS history renders delivery status and detail links without message bodies", async () => {
  for (const failed of [false, true]) {
    const page = load("src/app/(admin)/admin/(protected)/sms/page.tsx", {
      "@/features/sms/auto-refresh": { SmsAutoRefresh: () => null },
      "next/link": { default: ({ children, ...props }) => React.createElement("a", props, children) },
      "@/shared/lib/auth": { requireAdmin: async () => ({ ok: true }) },
      "@/shared/lib/utils": { formatShortDateTime: () => "26.10.08 09:00" },
      "@/features/sms/presentation": load("src/features/sms/presentation.ts"),
      "@/features/sms": { getSmsDeliveryReports: async () => ({ reports: { message: { statusCode: "4000", reason: "정상 처리" } } }) },
      "@/shared/lib/supabase/admin": { createAdminClient: () => ({ from() {
        return { select() { return this }, order() { return this }, range: async () => ({ error: failed ? {} : null, count: failed ? 0 : 21,
          data: failed ? null : [{ id: "log", created_at: "2026-10-08", recipient_name: "신청자", recipient_phone: "01000000000", message: "문자 본문", state: "accepted", provider_message_id: "message", application_type: "volunteer", application_id: "app" }],
        }) }
      } }) },
    }).default
    const html = renderToStaticMarkup(await page({ searchParams: Promise.resolve({}) }))
    if (failed) {
      assert.match(html, /role="alert"/)
      assert.doesNotMatch(html, /기록된 문자 발송 내역이 없습니다/)
    } else {
      assert.match(html, />완료<\/span>/)
      assert.match(html, /26\.10\.08 09:00/)
      assert.doesNotMatch(html, /<details/)
      assert.doesNotMatch(html, /문자 본문/)
      assert.match(html, /\/admin\/sms\/log\?page=1/)
      assert.match(html, /\/admin\/sms\?page=2/)
      assert.doesNotMatch(html, /<details[^>]*\sopen(?:=""|\s|>)/)
      assert.match(html, /<span>수신자<\/span><span class="text-center">전화번호<\/span><span class="text-center">발송 일시<\/span><span class="text-center">발송 상태<\/span>/)
      const summary = html.match(/<a href="\/admin\/sms\/log[^>]*>([\s\S]*?)<\/a>/)[1]
      const labels = ["수신자 ", "전화번호 ", "발송 일시 ", "발송 상태 ", "상세"]
      const positions = labels.map(label => summary.indexOf(label))
      assert.ok(positions.every((position, index) => position >= 0 && (index === 0 || position > positions[index - 1])))
    }
  }
})
