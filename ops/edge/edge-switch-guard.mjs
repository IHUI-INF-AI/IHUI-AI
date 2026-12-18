#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * edge-switch-guard.mjs — www.aizhs.top 的 EdgeOne ↔ Cloudflare 自动切换守护
 * 立档：2026-12-06（Y-37 回切事故后）
 *
 * 为什么要有它
 * ------------
 * 2026-12-03 08:25，EdgeOne 站点因账号欠费被平台置为 paused，三个加速域名全部 offline；
 * 20 分钟后 www 的 DNS 被改回 Cloudflare 隧道橙云，公网入口从国内 0.4s 退化到跨境 2–20s，
 * 并出现 502。人工回切没有留下判据，也没有人盯“什么时候该切回来”。本器把这件事变成
 * 一台有明确档位、有滞回、有冷却、有回滚的自动机。
 *
 * 两个边缘
 * --------
 *   eo = EdgeOne（国内节点，主用；免费版不限流量/请求，零成本）
 *   cf = Cloudflare Tunnel（境外节点，兜底；跨境抖动，只在 eo 不可用时用）
 *
 * 只动一条记录
 * ------------
 * Cloudflare zone aizhs.top 下 name=www.aizhs.top 的那条 CNAME。
 * api / sso / bsm / ai / 裸域一律不碰：api 的 WebSocket 在 EdgeOne 免费版不可用（RP-7 实测 404），
 * 裸域保持 CF 308 最稳。
 *
 * 判据（不是拍脑袋，全部来自实测）
 * --------------------------------
 *   eo 健康：≥2/3 探针 200 且 body 含 "status":"ok"，中位 total ≤ 1.5s
 *   eo 变慢：≥2/3 探针 200，中位 total > 1.5s
 *   eo 断流：<2/3 探针 200（含 DNS NXDOMAIN / TLS 失败 / 超时）
 *   cf 健康：≥2/3 探针 200，中位 total ≤ 6s
 *   cf 断流：<2/3 探针 200
 *
 * 切回 EdgeOne（cf → eo）必须同时满足
 *   1) eo 站点未 paused、www DomainStatus=online、证书 deployed 且 7 天内不过期
 *   2) eo 加速域名的 CNAME 目标能解析出 A 记录
 *   3) 腾讯云账户余额 ≥ 0（欠费时平台会冻结资源，写操作会 ResourceUnavailable）
 *   4) eo 连续 3 轮健康（默认 3 分钟一轮 ⇒ 至少 9 分钟）
 *   5) cf 不是“健康且更快”（cf 变慢/断流，或 eo 中位 ≤ cf 中位 × 0.7）
 *   6) 距上次切换 ≥ 60 分钟，当日晋升 ≤ 3 次
 *   7) 本机源站 /api/health 200、外网控制探针可达
 *   紧急通道：cf 连续 2 轮断流且 eo 本轮健康 ⇒ 立即晋升，不等 9 分钟（真故障优先）
 *
 * 切回 Cloudflare（eo → cf）满足任一
 *   1) eo 连续 2 轮断流
 *   2) eo 站点 paused / 域名 offline / CNAME NXDOMAIN 连续 2 轮
 *   3) eo 连续 3 轮变慢，且 cf 不是断流
 *   4) 腾讯云余额 < 0（欠费会随时停服，先撤）
 *   5) eo 套餐不是 plan-free（防误购付费套餐，零成本闸）
 *   6) 证书未 deployed 或 7 天内到期
 *   距上次切换 ≥ 10 分钟；紧急故障可忽略冷却，但连续切换仍需滞回。
 *
 * 不切换的情形
 *   - 本机源站不健康（先修源站，换边缘没用）
 *   - 本机外网控制探针不可达（可能是本地断网，量不到 edge）
 *   - 两个边缘都断流（切了也一样，只告警）
 *   - hold 文件存在（人工检修）
 *
 * 告警纪律
 *   - 只在真实状态变化/真故障时发信：切换成功、切换失败已回滚、双边缘断流、账号欠费、eo 被停用
 *   - 不对“变慢”“未判定”单独发信，避免误报
 *   - 同一 alert-id 默认 6 小时去重；欠费/停用 24 小时去重
 *
 * 用法
 *   node ops/edge/edge-switch-guard.mjs --once
 *   node ops/edge/edge-switch-guard.mjs --dry-run
 *   node ops/edge/edge-switch-guard.mjs --status
 *   node ops/edge/edge-switch-guard.mjs --force=eo|cf
 *   node ops/edge/edge-switch-guard.mjs --self-test
 *   node ops/edge/edge-switch-guard.mjs --no-alert --dry-run
 *
 * 退出码
 *   0 = 已判定且无需动作 / 切换成功
 *   1 = 切换失败（已回滚）
 *   2 = 未判定（缺凭据/接口不可达/本机断网）
 *   3 = hold（人工挂起）
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, unlinkSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import https from 'node:https'
import http from 'node:http'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { resolveCredentials, teoCall } from '../../scripts/repair-eo-origin.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..', '..')
// 2026-12-13：EdgeOne 因腾讯云欠费被平台暂停，按"零成本"铁律不补缴 ⇒ 永久退役。
// 验收契约落在同目录 eo-retired.json（人可读、可撤销）。存在即代表：
//   · 不再把 EO 当作可提升的目标（公网只走 Cloudflare 隧道）；
//   · 余额为负但未继续下降 ⇒ 已接受状态，不重复发信；
//   · "余额比基线继续下降"（新扣费）与 CF 断流仍然告警 —— 那才是真事件。
const EO_RETIRED_FILE = join(HERE, 'eo-retired.json')
function eoRetired() {
  try { return Boolean(JSON.parse(readFileSync(EO_RETIRED_FILE, 'utf8')).retired) } catch { return false }
}
const STATE_DIR = join(ROOT, '.ihui-agent', 'state')
const STATE_FILE = join(STATE_DIR, 'edge-switch-state.json')
const BACKUP_FILE = join(STATE_DIR, 'edge-switch-backup.json')
const LOCK_FILE = join(STATE_DIR, 'edge-switch.lock')
const HOLD_FILE = join(STATE_DIR, 'edge-switch.hold')
const LOG_FILE = join(ROOT, 'logs', 'edge-switch.log')
const CF_ENV = join(ROOT, 'deploy', 'cf-preferred-ip.env')

