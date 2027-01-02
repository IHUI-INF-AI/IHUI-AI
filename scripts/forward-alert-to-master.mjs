#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 把已经真实发出的运维告警邮件异步转交给 AI 总管：
 *   告警邮件唯一出口（apps/api/scripts/notify-deploy-failure.ts）投递成功后，把
 *   标题/正文/来源/告警标识交给本脚本；本脚本复用 ai-service 现成的
 *   `POST /api/v1/ai/master/chat/alerts/ingest`（写值班汇报 + 后台带工具自动排查），
 *   不另造第二套告警处置链路。
 *
 * 用法：
 *   node scripts/forward-alert-to-master.mjs --payload-file <json>
 *   node scripts/forward-alert-to-master.mjs --dry-run --payload-file <json>
 *   node scripts/forward-alert-to-master.mjs --probe-auth
 *   node scripts/forward-alert-to-master.mjs --self-test
 *
 * 约束：
 * - 不阻塞、不影响邮件投递：本脚本由邮件出口以无窗口后台进程拉起，失败只写
 *   `.ihui-agent/state/master-alert-forward.jsonl`，绝不回写/重发邮件，也不触发新告警。
 * - 日志/错误不落 JWT、令牌；告警正文只在内存与请求体里流转。
 * - 令牌复用 `benchmarks/tool-use/mint_e2e_token.mjs`（本机最高权限管理员），
 *   管理员身份解析与 ClawBot 通知共用 `notify-admin-clawbot.mjs` 的库连接口径。
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { resolveAdminUser } from './notify-admin-clawbot.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const STATE_DIR = join(ROOT, '.ihui-agent', 'state')
const TARGET_CACHE = join(STATE_DIR, 'master-alert-target.json')
const FORWARD_LOG = join(STATE_DIR, 'master-alert-forward.jsonl')
const PENDING_DIR = join(STATE_DIR, 'master-alert-forward-pending')
const PENDING_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000
const PENDING_LOCK_STALE_MS = 10 * 60 * 1000
const MINT_SCRIPT = join(ROOT, 'benchmarks', 'tool-use', 'mint_e2e_token.mjs')
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const STALE_MS = 30 * 60 * 1000

function isRetryableHttpStatus(status) {
  const n = Number(status)
  if (!Number.isFinite(n) || n < 400) return true
  return !(n >= 400 && n < 500 && n !== 408 && n !== 429)
}

function pendingFilePath(payload, dir = PENDING_DIR) {
  const seed = String(payload?.alert_id || `${payload?.title || ''}\n${payload?.text || ''}`)
  const key = createHash('sha1').update(seed).digest('hex').slice(0, 24)
  return join(dir, `pending-${key}.json`)
}

/** 一小时重试仍失败：把载荷落到持久待补转交目录，等后台定期补转，不再彻底丢失。 */
export function savePendingPayload(payload, rawEnqueuedAt, error, dir = PENDING_DIR) {
  try {
    mkdirSync(dir, { recursive: true })
    const file = pendingFilePath(payload, dir)
    let prev = null
    try {
      prev = JSON.parse(readFileSync(file, 'utf8'))
    } catch {
      prev = null
    }
    const nowIso = new Date().toISOString()
    const record = {
      payload,
      enqueuedAt: rawEnqueuedAt || nowIso,
      firstFailedAt: prev?.firstFailedAt || nowIso,
      lastFailedAt: nowIso,
      attempts: (Number(prev?.attempts) || 0) + 1,
      lastError: redactSecrets(String(error || '')).slice(0, 240),
    }
    const tmp = `${file}.tmp`
    writeFileSync(tmp, `${JSON.stringify(record, null, 2)}\n`, 'utf8')
    renameSync(tmp, file)
    return file
  } catch {
    return null
  }
}

function tryAcquirePendingLock(file) {
  const lock = `${file}.lock`
  try {
    if (existsSync(lock)) {
      const st = statSync(lock)
      if (Date.now() - st.mtimeMs > PENDING_LOCK_STALE_MS) {
        try {
          unlinkSync(lock)
        } catch {
          /* 另一个进程刚删掉锁也正常 */
        }
      }
    }
    const fd = openSync(lock, 'wx')
    closeSync(fd)
    return lock
  } catch {
    return null
  }
}

