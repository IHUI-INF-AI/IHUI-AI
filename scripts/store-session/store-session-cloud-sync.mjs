#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 应用上架平台（程序发布）本地种子 → 云端会话号池的单向同步器。
 *
 * 为什么需要它：云端保活（apps/api/src/jobs/store-session-keepalive.ts）只认
 * `ai_relay_account_pool.cookies_enc` 里的会话快照；本机 `store-sessions.json`
 * 若没人回写云端，云端保活巡检就永远不会开始（历史事故：19 个平台全部 unknown）。
 *
 * 安全约束：只读本机种子并推云端，不打印任何 Cookie/Storage 值；状态文件只存
 * 快照 SHA-256 指纹与 savedAt，不存明文凭据。
 *
 * 用法：
 *   node scripts/store-session/store-session-cloud-sync.mjs --json
 *   node scripts/store-session/store-session-cloud-sync.mjs --dry-run
 *   node scripts/store-session/store-session-cloud-sync.mjs --seed <store-sessions.json>
 */
import { createHash } from 'node:crypto'
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const DEFAULT_API_BASE = 'https://www.aizhs.top'
const DEFAULT_IDENTITY_FILE = 'D:/DevEnv/secrets/ihui-admin-session.prod.bak.json'
const STATE_FILE = path.join(ROOT, '.ihui-agent', 'state', 'store-session-cloud-sync.json')
const MINT_SCRIPT = path.join(ROOT, 'benchmarks', 'tool-use', 'mint_e2e_token.mjs')

function option(argv, name) {
  const i = argv.indexOf(name)
  return i >= 0 && i + 1 < argv.length ? argv[i + 1] : undefined
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
  fs.renameSync(tmp, file)
}

function candidateSeedPaths() {
  const out = []
  const envFile = process.env.IHUI_STORE_SESSIONS_FILE
  if (envFile) out.push(envFile)
  const secretDir = process.env.IHUI_SECRET_DIR
  if (secretDir) out.push(path.join(secretDir, 'store-sessions.json'))
  for (const drive of ['F', 'D', 'E']) {
    out.push(path.join(`${drive}:`, 'BaiduSyncdisk', '密钥', 'store-sessions.json'))
  }
  const local = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
  out.push(path.join(local, 'com.ihui.desktop', 'store-sessions.json'))
  return out
}

function resolveSeedPath(argv) {
  const explicit = option(argv, '--seed') || process.env.IHUI_STORE_SESSIONS_FILE
  if (explicit) return explicit
  for (const candidate of candidateSeedPaths()) {
    if (candidate && fs.existsSync(candidate)) return candidate
  }
  return null
}

function secondsOf(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value > 10_000_000_000 ? Math.floor(value / 1000) : Math.floor(value)
  }
  if (typeof value === 'string') {
    const ms = Date.parse(value)
    if (Number.isFinite(ms)) return Math.floor(ms / 1000)
  }
  return null
}

function snapshotHash(providerCode, slot) {
  const payload = {
    providerCode,
    cookies: (slot.cookies || []).map((c) => [c.name, c.value, c.domain, c.path, c.expires]),
    localStorage: slot.localStorage || null,
    sessionStorage: slot.sessionStorage || null,
    keepaliveRequest: slot.keepaliveRequest || null,
  }
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex')
}

function mintAdminToken(argv) {
  const envToken = process.env.IHUI_STORE_SESSION_ADMIN_TOKEN
  if (envToken) return envToken.trim()
  const explicitIdentity = option(argv, '--identity-file') || process.env.IHUI_ADMIN_IDENTITY_FILE
  const identityFile = explicitIdentity || DEFAULT_IDENTITY_FILE
  const args = [MINT_SCRIPT, '--print', '--ttl-sec', '300']
  if (fs.existsSync(identityFile)) {
    args.push('--identity-file', identityFile)
  } else if (explicitIdentity) {
    throw new Error(`缺少生产管理员身份文件：${identityFile}`)
  }
  // 2027-01-01:未显式指定身份文件且默认路径不在本机(本机只有 C: 盘,没有 D:/DevEnv/secrets)时,
  // 回落 mint_e2e_token 的默认签法(连库选最高权限用户,AGENTS §0d 同款);显式指定却缺失仍硬报错。
  const out = execFileSync(process.execPath, args, {
    cwd: ROOT,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 30_000,
  })
  const token = String(out)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .pop()
  if (!token) throw new Error('签不出短期管理员令牌')
  return token
}