const CFG = Object.freeze({
  domain: 'www.aizhs.top',
  zoneName: 'aizhs.top',
  eoDefaultCname: 'www.aizhs.top.eo.dnse0.com',
  cfDefaultTarget: 'b3888e68-8a06-4567-a63f-1be24c31cca3.cfargotunnel.com',
  healthPath: '/api/health',
  timeoutEoMs: 8000,
  timeoutCfMs: 15000,
  timeoutPublicMs: 20000,
  samplesPerIp: 2,
  maxIps: 2,
  eoOkMs: 1500,
  eoSlowMs: 3000,
  cfOkMs: 6000,
  promoteStreak: 3,
  demoteStreak: 2,
  slowStreak: 3,
  cooldownPromoteMin: 60,
  cooldownDemoteMin: 10,
  maxPromotePerDay: 3,
  maxDemotePerDay: 6,
})

const APP_DIR = join(ROOT, 'apps', 'api')
const TSX = join(APP_DIR, 'node_modules', 'tsx', 'dist', 'cli.mjs')
const NOTIFY = join(APP_DIR, 'scripts', 'notify-deploy-failure.ts')

// ────────────────────────────── 基础工具 ──────────────────────────────
function ensureDir(p) {
  mkdirSync(dirname(p), { recursive: true })
}
function nowIso() {
  return new Date().toISOString()
}
function today() {
  return nowIso().slice(0, 10)
}
function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}
function readJson(p, fallback = null) {
  try {
    return JSON.parse(readFileSync(p, 'utf8'))
  } catch {
    return fallback
  }
}
function writeJsonAtomic(p, obj) {
  ensureDir(p)
  const tmp = `${p}.tmp-${process.pid}`
  writeFileSync(tmp, `${JSON.stringify(obj, null, 2)}\n`, 'utf8')
  renameSync(tmp, p)
}
function appendLog(level, msg, extra = {}) {
  ensureDir(LOG_FILE)
  try {
    appendFileSync(LOG_FILE, `${JSON.stringify({ at: nowIso(), level, msg, ...extra })}\n`, 'utf8')
  } catch {
    /* 日志写不进去不阻断切换 */
  }
}
function median(nums) {
  const a = nums.filter((n) => Number.isFinite(n)).sort((x, y) => x - y)
  if (a.length === 0) return null
  const mid = Math.floor(a.length / 2)
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2
}
function readEnvAll(p) {
  const out = {}
  if (!p || !existsSync(p)) return out
  for (const raw of readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = raw.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+?)\s*$/)
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
  return out
}
function ageMinutes(iso, now = Date.now()) {
  const t = Date.parse(iso || '')
  if (!Number.isFinite(t)) return Number.POSITIVE_INFINITY
  return (now - t) / 60000
}
function alertFresh(state, key, hours) {
  const at = state.alerts?.[key]
  return Boolean(at) && ageMinutes(at) < hours * 60
}
function markAlert(state, key) {
  if (process.argv.includes('--no-alert')) return
  if (!state.alerts || typeof state.alerts !== 'object') state.alerts = {}
  state.alerts[key] = nowIso()
  state.lastAlert = { key, at: state.alerts[key] }
}

function maybeAlertFatal(errorText) {
  if (process.argv.includes('--no-alert')) return
  try {
    const st = loadState()
    if (alertFresh(st, 'guard-fatal', 6)) return
    sendAlert({
      title: '边缘自动切换守护运行失败',
      message: [
        `时间：${nowIso()}`,
        `错误：${String(errorText).slice(0, 300)}`,
        '',
        '判定：守护本轮无法完成检查，www 会保持当前 DNS 记录，不会自动切换。',
        '动作：检查 Cloudflare Token / DNS 权限 / 本机网络；修复后任务下一轮会自动恢复。',
        '',
        '这是真实故障，不是演练。',
      ].join('\n'),
      alertId: 'guard-fatal',
      dedupeHours: 6,
      severity: 'critical',
    })
    markAlert(st, 'guard-fatal')
    writeJsonAtomic(STATE_FILE, st)
  } catch {
    /* 通知失败不阻断 */
  }
}

// ────────────────────────────── Cloudflare API ──────────────────────────────
function cfEnv() {
  const env = readEnvAll(CF_ENV)
  if (!env.CLOUDFLARE_API_TOKEN || !env.CF_ZONE_ID) {
    throw new Error('CF credentials missing: deploy/cf-preferred-ip.env')
  }
  return env
}