/** 补转持久队列里的失败载荷：成功/重复/永久拒绝都删文件，可重试失败保留并更新次数。 */
export async function drainPendingForwards(env = process.env, opts = {}) {
  const dir = opts.pendingDir || PENDING_DIR
  if (!existsSync(dir)) return 0
  let files = []
  try {
    files = readdirSync(dir).filter((name) => name.endsWith('.json')).sort()
  } catch {
    return 0
  }
  let sent = 0
  for (const name of files) {
    const file = join(dir, name)
    const lock = tryAcquirePendingLock(file)
    if (!lock) continue
    try {
      const st = statSync(file)
      if (opts.minAgeMs && Date.now() - st.mtimeMs < Number(opts.minAgeMs)) continue
      let meta
      try {
        meta = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
      } catch {
        continue
      }
      const payload = meta?.payload
      if (!payload || typeof payload !== 'object') {
        unlinkSync(file)
        continue
      }
      const firstMs = Date.parse(String(meta?.firstFailedAt || meta?.enqueuedAt || ''))
      if (Number.isFinite(firstMs) && Date.now() - firstMs > PENDING_MAX_AGE_MS) {
        // 超期不直接丢弃：移入 expired 子目录保留原始载荷，便于后续人工核查。
        const expiredDir = join(dir, 'expired')
        try {
          mkdirSync(expiredDir, { recursive: true })
          renameSync(file, join(expiredDir, name))
        } catch {
          continue
        }
        if (opts.logFile !== null) {
          appendForwardLog(
            { ...summarizeForLog(payload), status: 'expired', reason: 'pending_too_old' },
            opts.logFile || FORWARD_LOG,
          )
        }
        continue
      }
      let result
      try {
        const target = opts.target || resolveAlertTarget(env)
        const token = opts.token || mintBearerToken(target, { ttlSec: 600 })
        result = await sendAlertIngest(payload, {
          endpoint: opts.endpoint || resolveIngestEndpoint(env),
          token,
          retries: opts.retries ?? 0,
          fetchImpl: opts.fetchImpl,
          sleep: opts.sleep,
        })
      } catch (e) {
        result = { status: 'failed', error: redactSecrets(String(e?.message || e)).slice(0, 240) }
      }
      if (result.status === 'failed' && isRetryableHttpStatus(result.httpStatus)) {
        meta.attempts = (Number(meta.attempts) || 0) + 1
        meta.lastFailedAt = new Date().toISOString()
        meta.lastError = String(result.error || '').slice(0, 240)
        const tmp = `${file}.tmp`
        writeFileSync(tmp, `${JSON.stringify(meta, null, 2)}\n`, 'utf8')
        renameSync(tmp, file)
        continue
      }
      try {
        unlinkSync(file)
      } catch {
        /* 文件已删或下一轮再处理 */
      }
      if (opts.logFile !== null) {
        appendForwardLog(
          { ...summarizeForLog(payload), ...result, recoveredFromPending: true },
          opts.logFile || FORWARD_LOG,
        )
      }
      if (result.status !== 'failed') sent += 1
    } catch {
      /* 单个文件处理异常不拖垮其它待补转交 */
    } finally {
      try {
        unlinkSync(lock)
      } catch {
        /* 锁已删 */
      }
    }
  }
  return sent
}

export function resolveIngestEndpoint(env = process.env) {
  const base = String(env.IHUI_AI_SERVICE_URL || env.AI_SERVICE_URL || 'http://127.0.0.1:8803')
    .trim()
    .replace(/\/+$/, '')
  return `${base}/api/v1/ai/master/chat/alerts/ingest`
}

