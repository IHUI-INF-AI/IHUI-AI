// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用稳定性采样：固定 RPS 打公开读链路，周期性采样 DB 连接池与 API 进程 RSS。
// 用法：SOAK_MINUTES=10 SOAK_RPS=20 SOAK_CONCURRENCY=20 \
//   SOAK_ACCOUNT=admin SOAK_PASSWORD=... DATABASE_URL=... node apps/api/scripts/gen-app-soak.mjs
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { nearestRankPercentile } from '../../../scripts/lib/percentile.mjs' // arch-exempt: 本脚本是稳定性采样工具(非运行时依赖边),最近秩百分位全仓唯一实现在该 lib,自造第二份即破坏单一真相源;正解=「工具支持层」在策略表建档并降到 apps 之下 until 2027-01-16
import { resolvePowerShell } from '../../../scripts/lib/pwsh-bin.mjs' // arch-exempt: 本脚本是稳定性采样工具(非运行时依赖边),PowerShell 解释器统一解析全仓唯一实现在该 lib,自造第二份即破坏单一真相源 until 2027-01-16

const BASE = (process.env.SOAK_BASE ?? 'http://127.0.0.1:8900').replace(/\/+$/, '')
const MINUTES = Number(process.env.SOAK_MINUTES ?? 10)
const RPS = Number(process.env.SOAK_RPS ?? 20)
const CONCURRENCY = Number(process.env.SOAK_CONCURRENCY ?? 20)
const TENANT = process.env.SOAK_TENANT_ID ?? 'aizhihui'
const PATH = process.env.SOAK_PATH ?? '/api/public/gen-apps/zdb8ms'
const REFRESH_MS = Number(process.env.SOAK_REFRESH_MS ?? 8 * 60 * 1000)
const ACCOUNT = process.env.SOAK_ACCOUNT ?? 'admin'
const PASSWORD = process.env.SOAK_PASSWORD ?? ''
const DATABASE_URL = process.env.DATABASE_URL ?? ''
const PSQL = process.env.PSQL ?? 'D:\\DevEnv\\runtimes\\pgsql\\bin\\psql.exe'
const OUT = process.env.SOAK_OUT ?? '.gen-app-soak-20261130.json'
const SAMPLE_MS = Number(process.env.SOAK_SAMPLE_MS ?? 30000)
// 开发档的 127.0.0.1 全局限流桶会被同一台机器上的其他调试会话共享。用固定的
// SOAK_XFF 给 soak 一个独立桶；默认走本机调试地址，跨会话长稳时改公网测试段
// （如 203.0.113.77，配合 3 RPS 低于反自动化 200/min）。真实公网 429 由
// rate-limit-smoke 单独覆盖，不由本脚本证明。
const XFF = process.env.SOAK_XFF ?? '127.0.0.1'

if (!PASSWORD) throw new Error('SOAK_PASSWORD is required')
if (!DATABASE_URL) throw new Error('DATABASE_URL is required')

const url = new URL(DATABASE_URL)
const db = {
  host: url.hostname,
  port: url.port || '5432',
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: url.pathname.replace(/^\//, ''),
}

let token = ''
let tokenAt = 0
let tokenExpiresAt = 0
let loginInFlight = null
let nextLoginRetryAt = 0
let loginAttempts = 0
let loginFailures = 0

async function loginOnce() {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': XFF },
    body: JSON.stringify({ account: ACCOUNT, password: PASSWORD }),
    signal: AbortSignal.timeout(10000),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok || !body?.data?.accessToken) {
    throw new Error(`login failed ${res.status}: ${JSON.stringify(body).slice(0, 200)}`)
  }
  token = body.data.accessToken
  tokenAt = Date.now()
  tokenExpiresAt = tokenAt + Number(body.data.expiresIn ?? 900) * 1000
  nextLoginRetryAt = 0
}

async function login() {
  if (loginInFlight) return loginInFlight
  if (Date.now() < nextLoginRetryAt) throw new Error('login backoff')
  loginInFlight = (async () => {
    loginAttempts++
    try {
      await loginOnce()
    } catch (error) {
      loginFailures++
      // 指数退避只压登录风暴；旧 token 未过期时请求继续用旧 token。
      nextLoginRetryAt = Date.now() + 30000
      throw error
    } finally {
      loginInFlight = null
    }
  })()
  return loginInFlight
}

async function ensureToken() {
  const now = Date.now()
  if (!token || now >= tokenExpiresAt) {
    await login()
    return
  }
  // 提前刷新，但失败不阻塞请求；旧 token 在 expiresAt 前仍然有效。
  if (now - tokenAt > REFRESH_MS && now >= nextLoginRetryAt) {
    void login().catch(() => {})
  }
}

function apiPid() {
  try {
    const out = execFileSync('netstat', ['-ano'], { windowsHide: true, encoding: 'utf8', timeout: 8000 })
    for (const line of out.split('\n')) {
      if (!line.includes(':8900') || !line.includes('LISTENING')) continue
      const cols = line.trim().split(/\s+/)
      const pid = Number(cols.at(-1))
      if (pid > 0) return pid
    }
    return 0
  } catch {
    return 0
  }
}

function rssMb(pid) {
  if (!pid) return null
  try {
    const out = execFileSync(
      resolvePowerShell(),
      ['-NoProfile', '-Command', `(Get-Process -Id ${pid} -ErrorAction SilentlyContinue).WorkingSet64`],
      { windowsHide: true, encoding: 'utf8', timeout: 8000 },
    ).trim()
    return out ? Math.round((Number(out) / 1024 / 1024) * 10) / 10 : null
  } catch {
    return null
  }
}