async function cfApi(pathname, init = {}) {
  const env = cfEnv()
  const res = await fetch(`https://api.cloudflare.com/client/v4${pathname}`, {
    ...init,
    signal: AbortSignal.timeout(20000),
    headers: {
      Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  })
  const body = await res.json().catch(() => ({}))
  if (!body.success) {
    const msg = (body.errors || []).map((e) => e.message).join('; ') || `http=${res.status}`
    throw new Error(`CF ${init.method || 'GET'} ${pathname}: ${msg}`)
  }
  return body.result
}

async function cfGetWwwRecord() {
  const env = cfEnv()
  const list = await cfApi(`/zones/${env.CF_ZONE_ID}/dns_records?name=${encodeURIComponent(CFG.domain)}&type=CNAME`)
  const rec = (Array.isArray(list) ? list : []).find((r) => r.name === CFG.domain && r.type === 'CNAME')
  if (!rec) throw new Error('www CNAME record not found in Cloudflare')
  return rec
}

async function cfPatchRecord(id, patch) {
  const env = cfEnv()
  return cfApi(`/zones/${env.CF_ZONE_ID}/dns_records/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
}

// ────────────────────────────── DNS / 探针 ──────────────────────────────
async function dohResolve(name) {
  const servers = ['https://223.5.5.5/resolve', 'https://dns.alidns.com/resolve', 'https://119.29.29.29/resolve']
  for (const base of servers) {
    try {
      const url = `${base}?name=${encodeURIComponent(name)}&type=A`
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) })
      const j = await res.json()
      if (j.Status === 3) return { ok: false, nxdomain: true, ips: [], cname: null, server: base }
      const answers = Array.isArray(j.Answer) ? j.Answer : []
      const ips = answers.filter((a) => a.type === 1).map((a) => a.data).filter(Boolean)
      const cname = answers.find((a) => a.type === 5)?.data || null
      if (ips.length) return { ok: true, nxdomain: false, ips: [...new Set(ips)], cname, server: base }
      // NOERROR 但无 A：可能 CNAME 链未展开，换下一路
    } catch {
      /* try next */
    }
  }
  return { ok: false, nxdomain: false, ips: [], cname: null, server: null }
}

async function dohIps(name) {
  const r = await dohResolve(name)
  return r.ok ? r.ips : []
}

function httpsProbe({ ip = null, host = CFG.domain, path = CFG.healthPath, timeoutMs = 10000, family = 4 }) {
  return new Promise((resolveProbe) => {
    const t0 = process.hrtime.bigint()
    const ms = () => Number(process.hrtime.bigint() - t0) / 1e6
    let tlsMs = null
    let ttfbMs = null
    let done = false
    const finish = (v) => {
      if (done) return
      done = true
      resolveProbe(v)
    }
    let req
    try {
      req = https.request(
        {
          host: ip || host,
          port: 443,
          path,
          method: 'GET',
          servername: host,
          family,
          timeout: timeoutMs,
          rejectUnauthorized: true,
          headers: {
            Host: host,
            'User-Agent': 'ihui-edge-switch-guard/1.0',
            'Cache-Control': 'no-cache',
            Accept: 'application/json,text/html;q=0.9,*/*;q=0.8',
          },
        },
        (res) => {
          ttfbMs = ms()
          let body = ''
          res.setEncoding('utf8')
          res.on('data', (d) => {
            if (body.length < 8192) body += d
          })
          res.on('end', () => {
            finish({
              code: res.statusCode || 0,
              bodyOk: /"status"\s*:\s*"ok"/.test(body),
              tlsMs,
              ttfbMs,
              totalMs: ms(),
              error: null,
            })
          })
        },
      )
      req.on('socket', (socket) => {
        socket.on('secureConnect', () => {
          tlsMs = ms()
        })
      })
      req.on('timeout', () => {
        req.destroy(new Error('timeout'))
      })
      req.on('error', (e) => {
        finish({ code: 0, bodyOk: false, tlsMs, ttfbMs, totalMs: ms(), error: String(e?.message || e).slice(0, 80) })
      })
      req.end()
    } catch (e) {
      finish({ code: 0, bodyOk: false, tlsMs: null, ttfbMs: null, totalMs: ms(), error: String(e?.message || e).slice(0, 80) })
    }
  })
}

async function probeIps(ips, { host = CFG.domain, timeoutMs = 10000 } = {}) {
  const samples = []
  for (const ip of ips.slice(0, CFG.maxIps)) {
    for (let i = 0; i < CFG.samplesPerIp; i += 1) {
      const path = `${CFG.healthPath}?edge_probe=${Date.now()}-${i}`
      samples.push(await httpsProbe({ ip, host, path, timeoutMs }))
    }
  }
  return samples
}

async function probeHost({ host = CFG.domain, timeoutMs = 10000, count = 3 } = {}) {
  const samples = []
  for (let i = 0; i < count; i += 1) {
    samples.push(await httpsProbe({ host, path: `${CFG.healthPath}?edge_probe=${Date.now()}-${i}`, timeoutMs }))
  }
  return samples
}

function classify(samples, kind) {
  const arr = Array.isArray(samples) ? samples : []
  const good = arr.filter((s) => s && s.code === 200 && s.bodyOk)
  const med = median(good.map((s) => s.totalMs))
  if (arr.length === 0) return { class: 'unknown', median: null, good: 0, total: 0 }
  if (good.length < 2) return { class: 'down', median: med, good: good.length, total: arr.length }
  if (kind === 'eo') {
    return { class: med !== null && med <= CFG.eoOkMs ? 'ok' : 'slow', median: med, good: good.length, total: arr.length }
  }
  return { class: med !== null && med <= CFG.cfOkMs ? 'ok' : 'slow', median: med, good: good.length, total: arr.length }
}

// ────────────────────────────── 腾讯云 ──────────────────────────────
function tcCall(cred, host, service, action, version, payload = {}, timeoutMs = 15000) {
  const sha = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex')
  const hmac = (k, m) => crypto.createHmac('sha256', k).update(m, 'utf8').digest()
  const ts = Math.floor(Date.now() / 1000)
  const date = new Date(ts * 1000).toISOString().slice(0, 10)
  const body = JSON.stringify(payload)
  const ch = `content-type:application/json; charset=utf-8\nhost:${host}\nx-tc-action:${action.toLowerCase()}\n`
  const sh = 'content-type;host;x-tc-action'
  const cr = ['POST', '/', '', ch, sh, sha(body)].join('\n')
  const scope = `${date}/${service}/tc3_request`
  const sts = ['TC3-HMAC-SHA256', String(ts), scope, sha(cr)].join('\n')
  const k = hmac(hmac(hmac(`TC3${cred.key}`, date), service), 'tc3_request')
  const sig = hmac(k, sts).toString('hex')
  return fetch(`https://${host}`, {
    method: 'POST',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-TC-Action': action,
      'X-TC-Timestamp': String(ts),
      'X-TC-Version': version,
      Authorization: `TC3-HMAC-SHA256 Credential=${cred.id}/${scope}, SignedHeaders=${sh}, Signature=${sig}`,
    },
    body,
  })
    .then(async (res) => {
      const j = await res.json().catch(() => ({}))
      const r = j.Response || {}
      if (r.Error) throw new Error(`${r.Error.Code}: ${r.Error.Message}`)
      return r
    })
}

async function billingBalance(cred) {
  try {
    const r = await tcCall(cred, 'billing.tencentcloudapi.com', 'billing', 'DescribeAccountBalance', '2018-07-09', {})
    const n = Number(r.Balance)
    return Number.isFinite(n) ? n : null
  } catch (e) {
    appendLog('warn', 'billing-balance-failed', { error: String(e?.message || e).slice(0, 120) })
    return null
  }
}

async function getTencentFacts() {
  const cred = resolveCredentials()
  if (!cred) throw new Error('TENCENT credentials missing')
  const zones = await teoCall(cred, 'DescribeZones', { Limit: 100, Offset: 0 })
  const zone = (zones.data.Zones || []).find((z) => String(z.ZoneName || '').toLowerCase() === CFG.zoneName)
  if (!zone) throw new Error(`EdgeOne zone not found: ${CFG.zoneName}`)
  const domains = await teoCall(cred, 'DescribeAccelerationDomains', { ZoneId: zone.ZoneId, Limit: 100, Offset: 0 })
  const www = (domains.data.AccelerationDomains || []).find((d) => String(d.DomainName || '').toLowerCase() === CFG.domain)
  if (!www) throw new Error(`EdgeOne domain not found: ${CFG.domain}`)
  const cert = (www.Certificate?.List || []).find((c) => c.Status === 'deployed') || www.Certificate?.List?.[0] || null
  const certExpireMs = cert?.ExpireTime ? Date.parse(cert.ExpireTime) : null
  const balance = await billingBalance(cred)
  return {
    zoneId: zone.ZoneId,
    zonePaused: zone.Paused === true || zone.ActiveStatus === 'paused',
    zoneStatus: zone.Status || null,
    planType: zone.PlanType || null,
    domainStatus: www.DomainStatus || null,
    cname: www.Cname || CFG.eoDefaultCname,
    certMode: www.Certificate?.Mode || null,
    certStatus: cert?.Status || null,
    certExpire: cert?.ExpireTime || null,
    certDaysLeft: Number.isFinite(certExpireMs) ? Math.floor((certExpireMs - Date.now()) / 86400000) : null,
    balance,
  }
}

