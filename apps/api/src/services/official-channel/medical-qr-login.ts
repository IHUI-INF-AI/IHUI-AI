// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 吉林省医保官方网厅二维码登录。
 *
 * 直接按官方个人登录页公开协议取二维码、轮询授权结果；扫码确认后官方返回
 * accessToken / refreshToken，这里立即写入加密会话号池并注入智汇AI内置浏览器，
 * 后续由官方会话保活任务定时刷新，不新开任何独立浏览器窗口。
 */
import { randomUUID } from 'node:crypto'

import { CdpSession, listAllCdpTargets, openCdpTarget } from './cdp-client.js'
import { buildMedicalGatewayBody, unwrapMedicalRefreshResponse } from './medical-gateway-crypto.js'
import { isOfficialChannelUrl } from './official-domains.js'
import {
  OFFICIAL_SESSION_ENTRY_URLS,
  saveOfficialSessionPayload,
  type OfficialSessionPayload,
} from './official-session-vault.js'

const MEDICAL_ORIGIN = 'https://wt.hs.ybj.jl.gov.cn:18443'
const MEDICAL_QR_API = `${MEDICAL_ORIGIN}/zuul/pgs/gw/hsa-iep-auc/api`
const MEDICAL_PROFILE_URL = `${MEDICAL_ORIGIN}/hsa-pss-pw/web/pw/forward/userPerson/queryPsnInfo`
const MEDICAL_ACCOUNT_LOGIN_URL = `${MEDICAL_ORIGIN}/hsa-pss-pw/web/pw/forward/acct/login`
const MEDICAL_COOKIE_DOMAIN = 'wt.hs.ybj.jl.gov.cn'
const MEDICAL_QR_TTL_MS = 5 * 60_000
const MEDICAL_QR_POLL_INTERVAL_MS = 1_500
const MAX_LOGIN_ENTRIES = 20

interface MedicalTokens {
  accessToken: string
  refreshToken: string
}

export interface MedicalQrStartView {
  loginId: string
  imageDataUrl: string
  expiresAt: string
}

export interface MedicalQrPollView {
  status: 'pending' | 'authorized' | 'expired' | 'failed'
  message?: string
  accountLabel?: string
  saved?: boolean
  syncedBrowser?: boolean
}

interface MedicalQrLoginEntry {
  id: string
  resBizNo: string
  createdAt: number
  expiresAt: number
  lastPollAt: number
  result: MedicalQrPollView | null
  completing: Promise<MedicalQrPollView> | null
}

const loginEntries = new Map<string, MedicalQrLoginEntry>()

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function textOf(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : ''
}

/** 纯解析：提取官方 getLoginQrcode 响应里的二维码与业务号 */
export function extractMedicalQrStart(
  response: unknown,
): { resBizNo: string; imageBase64: string } | null {
  const record = asRecord(response)
  const data = asRecord(record?.data)
  const resBizNo = textOf(data?.resBizNo).trim()
  const imageBase64 = textOf(data?.data).trim()
  if (!resBizNo || !imageBase64) return null
  return { resBizNo, imageBase64 }
}

/** 纯解析：把官方 pollQrcodeStatus 响应归类为等待/已授权/失效 */
export function classifyMedicalQrPoll(response: unknown): {
  status: 'pending' | 'authorized' | 'expired'
  message?: string
  tokens?: MedicalTokens
} {
  const record = asRecord(response)
  if (!record) return { status: 'pending', message: '官方二维码状态响应异常' }
  const code = textOf(record.code).trim()
  if (code && code !== '0') {
    const message = textOf(record.message || record.msg).trim() || '官方二维码状态查询失败'
    return /失效|过期|expire/i.test(message)
      ? { status: 'expired', message }
      : { status: 'pending', message }
  }
  const data = asRecord(record.data)
  if (!data)
    return { status: 'pending', message: textOf(record.message || record.msg).trim() || undefined }
  const authStatus = textOf(data.authStatus).trim()
  if (authStatus === '2') {
    return {
      status: 'expired',
      message: textOf(data.prompt).trim() || '二维码已失效，请重新获取',
    }
  }
  if (!authStatus || authStatus === '0') {
    return {
      status: 'pending',
      message: textOf(data.prompt).trim() || '请使用医保电子凭证扫码并确认登录',
    }
  }
  const accessToken = textOf(data.accessToken).trim()
  const refreshToken = textOf(data.refreshToken).trim()
  if (!accessToken || !refreshToken) {
    return {
      status: 'pending',
      message: textOf(data.prompt).trim() || '已扫码，请在官方页面完成确认',
    }
  }
  return { status: 'authorized', tokens: { accessToken, refreshToken } }
}