function poolSample() {
  const sql =
    "select count(*) filter (where state='active') as active, " +
    "count(*) filter (where state='idle') as idle, " +
    'count(*) as total from pg_stat_activity where datname = current_database()'
  try {
    const out = execFileSync(
      PSQL,
      ['-h', db.host, '-p', db.port, '-U', db.user, '-d', db.database, '-t', '-A', '-F', ',', '-c', sql],
      {
        encoding: 'utf8',
        timeout: 10000,
        env: { ...process.env, PGPASSWORD: db.password },
      },
    ).trim()
    const [active, idle, total] = out.split(',').map(Number)
    return { active, idle, total }
  } catch (error) {
    return { error: String(error?.message ?? error).slice(0, 200) }
  }
}

const pid = apiPid()
await login()
console.log(`[soak] api=${BASE} pid=${pid} minutes=${MINUTES} rps=${RPS} concurrency=${CONCURRENCY}`)

const latencies = []
const statuses = new Map()
const errors = []
const samples = []
let dispatched = 0
let completed = 0
let stop = false
const startedAt = Date.now()
const intervalMs = 1000 / RPS

function percentile(values, p) {
  const value = nearestRankPercentile(values, p) ?? 0
  return Math.round(value * 10) / 10
}

async function one() {
  const begin = performance.now()
  try {
    await ensureToken()
    const res = await fetch(`${BASE}${PATH}`, {
      headers: {
        accept: 'application/json',
        authorization: `Bearer ${token}`,
        'x-tenant-id': TENANT,
        'x-forwarded-for': XFF,
      },
      signal: AbortSignal.timeout(20000),
    })
    const status = res.status
    statuses.set(status, (statuses.get(status) ?? 0) + 1)
    if (status === 401) {
      token = ''
      tokenExpiresAt = 0
    }
    if (status !== 200) {
      const body = await res.text().catch(() => '')
      if (errors.length < 20) errors.push(`${status} ${body.slice(0, 180)}`)
    } else {
      await res.arrayBuffer().catch(() => undefined)
    }
  } catch (error) {
    statuses.set('ERR', (statuses.get('ERR') ?? 0) + 1)
    if (errors.length < 20) errors.push(String(error?.message ?? error).slice(0, 180))
  } finally {
    latencies.push(performance.now() - begin)
    completed++
  }
}

async function pace() {
  let nextAt = performance.now()
  while (!stop) {
    const now = performance.now()
    if (Date.now() - startedAt >= MINUTES * 60 * 1000) break
    if (now < nextAt) {
      await new Promise((r) => setTimeout(r, Math.min(50, Math.ceil(nextAt - now))))
      continue
    }
    nextAt += intervalMs
    dispatched++
    void one()
  }
}

async function sampler() {
  while (!stop) {
    const sample = {
      at: new Date().toISOString(),
      elapsedSec: Math.round((Date.now() - startedAt) / 1000),
      pool: poolSample(),
      rssMb: rssMb(pid),
      completed,
      dispatched,
      p95: percentile(latencies, 95),
      statuses: Object.fromEntries(statuses),
      errors: errors.length,
    }
    samples.push(sample)
    console.log(`[soak] ${JSON.stringify(sample)}`)
    await new Promise((r) => setTimeout(r, SAMPLE_MS))
  }
}

const pacePromise = pace()
const samplerPromise = sampler()
await new Promise((r) => setTimeout(r, MINUTES * 60 * 1000))
stop = true
await Promise.allSettled([pacePromise, samplerPromise])
// 等最后在途请求收尾
const drainDeadline = Date.now() + 15000
while (completed < dispatched && Date.now() < drainDeadline) {
  await new Promise((r) => setTimeout(r, 100))
}

const poolOk = samples.filter((s) => s.pool && !s.pool.error)
const okResponses = statuses.get(200) ?? 0
const errorCount = Math.max(0, completed - okResponses)
const report = {
  ok: completed > 0 && errorCount === 0 && okResponses > 0 && poolOk.length > 0,
  base: BASE,
  pid,
  minutes: MINUTES,
  targetRps: RPS,
  concurrency: CONCURRENCY,
  startedAt: new Date(startedAt).toISOString(),
  endedAt: new Date().toISOString(),
  dispatched,
  completed,
  errorCount,
  statuses: Object.fromEntries([...statuses.entries()].sort((a, b) => a[0] - b[0])),
  errors,
  login: { attempts: loginAttempts, failures: loginFailures },
  latencyMs: {
    p50: percentile(latencies, 50),
    p95: percentile(latencies, 95),
    p99: percentile(latencies, 99),
    max: Math.round(Math.max(...latencies, 0) * 10) / 10,
  },
  pool: {
    baseline: poolOk[0]?.pool ?? null,
    peakActive: poolOk.length ? Math.max(...poolOk.map((s) => s.pool.active ?? 0)) : null,
    maxTotal: poolOk.length ? Math.max(...poolOk.map((s) => s.pool.total ?? 0)) : null,
    end: poolOk.at(-1)?.pool ?? null,
  },
  rssMb: {
    baseline: samples.find((s) => s.rssMb !== null)?.rssMb ?? null,
    peak: samples.filter((s) => s.rssMb !== null).length
      ? Math.max(...samples.filter((s) => s.rssMb !== null).map((s) => s.rssMb))
      : null,
    end: samples.at(-1)?.rssMb ?? null,
  },
  samples,
}
writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`)
console.log(`[soak] done ok=${report.ok} ${JSON.stringify({ ...report, samples: undefined })}`)
process.exit(report.ok ? 0 : 1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