// ────────────────────────────── 状态与判断 ──────────────────────────────
function defaultState() {
  return {
    version: 1,
    mode: null,
    since: null,
    lastSwitchAt: null,
    lastSwitchReason: null,
    consecutive: {
      eoOk: 0,
      eoDown: 0,
      eoSlow: 0,
      eoUnavailable: 0,
      cfOk: 0,
      cfDown: 0,
      cfSlow: 0,
    },
    counters: { day: today(), promotions: 0, demotions: 0 },
    cfIps: [],
    cfTarget: null,
    lastFacts: null,
    lastAlert: null,
    alerts: {},
  }
}

function loadState() {
  const s = readJson(STATE_FILE, null)
  if (!s || typeof s !== 'object') return defaultState()
  return { ...defaultState(), ...s, consecutive: { ...defaultState().consecutive, ...(s.consecutive || {}) }, counters: { ...defaultState().counters, ...(s.counters || {}) } }
}

function normalizeCounters(state) {
  if (state.counters.day !== today()) {
    state.counters = { day: today(), promotions: 0, demotions: 0 }
  }
}

export function decide({ mode, eo, cf, originOk, controlOk, state, now = Date.now(), force = null }) {
  const c = state.consecutive || {}
  if (force === 'eo') return { action: 'switch', target: 'eo', reason: 'manual-force-eo' }
  if (force === 'cf') return { action: 'switch', target: 'cf', reason: 'manual-force-cf' }
  if (!originOk) return { action: 'none', reason: 'origin-unhealthy' }
  if (!controlOk) return { action: 'none', reason: 'control-unreachable' }
  // EO 已退役且实测不可用（zone-paused）：CF 模式下不再尝试提升到 EO。
  // 判据用 !eo.available（实测可用性），不用 eo.unavailable —— 后者只在部分分支被赋值，
  // 用它会让本短路在某些轮次静默失效（2026-12-13 实跑复现）。
  // 退役文件只是接受书，真正的开关是平台的可用性；单测里可用 EO 的提升用例仍按原判据走。
  if (mode === 'cf' && !eo.available && eoRetired()) return { action: 'none', reason: 'eo-retired:cf-only' }

  const switchedRecentlyPromote = ageMinutes(state.lastSwitchAt, now) < CFG.cooldownPromoteMin
  const switchedRecentlyDemote = ageMinutes(state.lastSwitchAt, now) < CFG.cooldownDemoteMin

  if (mode === 'eo') {
    if (eo.unavailable && (c.eoUnavailable || 0) >= CFG.demoteStreak) {
      return { action: 'switch', target: 'cf', reason: `eo-unavailable:${eo.unavailableReason || 'unknown'}` }
    }
    if (eo.probe.class === 'down' && (c.eoDown || 0) >= CFG.demoteStreak) {
      return { action: 'switch', target: 'cf', reason: `eo-down:${c.eoDown}` }
    }
    if (eo.probe.class === 'slow' && (c.eoSlow || 0) >= CFG.slowStreak && cf.probe.class !== 'down') {
      return { action: 'switch', target: 'cf', reason: `eo-slow:${c.eoSlow}` }
    }
    if (eo.balance !== null && eo.balance < 0 && cf.probe.class !== 'down') {
      return { action: 'switch', target: 'cf', reason: 'tencent-balance-negative' }
    }
    if (eo.planType && eo.planType !== 'plan-free') {
      return { action: 'switch', target: 'cf', reason: `eo-plan-not-free:${eo.planType}` }
    }
    if (eo.certDaysLeft !== null && eo.certDaysLeft < 7) {
      return { action: 'switch', target: 'cf', reason: `eo-cert-expiring:${eo.certDaysLeft}d` }
    }
    return { action: 'none', reason: 'stay-eo' }
  }

  if (mode === 'cf') {
    const cfDown = cf.probe.class === 'down'
    const eoReady = eo.available && eo.probe.class === 'ok'
    // 紧急通道：CF 连续两轮断流，EO 本轮健康，立即切
    if (cfDown && (c.cfDown || 0) >= 2 && eoReady && eo.balance !== null && eo.balance >= 0) {
      return { action: 'switch', target: 'eo', reason: `cf-down-emergency:${c.cfDown}` }
    }
    if (switchedRecentlyPromote && eo.available && eo.balance !== null && eo.balance >= 0) {
      return { action: 'none', reason: `cooldown-promote:${CFG.cooldownPromoteMin}m` }
    }
    if (!eo.available) return { action: 'none', reason: `eo-unavailable:${eo.unavailableReason || 'unknown'}` }
    if (eo.balance === null) return { action: 'none', reason: 'balance-unknown' }
    if (eo.balance < 0) return { action: 'none', reason: 'tencent-balance-negative' }
    if (eo.planType !== 'plan-free') return { action: 'none', reason: `eo-plan-not-free:${eo.planType}` }
    if (eo.certDaysLeft !== null && eo.certDaysLeft < 7) return { action: 'none', reason: `eo-cert-expiring:${eo.certDaysLeft}d` }
    if ((state.counters.promotions || 0) >= CFG.maxPromotePerDay) return { action: 'none', reason: 'daily-promote-cap' }
    if ((c.eoOk || 0) < CFG.promoteStreak) return { action: 'none', reason: `eo-ok-streak:${c.eoOk || 0}/${CFG.promoteStreak}` }
    const eoMed = eo.probe.median
    const cfMed = cf.probe.median
    const faster = cf.probe.class !== 'ok' || (Number.isFinite(eoMed) && Number.isFinite(cfMed) && eoMed <= cfMed * 0.7)
    if (!faster) return { action: 'none', reason: `cf-not-slower:eo=${Math.round(eoMed)}ms cf=${Math.round(cfMed)}ms` }
    if (switchedRecentlyDemote && state.lastSwitchReason?.startsWith('eo-')) {
      return { action: 'none', reason: `demote-dwell:${CFG.cooldownDemoteMin}m` }
    }
    return { action: 'switch', target: 'eo', reason: `promote:eo=${Math.round(eoMed)}ms cf=${Math.round(cfMed)}ms` }
  }

  return { action: 'none', reason: `unknown-mode:${mode}` }
}