async function fetchCloudSummaries(apiBase, token) {
  const res = await fetch(`${apiBase}/api/admin/store-session/`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(20_000),
  })
  if (!res.ok) throw new Error(`读取云端保活清单失败 HTTP ${res.status}`)
  const json = await res.json()
  return Array.isArray(json?.data) ? json.data : []
}

function sanitizeStringRecord(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined
  const out = {}
  for (const [key, value] of Object.entries(input)) {
    if (Object.keys(out).length >= 200) break
    if (typeof key !== 'string' || key.length > 200 || typeof value !== 'string') continue
    if (/^\s*function\s*\(/.test(value)) continue
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u2028\u2029]/.test(value)) continue
    out[key] = value.slice(0, 20_000)
  }
  return Object.keys(out).length > 0 ? out : undefined
}

function sanitizeCookie(cookie) {
  if (!cookie || typeof cookie !== 'object') return null
  if (typeof cookie.name !== 'string' || !cookie.name || typeof cookie.value !== 'string')
    return null
  const out = { name: cookie.name.slice(0, 120), value: cookie.value.slice(0, 20_000) }
  if (typeof cookie.domain === 'string' && cookie.domain) out.domain = cookie.domain.slice(0, 200)
  if (typeof cookie.path === 'string' && cookie.path) out.path = cookie.path.slice(0, 200)
  if (typeof cookie.httpOnly === 'boolean') out.httpOnly = cookie.httpOnly
  if (typeof cookie.secure === 'boolean') out.secure = cookie.secure
  if (typeof cookie.expires === 'number' && Number.isFinite(cookie.expires) && cookie.expires > 0) {
    out.expires = Math.trunc(cookie.expires)
  }
  if (typeof cookie.sameSite === 'string') out.sameSite = cookie.sameSite.slice(0, 20)
  if (typeof cookie.session === 'boolean') out.session = cookie.session
  if (typeof cookie.hostOnly === 'boolean') out.hostOnly = cookie.hostOnly
  return out
}

function buildPushPayload(providerCode, slot) {
  // 云端路由只接受合法字段（例如 Chrome 种子里 expires:null 必须剔除；非字符串 Storage 值跳过）。
  const cookies = (slot.cookies || []).map(sanitizeCookie).filter(Boolean)
  const payload = {
    providerCode,
    cookies,
    savedAt: secondsOf(slot.savedAt) ?? Math.floor(Date.now() / 1000),
  }
  const localStorage = sanitizeStringRecord(slot.localStorage)
  const sessionStorage = sanitizeStringRecord(slot.sessionStorage)
  if (localStorage) payload.localStorage = localStorage
  if (sessionStorage) payload.sessionStorage = sessionStorage
  if (slot.keepaliveRequest && typeof slot.keepaliveRequest === 'object') {
    payload.keepaliveRequest = slot.keepaliveRequest
  }
  return payload
}

async function pushSnapshot(apiBase, token, payload) {
  const res = await fetch(`${apiBase}/api/admin/store-session/push`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(20_000),
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    let reason = ''
    try {
      reason = JSON.parse(text)?.message || ''
    } catch {
      reason = text.slice(0, 120)
    }
    throw new Error(`HTTP ${res.status}${reason ? ` ${reason}` : ''}`)
  }
}