/** 把邮件出口给出的上下文整理成总管告警接入接口的请求体（字段上限与后端 Pydantic 对齐）。 */
export function buildIngestPayload(input = {}) {
  const title =
    String(input.title ?? '')
      .trim()
      .slice(0, 180) || '生产告警'
  const rawText = String(input.text ?? '').trim() || title
  const text = rawText.slice(0, 7800)
  const rawSeverity = String(input.severity ?? '')
    .trim()
    .toLowerCase()
  const severity = ['info', 'warning', 'critical'].includes(rawSeverity) ? rawSeverity : 'warning'
  const alertId = String(input.alertId ?? '')
    .trim()
    .slice(0, 160)
  const source =
    String(input.source ?? '')
      .trim()
      .slice(0, 120) || 'alert-email'
  // 同一封告警邮件的唯一投递编号：邮件出口入队时写入 enqueuedAt，补交队列持久化同一编号，
  // 总管按它精确挡住转发重试，同时放行同一告警在邮件去重窗后的真实复发。
  const deliveryId = String(input.deliveryId ?? input.delivery_id ?? input.enqueuedAt ?? '')
    .trim()
    .slice(0, 120)
  return {
    title,
    text,
    severity,
    alert_id: alertId,
    alert_source: source,
    ...(deliveryId ? { delivery_id: deliveryId } : {}),
  }
}

/** 归一化总管接入接口的返回，便于日志只记结论不记正文。 */
export function classifyIngestResponse(httpStatus, rawBody) {
  if (httpStatus < 200 || httpStatus >= 300) {
    return { status: 'failed', error: `HTTP ${httpStatus}`, httpStatus }
  }
  let body = null
  try {
    body = JSON.parse(String(rawBody ?? ''))
  } catch {
    return { status: 'failed', error: '返回不是合法 JSON', httpStatus }
  }
  if (body && typeof body.code === 'number' && body.code !== 0) {
    return { status: 'failed', error: `业务错误 code=${body.code}`, httpStatus }
  }
  const data = body?.data ?? {}
  if (data.duplicate === true) {
    return {
      status: 'duplicate',
      duplicate: true,
      autoHandled: false,
      alertKey: data.alertKey,
      httpStatus,
    }
  }
  if (data.accepted === true && data.autoHandled === true) {
    return {
      status: 'accepted',
      accepted: true,
      autoHandled: true,
      alertKey: data.alertKey,
      remaining: data.remaining,
      httpStatus,
    }
  }
  if (data.accepted === true) {
    return {
      status: String(data.reason || 'registered'),
      accepted: true,
      autoHandled: false,
      alertKey: data.alertKey,
      reason: data.reason,
      remaining: data.remaining,
      httpStatus,
    }
  }
  return { status: 'rejected', accepted: false, httpStatus }
}

function redactSecrets(text) {
  return String(text ?? '')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '***')
    .replace(/(JWT_SECRET|PGPASSWORD|DATABASE_URL)\s*[:=]\s*\S+/gi, '$1=***')
}