function bumpConsecutive(prev, eo, cf) {
  const c = { ...prev }
  c.eoOk = eo.available && eo.probe.class === 'ok' ? (c.eoOk || 0) + 1 : 0
  c.eoDown = eo.probe.class === 'down' ? (c.eoDown || 0) + 1 : 0
  c.eoSlow = eo.probe.class === 'slow' ? (c.eoSlow || 0) + 1 : 0
  c.eoUnavailable = eo.unavailable ? (c.eoUnavailable || 0) + 1 : 0
  c.cfOk = cf.probe.class === 'ok' ? (c.cfOk || 0) + 1 : 0
  c.cfDown = cf.probe.class === 'down' ? (c.cfDown || 0) + 1 : 0
  c.cfSlow = cf.probe.class === 'slow' ? (c.cfSlow || 0) + 1 : 0
  return c
}

// ────────────────────────────── 告警 ──────────────────────────────
function sendAlert({ title, message, alertId, dedupeHours = 6, severity = 'warning' }) {
  if (process.argv.includes('--no-alert')) {
    appendLog('info', 'alert-skipped-no-alert', { title })
    return
  }
  if (!existsSync(TSX) || !existsSync(NOTIFY)) {
    appendLog('warn', 'alert-skipped-missing-notifier', { tsx: existsSync(TSX), notify: existsSync(NOTIFY) })
    return
  }
  const msgFile = join(STATE_DIR, `edge-alert-${Date.now()}.txt`)
  try {
    ensureDir(msgFile)
    writeFileSync(msgFile, `${message}\n`, 'utf8')
    const out = execFileSync(
      process.execPath,
      [
        TSX,
        NOTIFY,
        '--title',
        title,
        '--severity',
        severity,
        '--message-file',
        msgFile,
        '--alert-id',
        alertId,
        '--dedupe-hours',
        String(dedupeHours),
        '--source',
        'ihui/edge-switch',
        '--environment',
        'production',
      ],
      { cwd: APP_DIR, encoding: 'utf8', timeout: 120000, windowsHide: true, maxBuffer: 8 << 20 },
    )
    appendLog('info', 'alert-sent', { title, alertId, tail: String(out).trim().split(/\r?\n/).slice(-1)[0] })
  } catch (e) {
    appendLog('warn', 'alert-failed', { title, alertId, error: String(e?.message || e).slice(0, 160) })
  } finally {
    try {
      unlinkSync(msgFile)
    } catch {
      /* ignore */
    }
  }
}

function maybeAlertBlocked(eo, state) {
  if (!eo || (!eo.zonePaused && eo.domainStatus === 'online')) return
  const key = `eo-blocked:${eo.zonePaused ? 'paused' : eo.domainStatus}`
  if (alertFresh(state, key, 24)) return
  sendAlert({
    title: 'EdgeOne 不可用，公网入口保持 Cloudflare',
    message: [
      `时间：${nowIso()}`,
      `站点：${CFG.zoneName}`,
      `状态：${eo.zonePaused ? '站点 paused（已停用）' : `加速域名 ${eo.domainStatus}`}`,
      eo.balance !== null ? `腾讯云余额：${eo.balance.toFixed(2)} 元` : '腾讯云余额：未取到',
      '',
      eo.balance !== null && eo.balance < 0
        ? '判定：账号欠费导致 EdgeOne 被平台停用。结清欠费后本守护会自动恢复 EdgeOne 并切回。'
        : '判定：EdgeOne 侧不可用。本守护会继续用 Cloudflare 兜底，恢复条件满足后自动切回。',
      '',
      '影响：www 走 Cloudflare 跨境回源，首屏可能 2–20 秒；api / WebSocket 不受影响。',
    ].join('\n'),
    alertId: key,
    dedupeHours: 24,
    severity: 'critical',
  })
  markAlert(state, key)
}

function maybeAlertBalance(balance, state) {
  if (balance === null || balance >= 0) return
  // 2026-12-13：EO 退役后，负余额是"已接受"的长期状态（不补缴），不再每 24 小时重复发信。
  // 新扣费由 zero-spend-guard 的 charged 档负责（余额比基线下降才发）。
  if (eoRetired()) return
  const key = 'tencent-balance-negative'
  if (alertFresh(state, key, 24)) return
  sendAlert({
    title: '腾讯云账号欠费，EdgeOne 已被停用',
    message: [
      `时间：${nowIso()}`,
      `余额：${balance.toFixed(2)} 元（欠费 ${Math.abs(balance).toFixed(2)} 元）`,
      '',
      '判定：腾讯云账号处于欠费状态，EdgeOne 站点已被平台暂停，短信通道也可能受影响。',
      '欠费来源：账单明细指向 COS 标准存储/流量（ihui-genapp-assets），不是 EdgeOne 免费版流量费。',
      '动作：本守护保持 Cloudflare 兜底；结清欠费后会自动恢复 EdgeOne 并切回。',
      '',
      '这是真实故障，不是演练。',
    ].join('\n'),
    alertId: key,
    dedupeHours: 24,
    severity: 'critical',
  })
  markAlert(state, key)
}

// ────────────────────────────── 切换与验证 ──────────────────────────────
async function waitForRecord(target, timeoutMs = 120000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const rec = await cfGetWwwRecord()
    const ok =
      target === 'eo'
        ? String(rec.content).includes('eo.dnse0.com') && rec.proxied === false
        : String(rec.content).includes('cfargotunnel.com') && rec.proxied === true
    if (ok) return rec
    await sleep(5000)
  }
  throw new Error(`record-not-updated:${target}`)
}

async function verifySwitch(target, timeoutMs = 180000) {
  const deadline = Date.now() + timeoutMs
  const eoIps = await dohIps(CFG.eoDefaultCname)
  let last = null
  while (Date.now() < deadline) {
    const dns = await dohResolve(CFG.domain)
    let ips = dns.ok ? dns.ips : []
    if (target === 'eo') {
      // 必须已经解析到 EO 接入点，否则说明 DNS 还没生效/还在 CF，不能拿 CF 的 200 冒充 EO
      ips = ips.filter((ip) => eoIps.includes(ip))
    } else if (eoIps.length) {
      // 切 CF 时必须排除 EO IP：DNS 还没生效时可能仍解析到 EO，EO 的 200 不能冒充 CF 成功
      ips = ips.filter((ip) => !eoIps.includes(ip))
    }
    if (ips.length) {
      const samples = await probeIps(ips, { timeoutMs: target === 'eo' ? CFG.timeoutEoMs : CFG.timeoutCfMs })
      const cls = classify(samples, target === 'eo' ? 'eo' : 'cf')
      last = cls
      if (cls.class === 'ok') return { ok: true, cls, via: 'doh-ip' }
      if (target === 'cf' && cls.class === 'slow' && cls.good >= 2) return { ok: true, cls, via: 'doh-ip' }
    }
    await sleep(10000)
  }
  // 最后再走一次系统 DNS，区分“DNS 没生效”与“边缘真不可用”
  const samples = await probeHost({ timeoutMs: CFG.timeoutPublicMs, count: 3 })
  const cls = classify(samples, target === 'eo' ? 'eo' : 'cf')
  return { ok: false, cls: cls.class === 'unknown' ? last : cls, via: 'system-dns' }
}