export async function syncOnce(opts = {}) {
  const argv = opts.argv || process.argv.slice(2)
  const dryRun = argv.includes('--dry-run')
  // 归属口径：只有云端真有续期实现的三家才算云端自持——
  // 华为（refreshAccessToken）、OPPO（check-login 轮换 OPPOSID）、荣耀（csrf 换票）、
  // 快手（account_token 换 localTicket 再走 STS 换新 accountToken）。
  // 支付宝：云端每轮先打真实账号接口再打两个 queryMenuTree 菜单心跳并合并轮换 Cookie；
  // App Store Connect：云端走 olympus/v1/session 换新 dqsid 再探业务页；
  // 三星：云端每轮按后台首页→应用数量→最新公告完整心跳，活跃服务端会话。
  // 本机旧种子若倒灌会把云端刚续好的会话顶掉，所以云端健康时一律以云端为准。
  // 应用宝云端的 renew 分支还没落地，硬算自持会把本机唯一能续的那条腿也挡掉（实测掉线一次），
  // 所以 yyb 由本机唯一续期并照常回推云端，云端只做探活。
  const CLOUD_AUTHORITATIVE = new Set([
    'huawei-agc',
    'oppo-store',
    'honor-store',
    'kuaishou-open',
    'yyb-store',
    'alipay-open',
    'app-store-connect',
    'samsung',
  ])
  const forcePush = argv.includes('--force-push') || argv.includes('--force-huawei')
  const seedFile = resolveSeedPath(argv)
  if (!seedFile || !fs.existsSync(seedFile))
    throw new Error('未找到本机 store-sessions.json 种子文件')
  const root = readJson(seedFile)
  const systems = root?.systems
  if (!systems || typeof systems !== 'object') throw new Error('本机种子文件缺少 systems 对象')

  const apiBase = (
    option(argv, '--api-base') ||
    process.env.IHUI_API_BASE ||
    DEFAULT_API_BASE
  ).replace(/\/+$/, '')
  const token = opts.token || mintAdminToken(argv)
  const summaries = await fetchCloudSummaries(apiBase, token)
  const cloudByCode = new Map(summaries.map((s) => [s?.providerCode, s]))
  const stateFile =
    option(argv, '--state-file') || process.env.IHUI_STORE_SESSION_SYNC_STATE || STATE_FILE
  const state = readJson(stateFile) || { version: 1, platforms: {} }
  if (!state.platforms || typeof state.platforms !== 'object') state.platforms = {}

  const pushed = []
  const failures = []
  const skipped = []
  let unchanged = 0
  for (const [providerCode, slot] of Object.entries(systems)) {
    if (
      !slot ||
      typeof slot !== 'object' ||
      !Array.isArray(slot.cookies) ||
      slot.cookies.length === 0
    )
      continue
    if (!cloudByCode.has(providerCode)) continue
    const cloud = cloudByCode.get(providerCode)
    const localSavedAt = secondsOf(slot.savedAt)
    const cloudSavedAt = secondsOf(cloud.savedAt)
    const hash = snapshotHash(providerCode, slot)
    const last = state.platforms[providerCode]
    // 这几家的会话 Cookie 都会被云端探活/续期轮换（华为 authInfo 一次性、OPPO OPPOSID 轮换）。
    // 本机种子是浏览器某一刻的副本，云端健康时回推等于拿旧值把云端刚续好的会话顶掉。
    // 云端掉线/瞬时未判定时也一样：只要云端的 savedAt 不旧于本机，就仍以云端快照为准，
    // 避免把云端轮换过的 JSESSIONID/ctoken 覆盖成浏览器旧副本；只有新登录使本机 savedAt
    // 明确更新（或 --force-push）才允许补推。
    if (CLOUD_AUTHORITATIVE.has(providerCode) && !forcePush) {
      const cloudNotOlder =
        cloudSavedAt !== null && (localSavedAt === null || localSavedAt <= cloudSavedAt)
      // 支付宝的自动同步会刷新本机 savedAt 但内容仍是浏览器旧副本；只要云端有快照就由云端独占，
      // 即使云端短暂 unknown/down 也不自动倒灌，只有真重新登录后手工 --force-push 才覆盖。
      const alipayCloudOwned =
        providerCode === 'alipay-open' && cloud.canKeepalive === true && cloudSavedAt !== null
      if (
        alipayCloudOwned ||
        cloud.healthStatus === 'healthy' ||
        (cloud.canKeepalive === true && cloudNotOlder)
      ) {
        skipped.push(`${providerCode}(云端自持)`)
        continue
      }
    }
    // 云端已有更新的快照（桌面端刚回写过）时，禁止用旧本机种子倒灌。
    if (cloudSavedAt !== null && localSavedAt !== null && cloudSavedAt > localSavedAt) {
      skipped.push(providerCode)
      continue
    }
    // 只有「本机没变 且 云端确实托着同一个 savedAt 的快照」才跳过；云端行丢失/被清空时自愈重推。
    const cloudHasSnapshot =
      cloud.canKeepalive === true &&
      cloudSavedAt !== null &&
      (localSavedAt === null || cloudSavedAt === localSavedAt)
    if (last?.hash === hash && cloudHasSnapshot) {
      unchanged += 1
      continue
    }
    if (dryRun) {
      pushed.push(providerCode)
      continue
    }
    try {
      await pushSnapshot(apiBase, token, buildPushPayload(providerCode, slot))
      pushed.push(providerCode)
      state.platforms[providerCode] = {
        hash,
        savedAt: localSavedAt,
        pushedAt: new Date().toISOString(),
      }
    } catch (error) {
      failures.push({
        providerCode,
        error: error instanceof Error ? error.message.slice(0, 160) : String(error),
      })
    }
  }
  if (!dryRun) {
    state.version = 1
    state.updatedAt = new Date().toISOString()
    writeJson(stateFile, state)
  }
  return { ok: failures.length === 0, dryRun, pushed, skipped, unchanged, failures }
}