export function appendForwardLog(entry, file = FORWARD_LOG) {
  try {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`, {
      encoding: 'utf8',
      flag: 'a',
    })
  } catch {
    /* 记录失败不影响已经完成的邮件投递 */
  }
}

function readTargetCache(file = TARGET_CACHE) {
  try {
    if (!existsSync(file)) return null
    const raw = JSON.parse(readFileSync(file, 'utf8'))
    if (!UUID_RE.test(String(raw?.userId ?? ''))) return null
    const roleId = Number.isFinite(Number(raw?.roleId)) ? Number(raw.roleId) : 1
    return { userId: String(raw.userId).toLowerCase(), roleId }
  } catch {
    return null
  }
}

function writeTargetCache(target, file = TARGET_CACHE) {
  try {
    mkdirSync(dirname(file), { recursive: true })
    const tmp = `${file}.tmp`
    writeFileSync(tmp, `${JSON.stringify(target, null, 2)}\n`, 'utf8')
    renameSync(tmp, file)
  } catch {
    /* 缓存写不进只影响下次要多查一次库 */
  }
}

export function resolveAlertTarget(env = process.env, opts = {}) {
  const override = String(env.IHUI_ALERT_TARGET_USER_ID ?? '').trim()
  if (UUID_RE.test(override)) {
    const roleId = Number.isFinite(Number(env.IHUI_ALERT_TARGET_ROLE_ID))
      ? Number(env.IHUI_ALERT_TARGET_ROLE_ID)
      : 1
    return { userId: override.toLowerCase(), roleId }
  }
  const cacheFile = opts.cacheFile || TARGET_CACHE
  const cached = readTargetCache(cacheFile)
  if (cached) return cached
  const fresh = resolveAdminUser(env)
  writeTargetCache(fresh, cacheFile)
  return fresh
}

export function mintBearerToken(target, opts = {}) {
  if (!target?.userId || !UUID_RE.test(target.userId)) throw new Error('缺少有效的总管归属用户')
  const script = opts.mintScript || MINT_SCRIPT
  // 令牌只在本次内存请求里用：默认 10 分钟，可通过 opts.ttlSec 调长。
  const ttlSec = Math.max(60, Number(opts.ttlSec ?? 600) || 600)
  let stdout = ''
  try {
    stdout = execFileSync(
      process.execPath,
      [
        script,
        '--print',
        '--ttl-sec',
        String(ttlSec),
        '--user-id',
        target.userId,
        '--role-id',
        String(target.roleId ?? 1),
      ],
      {
        cwd: ROOT,
        encoding: 'utf8',
        timeout: 15000,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    )
  } catch (e) {
    const detail = redactSecrets(String(e?.stderr || e?.message || e)).slice(0, 240)
    throw new Error(`签发总管调用令牌失败: ${detail}`)
  }
  const token = String(stdout ?? '')
    .split(/\r?\n/)
    .map((v) => v.trim())
    .find((v) => /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(v))
  if (!token) throw new Error('签发总管调用令牌失败: 输出为空')
  return token
}

export async function sendAlertIngest(payload, opts = {}) {
  const endpoint = opts.endpoint || resolveIngestEndpoint()
  const token = opts.token || mintBearerToken(opts.target, opts)
  const fetchImpl = opts.fetchImpl || fetch
  // 2026-01-02：转交前已把载荷持久落到待补交队列，长故障由 AI 服务定时补转（不再靠单个
  // 后台进程睡 1 小时，避免中途重启丢载荷）；这里只做短窗口重试覆盖瞬时抖动。
  const retries = Math.max(0, Number(opts.retries ?? 3))
  const retryDelaysMs = [1000, 3000, 10000]
  const sleep = opts.sleep || ((ms) => new Promise((r) => setTimeout(r, ms)))
  let lastResult = { status: 'failed', error: '未发送' }
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const res = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(Number(opts.timeoutMs ?? 10000)),
      })
      const text = await res.text()
      const result = classifyIngestResponse(res.status, text)
      if (
        res.status === 401 ||
        res.status === 403 ||
        (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429)
      ) {
        return result
      }
      if (result.status !== 'failed') return result
      lastResult = result
    } catch (e) {
      lastResult = { status: 'failed', error: redactSecrets(String(e?.message || e)).slice(0, 200) }
    }
    if (attempt < retries) {
      await sleep(retryDelaysMs[Math.min(attempt, retryDelaysMs.length - 1)])
    }
  }
  return lastResult
}

function parseArgs(argv) {
  const out = {
    payloadFile: '',
    dryRun: false,
    probeAuth: false,
    selfTest: false,
    drainPending: false,
    help: false,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--payload-file') {
      const v = argv[i + 1]
      if (!v || v.startsWith('--')) throw new Error('--payload-file 缺值')
      out.payloadFile = v
      i += 1
    } else if (a === '--dry-run') out.dryRun = true
    else if (a === '--probe-auth') out.probeAuth = true
    else if (a === '--self-test') out.selfTest = true
    else if (a === '--drain-pending') out.drainPending = true
    else if (a === '--help' || a === '-h') out.help = true
    else throw new Error(`不认识参数 ${a}`)
  }
  return out
}

function readAndConsumePayload(file, consume = true) {
  const raw = readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
  if (consume) {
    try {
      unlinkSync(file)
    } catch {
      /* 临时载荷删不掉不影响转交 */
    }
  }
  const parsed = JSON.parse(raw)
  if (!parsed || typeof parsed !== 'object') throw new Error('载荷不是 JSON 对象')
  return parsed
}

function summarizeForLog(payload) {
  return {
    alertId: payload.alert_id || '',
    source: payload.alert_source || 'alert-email',
    severity: payload.severity,
    title: payload.title.slice(0, 120),
  }
}

async function runSelfTest() {
  const cases = []
  const check = (name, ok) => cases.push({ name, ok: Boolean(ok) })

  const p = buildIngestPayload({
    title: '  数据库备份失败  ',
    text: '备份任务退出码 1',
    severity: 'CRITICAL',
    alertId: 'pg-backup-1',
    source: 'ihui-pg-backup',
  })
  check('请求体字段与后端契约一致', p.title === '数据库备份失败' && p.text === '备份任务退出码 1')
  check('严重级别归一化', p.severity === 'critical')
  check('告警标识与来源保留', p.alert_id === 'pg-backup-1' && p.alert_source === 'ihui-pg-backup')
  const withDelivery = buildIngestPayload({
    title: '数据库备份失败',
    text: '备份任务退出码 1',
    severity: 'critical',
    alertId: 'pg-backup-1',
    source: 'ihui-pg-backup',
    enqueuedAt: '2027-01-02T10:20:58.000Z',
  })
  check('投递编号随载荷转交', withDelivery.delivery_id === '2027-01-02T10:20:58.000Z')
  const fallback = buildIngestPayload({ title: '', text: '', severity: 'weird' })
  check(
    '空正文回退标题且级别回落 warning',
    fallback.title === '生产告警' &&
      fallback.text === '生产告警' &&
      fallback.severity === 'warning',
  )
  check(
    '接收入队响应识别',
    classifyIngestResponse(
      200,
      JSON.stringify({
        code: 0,
        data: { accepted: true, autoHandled: true, alertKey: 'email:a', remaining: 7 },
      }),
    ).status === 'accepted',
  )
  check(
    '重复告警识别为 duplicate',
    classifyIngestResponse(
      200,
      JSON.stringify({ code: 0, data: { accepted: false, duplicate: true, alertKey: 'email:a' } }),
    ).status === 'duplicate',
  )
  check(
    '额度用完仍登记识别',
    classifyIngestResponse(
      200,
      JSON.stringify({
        code: 0,
        data: { accepted: true, autoHandled: false, reason: 'over_budget', alertKey: 'email:a' },
      }),
    ).status === 'over_budget',
  )
  check('401 判失败', classifyIngestResponse(401, '{"detail":"unauthorized"}').status === 'failed')
  check('非 JSON 判失败', classifyIngestResponse(200, 'not-json').status === 'failed')

  let captured = null
  const sent = await sendAlertIngest(p, {
    endpoint: 'http://127.0.0.1:8803/api/v1/ai/master/chat/alerts/ingest',
    token: 'unit-test-token',
    fetchImpl: async (url, init) => {
      captured = { url, init }
      return {
        status: 200,
        text: async () =>
          JSON.stringify({
            code: 0,
            data: {
              accepted: true,
              autoHandled: true,
              alertKey: 'email:pg-backup-1',
              remaining: 7,
            },
          }),
      }
    },
    sleep: async () => {},
  })
  check(
    '实际请求体/鉴权头/地址符合总管接口',
    Boolean(captured) &&
      captured.url.endsWith('/api/v1/ai/master/chat/alerts/ingest') &&
      captured.init.method === 'POST' &&
      captured.init.headers.authorization === 'Bearer unit-test-token' &&
      JSON.parse(captured.init.body).alert_id === 'pg-backup-1' &&
      sent.status === 'accepted',
  )
  let attempts = 0
  const retried = await sendAlertIngest(p, {
    endpoint: 'http://127.0.0.1:8803/api/v1/ai/master/chat/alerts/ingest',
    token: 'unit-test-token',
    retries: 1,
    sleep: async () => {},
    fetchImpl: async () => {
      attempts += 1
      if (attempts === 1) throw new Error('connect ECONNREFUSED')
      return {
        status: 200,
        text: async () =>
          JSON.stringify({
            code: 0,
            data: { accepted: true, autoHandled: true, alertKey: 'email:pg-backup-1' },
          }),
      }
    },
  })
  check('总管服务瞬间不可达会自动重试', attempts === 2 && retried.status === 'accepted')

  const fs = await import('node:fs')
  const os = await import('node:os')
  const pathMod = await import('node:path')
  const tmpDir = fs.mkdtempSync(pathMod.join(os.tmpdir(), 'ihui-forward-pending-'))
  try {
    const pendingFile = savePendingPayload(p, '2027-01-02T00:00:00.000Z', 'timeout', tmpDir)
    check('失败的转交载荷会持久落盘', Boolean(pendingFile) && fs.existsSync(pendingFile))
    let pendingAttempts = 0
    const drained = await drainPendingForwards(
      {},
      {
        pendingDir: tmpDir,
        logFile: pathMod.join(tmpDir, 'forward-log.jsonl'),
        target: { userId: '00000000-0000-4000-8000-000000000001', roleId: 1 },
        token: 'unit-test-token',
        endpoint: 'http://127.0.0.1:8803/api/v1/ai/master/chat/alerts/ingest',
        sleep: async () => {},
        retries: 0,
        fetchImpl: async () => {
          pendingAttempts += 1
          return {
            status: 200,
            text: async () =>
              JSON.stringify({
                code: 0,
                data: { accepted: true, autoHandled: true, alertKey: 'email:pg-backup-1' },
              }),
          }
        },
      },
    )
    check(
      '待补转交队列能自动补转并清理已成功载荷',
      drained === 1 &&
        pendingAttempts === 1 &&
        fs.readdirSync(tmpDir).filter((f) => f.endsWith('.json')).length === 0,
    )

    const expiredPendingDir = pathMod.join(tmpDir, 'expired-pending-src')
    fs.mkdirSync(expiredPendingDir)
    fs.writeFileSync(
      pathMod.join(expiredPendingDir, 'pending-old.json'),
      JSON.stringify({
        payload: p,
        enqueuedAt: '2026-12-20T00:00:00.000Z',
        firstFailedAt: '2026-12-20T00:00:00.000Z',
        attempts: 2,
      }),
      'utf8',
    )
    let expiredFetchCalls = 0
    const expiredDrained = await drainPendingForwards(
      {},
      {
        pendingDir: expiredPendingDir,
        logFile: pathMod.join(tmpDir, 'expired-log.jsonl'),
        target: { userId: '00000000-0000-4000-8000-000000000001', roleId: 1 },
        token: 'unit-test-token',
        endpoint: 'http://127.0.0.1:8803/api/v1/ai/master/chat/alerts/ingest',
        sleep: async () => {},
        retries: 0,
        fetchImpl: async () => {
          expiredFetchCalls += 1
          throw new Error('should not fetch')
        },
      },
    )
    check(
      '超期待补交载荷移入归档目录不直接删除',
      expiredDrained === 0 &&
        expiredFetchCalls === 0 &&
        fs.existsSync(pathMod.join(expiredPendingDir, 'expired', 'pending-old.json')),
    )
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }

  const bad = cases.filter((c) => !c.ok)
  for (const c of cases) console.log(`${c.ok ? 'ok' : 'FAIL'} - ${c.name}`)
  console.log(
    `forward-alert-to-master self-test: ${bad.length ? `${bad.length} 红` : '全绿'} (${cases.length - bad.length}/${cases.length})`,
  )
  return bad.length ? 1 : 0
}

export async function main(argv = process.argv.slice(2), env = process.env) {
  let args
  try {
    args = parseArgs(argv)
  } catch (e) {
    console.error(`[master-alert-forward] 参数错误: ${e.message}`)
    return 2
  }
  if (args.selfTest) return runSelfTest()
  if (args.help) {
    console.log(
      '用法: node scripts/forward-alert-to-master.mjs --payload-file <json> [--dry-run] | --drain-pending | --probe-auth | --self-test',
    )
    return 0
  }
  if (args.drainPending) {
    // 至少等 2 分钟再补转，给原转交进程的短重试留出窗口，避免同一告警被两边并发提交。
    const sent = await drainPendingForwards(env, { minAgeMs: 120000 })
    console.log(`[master-alert-forward] 待补转交队列已补转 ${sent} 条`)
    return 0
  }
  if (args.probeAuth) {
    let target
    try {
      target = resolveAlertTarget(env)
      const token = mintBearerToken(target)
      const res = await fetch(resolveIngestEndpoint(env), {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: '{}',
        signal: AbortSignal.timeout(10000),
      })
      await res.text().catch(() => '')
      if (res.status === 422) {
        console.log(
          '[master-alert-forward] 鉴权探针通过：总管服务已验明调用者身份（空载荷被参数校验拒绝，未写入任何汇报）',
        )
        return 0
      }
      console.log(`[master-alert-forward] 鉴权探针未通过：HTTP ${res.status}`)
      return 1
    } catch (e) {
      console.log(`[master-alert-forward] 鉴权探针失败: ${redactSecrets(e?.message || e)}`)
      return 1
    }
  }
  if (!args.payloadFile) {
    console.error('[master-alert-forward] 缺 --payload-file')
    return 2
  }
  let rawPayload
  try {
    rawPayload = readAndConsumePayload(args.payloadFile, !args.dryRun)
  } catch (e) {
    appendForwardLog({
      status: 'failed',
      phase: 'read',
      error: redactSecrets(e?.message || e).slice(0, 200),
    })
    console.error(`[master-alert-forward] 读取载荷失败: ${redactSecrets(e?.message || e)}`)
    return 2
  }
  const payload = buildIngestPayload(rawPayload)
  const logMeta = summarizeForLog(payload)
  const enqueuedMs = Date.parse(String(rawPayload.enqueuedAt ?? ''))
  if (Number.isFinite(enqueuedMs) && Date.now() - enqueuedMs > STALE_MS) {
    appendForwardLog({ ...logMeta, status: 'skipped', reason: 'stale_payload' })
    return 0
  }
  if (args.dryRun) {
    let targetReady = false
    try {
      resolveAlertTarget(env)
      targetReady = true
    } catch {
      targetReady = false
    }
    console.log(
      `[master-alert-forward] dry-run: ${JSON.stringify({ ...logMeta, textLength: payload.text.length, targetReady, endpoint: resolveIngestEndpoint(env) })}`,
    )
    return 0
  }

  // 发送前先落盘：即使转交进程中途被重启/被杀，载荷也还在持久队列里，AI 服务会定时补转。
  const pendingFile = savePendingPayload(payload, rawPayload.enqueuedAt, '', PENDING_DIR)
  let result
  try {
    const target = resolveAlertTarget(env)
    // 这里只做短窗口重试；长时间不可用由持久待补交队列接手。
    const token = mintBearerToken(target, { ttlSec: 600 })
    result = await sendAlertIngest(payload, { endpoint: resolveIngestEndpoint(env), token })
  } catch (e) {
    result = { status: 'failed', error: redactSecrets(e?.message || e).slice(0, 240) }
  }
  appendForwardLog({ ...logMeta, ...result })
  if (result.status === 'failed') {
    let pendingSaved = null
    if (isRetryableHttpStatus(result.httpStatus)) {
      pendingSaved = savePendingPayload(payload, rawPayload.enqueuedAt, result.error, PENDING_DIR)
    } else if (pendingFile) {
      try {
        unlinkSync(pendingFile)
      } catch {
        /* 永久拒绝也清理待补交文件 */
      }
    }
    console.error(
      `[master-alert-forward] 转交失败: ${result.error || '未知原因'}${pendingSaved ? '（已留存待补转交）' : ''}`,
    )
    return 1
  }
  if (pendingFile) {
    try {
      unlinkSync(pendingFile)
    } catch {
      /* 成功转交后清理待补交文件；清不掉下一轮补转会由总管去重吸收 */
    }
  }
  console.log(
    `[master-alert-forward] 已转交 AI 总管: status=${result.status}${result.alertKey ? ` alert=${result.alertKey}` : ''}`,
  )
  return 0
}

const invokedDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href
if (invokedDirectly) {
  main().then(
    (code) => {
      process.exitCode = code
    },
    (e) => {
      console.error(`[master-alert-forward] 未捕获异常: ${redactSecrets(e?.message || e)}`)
      process.exitCode = 1
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