async function switchTo({ target, reason, facts, state, dryRun = false }) {
  if (target === 'eo' && facts && (!facts.available || facts.zonePaused)) {
    appendLog('info', 'switch-skip', { target, reason, why: 'eo-unavailable', zonePaused: facts.zonePaused, domainStatus: facts.domainStatus })
    return { ok: false, reason: 'eo-unavailable' }
  }
  const before = await cfGetWwwRecord()
  const backup = { id: before.id, content: before.content, proxied: before.proxied, ttl: before.ttl, at: nowIso() }
  const cfTarget = state.cfTarget || (String(before.content).includes('cfargotunnel.com') ? before.content : CFG.cfDefaultTarget)
  const content = target === 'eo' ? facts?.cname || CFG.eoDefaultCname : cfTarget
  const patch = target === 'eo' ? { content, proxied: false, ttl: 60 } : { content, proxied: true, ttl: 1 }

  appendLog('info', 'switch-start', { target, reason, from: before.content, to: content, dryRun })
  if (dryRun) return { ok: true, dryRun: true, backup, patch }

  writeJsonAtomic(BACKUP_FILE, { version: 1, at: nowIso(), reason, target, before: backup, patch })

  let applied = false
  try {
    await cfPatchRecord(before.id, patch)
    applied = true
    await waitForRecord(target)
    const verified = await verifySwitch(target)
    if (!verified.ok) {
      throw new Error(`public-verify-failed:${verified.cls?.class || 'unknown'}`)
    }
    state.mode = target
    state.since = nowIso()
    state.lastSwitchAt = nowIso()
    state.lastSwitchReason = reason
    state.cfTarget = target === 'cf' ? content : state.cfTarget
    if (target === 'eo') state.counters.promotions = (state.counters.promotions || 0) + 1
    else state.counters.demotions = (state.counters.demotions || 0) + 1
    appendLog('info', 'switch-ok', { target, reason, verified: verified.cls })
    sendAlert({
      title: target === 'eo' ? '公网入口已切回 EdgeOne' : '公网入口已切到 Cloudflare 兜底',
      message: [
        `时间：${nowIso()}`,
        `动作：www.aizhs.top → ${target === 'eo' ? 'EdgeOne（国内节点）' : 'Cloudflare Tunnel（兜底）'}`,
        `原因：${reason}`,
        `实测：中位 ${verified.cls?.median ? Math.round(verified.cls.median) : '?'}ms，成功样本 ${verified.cls?.good}/${verified.cls?.total}`,
        `记录：${content}（proxied=${patch.proxied}，ttl=${patch.ttl}）`,
      ].join('\n'),
      alertId: `edge-switch-${target}`,
      dedupeHours: 6,
      severity: target === 'cf' ? 'warning' : 'info',
    })
    return { ok: true, verified: verified.cls }
  } catch (e) {
    const err = String(e?.message || e).slice(0, 200)
    appendLog('error', 'switch-failed', { target, reason, error: err, applied })
    if (applied) {
      try {
        await cfPatchRecord(before.id, { content: backup.content, proxied: backup.proxied, ttl: backup.ttl })
        const backupMode = modeFromRecord(backup)
        if (backupMode === 'eo' || backupMode === 'cf') await waitForRecord(backupMode, 90000)
        appendLog('warn', 'switch-rolled-back', { target, to: backup.content, backupMode })
      } catch (rollbackErr) {
        appendLog('error', 'switch-rollback-failed', { target, error: String(rollbackErr?.message || rollbackErr).slice(0, 200) })
      }
    }
    sendAlert({
      title: '边缘切换失败，已回滚',
      message: [
        `时间：${nowIso()}`,
        `目标：${target}`,
        `原因：${reason}`,
        `错误：${err}`,
        `回滚：${applied ? '已尝试写回原记录' : '未写入，无需回滚'}`,
        `原记录：${backup.content}（proxied=${backup.proxied}）`,
      ].join('\n'),
      alertId: 'edge-switch-failed',
      dedupeHours: 2,
      severity: 'critical',
    })
    return { ok: false, error: err }
  }
}

// ────────────────────────────── 主流程 ──────────────────────────────
async function gather({ mode, state }) {
  const facts = await getTencentFacts()
  const eoDns = await dohResolve(facts.cname || CFG.eoDefaultCname)
  const eoIps = eoDns.ok ? eoDns.ips : []
  const eoAvailable = !facts.zonePaused && facts.domainStatus === 'online' && eoIps.length > 0 && facts.certStatus === 'deployed'
  let unavailableReason = null
  if (facts.zonePaused) unavailableReason = 'zone-paused'
  else if (facts.domainStatus !== 'online') unavailableReason = `domain-${facts.domainStatus || 'unknown'}`
  else if (!eoIps.length) unavailableReason = eoDns.nxdomain ? 'cname-nxdomain' : 'cname-unresolved'
  else if (facts.certStatus !== 'deployed') unavailableReason = `cert-${facts.certStatus || 'unknown'}`

  const eoSamples = eoAvailable ? await probeIps(eoIps, { timeoutMs: CFG.timeoutEoMs }) : []
  const eoProbe = classify(eoSamples, 'eo')

  let cfIps = []
  let cfSamples = []
  if (mode === 'cf') {
    const cfDns = await dohResolve(CFG.domain)
    cfIps = cfDns.ok ? cfDns.ips : []
    if (cfIps.length) state.cfIps = cfIps.slice(0, 4)
    cfSamples = cfIps.length ? await probeIps(cfIps, { timeoutMs: CFG.timeoutCfMs }) : []
  } else {
    cfIps = Array.isArray(state.cfIps) ? state.cfIps : []
    cfSamples = cfIps.length ? await probeIps(cfIps, { timeoutMs: CFG.timeoutCfMs }) : []
  }
  const cfProbe = classify(cfSamples, 'cf')

  return {
    facts,
    eo: {
      ...facts,
      available: eoAvailable,
      unavailableReason,
      probe: eoProbe,
      ips: eoIps,
      samples: eoSamples,
      balance: facts.balance,
    },
    cf: { probe: cfProbe, ips: cfIps, samples: cfSamples },
  }
}

