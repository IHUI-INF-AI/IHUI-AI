// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import Fastify from 'fastify'
import postgres from 'postgres'
import { randomUUID } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { signAccessToken } from '@ihui/auth'

/**
 * 个人中枢真实端到端验收（需要隔离库 + Redis）。
 *
 * 前置：
 *   DATABASE_URL 指向名字含 e2e/test 的库，且跑过全量迁移；
 *   REDIS_URL 可用；库里已有 username=test_e2e 的用户（seed-test-users 会建）。
 *
 * 跑法：
 *   pnpm --filter @ihui/api exec tsx tests/hub-e2e.mts
 *
 * 可选：
 *   HUB_E2E_REPORT_PATH=... 把完整报告落盘；E2E_PORT 换监听端口。
 */

interface Case {
  text: string
  expected: 'self' | 'record' | 'defer' | 'cloud'
}

const CASES: Case[] = [
  { text: '把首页轮播间距改小', expected: 'self' },
  { text: '修复登录页偶发白屏', expected: 'self' },
  { text: '重构发布队列的错误重试', expected: 'self' },
  { text: '给设备页加一个刷新按钮', expected: 'self' },
  { text: '把明泽的绘本故事生成改成每晚八点', expected: 'self' },
  { text: '记一下：周五交周报', expected: 'record' },
  { text: '记一笔：客户电话是 13800000000', expected: 'record' },
  { text: '备忘：下周三上午体检', expected: 'record' },
  { text: '提醒我给李明泽买绘本', expected: 'record' },
  { text: '存一下这个链接', expected: 'record' },
  { text: '先压着，等版本稳定再说', expected: 'defer' },
  { text: '不着急，下周再处理', expected: 'defer' },
  { text: '搁置一下这个需求', expected: 'defer' },
  { text: '回头再说云机迁移', expected: 'defer' },
  { text: '稍后看看这个报错', expected: 'defer' },
  { text: '在云机上跑一遍全量压测', expected: 'cloud' },
  { text: '挂到云端做批量爬取', expected: 'cloud' },
  { text: '服务器上跑长任务', expected: 'cloud' },
  { text: '用容器里那个脚本批量跑数据', expected: 'cloud' },
  { text: '压测放到云上', expected: 'cloud' },
]

const DB_URL = process.env.DATABASE_URL
if (!DB_URL) throw new Error('DATABASE_URL missing')
const dbName = new URL(DB_URL).pathname.replace(/^\//, '')
if (!/(e2e|test)/i.test(dbName)) {
  throw new Error(`拒绝在非隔离库上跑端到端验收: ${dbName}`)
}
const PORT = Number(process.env.E2E_PORT ?? 8807)
// 每次运行独立轮次前缀:同一隔离库允许反复复跑,不会撞上一轮遗留的引擎/笔记幂等键。
const RUN_KEY = randomUUID().replace(/-/g, '').slice(0, 8)
const sql = postgres(DB_URL, { max: 2 })

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)
  return Number(sorted[index].toFixed(2))
}

const [user] = await sql`
  SELECT id::text AS id, phone, role_id
  FROM users
  WHERE username = 'test_e2e'
  LIMIT 1
`
if (!user) throw new Error('test user not found')

// The auth layer's per-user rate limit creates its Redis client lazily. In a
// short-lived acceptance harness the first request can land before the socket
// is ready; exempt the dedicated test principal so the acceptance doesn't
// depend on that startup race (production startup is far slower than this).
process.env.USER_RATE_LIMIT_EXEMPT_USER_IDS = user.id

await sql`DELETE FROM work_items WHERE owner_user_id = ${user.id}`
await sql`DELETE FROM agent_tasks WHERE owner_user_id = ${user.id}`.catch(() => undefined)

const token = await signAccessToken({
  userId: user.id,
  phone: user.phone ?? '',
  familyId: `e2e-${Date.now()}`,
  roleId: user.role_id ?? 0,
})

const { hubRoutes } = await import('../src/routes/hub.js')

const app = Fastify({ logger: false })
await app.register(hubRoutes, { prefix: '/api/hub' })
await app.listen({ port: PORT, host: '127.0.0.1' })

