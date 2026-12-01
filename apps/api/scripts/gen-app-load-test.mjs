// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用公开读链路并发压测（零依赖，Node 22+ 原生 fetch）。

const base = (process.argv[2] || 'http://127.0.0.1:8900').replace(/\/$/, '')
const path = process.argv[3] || '/api/public/gen-apps/zdb8ms'
const total = Number(process.argv[4] || 1000)
const concurrency = Number(process.argv[5] || 200)
const timeoutMs = Number(process.argv[6] || 15000)
const tenantId = process.env.TENANT_ID || ''
const authToken = process.env.AUTH_TOKEN || ''
const url = `${base}${path}`

const latencies = []
const statuses = new Map()
const errors = []
let started = 0
let finished = 0

function percentile(values, p) {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)
  return sorted[Math.max(0, index)]
}

async function one() {
  const begin = performance.now()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        accept: 'application/json',
        ...(tenantId ? { 'X-Tenant-Id': tenantId } : {}),
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
    })
    const text = await res.text()
    const code = res.status
    statuses.set(code, (statuses.get(code) ?? 0) + 1)
    if (code !== 200) errors.push(`${code} ${text.slice(0, 200)}`)
  } catch (error) {
    statuses.set('ERR', (statuses.get('ERR') ?? 0) + 1)
    errors.push(String(error?.message ?? error).slice(0, 200))
  } finally {
    clearTimeout(timer)
    latencies.push(performance.now() - begin)
    finished += 1
  }
}

async function worker() {
  while (true) {
    const index = started
    if (index >= total) return
    started += 1
    await one()
  }
}

const begin = performance.now()
await Promise.all(Array.from({ length: Math.min(concurrency, total) }, () => worker()))
const elapsed = (performance.now() - begin) / 1000

console.log(
  JSON.stringify(
    {
      url,
      tenantId: tenantId || null,
      total,
      // 实际走完一轮的请求数：并发闸下可能少于 total，压测报告需要能看出差额
      completed: finished,
      concurrency,
      elapsedSeconds: Number(elapsed.toFixed(2)),
      rps: Number((total / elapsed).toFixed(1)),
      statuses: Object.fromEntries(statuses),
      latencyMs: {
        min: Number(percentile(latencies, 0).toFixed(1)),
        p50: Number(percentile(latencies, 50).toFixed(1)),
        p95: Number(percentile(latencies, 95).toFixed(1)),
        p99: Number(percentile(latencies, 99).toFixed(1)),
        max: Number(percentile(latencies, 100).toFixed(1)),
      },
      errorSamples: errors.slice(0, 5),
    },
    null,
    2,
  ),
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
