// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用峰值与冲突容量冒烟：公开提交并发、同手机号并发去重、生成任务并发。
// 用法：E2E_ADMIN_PASSWORD=... node scripts/gen-app-capacity-peak.mjs
// 只写测试数据（手机号统一 199 前缀），生成任务写在一次性测试应用；结束后打印清理 SQL。
import fs from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// 仓库根一律由脚本自身位置推导，禁止写死盘符（AGENTS.md §17 ⑤）。
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

const API = (process.env.GEN_APP_API ?? 'http://127.0.0.1:8900').replace(/\/+$/, '')
const TENANT = process.env.GEN_APP_TENANT ?? 'aizhihui'
const APP_ID = process.env.GEN_APP_APP_ID ?? '1b1ed8e7-ffec-455b-965d-6cda7ad7db43'
const CODE = process.env.GEN_APP_CODE ?? 'zdb8ms'
const COLLECTION = process.env.GEN_APP_COLLECTION ?? 'signups'
const PASSWORD = process.env.E2E_ADMIN_PASSWORD
if (!PASSWORD) throw new Error('E2E_ADMIN_PASSWORD is required')

const SUBMIT_N = Number(process.env.SUBMIT_N ?? 100)
const DUP_N = Number(process.env.DUP_N ?? 20)
const GEN_N = Number(process.env.GEN_N ?? 20)

async function login() {
  const res = await fetch(`${API}/api/auth/login/username`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: PASSWORD }),
  })
  const body = await res.json().catch(() => null)
  if (!res.ok || !body?.data?.accessToken) throw new Error(`login failed: ${res.status}`)
  return body.data.accessToken
}
const token = await login()
const headers = { authorization: `Bearer ${token}`, 'x-tenant-id': TENANT, 'content-type': 'application/json' }

const results = []
const record = (name, ok, detail) => results.push({ name, ok, detail })
const now = Date.now()

function phone(i) {
  return `199${String(i).padStart(8, '0')}`
}
function payload(i) {
  return { data: { childName: `容量测试${i}`, phone: phone(i), age: 6, lunch: i % 2 === 0 } }
}

async function timedFetch(url, init) {
  const start = performance.now()
  const res = await fetch(url, init)
  return { status: res.status, ms: performance.now() - start, body: await res.json().catch(() => null) }
}

function percentile(values, p) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  return Math.round(sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))])
}

// 1) 100 个不同手机号并发公开提交
{
  const tasks = Array.from({ length: SUBMIT_N }, (_, i) =>
    timedFetch(`${API}/api/public/gen-apps/${CODE}/records/${COLLECTION}`, {
      method: 'POST', headers, body: JSON.stringify(payload(i + 1)),
    }).then((r) => ({ ...r, i: i + 1 })),
  )
  const rows = await Promise.all(tasks)
  const ok = rows.filter((r) => r.status === 201 || r.status === 200).length
  const conflict = rows.filter((r) => r.status === 409).length
  const failed = rows.filter((r) => ![200, 201, 409].includes(r.status))
  record('unique_submit_peak', failed.length === 0, {
    requested: SUBMIT_N, ok, conflict409: conflict,
    failed: failed.length, failedSamples: failed.slice(0, 5).map((r) => ({ status: r.status, ms: Math.round(r.ms), msg: r.body?.message })),
    p50: percentile(rows.map((r) => r.ms), 50), p95: percentile(rows.map((r) => r.ms), 95), p99: percentile(rows.map((r) => r.ms), 99),
  })
}

// 2) 同一手机号 20 并发，必须只有 1 条成功，其余 409
{
  const duplicatePhone = phone(999999)
  const duplicatePayload = { data: { childName: '重复提交测试', phone: duplicatePhone, age: 6, lunch: false } }
  const rows = await Promise.all(Array.from({ length: DUP_N }, () =>
    timedFetch(`${API}/api/public/gen-apps/${CODE}/records/${COLLECTION}`, {
      method: 'POST', headers, body: JSON.stringify(duplicatePayload),
    }),
  ))
  const created = rows.filter((r) => r.status === 201 || r.status === 200).length
  const conflict = rows.filter((r) => r.status === 409).length
  const failed = rows.filter((r) => ![200, 201, 409].includes(r.status))
  record('duplicate_phone_race', created <= 1 && failed.length === 0 && conflict >= DUP_N - 1, {
    requested: DUP_N, created, conflict409: conflict, failed: failed.length,
    p95: percentile(rows.map((r) => r.ms), 95),
  })
  record('duplicate_cleanup_phone', true, duplicatePhone)
}

// 3) 一次性测试应用 + 20 并发生成
let testAppId = null
{
  const create = await timedFetch(`${API}/api/gen-apps`, {
    method: 'POST', headers,
    body: JSON.stringify({ name: `容量测试应用-${now}`, slug: `capacity-${now}` }),
  })
  testAppId = create.body?.data?.id ?? null
  record('create_test_app', create.status === 200 || create.status === 201, { status: create.status, appId: testAppId })
}

if (testAppId) {
  const tasks = Array.from({ length: GEN_N }, (_, i) =>
    timedFetch(`${API}/api/gen-apps/${testAppId}/generate`, {
      method: 'POST', headers,
      body: JSON.stringify({ prompt: `生成第 ${i + 1} 个容量测试页面，包含标题和一段说明`, mode: 'replace' }),
    }),
  )
  const rows = await Promise.all(tasks)
  const ok = rows.filter((r) => r.status === 200 || r.status === 201).length
  const failed = rows.filter((r) => ![200, 201].includes(r.status))
  record('generation_concurrency', failed.length === 0, {
    requested: GEN_N, ok, failed: failed.length,
    failedSamples: failed.slice(0, 5).map((r) => ({ status: r.status, ms: Math.round(r.ms), msg: r.body?.message })),
    p50: percentile(rows.map((r) => r.ms), 50), p95: percentile(rows.map((r) => r.ms), 95), p99: percentile(rows.map((r) => r.ms), 99),
  })

  const jobs = await timedFetch(`${API}/api/gen-apps/${testAppId}/jobs`, { headers })
  const jobRows = jobs.body?.data?.items ?? jobs.body?.data ?? []
  record('generation_jobs_listed', jobs.status === 200, { status: jobs.status, jobs: Array.isArray(jobRows) ? jobRows.length : null })
}

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}: ${JSON.stringify(r.detail)}`)
const report = {
  api: API, tenant: TENANT, appId: APP_ID, collection: COLLECTION, testAppId,
  requested: { submit: SUBMIT_N, duplicate: DUP_N, generation: GEN_N },
  cleanupSql: [
    `delete from gen_app_records where app_id='${APP_ID}' and data->>'phone' like '199%';`,
    testAppId ? `delete from gen_apps where id='${testAppId}';` : null,
  ].filter(Boolean),
  ok: results.every((r) => r.ok), results,
}
fs.writeFileSync(resolve(REPO_ROOT, '.gen-app-capacity-peak-20261130.json'), JSON.stringify(report, null, 2))
console.log(JSON.stringify({ ok: report.ok, testAppId, cleanupSql: report.cleanupSql }, null, 2))
process.exit(report.ok ? 0 : 1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