async function call<T>(
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
): Promise<{ status: number; json: T; text: string; ms: number }> {
  const started = performance.now()
  const res = await fetch(`http://127.0.0.1:${PORT}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  let json: T = {} as T
  try {
    json = JSON.parse(text) as T
  } catch {
    // keep empty
  }
  return { status: res.status, json, text, ms: performance.now() - started }
}

interface TurnResponse {
  code?: number
  message?: string
  data?: {
    disposition?: string
    destination?: string
    reason?: string
    matched?: string[]
    ticketId?: string | null
    item?: { id: string; unread?: boolean; ticketId?: string | null } | null
    counts?: { total?: number; unread?: number }
    dispatched?: Array<{ sessionId: string; dispatchId?: string; error?: string }>
  }
}

// 鉴权黑名单的 Redis 客户端是懒建的:进程刚起时第一次请求可能读到"建不起来"的
// 空黑名单并按失败闭合回 401。这里先做一次带重试的预热,避免把冷启动竞态误记成
// 业务鉴权失败;连续 4 次仍 401 才判环境不可用。
async function warmupInbox() {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const r = await call<{ data?: { counts?: { total?: number } } }>('GET', '/api/hub/inbox')
    if (r.status !== 401) return r
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error('鉴权黑名单 Redis 未就绪:预热连续 4 次 401')
}

const initial = await warmupInbox()
const initialTotal = initial.json.data?.counts?.total ?? 0

// Idempotency pre-check: same clientTurnId twice must produce one note row.
const idemBody = {
  text: '记一下：E2E 幂等锚点',
  channel: 'web',
  clientTurnId: `e2e-idem-anchor-${RUN_KEY}`,
}
const idem1 = await call<TurnResponse>('POST', '/api/hub/turn', idemBody)
const idem2 = await call<TurnResponse>('POST', '/api/hub/turn', idemBody)
const idemSameItem =
  Boolean(idem1.json.data?.item?.id) && idem1.json.data?.item?.id === idem2.json.data?.item?.id

const rows: Array<{
  index: number
  text: string
  expected: string
  status: number
  actual: string
  match: boolean
  ms: number
  disposition?: string
  ticketId?: string | null
  itemId?: string | null
  dispatched?: Array<{ sessionId: string; dispatchId?: string; error?: string }>
  message?: string
}> = []

const allDurations: number[] = []
const decisionDurations: number[] = []
const falseWorkOrders: Array<{ text: string; expected: string; actual: string }> = []

for (let i = 0; i < CASES.length; i += 1) {
  const item = CASES[i]
  const body = { text: item.text, channel: 'web', clientTurnId: `e2e-${RUN_KEY}-${i + 1}` }
  const res = await call<TurnResponse>('POST', '/api/hub/turn', body)
  const data = res.json.data
  const actual =
    res.status === 409
      ? 'cloud'
      : (data?.destination ?? data?.disposition ?? (res.status === 200 ? 'unknown' : 'error'))
  const match = actual === item.expected
  allDurations.push(res.ms)
  if (item.expected !== 'self') decisionDurations.push(res.ms)
  if (item.expected !== 'self' && actual === 'self') {
    falseWorkOrders.push({ text: item.text, expected: item.expected, actual })
  }
  rows.push({
    index: i + 1,
    text: item.text,
    expected: item.expected,
    status: res.status,
    actual,
    match,
    ms: Number(res.ms.toFixed(2)),
    disposition: data?.disposition,
    ticketId: data?.ticketId ?? null,
    itemId: data?.item?.id ?? null,
    dispatched: data?.dispatched,
    message: res.json.message,
  })
}

const final = await call<{ data?: { counts?: Record<string, number>; total?: number } }>(
  'GET',
  '/api/hub/inbox',
)
const counts = final.json.data?.counts ?? {}
const totalItems = (counts.total as number | undefined) ?? 0
const expectedTotal = CASES.length - CASES.filter((c) => c.expected === 'cloud').length + 1
const perTurnWorking = counts.working === CASES.filter((c) => c.expected === 'self').length
const perTurnIdle = counts.idle === CASES.filter((c) => c.expected === 'defer').length
const perTurnEnded = counts.ended === CASES.filter((c) => c.expected === 'record').length + 1 // +1 idempotency note
const itemCountPass = totalItems === expectedTotal
const distinctSelfTickets = new Set(
  rows
    .filter((r) => r.expected === 'self')
    .map((r) => r.ticketId)
    .filter(Boolean),
).size
const distinctSelfTicketsPass = distinctSelfTickets === 5
const dispatchedWorkers = rows.reduce((n, r) => n + (r.dispatched?.length ?? 0), 0)
const dispatchErrors = rows.flatMap((r) =>
  (r.dispatched ?? []).filter((d) => d.error).map((d) => ({ text: r.text, ...d })),
)

const dbRows = await sql`
  SELECT COUNT(*)::int AS n FROM work_items WHERE owner_user_id = ${user.id}
`
const workItemCount = dbRows[0]?.n ?? 0

// Read one item and verify unread count changes.
const firstItemId = rows.find((r) => r.itemId)?.itemId
let readResult: {
  status: number
  ok: boolean
  unreadBefore?: number
  unreadAfter?: number
} | null = null
if (firstItemId) {
  const before = await call<{ data?: { counts?: Record<string, number> } }>('GET', '/api/hub/inbox')
  const read = await call<{ data?: { counts?: Record<string, number> } }>(
    'POST',
    `/api/hub/items/${firstItemId}/read`,
  )
  const after = await call<{ data?: { counts?: Record<string, number> } }>('GET', '/api/hub/inbox')
  readResult = {
    status: read.status,
    ok: read.status === 200,
    unreadBefore: before.json.data?.counts?.unread,
    unreadAfter: after.json.data?.counts?.unread,
  }
}

// Sync twice must be idempotent (no new rows).
const sync1 = await call<{ data?: { counts?: Record<string, number> } }>(
  'POST',
  '/api/hub/inbox/sync',
)
const sync2 = await call<{ data?: { counts?: Record<string, number> } }>(
  'POST',
  '/api/hub/inbox/sync',
)
const syncSame = JSON.stringify(sync1.json.data?.counts) === JSON.stringify(sync2.json.data?.counts)
const afterSyncDb = await sql`
  SELECT COUNT(*)::int AS n FROM work_items WHERE owner_user_id = ${user.id}
`
const afterSyncCount = afterSyncDb[0]?.n ?? 0

const hits = rows.filter((r) => r.match).length
const accuracy = hits / rows.length
const noteLike = rows.filter((r) => r.expected !== 'self')
const falseRate = falseWorkOrders.length / noteLike.length
const p95Decision = percentile(decisionDurations, 95)
const p95All = percentile(allDurations, 95)

const report = {
  generatedAt: new Date().toISOString(),
  database: DB_URL.replace(/:[^:@/]+@/, ':***@'),
  user: { id: user.id, roleId: user.role_id },
  initialTotal,
  cases: rows,
  metrics: {
    cases: rows.length,
    hits,
    accuracy,
    accuracyPass: accuracy >= 0.9,
    noteLikeCases: noteLike.length,
    falseWorkOrders: falseWorkOrders.length,
    falseWorkOrderRate: falseRate,
    falseWorkOrderPass: falseRate <= 0.05,
    decisionP95Ms: p95Decision,
    decisionP95Pass: p95Decision < 800,
    turnP95AllMs: p95All,
    turnP95AllPass: p95All < 800,
    expectedTotal,
    totalItems,
    itemCountPass,
    perTurnWorking,
    perTurnIdle,
    perTurnEnded,
    distinctSelfTickets,
    distinctSelfTicketsPass,
    dispatchedWorkers,
    dispatchErrorCount: dispatchErrors.length,
  },
  dispatchErrors,
  inbox: { counts, totalItems, workItemCount, afterSyncCount },
  idempotency: {
    sameItem: idemSameItem,
    firstItemId: idem1.json.data?.item?.id ?? null,
    secondItemId: idem2.json.data?.item?.id ?? null,
  },
  read: readResult,
  sync: { sameCounts: syncSame, first: sync1.json.data?.counts, second: sync2.json.data?.counts },
}

const reportPath = (process.env.HUB_E2E_REPORT_PATH ?? '').trim()
if (reportPath) {
  await writeFile(reportPath, JSON.stringify(report, null, 2), 'utf8')
}
console.log(JSON.stringify(report, null, 2))

await app.close()
await sql.end()
process.exit(
  report.metrics.accuracyPass &&
    report.metrics.falseWorkOrderPass &&
    report.metrics.decisionP95Pass &&
    report.metrics.itemCountPass &&
    report.metrics.distinctSelfTicketsPass &&
    report.metrics.perTurnWorking &&
    report.metrics.perTurnIdle &&
    report.metrics.perTurnEnded &&
    report.metrics.dispatchErrorCount === 0 &&
    report.idempotency.sameItem &&
    readResult?.ok &&
    syncSame
    ? 0
    : 1,
)