async function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--help') || argv.includes('-h')) {
    process.stdout.write(
      [
        '应用商店后台会话：本机种子 → 云端托管同步器',
        '用法: node scripts/store-session/store-session-cloud-sync.mjs [--json] [--dry-run] [--seed <file>] [--api-base <url>] [--state-file <file>]',
        '环境变量: IHUI_STORE_SESSION_ADMIN_TOKEN / IHUI_ADMIN_IDENTITY_FILE / IHUI_STORE_SESSIONS_FILE',
      ].join('\n') + '\n',
    )
    return 0
  }
  const result = await syncOnce({ argv })
  if (argv.includes('--json')) {
    process.stdout.write(`${JSON.stringify(result)}\n`)
  } else {
    process.stdout.write(
      `应用商店会话同步：推送 ${result.pushed.length}，未变化 ${result.unchanged}，跳过旧种 ${result.skipped.length}，失败 ${result.failures.length}\n`,
    )
  }
  return result.ok ? 0 : 1
}

if (path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  // 2027-01-01:本机 www.aizhs.top 解析到本机边缘(证书由 IHUI Local Edge Root 签,只进 Windows 根库、
  // 不在 Node 内置 CA 里)⇒ 不带 --use-system-ca 时 fetch 恒 SELF_SIGNED_CERT_IN_CHAIN。
  // Node 22.15+/24 认这面旗:未带旗时用系统 CA 库重入自身一遍,其余参数/环境原样透传。
  if (
    !process.execArgv.includes('--use-system-ca') &&
    process.allowedNodeEnvironmentFlags.has('--use-system-ca') &&
    process.env.IHUI_CLOUD_SYNC_REEXEC !== '1'
  ) {
    const re = spawnSync(
      process.execPath,
      ['--use-system-ca', fileURLToPath(import.meta.url), ...process.argv.slice(2)],
      { stdio: 'inherit', windowsHide: true, env: { ...process.env, IHUI_CLOUD_SYNC_REEXEC: '1' } },
    )
    process.exit(re.status ?? 1)
  }
  main()
    .then((code) => {
      process.exitCode = code ?? 0
    })
    .catch((error) => {
      const msg = error instanceof Error ? error.message : String(error)
      if (process.argv.includes('--json')) {
        process.stdout.write(`${JSON.stringify({ ok: false, error: msg.slice(0, 300) })}\n`)
      } else {
        process.stderr.write(`应用商店会话同步失败：${msg}\n`)
      }
      process.exitCode = 1
    })
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
