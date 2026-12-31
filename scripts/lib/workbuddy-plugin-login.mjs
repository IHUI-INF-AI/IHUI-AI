// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * WorkBuddy 插件授权登录(2026-12-30 立,李总定规:号池重登只走这一条路)。
 *
 * 为什么不能走网页登录:网页控制台 Cookie 只能调 `/console/accounts` 与模型目录,
 * 调 `/v2/chat/completions` 恒 401;号池需要的是插件 OAuth 的 accessToken + refreshToken
 * (有效期 28 天 / 30 天,刷新接口会轮换 refreshToken,可自动续期)。
 *
 * 流程(对照官方客户端/开源 CLI 协议,不复制第三方源码):
 *   1. POST /v2/plugin/auth/state?platform=workbuddy → state + authUrl
 *   2. 在已有浏览器打开 authUrl(加 version/loginSessionId),用手机号收 **一次** 验证码完成授权
 *   3. 轮询 GET /v2/plugin/auth/token?state= 直到返回 accessToken+refreshToken
 *   4. GET /v2/plugin/login/account?state= 取 uid/昵称,校验模型目录接口 200 后返回可入池载荷
 *
 * 安全:authUrl/state 只在本次交互打印;token/refreshToken 只进内存返回值,绝不进日志。
 * 退出:调用方 catch 后 exit 2(未判定);超时/无 refreshToken 都抛错,不造残缺账号。
 */
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const WORKBUDDY_PLUGIN_ENDPOINT = 'https://www.workbuddy.cn'
export const WORKBUDDY_PLUGIN_VERSION = '5.9.3'
export const WORKBUDDY_PLUGIN_PENDING_CODE = 11217
const AUTH_PREFIX = '/v2/plugin'

const API_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'apps',
  'api',
)

/**
 * 复用 API 侧唯一的官方 Turing Shield 设备令牌实现(不另写第二套)。
 * 生产网关 2026-12-25 起强制校验 X-Device-Token,缺它时模型目录健康校验会误报失败。
 */
async function getOfficialDeviceToken() {
  const requireFromApi = createRequire(path.join(API_DIR, 'package.json'))
  const tsxDir = path.dirname(requireFromApi.resolve('tsx/package.json'))
  const preflight = path.join(tsxDir, 'dist', 'preflight.cjs')
  const loader = pathToFileURL(path.join(tsxDir, 'dist', 'loader.mjs')).href
  const moduleUrl = pathToFileURL(
    path.join(API_DIR, 'src', 'services', 'upstream-adapters', 'workbuddy-device-token.ts'),
  ).href
  const code = `const m = await import(${JSON.stringify(moduleUrl)}); process.stdout.write(await m.getWorkbuddyDeviceToken());`
  return await new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ['--require', preflight, '--import', loader, '--input-type=module', '-e', code],
      { cwd: API_DIR, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
    )
    let out = ''
    let err = ''
    let settled = false
    const finish = (fn, value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      fn(value)
    }
    const timer = setTimeout(() => {
      try {
        child.kill()
      } catch {
        /* 已退出 */
      }
      finish(reject, new Error('设备令牌生成超时'))
    }, 45000)
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (d) => {
      out += d
    })
    child.stderr.on('data', (d) => {
      err += d
    })
    child.on('error', (e) => finish(reject, e))
    child.on('close', (exitCode) => {
      const token = out.trim()
      if (exitCode === 0 && token.startsWith('v3:')) return finish(resolve, token)
      const reason = err.split('\n').find((l) => l.trim()) || `exit=${exitCode}`
      finish(reject, new Error(`设备令牌生成失败(${reason})`))
    })
  })
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** 官方 WorkBuddy 5.14.2 UA(插件登录/轮询/账号信息与健康校验同一指纹) */
const PLUGIN_UA = 'WorkBuddy/5.14.2 WorkBuddy/5.14.2 CLI/2.137.1'

function noAuthHeaders(deviceToken) {
  return {
    'Content-Type': 'application/json',
    'User-Agent': PLUGIN_UA,
    'X-Domain': 'workbuddy.cn',
    ...(deviceToken ? { 'X-Device-Token': deviceToken } : {}),
    'X-No-Authorization': 'true',
    'X-No-User-Id': 'true',
    'X-No-Enterprise-Id': 'true',
    'X-No-Department-Info': 'true',
  }
}

/** 会话域:优先插件令牌响应的 domain,缺失回落 access token 的 iss host,最后官方默认 */
function sessionDomainOf(tokenData, claims) {
  const raw = String(tokenData?.domain ?? '').trim()
  if (raw) {
    try {
      const u = new URL(raw.includes('://') ? raw : `https://${raw}`)
      if (u.hostname) return u.hostname.toLowerCase()
    } catch {
      /* 非法 domain 继续回落 iss */
    }
  }
  const iss = typeof claims?.iss === 'string' ? claims.iss.trim() : ''
  if (iss) {
    try {
      return new URL(iss).hostname.toLowerCase()
    } catch {
      /* iss 非 URL → 官方默认 */
    }
  }
  return 'www.workbuddy.cn'
}