async function localOriginOk() {
  return new Promise((resolveProbe) => {
    const req = http.request(
      { host: '127.0.0.1', port: 8801, path: '/api/health', method: 'GET', timeout: 4000, headers: { Host: CFG.domain } },
      (res) => {
        let body = ''
        res.setEncoding('utf8')
        res.on('data', (d) => {
          if (body.length < 4096) body += d
        })
        res.on('end', () => resolveProbe(res.statusCode === 200 && /"status"\s*:\s*"ok"/.test(body)))
      },
    )
    req.on('timeout', () => req.destroy(new Error('timeout')))
    req.on('error', () => resolveProbe(false))
    req.end()
  })
}

async function controlOk() {
  const checks = await Promise.all(
    ['https://www.baidu.com/', 'https://cloud.tencent.com/'].map(
      (url) =>
        new Promise((resolveProbe) => {
          const req = https.request(url, { method: 'HEAD', timeout: 6000, family: 4 }, (res) => {
            res.resume()
            resolveProbe(res.statusCode > 0 && res.statusCode < 500)
          })
          req.on('timeout', () => req.destroy(new Error('timeout')))
          req.on('error', () => resolveProbe(false))
          req.end()
        }),
    ),
  )
  return checks.some(Boolean)
}

function modeFromRecord(rec) {
  const c = String(rec?.content || '')
  if (c.includes('eo.dnse0.com')) return 'eo'
  if (c.includes('cfargotunnel.com')) return 'cf'
  return 'other'
}

function acquireLock() {
  ensureDir(LOCK_FILE)
  if (existsSync(LOCK_FILE)) {
    const old = Number(readFileSync(LOCK_FILE, 'utf8').trim())
    const alive = Number.isFinite(old) && old > 0
    if (alive) {
      try {
        process.kill(old, 0)
        return false
      } catch {
        /* stale */
      }
    }
  }
  writeFileSync(LOCK_FILE, String(process.pid), 'utf8')
  return true
}
function releaseLock() {
  try {
    if (existsSync(LOCK_FILE) && readFileSync(LOCK_FILE, 'utf8').trim() === String(process.pid)) unlinkSync(LOCK_FILE)
  } catch {
    /* ignore */
  }
}

async function runOnce({ dryRun = false, force = null, statusOnly = false } = {}) {
  if (existsSync(HOLD_FILE) && !force) {
    appendLog('info', 'hold', { file: HOLD_FILE })
    console.log('HOLD: edge-switch.hold exists, no action')
    return 3
  }
  if (!acquireLock()) {
    console.log('SKIP: another edge-switch run is active')
    return 0
  }
  try {
    const state = loadState()
    normalizeCounters(state)
    const rec = await cfGetWwwRecord()
    if (rec.proxied && String(rec.content).includes('cfargotunnel.com')) state.cfTarget = rec.content
    const recordMode = modeFromRecord(rec)
    if (recordMode !== 'other' && state.mode && state.mode !== recordMode) {
      appendLog('warn', 'mode-reconciled', { from: state.mode, to: recordMode, content: rec.content })
    }
    if (recordMode !== 'other') state.mode = recordMode
    const currentMode = recordMode === 'other' ? state.mode || 'other' : recordMode
    if (!state.mode) {
      state.mode = currentMode
      state.since = nowIso()
    }
    if (currentMode === 'other') {
      console.log(`UNJUDGED: record content is neither EO nor CF: ${rec.content}`)
      return 2
    }

    const originOk = await localOriginOk()
    const control = await controlOk()
    const { facts, eo, cf } = await gather({ mode: currentMode, state })

    // 自动恢复：欠费结清后，若站点仍 paused，先启用（不切 DNS，下一轮再判）
    if (!dryRun && !force && currentMode === 'cf' && eo.zonePaused && eo.balance !== null && eo.balance >= 0) {
      try {
        const r = await teoCall(resolveCredentials(), 'ModifyZoneStatus', { ZoneId: eo.zoneId, Paused: false })
        appendLog('info', 'eo-auto-resume', { ok: r.ok, error: r.error || null })
        if (r.ok) {
          sendAlert({
            title: 'EdgeOne 已自动恢复，等待切回',
            message: `时间：${nowIso()}\n动作：ModifyZoneStatus Paused=false\n余额：${eo.balance.toFixed(2)} 元\n下一步：等域名 online、CNAME 可解析后自动切回。`,
            alertId: 'edge-eo-auto-resume',
            dedupeHours: 24,
            severity: 'info',
          })
        }
      } catch (e) {
        appendLog('warn', 'eo-auto-resume-failed', { error: String(e?.message || e).slice(0, 160) })
      }
    }

    state.consecutive = bumpConsecutive(state.consecutive || {}, eo, cf)
    if (recordMode === 'other') appendLog('warn', 'dns-unexpected', { content: rec.content })
    const decision =
      recordMode === 'other' && !force
        ? { action: 'none', reason: 'dns-unexpected' }
        : decide({
            mode: currentMode,
            eo,
            cf,
            originOk,
            controlOk: control,
            state,
            force,
          })

    const snapshot = {
      at: nowIso(),
      mode: currentMode,
      record: { content: rec.content, proxied: rec.proxied, ttl: rec.ttl },
      originOk,
      controlOk: control,
      eo: {
        zonePaused: eo.zonePaused,
        zoneStatus: eo.zoneStatus,
        planType: eo.planType,
        domainStatus: eo.domainStatus,
        certStatus: eo.certStatus,
        certDaysLeft: eo.certDaysLeft,
        cname: eo.cname,
        ips: eo.ips,
        available: eo.available,
        unavailableReason: eo.unavailableReason,
        balance: eo.balance,
        probe: eo.probe,
      },
      cf: { ips: cf.ips, probe: cf.probe },
      consecutive: state.consecutive,
      decision,
    }
    state.lastFacts = snapshot

    if (statusOnly) {
      console.log(JSON.stringify(snapshot, null, 2))
      return 0
    }

    console.log(
      `MODE=${currentMode} origin=${originOk ? 'ok' : 'BAD'} control=${control ? 'ok' : 'BAD'} ` +
        `eo=${eo.available ? eo.probe.class : `unavailable:${eo.unavailableReason}`} ` +
        `cf=${cf.probe.class} balance=${eo.balance ?? '?'} decision=${decision.action}:${decision.reason}`,
    )

    if (decision.action === 'switch') {
      const result = await switchTo({ target: decision.target, reason: decision.reason, facts: eo, state, dryRun })
      if (!dryRun) state.consecutive = defaultState().consecutive
      const status = result.ok ? 'ok' : result.reason === 'eo-unavailable' ? 'skip' : 'FAILED'
      const out = dryRun ? `DRY-RUN would switch to ${decision.target}: ${decision.reason}` : `SWITCH ${decision.target}: ${status}`
      console.log(out)
      if (!dryRun) writeJsonAtomic(STATE_FILE, state)
      if (!result.ok && result.reason === 'eo-unavailable') {
        return 0
      }
      return result.ok ? 0 : 1
    }

    // 双边缘断流：只告警，不切；dry-run 不发信
    if (!dryRun && eo.probe.class === 'down' && cf.probe.class === 'down' && control) {
      const key = 'edge-both-down'
      if (!alertFresh(state, key, 1)) {
        sendAlert({
          title: '两个边缘都不可达',
          message: [
            `时间：${nowIso()}`,
            `本机源站：${originOk ? '正常' : '异常'}`,
            `EdgeOne：${eo.available ? '可达但断流' : `不可用（${eo.unavailableReason}）`}`,
            `Cloudflare：断流`,
            '',
            '判定：两个公网边缘都拿不到 200，切换无意义；优先查源站/本机出口/隧道。',
          ].join('\n'),
          alertId: key,
          dedupeHours: 1,
          severity: 'critical',
        })
        markAlert(state, key)
      }
    }

    // 欠费/被停用：真实故障，单独告警；欠费时只发一封，避免同一根因重复报；dry-run 不发信
    if (!dryRun) {
      maybeAlertBalance(eo.balance, state)
      if (eo.balance === null || eo.balance >= 0) maybeAlertBlocked(eo, state)
    } else {
      appendLog('info', 'dry-run-no-alert', { balance: eo.balance, zonePaused: eo.zonePaused, domainStatus: eo.domainStatus })
    }

    if (!dryRun) writeJsonAtomic(STATE_FILE, state)
    return 0
  } catch (e) {
    appendLog('error', 'run-failed', { error: String(e?.message || e).slice(0, 200) })
    console.error(`UNJUDGED: ${String(e?.message || e).slice(0, 200)}`)
    maybeAlertFatal(e?.message || e)
    return 2
  } finally {
    releaseLock()
  }
}

