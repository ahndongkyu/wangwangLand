const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

function load(file, mocks = {}, globals = {}) {
  const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText
  const exports = {}
  vm.runInNewContext(code, { exports, require: name => {
    if (name in mocks) return mocks[name]
    if (name === '../../sms/message') return load('src/features/sms/message.ts')
    if (name === '@/features/operation-logs/server') return { recordOperationError: async () => {} }
    throw new Error(`Unexpected dependency: ${name}`)
  }, ...globals })
  return exports
}

const { volunteerSmsKind: kind, buildVolunteerSms: build, buildDetailedVolunteerSms } = load('src/features/applications/lib/volunteer-sms.ts')

test('application cancellations and rejections notify once, even before schedule confirmation', () => {
  assert.equal(kind('접수', '승인', 1, false), 'confirmed')
  assert.equal(kind('승인', '승인', 1, false), 'confirmed')
  assert.equal(kind('일정변경요청', '승인', 1, false), 'rescheduled')
  for (const prev of ['접수', '검토중', '승인', '일정변경요청']) {
    assert.equal(kind(prev, '취소', 0, false), 'cancelled')
    assert.equal(kind(prev, '반려', 0, false), 'rejected')
  }
})

test('no SMS for unchanged status, review or reschedule rejection', () => {
  for (const prev of ['접수', '검토중', '승인', '반려', '취소']) {
    for (const next of ['접수', '검토중', prev]) assert.equal(kind(prev, next, 0, false), null)
  }
  assert.equal(kind('접수', '승인', 0, false), null)
  assert.equal(kind('일정변경요청', '승인', 0, true), null)
  assert.equal(kind('일정변경요청', '승인', 1, true), null)
})

test('decision SMS includes the reason at 90 bytes and falls back to the full reason on My Page above that', () => {
  for (const kind of ['cancelled', 'rejected']) {
    const example = build(kind, [], 1, '일정 겹침')
    assert.match(example.text, /사유: 일정 겹침$/)
    assert.equal(example.type, 'SMS')
    const exact = 'x'.repeat(90 - build(kind, [], 1, 'x').bytes + 1)
    assert.equal(build(kind, [], 1, exact).bytes, 90)
    assert.equal(build(kind, [], 1, exact).includeReason, true)
    for (const reason of [exact + 'x', '보호소 사정 🐾']) {
      const fallback = build(kind, [], 1, reason)
      assert.equal(fallback.includeReason, false)
      assert.ok(fallback.bytes <= 90)
      assert.match(fallback.text, /사유는 마이페이지에서 확인해 주세요/)
    }
  }
})

test('explicit detailed LMS includes correct Korean date, party size and application link', () => {
  const message = buildDetailedVolunteerSms('홍길동', ['2026-10-20T07:50:00Z'], 3, 'http://pf.kakao.com/_iTmxbX/chat')
  assert.equal(message.type, 'LMS')
  assert.ok(message.text.includes('2026.10.20(화) 16:50'))
  assert.ok(message.text.includes('참여 인원: 3명'))
  assert.ok(message.text.includes('https://wangwangland.kr/my/applications'))
  assert.ok(message.text.endsWith('http://pf.kakao.com/_iTmxbX/chat'))
  assert.ok(message.text.includes('일정 변경·취소 요청은 홈페이지에서 가능합니다.'))
})

test('short messages show the earliest visit and the count of remaining unique dates', () => {
  const dates = ['2026-10-25T01:00:00Z', '2026-10-24T06:00:00Z', '2026-10-25T01:00:00Z']
  const message = build('rescheduled', dates, 2)
  assert.equal(message.text, '[왕왕랜드] 봉사 일정 변경 10/24 15:00 외 1일\n전체 일정은 마이페이지에서 확인해 주세요.')
  assert.equal(message.type, 'SMS')
  assert.throws(() => build('rescheduled', [], 2))
})

