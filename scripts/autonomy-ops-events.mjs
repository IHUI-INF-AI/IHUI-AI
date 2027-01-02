#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// P4-1/P4-2：五类事件源只读采集 + 3 分钟去抖 / 重复抑制。
//
// 边界：
//  - 默认只读，不发信、不改 PROJECT_PLAN、不重启任何服务；--apply 只写状态账。
//  - 采集不到（nssm/日志/证书探针不可用）一律记 undetermined，不冒充 fault。
//  - 事件只有过 3 分钟窗口才进入 emit；同一 key 在冷却期内只发一次。
//
// 用法：
//   node scripts/autonomy-ops-events.mjs --once --json
//   node scripts/autonomy-ops-events.mjs --once --apply
//   node scripts/autonomy-ops-events.mjs --self-test
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, statfsSync, writeFileSync } from 'node:fs'
import { freemem, totalmem } from 'node:os'
import { dirname, join, parse, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import tls from 'node:tls'
import { makeCondRecorder } from './lib/selftest-registrant.mjs'
import { NSSM_EXE, decodeNssmOutput } from './lib/nssm-path.mjs'
import { DEVENV_ROOT, legacyPath } from './lib/legacy-paths.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const STATE_FILE = join(ROOT, '.ihui-agent/state/ops-events-state.json')
const INCIDENT_FILE = join(ROOT, '.ihui-agent/state/ops-incidents.jsonl')
const NSSM = NSSM_EXE
const WINDOW_MS = 3 * 60_000
const COOLDOWN_MS = 30 * 60_000

const nowIso = (now = Date.now()) => new Date(now).toISOString()
const clamp = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n)

function eventKey(e) {
  return `${e?.source || 'unknown'}|${e?.key || e?.title || 'event'}`
}

function result(source, state, events = [], why = '') {
  return { source, state, events, why }
}

/** NSSM 服务状态；nssm 不在位 = undetermined，不冒充停止。 */
function probeService({ service = process.env.IHUI_OPS_SERVICE || 'IHUI-API', nssm = NSSM } = {}) {
  if (!existsSync(nssm)) return result('service', 'undetermined', [], `nssm 不在位:${nssm}`)
  // 蓝绿口径：IHUI-API 是旧单实例名；真实活跃面是 BLUE/GREEN 之一。
  // 只看 IHUI-API 会把“BLUE 正在服务、旧名已停”误报成故障。
  let svc = service
  let whyPrefix = ''
  if (service === 'IHUI-API') {
    // 2027-01-02:旧默认值是写死的 D:/DevEnv/... (盘符迁移后不存在 ⇒ 每次读不到状态文件都退回旧名单实例
    // 'IHUI-API',而它早已停用 ⇒ nssm status 报 Can't open service)。改为从仓库根推导,并保留 env 覆盖。
    const stateFile = process.env.IHUI_API_BG_STATE || join(ROOT, 'deploy', 'run', 'api-bluegreen.json')
    try {
      const bg = JSON.parse(readFileSync(stateFile, 'utf8'))
      const active = bg?.active === 'green' ? 'green' : 'blue'
      svc = `IHUI-API-${active.toUpperCase()}`
      whyPrefix = `active=${active} `
    } catch {
      /* 状态文件取不到 ⇒ 仍按旧名判，why 里会带出 */
    }
  }
  try {
    // nssm 的 status 输出也是 UTF-16LE(实测 `S\0E\0R\0V\0I\0C\0E\0_\0R\0U\0N\0N\0I\0N\0G\0`)——按 utf8 读时
    // 每个字母之间夹 NUL,`/RUNNING/i` 永远失配,活的会被判成「非 RUNNING」fault。统一走 decodeNssmOutput。
    const buf = execFileSync(nssm, ['status', svc], { timeout: 8000, windowsHide: true })
    const out = decodeNssmOutput(buf).trim()
    if (/RUNNING/i.test(out)) return result('service', 'ok', [], `${whyPrefix}${svc}=${out}`)
    return result('service', 'fault', [
      {
        source: 'service',
        key: `service:${svc}`,
        severity: 'critical',
        title: `NSSM 服务 ${svc} 非 RUNNING`,
        detail: out || '(空输出)',
      },
    ], `${whyPrefix}${svc}=${out || '(空输出)'}`)
  } catch (e) {
    const raw = Buffer.isBuffer(e?.stdout) && e.stdout.length ? e.stdout : Buffer.isBuffer(e?.stderr) ? e.stderr : null
    const detail = raw ? decodeNssmOutput(raw).trim().slice(0, 200) : String(e?.message ?? e).slice(0, 200)
    return result('service', 'undetermined', [], `nssm status ${svc} 失败:${detail}`)
  }
}