/** 纯解析：提取医保官方账号密码登录响应里的登录票据或官方错误文案 */
export function extractMedicalAccountLogin(response: unknown): {
  tokens?: MedicalTokens
  message?: string
} {
  const record = asRecord(response)
  if (!record) return { message: '医保官方账号登录响应异常' }
  const code = textOf(record.code).trim()
  const message = textOf(record.message || record.msg).trim()
  if (code && code !== '0') {
    return { message: message || '医保官方账号登录失败，请核对账号和密码' }
  }
  const data = asRecord(record.data)
  const accessToken = textOf(data?.accessToken).trim()
  const refreshToken = textOf(data?.refreshToken).trim()
  if (!accessToken || !refreshToken) {
    return { message: message || '医保官方账号登录响应缺少登录票据' }
  }
  return { tokens: { accessToken, refreshToken } }
}

interface MedicalProfileInfo {
  name: string
  psnNo: string
}

function findProfileValue(value: unknown, keys: readonly string[], depth = 0): string {
  if (depth > 4 || !value || typeof value !== 'object') return ''
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findProfileValue(item, keys, depth + 1)
      if (found) return found
    }
    return ''
  }
  const record = value as Record<string, unknown>
  for (const key of keys) {
    const text = textOf(record[key]).trim()
    if (text) return text
  }
  for (const nested of Object.values(record)) {
    const found = findProfileValue(nested, keys, depth + 1)
    if (found) return found
  }
  return ''
}

async function queryMedicalProfile(tokens: MedicalTokens): Promise<MedicalProfileInfo | null> {
  try {
    const body = buildMedicalGatewayBody({}, Date.now(), { wrapInData: false }).body
    const cookieHeader = [
      `service-mall-accesstoken=${encodeURIComponent(tokens.accessToken)}`,
      `service-mall-refreshtoken=${encodeURIComponent(tokens.refreshToken)}`,
    ].join('; ')
    const response = await fetch(MEDICAL_PROFILE_URL, {
      method: 'POST',
      signal: AbortSignal.timeout(12_000),
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        encryptFlag: 'true',
        accessToken: tokens.accessToken,
        Cookie: cookieHeader,
        Origin: MEDICAL_ORIGIN,
        Referer: `${MEDICAL_ORIGIN}/hallEnter/`,
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      },
      body,
    })
    const text = await response.text()
    if (!response.ok || !text.trim().startsWith('{')) return null
    const parsed: unknown = JSON.parse(text)
    const unwrapped = unwrapMedicalRefreshResponse(parsed)
    const record = asRecord(unwrapped)
    const code = textOf(record?.code).trim()
    if (code && code !== '0') return null
    const name = findProfileValue(unwrapped, ['userName', 'psnName', 'psn_name', 'name'])
    const psnNo = findProfileValue(unwrapped, ['psnNo', 'psn_no'])
    if (!name && !psnNo) return null
    return {
      name: name.replace(/[<>]/g, '').slice(0, 40),
      psnNo: psnNo.slice(0, 64),
    }
  } catch {
    return null
  }
}

/** 构造可直接写入官方会话号池的医保个人登录载荷（Cookie 值按官方前端 encodeURIComponent） */
export function buildMedicalQrSessionPayload(
  tokens: MedicalTokens,
  profile?: MedicalProfileInfo | null,
  fallbackLabel?: string,
): OfficialSessionPayload {
  const label = (profile?.name || fallbackLabel || '医保个人账号').trim() || '医保个人账号'
  const userInfo = {
    type: 'person',
    ...(profile?.name ? { userName: profile.name } : {}),
    ...(profile?.psnNo ? { psnNo: profile.psnNo } : {}),
  }
  const cookies: OfficialSessionPayload['cookies'] = [
    {
      name: 'service-mall-accesstoken',
      value: encodeURIComponent(tokens.accessToken),
      domain: MEDICAL_COOKIE_DOMAIN,
      path: '/',
      secure: true,
      httpOnly: false,
      sameSite: 'Lax',
      session: true,
    },
    {
      name: 'service-mall-refreshtoken',
      value: encodeURIComponent(tokens.refreshToken),
      domain: MEDICAL_COOKIE_DOMAIN,
      path: '/',
      secure: true,
      httpOnly: false,
      sameSite: 'Lax',
      session: true,
    },
    {
      name: 'service-mall-userInfo',
      value: encodeURIComponent(JSON.stringify(userInfo)),
      domain: MEDICAL_COOKIE_DOMAIN,
      path: '/',
      secure: false,
      httpOnly: false,
      sameSite: 'Lax',
      session: true,
    },
  ]
  return {
    version: 1,
    channel: 'medical',
    accountLabel: label,
    accountKey: `medical:${label}`,
    capturedAt: new Date().toISOString(),
    expiresAt: null,
    cookies,
    storages: [
      {
        origin: MEDICAL_ORIGIN,
        localStorage: {},
        sessionStorage: {},
      },
    ],
  }
}

