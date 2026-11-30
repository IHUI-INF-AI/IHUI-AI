// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 全局限流真实 HTTP 冒烟：本地 API、伪造公网 XFF、1000/min 开发额度，验证 429 与 Retry-After。
// 这不是网关级联调；它验证的是 API 自身的 @fastify/rate-limit 真实链路。
const API = (process.env.GEN_APP_API ?? 'http://127.0.0.1:8900').replace(/\/+$/, '')
const TOTAL = Number(process.env.RATE_LIMIT_TOTAL ?? 1100)
const CONCURRENCY = Number(process.env.RATE_LIMIT_CONCURRENCY ?? 50)
const PUBLIC_IP = process.env.RATE_LIMIT_PUBLIC_IP ?? '203.0.113.10'

const statuses = new Map()
let first429At = null
let retryAfter = null
let completed = 0
let errors = 0

async function one(index) {
  try {
    const res = await fetch(`${API}/api/health`, {
      headers: { 'x-forwarded-for': PUBLIC_IP, connection: 'keep-alive' },
    })
    const status = res.status
    statuses.set(status, (statuses.get(status) ?? 0) + 1)
    if (status === 429 && first429At === null) {
      first429At = index
      retryAfter = res.headers.get('retry-after')
    }
    await res.arrayBuffer().catch(() => undefined)
  } catch {
    errors++
  } finally {
    completed++
  }
}

let next = 0
async function worker() {
  while (true) {
    const index = next++
    if (index >= TOTAL) return
    await one(index)
  }
}

const started = Date.now()
await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()))
const elapsedMs = Date.now() - started
const report = {
  ok: (statuses.get(429) ?? 0) > 0 && errors === 0,
  api: API,
  total: TOTAL,
  concurrency: CONCURRENCY,
  publicIp: PUBLIC_IP,
  statuses: Object.fromEntries([...statuses.entries()].sort((a, b) => a[0] - b[0])),
  first429At,
  retryAfter,
  errors,
  elapsedMs,
  rps: Math.round((completed / elapsedMs) * 1000 * 10) / 10,
  note: '本地 API 真实 HTTP 限流；生产网关/边缘限流仍需在部署环境复测。',
}
console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