/** /api/health 只读探活；网络失败记 fault，证书/代理类 5xx 也按 fault 报。 */
async function probeHealth({ url = process.env.IHUI_OPS_HEALTH || 'http://127.0.0.1:8802/api/health', timeoutMs = 8000 } = {}) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) })
    if (r.ok) return result('health', 'ok', [], `${r.status} ${url}`)
    return result('health', 'fault', [
      {
        source: 'health',
        key: 'health:api',
        severity: r.status >= 500 ? 'critical' : 'warning',
        title: `/api/health 返回 ${r.status}`,
        detail: url,
      },
    ])
  } catch (e) {
    return result('health', 'fault', [
      {
        source: 'health',
        key: 'health:api',
        severity: 'critical',
        title: '/api/health 不可达',
        detail: `${url} ${e?.message ?? e}`,
      },
    ])
  }
}

/** router 5xx：只读日志尾；没有日志路径 = undetermined，绝不猜。 */
function probeRouter5xx({ logPath = process.env.IHUI_ROUTER_LOG || '', threshold = 5, tailLines = 400, freshMs = 10 * 60_000, now = Date.now(), lines: injectedLines = null } = {}) {
  const candidates = [logPath, legacyPath('D:/DevEnv/logs/svc-api-router.log')].filter(Boolean)
  const file = candidates.find((p) => existsSync(p))
  if (!injectedLines && !file) return result('router5xx', 'undetermined', [], `router 日志不可用:${logPath || '(未配置 IHUI_ROUTER_LOG)'}`)
  try {
    const lines = (injectedLines || readFileSync(file, 'utf8').split(/\r?\n/)).filter(Boolean).slice(-tailLines)
    const lineTime = (line) => {
      const m = line.match(/"time"\s*:\s*"([^"]+)"/)
      if (!m) return null
      const t = Date.parse(m[1])
      return Number.isFinite(t) ? t : null
    }
    const isFive = (line) =>
      /\s5\d\d\s/.test(line) ||
      /"(?:status|statusCode)"\s*:\s*5\d\d/.test(line) ||
      /"msg"\s*:\s*"proxy error"/i.test(line) ||
      /ECONNREFUSED|api upstream unavailable/i.test(line)
    // 只认新鲜日志：本次真实 502 是 JSON 行，旧正则只认“空格包围的 5xx”导致漏报。
    // 10 分钟窗口外的旧错误不再重复建票；没有时间戳的旧格式行保持兼容。
    const hits = lines.filter((line) => {
      if (!isFive(line)) return false
      const t = lineTime(line)
      return t === null || now - t <= freshMs
    })
    if (hits.length < threshold) return result('router5xx', 'ok', [], `5xx=${hits.length}/${threshold}(window=${Math.round(freshMs / 60000)}min)`)
    return result('router5xx', 'fault', [
      {
        source: 'router5xx',
        key: 'router5xx:tail',
        severity: 'critical',
        title: `router 5xx ${hits.length} 条(阈值 ${threshold})`,
        detail: clamp(hits.slice(-3).join(' | '), 300),
      },
    ])
  } catch (e) {
    return result('router5xx', 'undetermined', [], `router 日志读取失败:${e?.message ?? e}`)
  }
}

