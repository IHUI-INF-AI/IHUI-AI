// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用公开读链路并发压测（keep-alive 版，零依赖）。
// 与 gen-app-load-test.mjs 的区别：复用 TCP 连接，避免高并发下本机临时端口耗尽干扰结论。
import http from 'node:http'
import { URL } from 'node:url'
import { nearestRankPercentile } from '../../../scripts/lib/percentile.mjs' // arch-exempt: 本脚本是手动压测工具(非运行时依赖边),最近秩百分位全仓唯一实现在该 lib,自造第二份即破坏单一真相源;正解=「工具支持层」在策略表建档并降到 apps 之下 until 2027-01-16

const base = (process.argv[2] || 'http://127.0.0.1:8900').replace(/\/$/, '')
const path = process.argv[3] || '/api/public/gen-apps/zdb8ms'
const total = Number(process.argv[4] || 1000)
const concurrency = Number(process.argv[5] || 200)
const timeoutMs = Number(process.argv[6] || 20000)
const tenantId = process.env.TENANT_ID || ''
const authToken = process.env.AUTH_TOKEN || ''
const url = new URL(`${base}${path}`)
const agent = new http.Agent({ keepAlive: true, maxSockets: concurrency, maxFreeSockets: concurrency })

const latencies = []
const statuses = new Map()
const errors = []
let started = 0

function percentile(values, p) {
  return nearestRankPercentile(values, p) ?? 0
}

function one() {
  return new Promise((resolve) => {
    const begin = performance.now()
    const req = http.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port,
        path: `${url.pathname}${url.search}`,
        method: 'GET',
        agent,
        headers: {
          accept: 'application/json',
          connection: 'keep-alive',
          ...(tenantId ? { 'X-Tenant-Id': tenantId } : {}),
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
      },
      (res) => {
        const code = res.statusCode ?? 0
        statuses.set(code, (statuses.get(code) ?? 0) + 1)
        let body = ''
        res.setEncoding('utf8')
        res.on('data', (chunk) => {
          if (body.length < 400) body += chunk
        })
        res.on('end', () => {
          if (code !== 200) errors.push(`${code} ${body.slice(0, 200)}`)
          latencies.push(performance.now() - begin)
          resolve()
        })
      },
    )
    req.setTimeout(timeoutMs, () => req.destroy(new Error(`timeout ${timeoutMs}ms`)))
    req.on('error', (error) => {
      statuses.set('ERR', (statuses.get('ERR') ?? 0) + 1)
      errors.push(String(error?.message ?? error).slice(0, 200))
      latencies.push(performance.now() - begin)
      resolve()
    })
    req.end()
  })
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
agent.destroy()

console.log(
  JSON.stringify(
    {
      url: `${base}${path}`,
      tenantId: tenantId || null,
      total,
      concurrency,
      keepAlive: true,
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