// ────────────────────────────── 自检 ──────────────────────────────
function selfTest() {
  const failures = []
  const eq = (name, actual, expected) => {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) failures.push(`${name}: 期望 ${JSON.stringify(expected)} 实得 ${JSON.stringify(actual)}`)
  }
  const ok = (name, cond) => {
    if (!cond) failures.push(`${name}: 断言不成立`)
  }
  const mk = (code, ms, bodyOk = code === 200) => ({ code, bodyOk, totalMs: ms, ttfbMs: ms, tlsMs: ms / 2, error: null })
  eq('classify-ok', classify([mk(200, 800), mk(200, 900), mk(200, 700)], 'eo').class, 'ok')
  eq('classify-slow', classify([mk(200, 4000), mk(200, 5000), mk(200, 6000)], 'eo').class, 'slow')
  eq('classify-down', classify([mk(200, 800), mk(0, 8000, false), mk(0, 8000, false)], 'eo').class, 'down')
  eq('classify-cf-slow-ok', classify([mk(200, 5000), mk(200, 7000), mk(200, 4000)], 'cf').class, 'ok')
  eq('classify-empty', classify([], 'eo').class, 'unknown')

  const baseState = defaultState()
  baseState.lastSwitchAt = new Date(Date.now() - 120 * 60000).toISOString()
  baseState.counters = { day: today(), promotions: 0, demotions: 0 }
  const eoOk = { available: true, planType: 'plan-free', balance: 10, certDaysLeft: 60, unavailableReason: null, probe: { class: 'ok', median: 500 }, zonePaused: false, domainStatus: 'online' }
  const cfSlow = { probe: { class: 'slow', median: 5000 } }
  const cfDown = { probe: { class: 'down', median: null } }
  const cfOk = { probe: { class: 'ok', median: 700 } }

  eq(
    'promote-when-slower',
    decide({ mode: 'cf', eo: eoOk, cf: cfSlow, originOk: true, controlOk: true, state: { ...baseState, consecutive: { ...baseState.consecutive, eoOk: 3 } } }).action,
    'switch',
  )
  eq(
    'no-promote-when-equal',
    decide({ mode: 'cf', eo: eoOk, cf: cfOk, originOk: true, controlOk: true, state: { ...baseState, consecutive: { ...baseState.consecutive, eoOk: 3 } } }).action,
    'none',
  )
  eq(
    'emergency-promote',
    decide({ mode: 'cf', eo: eoOk, cf: cfDown, originOk: true, controlOk: true, state: { ...baseState, consecutive: { ...baseState.consecutive, cfDown: 2 } } }).action,
    'switch',
  )
  eq(
    'demote-eo-down',
    decide({ mode: 'eo', eo: { ...eoOk, probe: { class: 'down' } }, cf: cfOk, originOk: true, controlOk: true, state: { ...baseState, consecutive: { ...baseState.consecutive, eoDown: 2 } } }).target,
    'cf',
  )
  eq(
    'demote-balance',
    decide({ mode: 'eo', eo: { ...eoOk, balance: -17 }, cf: cfOk, originOk: true, controlOk: true, state: baseState }).target,
    'cf',
  )
  eq(
    'block-origin',
    decide({ mode: 'cf', eo: eoOk, cf: cfSlow, originOk: false, controlOk: true, state: baseState }).reason,
    'origin-unhealthy',
  )
  eq(
    'no-promote-balance-unknown',
    decide({ mode: 'cf', eo: { ...eoOk, balance: null }, cf: cfSlow, originOk: true, controlOk: true, state: { ...baseState, consecutive: { ...baseState.consecutive, eoOk: 3 } } }).reason,
    'balance-unknown',
  )

  if (failures.length) {
    console.log(`SELF-TEST FAIL (${failures.length})`)
    for (const f of failures) console.log(` - ${f}`)
    return 1
  }
  console.log('SELF-TEST OK')
  return 0
}

// ────────────────────────────── CLI ──────────────────────────────
async function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) return selfTest()
  if (argv.includes('--help')) {
    console.log('用法: node ops/edge/edge-switch-guard.mjs [--once|--dry-run|--status|--force=eo|--force=cf|--self-test] [--no-alert]')
    return 0
  }
  const dryRun = argv.includes('--dry-run')
  const statusOnly = argv.includes('--status')
  const forceArg = argv.find((a) => a.startsWith('--force='))
  const force = forceArg ? forceArg.split('=')[1] : null
  if (force && !['eo', 'cf'].includes(force)) {
    console.error(`非法 --force=${force}`)
    return 2
  }
  return runOnce({ dryRun, force, statusOnly })
}

main()
  .then((code) => process.exit(code))
  .catch((e) => {
    const text = String(e?.message || e).slice(0, 300)
    console.error(`FATAL: ${text}`)
    appendLog('error', 'fatal', { error: text })
    maybeAlertFatal(text)
    process.exit(2)
  })
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