/** 磁盘/内存阈值；只报低于 10% 的项。盘根从当前仓库/DevEnv 所在盘现推(旧机写死的 D: 在单 C 盘新机上不存在)。 */
function probeResource({ diskRoots = null, minFreePct = 10, memFreePct = 10 } = {}) {
  const roots = diskRoots ?? [...new Set([parse(ROOT).root, parse(DEVENV_ROOT).root])]
  const events = []
  const notes = []
  for (const root of roots) {
    if (!existsSync(root)) {
      notes.push(`${root} 不存在⇒跳过(旧机盘符,换盘后无此盘)`)
      continue
    }
    try {
      const s = statfsSync(root)
      const freePct = (s.bavail / s.blocks) * 100
      notes.push(`${root} free=${freePct.toFixed(1)}%`)
      if (freePct < minFreePct) {
        events.push({
          source: 'resource',
          key: `disk:${root}`,
          severity: 'critical',
          title: `磁盘 ${root} 剩余 ${freePct.toFixed(1)}%`,
          detail: `低于阈值 ${minFreePct}%`,
        })
      }
    } catch (e) {
      notes.push(`${root} 未判定:${e?.message ?? e}`)
    }
  }
  const memPct = (freemem() / totalmem()) * 100
  notes.push(`mem free=${memPct.toFixed(1)}%`)
  if (memPct < memFreePct) {
    events.push({
      source: 'resource',
      key: 'mem:free',
      severity: 'warning',
      title: `内存剩余 ${memPct.toFixed(1)}%`,
      detail: `低于阈值 ${memFreePct}%`,
    })
  }
  return result('resource', events.length ? 'fault' : notes.some((n) => n.includes('未判定')) ? 'undetermined' : 'ok', events, notes.join('; '))
}

/** 证书到期：TLS 只读握手；连不上 = undetermined，不当成过期。 */
function probeCert({ host = process.env.IHUI_OPS_CERT_HOST || 'aizhs.top', port = 443, minDays = 14, timeoutMs = 8000 } = {}) {
  return new Promise((resolvePromise) => {
    let done = false
    const finish = (r) => {
      if (done) return
      done = true
      resolvePromise(r)
    }
    const socket = tls.connect({ host, port, servername: host, timeout: timeoutMs }, () => {
      try {
        const cert = socket.getPeerCertificate()
        const days = (Date.parse(cert.valid_to) - Date.now()) / 86_400_000
        if (!Number.isFinite(days)) return finish(result('cert', 'undetermined', [], '证书 valid_to 取不到'))
        if (days < minDays) {
          return finish(
            result('cert', 'fault', [
              {
                source: 'cert',
                key: `cert:${host}`,
                severity: 'critical',
                title: `证书 ${host} 剩余 ${Math.floor(days)} 天`,
                detail: `阈值 ${minDays} 天;valid_to=${cert.valid_to}`,
              },
            ]),
          )
        }
        finish(result('cert', 'ok', [], `${host} 剩余 ${Math.floor(days)} 天`))
      } catch (e) {
        finish(result('cert', 'undetermined', [], `证书解析失败:${e?.message ?? e}`))
      } finally {
        socket.destroy()
      }
    })
    socket.on('timeout', () => {
      socket.destroy()
      finish(result('cert', 'undetermined', [], `TLS 超时 ${host}:${port}`))
    })
    socket.on('error', (e) => finish(result('cert', 'undetermined', [], `TLS 失败 ${host}:${port}:${e?.message ?? e}`)))
  })
}

async function collectAll({ probes = {} } = {}) {
  const p = {
    service: probes.service || probeService,
    health: probes.health || probeHealth,
    router5xx: probes.router5xx || probeRouter5xx,
    resource: probes.resource || probeResource,
    cert: probes.cert || probeCert,
  }
  const out = {}
  for (const [name, fn] of Object.entries(p)) {
    try {
      out[name] = await fn()
    } catch (e) {
      out[name] = result(name, 'undetermined', [], `probe threw:${e?.message ?? e}`)
    }
  }
  return out
}