/** authUrl 补官方客户端同款版本参数;loginSessionId 只为协议齐全,不参与鉴权 */
export function buildPluginAuthUrl(
  authUrl,
  loginSessionId = crypto.randomBytes(16).toString('hex'),
) {
  const u = new URL(authUrl)
  u.searchParams.set('version', WORKBUDDY_PLUGIN_VERSION)
  if (!u.searchParams.has('loginSessionId')) u.searchParams.set('loginSessionId', loginSessionId)
  return u.toString()
}

/** JWT payload 只解码不验签,用于取手机号统一的账号名;解析不了返回空对象 */
export function decodeJwtPayload(token) {
  const parts = String(token ?? '').split('.')
  if (parts.length !== 3) return {}
  try {
    const v = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
  } catch {
    return {}
  }
}

/** 把插件令牌响应转成号池导入载荷;缺 refreshToken 直接抛错(不能自动续期的不入池) */
export function buildPluginAccountPayload(tokenData, account, nowMs = Date.now()) {
  const accessToken = String(tokenData?.accessToken ?? '').trim()
  const refreshToken = String(tokenData?.refreshToken ?? '').trim()
  if (!accessToken) throw new Error('WorkBuddy 插件授权响应缺 accessToken(未判定)')
  if (!refreshToken) throw new Error('WorkBuddy 插件授权响应缺 refreshToken(无法自动续期,拒绝入池)')
  const claims = decodeJwtPayload(accessToken)
  const uid = String(account?.uid ?? claims.sub ?? '').trim()
  if (!uid) throw new Error('WorkBuddy 插件授权响应缺账号 uid(未判定)')
  const domain = sessionDomainOf(tokenData, claims)
  const preferred = String(claims.preferred_username ?? '').trim()
  const phone = /^1\d{10}$/.test(preferred) ? preferred : ''
  const name = String(phone || account?.nickname || account?.phoneNumber || uid).trim()
  const refreshExpiresInSec = Number(tokenData?.refreshExpiresIn)
  const refreshTokenExpiresAt =
    Number.isFinite(refreshExpiresInSec) && refreshExpiresInSec > 0
      ? new Date(nowMs + refreshExpiresInSec * 1000).toISOString()
      : null
  return {
    providerCode: 'workbuddy',
    accounts: [
      {
        name,
        uid,
        token: accessToken,
        refreshToken,
        // 会话域随凭据一起入池(extraMetadata.domain):刷新必须钉回签发方 origin,
        // 缺它时只能回落 JWT iss;持久化后即便换票/重签也能拿到登录当时的域。
        domain,
        ...(refreshTokenExpiresAt ? { refreshTokenExpiresAt } : {}),
        enabled: true,
      },
    ],
  }
}