test('approval, changes and cancellations stay under the SMS byte limit', () => {
  const starts = Array.from({length: 30}, (_, i) => new Date(Date.UTC(2026, 11, 1 + i, 7)).toISOString())
  for (const kind of ['confirmed', 'rescheduled', 'cancelled']) {
    for (const dates of [starts.slice(0, 1), starts]) {
      const message = build(kind, dates, 30)
      assert.equal(message.type, 'SMS')
      assert.ok([...message.text].reduce((sum, c) => sum + (c.charCodeAt(0) > 127 ? 2 : 1), 0) <= 90)
    }
  }
  assert.equal(build('cancelled', [], 1).text, '[왕왕랜드] 봉사 일정이 취소됐어요.\n사유는 마이페이지에서 확인해 주세요.')
})
test('provider delivery state changes on subsequent uncached reads without sending messages', async () => {
  let code = '2000'
  const sms = load('src/features/sms/index.ts', {
    'server-only': {}, crypto: {randomBytes: () => ({toString: () => 'salt'}), createHmac: () => ({update: () => ({digest: () => 'signature'})})},
    '@/shared/lib/supabase/admin': {}, '@/shared/lib/auth': {requireAdmin: async () => ({ok:true})},
  }, {process: {env:{SOLAPI_API_KEY:'test', SOLAPI_API_SECRET:'test'}}, URLSearchParams, AbortSignal,
    fetch: async (url, options) => {
      assert.ok(url.includes('/messages/v4/list?'))
      assert.equal(options.cache, 'no-store')
      return {ok:true, json:async () => ({messageList:{one:{statusCode:code}}})}
    },
  })
  assert.equal((await sms.getSmsDeliveryReports(['one'])).reports.one.statusCode, '2000')
  code = '4000'
  assert.equal((await sms.getSmsDeliveryReports(['one'])).reports.one.statusCode, '4000')
  assert.ok((await sms.getSmsDeliveryReports(['missing'])).error)
})

test('polling refreshes visible tab, pauses hidden/pending, and cleans up listeners', () => {
  for (const pending of [false, true]) {
    let callback, cleanup, refreshed = 0, removed = 0
    const document = {hidden:false, addEventListener: (event, fn) => {assert.equal(event,'visibilitychange'); callback = fn}, removeEventListener: () => removed++}
    const {SmsAutoRefresh} = load('src/features/sms/auto-refresh.tsx', {
      react: {useEffect: fn => {cleanup = fn()}, useTransition: () => [pending, fn => fn()]},
      'next/navigation': {useRouter: () => ({refresh: () => refreshed++})},
      'react/jsx-runtime': {jsx: () => null, jsxs: () => null},
    }, {document, window:{setInterval: (fn, ms) => {assert.equal(ms,15000); callback = fn; return 1}, clearInterval: () => removed++}})
    SmsAutoRefresh()
    callback()
    assert.equal(refreshed, pending ? 0 : 1)
    document.hidden = true
    callback()
    assert.equal(refreshed, pending ? 0 : 1)
    cleanup()
    assert.equal(removed, 2)
  }
})

test('volunteer SMS policy is retained; adoption uses persisted workflow events', () => {
  const source = fs.readFileSync(path.join(__dirname, '../src/features/applications/api/mutations.ts'), 'utf8')
  assert.equal((source.match(/await sendSms\(/g) || []).length, 1)
  const adoption = source.slice(source.indexOf('export async function updateAdoptionApplication'), source.indexOf('function pushTitleForStatus'))
  assert.ok(adoption.includes('processAdoption'))
  assert.ok(!adoption.includes('sendSms'))
  const workflow = fs.readFileSync(path.join(__dirname, '../src/features/applications/api/adoption-workflow.ts'), 'utf8')
  assert.ok(workflow.includes('sendPushToUser'))
  assert.ok(workflow.includes('dispatchAdoptionSms'))
})