/** 3 分钟窗口 + 30 分钟冷却；首见只挂 pending，满窗才 emit。 */
function debounceEvents({ events = [], state = {}, now = Date.now(), windowMs = WINDOW_MS, cooldownMs = COOLDOWN_MS } = {}) {
  const next = { ...state }
  const emit = []
  const pending = []
  for (const event of events) {
    const k = eventKey(event)
    const scoped = event.scope ? `${k}|${event.scope}` : k
    const prev = next[scoped] || { firstAt: now, lastAt: now, count: 0, emittedAt: 0 }
    const firstAt = prev.firstAt || now
    const row = { ...prev, firstAt, lastAt: now, count: (prev.count || 0) + 1 }
    if (row.emittedAt && now - row.emittedAt < cooldownMs) {
      next[scoped] = row
      continue
    }
    if (now - firstAt >= windowMs) {
      row.emittedAt = now
      emit.push({ ...event, key: scoped, firstAt: nowIso(firstAt), at: nowIso(now), count: row.count })
    } else {
      pending.push({ ...event, key: scoped, firstAt: nowIso(firstAt), at: nowIso(now), count: row.count })
    }
    next[scoped] = row
  }
  return { emit, pending, state: next }
}

/** 机读票行；宽度 ≤400，且不写 PROJECT_PLAN（写台账是 live-doc-edit 的事）。 */
function buildTicketLine(event) {
  const level = event.severity === 'critical' ? 'P0' : 'P1'
  const title = clamp(`[OPS][${level}] ${event.title}`, 120)
  const detail = clamp(event.detail, 180)
  const line = `- [ ] ${title}（源:${event.source}；首次:${event.firstAt || event.at}；证据:${detail}；验收:故障消失且同类 24h 不复发）`
  return line.length <= 400 ? line : `${line.slice(0, 396)}...`
}

/** L1–L4 自修分级；只出计划，不执行。 */
function planRemediation(event) {
  if (event.source === 'service' || event.source === 'health') {
    return { level: 'L1', action: 'restart-or-bluegreen', why: '服务/健康面故障，先重启或蓝绿切换', execute: false }
  }
  if (event.source === 'resource' || event.source === 'cert') {
    return { level: 'L2', action: 'config-rollback-or-renew', why: '资源/证书面，先回滚配置或续期', execute: false }
  }
  if (event.source === 'router5xx') {
    return { level: 'L3', action: 'code-fix-via-p0', why: '路由 5xx 走 P0 代码修复链', execute: false }
  }
  return { level: 'L4', action: 'manual', why: '未知源转人工', execute: false }
}

/** P4-4 回滚门：发布后观察 waitMs；健康探针一红即返回 rollback（不自己执行切换）。 */
export async function rollbackGate({
  previousSha = '',
  health,
  waitMs = 60_000,
  intervalMs = 5_000,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  now = () => Date.now(),
} = {}) {
  if (!previousSha) return { state: 'undetermined', why: 'previous SHA 缺失，无法回滚' }
  if (typeof health !== 'function') return { state: 'undetermined', why: 'health 探针缺失' }
  const deadline = now() + waitMs
  let checks = 0
  let last = null
  while (now() < deadline) {
    checks++
    try {
      last = await health()
    } catch (e) {
      last = { ok: false, why: String(e?.message ?? e) }
    }
    if (!last?.ok) {
      return {
        state: 'rollback',
        action: 'switch-to-previous',
        previousSha,
        checks,
        why: `健康门失败:${last?.why || 'health not ok'}`,
      }
    }
    await sleep(Math.min(intervalMs, Math.max(0, deadline - now())))
  }
  return { state: 'healthy', action: null, previousSha, checks, why: `${waitMs}ms 观察窗通过` }
}

/** P4-3 每级独立入口；只给计划/入口，不默认执行。 */
function remediationEntry(level) {
  const table = {
    L1: { level: 'L1', entry: 'ops:restart-or-bluegreen', execute: false, why: '重启/蓝绿切换需人工确认' },
    L2: { level: 'L2', entry: 'ops:config-rollback-or-renew', execute: false, why: '配置回滚/续期需人工确认' },
    L3: { level: 'L3', entry: 'ops:enqueue-code-fix-p0', execute: false, why: '代码修复转 P0 票链' },
    L4: { level: 'L4', entry: 'ops:page-human', execute: false, why: '未知故障转人工' },
  }
  return table[level] || table.L4
}