async function syncMedicalPayloadToDock(payload: OfficialSessionPayload): Promise<boolean> {
  let session: CdpSession | null = null
  try {
    const targets = await listAllCdpTargets()
    let target = targets.find(
      (item) => item.type === 'page' && isOfficialChannelUrl('medical', item.url),
    )
    if (!target) {
      target = (await openCdpTarget(OFFICIAL_SESSION_ENTRY_URLS.medical)) ?? undefined
    }
    if (!target) return false
    session = await CdpSession.open(target)
    for (const cookie of payload.cookies) {
      await session.setCookie({ ...cookie }).catch(() => false)
    }
    await session
      .send('Page.navigate', { url: OFFICIAL_SESSION_ENTRY_URLS.medical })
      .catch(() => undefined)
    await new Promise((resolve) => setTimeout(resolve, 4_000))
    return true
  } catch {
    return false
  } finally {
    session?.close()
  }
}

async function completeMedicalLogin(
  tokens: MedicalTokens,
  fallbackLabel?: string,
): Promise<MedicalQrPollView> {
  const profile = await queryMedicalProfile(tokens)
  const payload = buildMedicalQrSessionPayload(tokens, profile, fallbackLabel)
  const meta = await saveOfficialSessionPayload(payload)
  if (!meta) {
    return {
      status: 'failed',
      message: '医保官方登录已成功，但写入医保会话号池失败，请稍后重试',
    }
  }
  const syncedBrowser = await syncMedicalPayloadToDock(payload).catch(() => false)
  return {
    status: 'authorized',
    accountLabel: payload.accountLabel,
    saved: true,
    syncedBrowser,
    message: syncedBrowser
      ? '医保登录成功，已写入号池并同步到内置浏览器'
      : '医保登录成功并已写入号池，内置浏览器暂未同步，稍后打开医保页会自动恢复',
  }
}