async function fetchJson(fetchImpl, url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetchImpl(url, { ...options, signal: controller.signal })
    const text = await res.text()
    let json = null
    try {
      json = JSON.parse(text)
    } catch {
      /* 非 JSON 由调用方按状态/文本判定 */
    }
    return { status: res.status, ok: res.ok, json, text }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 走完整插件授权登录。onAuthUrl 收到授权链接(由调用方打印),之后阻塞轮询直到授权完成。
 * @returns {{providerCode:'workbuddy',accounts:Array<object>,meta:object}}
 */
export async function loginWorkbuddyPlugin(options = {}) {
  const endpoint = options.endpoint || WORKBUDDY_PLUGIN_ENDPOINT
  const fetchImpl = options.fetchImpl || fetch
  const onAuthUrl = options.onAuthUrl || ((url) => process.stderr.write(`${url}\n`))
  const pollIntervalMs = options.pollIntervalMs ?? 1500
  const timeoutMs = options.timeoutMs ?? 300000
  const wait = options.sleep || sleep
  const getDeviceToken = options.getDeviceToken || getOfficialDeviceToken
  // 官方插件链路(state/轮询/账号信息/健康校验)都带设备令牌与官方 UA;生成失败不阻断
  // 登录本身(下面健康校验会再次要求并给出明确报错),只是不带该头继续。
  let deviceToken = ''
  try {
    deviceToken = String((await getDeviceToken()) ?? '').trim()
  } catch {
    deviceToken = ''
  }

  const stateRes = await fetchJson(
    fetchImpl,
    `${endpoint}${AUTH_PREFIX}/auth/state?platform=workbuddy`,
    { method: 'POST', headers: noAuthHeaders(deviceToken), body: '{}' },
  )
  const state = String(stateRes.json?.data?.state ?? '').trim()
  const rawAuthUrl = String(stateRes.json?.data?.authUrl ?? '').trim()
  if (!stateRes.ok || !state || !rawAuthUrl) {
    throw new Error(
      `WorkBuddy 获取授权链接失败(HTTP ${stateRes.status},code=${stateRes.json?.code ?? '-'})`,
    )
  }
  const authUrl = buildPluginAuthUrl(rawAuthUrl)
  onAuthUrl(authUrl)

  const deadline = Date.now() + timeoutMs
  let tokenData = null
  while (Date.now() < deadline) {
    await wait(pollIntervalMs)
    const tokenRes = await fetchJson(
      fetchImpl,
      `${endpoint}${AUTH_PREFIX}/auth/token?state=${encodeURIComponent(state)}`,
      { headers: noAuthHeaders(deviceToken) },
    )
    const body = tokenRes.json
    if (body?.data?.accessToken) {
      tokenData = body.data
      break
    }
    if (body?.code === WORKBUDDY_PLUGIN_PENDING_CODE) continue
    if (tokenRes.status >= 500) continue
    throw new Error(`WorkBuddy 登录轮询失败(HTTP ${tokenRes.status},code=${body?.code ?? '-'})`)
  }
  if (!tokenData) throw new Error('WorkBuddy 插件授权超时(未判定)')

  const domain = sessionDomainOf(tokenData, decodeJwtPayload(tokenData.accessToken))
  const authHeaders = {
    'Content-Type': 'application/json',
    'User-Agent': PLUGIN_UA,
    'X-Domain': domain,
    ...(deviceToken ? { 'X-Device-Token': deviceToken } : {}),
    Authorization: `Bearer ${tokenData.accessToken}`,
    'X-No-User-Id': 'true',
    'X-No-Enterprise-Id': 'true',
    'X-No-Department-Info': 'true',
  }
  let account = null
  try {
    const accRes = await fetchJson(
      fetchImpl,
      `${endpoint}${AUTH_PREFIX}/login/account?state=${encodeURIComponent(state)}`,
      { headers: authHeaders },
    )
    if (accRes.json?.data && typeof accRes.json.data === 'object') account = accRes.json.data
  } catch {
    /* 交给 /accounts 兜底 */
  }
  if (!account) {
    try {
      const listRes = await fetchJson(fetchImpl, `${endpoint}${AUTH_PREFIX}/accounts`, {
        headers: { Authorization: `Bearer ${tokenData.accessToken}` },
      })
      const accounts = listRes.json?.data?.accounts
      if (Array.isArray(accounts) && accounts.length > 0) {
        account = accounts.find((a) => a && a.lastLogin) || accounts[0]
      }
    } catch {
      /* 账号信息只作展示名兜底;uid 还能从 JWT sub 取 */
    }
  }

  const payload = buildPluginAccountPayload(tokenData, account)
  // 健康校验:模型目录 200 才说明这张票确实被业务网关接受(网页 Cookie 在这里会 401)
  if (!deviceToken) {
    try {
      deviceToken = String((await getDeviceToken()) ?? '').trim()
    } catch (e) {
      throw new Error(
        `WorkBuddy 插件令牌健康校验未通过:设备令牌不可用(${e instanceof Error ? e.message : '未知原因'})`,
      )
    }
  }
  if (!deviceToken) {
    throw new Error('WorkBuddy 插件令牌健康校验未通过:设备令牌为空')
  }
  const healthHeaders = {
    Accept: 'application/json',
    Origin: 'https://www.codebuddy.cn',
    Referer: 'https://www.codebuddy.cn',
    'User-Agent': PLUGIN_UA,
    'X-CodeBuddy-Request': '1',
    'X-Device-Token': deviceToken,
    Authorization: `Bearer ${tokenData.accessToken}`,
  }
  const health = await fetchJson(
    fetchImpl,
    'https://copilot.tencent.com/console/enterprises/personal/models',
    { headers: healthHeaders },
  )
  if (health.status < 200 || health.status >= 300) {
    throw new Error(`WorkBuddy 插件令牌健康校验未通过(HTTP ${health.status})`)
  }

  const accessToken = payload.accounts[0].token
  return {
    ...payload,
    meta: {
      provider: 'workbuddy-plugin-oauth',
      uid: payload.accounts[0].uid,
      name: payload.accounts[0].name,
      domain: payload.accounts[0].domain,
      tokenExpiresInSec: Number(tokenData.expiresIn) || null,
      refreshExpiresInSec: Number(tokenData.refreshExpiresIn) || null,
      tokenFingerprint: crypto.createHash('sha256').update(accessToken).digest('hex').slice(0, 12),
      accessTokenLength: accessToken.length,
      refreshTokenLength: payload.accounts[0].refreshToken.length,
    },
  }
}

export const __test__ = {
  buildPluginAuthUrl,
  decodeJwtPayload,
  buildPluginAccountPayload,
  getOfficialDeviceToken,
}