function recordRemediation(event, plan, { file = join(ROOT, '.ihui-agent/state/ops-remediation.jsonl'), at = nowIso() } = {}) {
  const entry = remediationEntry(plan?.level)
  const row = {
    at,
    source: event?.source || 'unknown',
    key: event?.key || event?.title || 'event',
    title: clamp(event?.title, 120),
    level: entry.level,
    entry: entry.entry,
    execute: false,
    why: entry.why,
  }
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, `${JSON.stringify(row)}\n`, { flag: 'a' })
  return row
}

function loadState(file = STATE_FILE) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return {}
  }
}

function saveState(state, file = STATE_FILE) {
  mkdirSync(dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  writeFileSync(tmp, `${JSON.stringify(state, null, 2)}\n`)
  renameSync(tmp, file)
}

function selfTest() {
  let failed = 0
  let total = 0
  const ok = makeCondRecorder({ onPass: () => total++, onFail: () => { total++; failed++ }, failAsError: true })

  const fake = (source, state, events = []) => result(source, state, events, 'fake')
  const events = [
    { source: 'service', key: 'service:IHUI-API', severity: 'critical', title: 'down', detail: 'x' },
    { source: 'health', key: 'health:api', severity: 'critical', title: '502', detail: 'x' },
    { source: 'router5xx', key: 'router5xx:tail', severity: 'critical', title: '5xx', detail: 'x' },
    { source: 'resource', key: 'disk:C:', severity: 'critical', title: 'disk', detail: 'x' },
    { source: 'cert', key: 'cert:aizhs.top', severity: 'critical', title: 'cert', detail: 'x' },
  ]

  return (async () => {
    const collected = await collectAll({
      probes: {
        service: () => fake('service', 'fault', [events[0]]),
        health: () => fake('health', 'fault', [events[1]]),
        router5xx: () => fake('router5xx', 'fault', [events[2]]),
        resource: () => fake('resource', 'fault', [events[3]]),
        cert: () => fake('cert', 'fault', [events[4]]),
      },
    })
    ok('五类事件源都能采集', Object.keys(collected).length === 5 && Object.values(collected).every((x) => x.state === 'fault'))

    // 回归：真实 502 日志是 JSON（"status":502 / proxy error/ECONNREFUSED），
    // 旧正则只认空格包围的 5xx，会把整段故障漏成 ok。
    const t502 = Date.parse('2026-12-05T11:48:00.000Z')
    const hit = probeRouter5xx({
      lines: [
        '{"time":"2026-12-05T11:47:50.000Z","level":"error","msg":"proxy error","port":8842,"code":"ECONNREFUSED"}',
        '{"time":"2026-12-05T11:47:51.000Z","status":502,"url":"/api/health"}',
        '{"time":"2026-12-05T11:47:52.000Z","statusCode":503,"url":"/api/health"}',
      ],
      threshold: 2,
      now: t502,
    })
    ok('router5xx 识别 JSON 502/代理拒绝', hit.state === 'fault' && hit.events.length === 1)
    const stale = probeRouter5xx({
      lines: [
        '{"time":"2026-12-05T11:30:00.000Z","status":502}',
        '{"time":"2026-12-05T11:31:00.000Z","msg":"proxy error","code":"ECONNREFUSED"}',
      ],
      threshold: 2,
      now: t502,
    })
    ok('router5xx 窗口外旧日志不重复报', stale.state === 'ok')

    const t0 = 1_800_000_000_000
    const d1 = debounceEvents({ events: [events[0]], state: {}, now: t0 })
    ok('首见只挂 pending', d1.emit.length === 0 && d1.pending.length === 1)
    const d2 = debounceEvents({ events: [events[0]], state: d1.state, now: t0 + 60_000 })
    ok('1 分钟内重复不 emit', d2.emit.length === 0 && d2.pending.length === 1)
    const d3 = debounceEvents({ events: [events[0]], state: d2.state, now: t0 + WINDOW_MS })
    ok('满 3 分钟 emit 一次', d3.emit.length === 1 && d3.emit[0].count === 3)
    const d4 = debounceEvents({ events: [events[0]], state: d3.state, now: t0 + WINDOW_MS + 60_000 })
    ok('冷却期内重复抑制', d4.emit.length === 0 && d4.pending.length === 0)

    const line = buildTicketLine({ ...events[0], firstAt: nowIso(t0), at: nowIso(t0 + WINDOW_MS) })
    ok('票行 ≤400 且带验收', line.length <= 400 && line.includes('验收:'))

    ok('L1 服务/健康', planRemediation(events[0]).level === 'L1' && planRemediation(events[1]).level === 'L1')
    ok('L2 资源/证书', planRemediation(events[3]).level === 'L2' && planRemediation(events[4]).level === 'L2')
    ok('L3 路由 5xx', planRemediation(events[2]).level === 'L3')
    ok('L1-L4 独立入口', ['L1', 'L2', 'L3', 'L4'].every((x) => remediationEntry(x).entry.startsWith('ops:')))

    const rb = await rollbackGate({ previousSha: 'abc123', health: async () => ({ ok: false, why: '502' }), waitMs: 1000, sleep: async () => {} })
    ok('回滚门:健康红即 rollback', rb.state === 'rollback' && rb.action === 'switch-to-previous' && rb.previousSha === 'abc123')
    const rb2 = await rollbackGate({ previousSha: '', health: async () => ({ ok: true }), waitMs: 1, sleep: async () => {} })
    ok('回滚门:缺 previous SHA 记未判定', rb2.state === 'undetermined')

    if (failed) {
      console.error(`self-test: ${failed}/${total} 红`)
      process.exitCode = 1
    } else {
      console.log(`SELF-TEST OK: ${total}/${total} 条断言全绿（五源采集/3 分钟去抖/冷却/票行/分级）`)
    }
  })()
}

async function main() {
  const args = process.argv.slice(2)
  if (args.includes('--self-test')) return selfTest()
  const once = args.includes('--once')
  if (!once) {
    console.error('用法: --once [--json] [--apply] | --self-test')
    process.exitCode = 2
    return
  }
  const collected = await collectAll()
  const all = Object.values(collected).flatMap((x) => x.events)
  const d = debounceEvents({ events: all, state: loadState() })
  const incidents = d.emit.map((e) => ({ ...e, ticketLine: buildTicketLine(e), remediation: planRemediation(e) }))
  const out = {
    at: nowIso(),
    sources: Object.fromEntries(Object.entries(collected).map(([k, v]) => [k, { state: v.state, why: v.why, events: v.events.length }])),
    pending: d.pending.length,
    emit: incidents,
  }
  if (args.includes('--json')) console.log(JSON.stringify(out, null, 2))
  else {
    for (const [k, v] of Object.entries(out.sources)) console.log(`${v.state === 'fault' ? '❌' : v.state === 'ok' ? '✅' : '⚠'} ${k}: ${v.state} ${v.why}`)
    console.log(`OPS-EVENTS pending=${out.pending} emit=${incidents.length}`)
    for (const i of incidents) console.log(i.ticketLine)
  }
  if (args.includes('--apply')) {
    saveState(d.state)
    if (incidents.length) {
      mkdirSync(dirname(INCIDENT_FILE), { recursive: true })
      const text = incidents.map((i) => JSON.stringify(i)).join('\n') + '\n'
      // 首次真实故障时文件不存在；旧代码先 readFileSync 再 append，抛 ENOENT 把票丢了。
      writeFileSync(INCIDENT_FILE, text, { flag: 'a' })
      for (const i of incidents) recordRemediation(i, i.remediation)
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(`❌ ${e?.message ?? e}`)
    process.exitCode = 2
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