async function requestOfficialJson(
  path: string,
  body: Record<string, unknown>,
  timeoutMs = 12_000,
): Promise<Record<string, unknown>> {
  const response = await fetch(`${MEDICAL_QR_API}${path}`, {
    method: 'POST',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/plain, */*',
      encryptFlag: 'false',
      channel: 'web',
      Origin: MEDICAL_ORIGIN,
      Referer: `${MEDICAL_ORIGIN}/hallEnter/`,
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    },
    body: JSON.stringify(body),
  })
  const text = await response.text()
  let parsed: unknown
  try {
    parsed = text ? JSON.parse(text) : {}
  } catch {
    throw new Error(`医保官方二维码接口返回非 JSON 响应（HTTP ${response.status}）`)
  }
  const record = asRecord(parsed)
  if (!record) throw new Error('医保官方二维码接口返回异常')
  if (!response.ok) {
    throw new Error(
      textOf(record.message || record.msg).trim() ||
        `医保官方二维码接口请求失败：HTTP ${response.status}`,
    )
  }
  return record
}

function pruneLoginEntries(now = Date.now()): void {
  for (const [id, entry] of loginEntries) {
    if (now - entry.expiresAt > MEDICAL_QR_TTL_MS) loginEntries.delete(id)
  }
  while (loginEntries.size > MAX_LOGIN_ENTRIES) {
    const oldest = loginEntries.keys().next().value
    if (!oldest) break
    loginEntries.delete(oldest)
  }
}

export async function startMedicalQrLogin(): Promise<MedicalQrStartView> {
  const response = await requestOfficialJson('/getLoginQrcode', {})
  const code = textOf(response.code).trim()
  if (code && code !== '0') {
    throw new Error(
      textOf(response.message || response.msg).trim() || '医保官方未返回登录二维码，请稍后重试',
    )
  }
  const parsed = extractMedicalQrStart(response)
  if (!parsed) throw new Error('医保官方二维码响应缺少二维码图片或业务编号')
  const now = Date.now()
  pruneLoginEntries(now)
  const id = randomUUID()
  const entry: MedicalQrLoginEntry = {
    id,
    resBizNo: parsed.resBizNo,
    createdAt: now,
    expiresAt: now + MEDICAL_QR_TTL_MS,
    lastPollAt: 0,
    result: null,
    completing: null,
  }
  loginEntries.set(id, entry)
  return {
    loginId: id,
    imageDataUrl: `data:image/png;base64,${parsed.imageBase64}`,
    expiresAt: new Date(entry.expiresAt).toISOString(),
  }
}

export function cancelMedicalQrLogin(loginId: string): boolean {
  return loginEntries.delete(loginId)
}

export async function pollMedicalQrLogin(loginId: string): Promise<MedicalQrPollView> {
  const now = Date.now()
  const entry = loginEntries.get(loginId)
  if (!entry) {
    return { status: 'expired', message: '医保登录二维码不存在或已清理，请重新获取' }
  }
  if (entry.result && entry.result.status !== 'pending') return entry.result
  if (entry.completing) return entry.completing
  if (now >= entry.expiresAt) {
    entry.result = { status: 'expired', message: '二维码已失效，请重新获取' }
    return entry.result
  }
  if (now - entry.lastPollAt < MEDICAL_QR_POLL_INTERVAL_MS) {
    return { status: 'pending', message: '正在等待官方扫码结果' }
  }
  entry.lastPollAt = now
  let response: Record<string, unknown>
  try {
    response = await requestOfficialJson('/pollQrcodeStatus', { serBizNo: entry.resBizNo }, 10_000)
  } catch (error) {
    return { status: 'pending', message: (error as Error).message || '官方扫码状态查询异常' }
  }
  const classified = classifyMedicalQrPoll(response)
  if (classified.status !== 'authorized' || !classified.tokens) {
    if (classified.status === 'expired') {
      entry.result = { status: 'expired', message: classified.message || '二维码已失效' }
      return entry.result
    }
    return { status: 'pending', message: classified.message }
  }
  entry.completing = completeMedicalLogin(classified.tokens)
    .then((result) => {
      entry.result = result
      return result
    })
    .catch((error) => {
      const result: MedicalQrPollView = {
        status: 'failed',
        message: `医保登录成功但保存会话失败：${(error as Error).message || '未知错误'}`.slice(
          0,
          300,
        ),
      }
      entry.result = result
      return result
    })
    .finally(() => {
      entry.completing = null
    })
  return entry.completing
}

/**
 * 吉林省医保国家医保账号密码登录（扫码不可用时使用）。
 *
 * 密码只在 CLI 本地取 SHA-256，后端只接收摘要并按官方前端协议转发，不落日志、不入库。
 * 登录成功后走与二维码登录相同的入池、资料补全和内置浏览器同步流程。
 */
export async function loginMedicalByAccount(
  acct: string,
  pwdHash: string,
): Promise<MedicalQrPollView> {
  const normalizedAcct = acct.trim()
  if (!normalizedAcct || normalizedAcct.length < 4 || normalizedAcct.length > 80) {
    throw new Error('请输入国家医保账号（手机号、证件号码或邮箱）')
  }
  if (!/^[a-f0-9]{64}$/.test(pwdHash)) {
    throw new Error('密码摘要格式不正确，请在 CLI 中重新输入密码')
  }
  const response = await fetch(MEDICAL_ACCOUNT_LOGIN_URL, {
    method: 'POST',
    signal: AbortSignal.timeout(15_000),
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/plain, */*',
      channel: 'web',
      Origin: MEDICAL_ORIGIN,
      Referer: `${MEDICAL_ORIGIN}/hallEnter/`,
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    },
    body: JSON.stringify({ acct: normalizedAcct, pwd: pwdHash }),
  })
  const text = await response.text()
  let parsed: unknown
  try {
    parsed = text ? JSON.parse(text) : {}
  } catch {
    throw new Error(`医保官方账号登录接口返回非 JSON 响应（HTTP ${response.status}）`)
  }
  const result = extractMedicalAccountLogin(parsed)
  if (!result.tokens) {
    throw new Error(result.message || '医保官方账号登录失败，请核对账号和密码')
  }
  try {
    const fallbackLabel = `医保账号 ${normalizedAcct.slice(0, 3)}***${normalizedAcct.slice(-2)}`
    return await completeMedicalLogin(result.tokens, fallbackLabel)
  } catch (error) {
    return {
      status: 'failed',
      message: `医保账号登录成功但保存会话失败：${(error as Error).message || '未知错误'}`.slice(
        0,
        300,
      ),
    }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
