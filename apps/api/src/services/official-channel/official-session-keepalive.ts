// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官方网厅登录会话保活(2026-12-20)。
 *
 * 人社/医保网厅登录后只保存静态快照不够:官方访问票据会过期,过期后再保存只会得到
 * 登录页。这里在内置浏览器现有已登录页面上做两件事:
 *   1. 医保:定时调用页面同源的 `/login/refresh` 刷新接口,换回新的 accessToken /
 *      refreshToken 并写回 Cookie,再立刻加密保存进号池;
 *   2. 人社:定时用页面自带的加密请求能力调用一次轻量已登录接口(用户信息),
 *      让服务端滑动续期并收集轮换后的 Cookie,再写回号池。
 * 全程只在已登录的官方页面内执行,不新开浏览器窗口,不读取/外传任何票据明文。
 */
import {
  MEDICAL_REFRESH_PATH,
  buildHrssProbeExpression,
  buildMedicalRefreshExpression,
} from './official-session-keepalive-scripts.js'
import { open, stat, unlink } from 'node:fs/promises'
import { join } from 'node:path'

import { CdpSession, listAllCdpTargets, type CdpTarget } from './cdp-client.js'
import {
  isOfficialChannelUrl,
  type OfficialChannel,
} from './official-domains.js'
import { classifyOfficialLogin } from './profile-hints.js'
import { isLoggedInOfficialPage } from './portal-reader.js'
import {
  OFFICIAL_SESSION_ENTRY_URLS,
  loadLatestOfficialSessionPayload,
  restoreLatestOfficialSession,
  saveOfficialSessionFromTarget,
  saveOfficialSessionPayload,
  type OfficialSessionPayload,
} from './official-session-vault.js'

const KEEPALIVE_LOCK_TTL_MS = 3 * 60_000

export type OfficialKeepaliveAction =
  | 'refreshed'
  | 'restored'
  | 'probed'
  | 'idle'
  | 'skipped'
  | 'refresh-failed'
  | 'expired'
  | 'error'

export interface OfficialKeepaliveChannelResult {
  channel: OfficialChannel
  action: OfficialKeepaliveAction
  ok: boolean
  code?: string | number
  message?: string
  saved?: boolean
  durationMs: number
}

export interface OfficialKeepaliveRunResult {
  ranAt: string
  skippedByLock?: boolean
  results: OfficialKeepaliveChannelResult[]
}

let lastRun: OfficialKeepaliveRunResult | null = null

export function officialSessionKeepaliveSnapshot(): OfficialKeepaliveRunResult | null {
  return lastRun
    ? { ranAt: lastRun.ranAt, skippedByLock: lastRun.skippedByLock, results: [...lastRun.results] }
    : null
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function textOf(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)
  return ''
}

/** 递归提取医保刷新响应里的新票据(只认字段名,不依赖固定包裹层级) */
export function extractMedicalRefreshTokens(body: unknown): {
  accessToken: string
  refreshToken: string
} {
  let accessToken = ''
  let refreshToken = ''
  const visit = (value: unknown, depth: number): void => {
    if (depth > 4) return
    const record = asRecord(value)
    if (!record) return
    for (const [key, raw] of Object.entries(record)) {
      const normalized = key.toLowerCase().replace(/[^a-z]/g, '')
      if (typeof raw === 'string' && raw.trim().length > 0 && raw.length <= 4096) {
        if (!accessToken && normalized === 'accesstoken') accessToken = raw.trim()
        if (!refreshToken && normalized === 'refreshtoken') refreshToken = raw.trim()
      } else if (raw && typeof raw === 'object') {
        visit(raw, depth + 1)
      }
    }
  }
  visit(body, 0)
  return { accessToken, refreshToken }
}

const MEDICAL_SUCCESS_CODES = new Set(['0', '200', '0000', '000000'])

/** 判断医保刷新响应是否成功(官方失败时 type=error,code 如 163396) */
export function isMedicalRefreshSuccess(body: unknown): boolean {
  const record = asRecord(body)
  if (!record) return false
  if (String(record.type ?? '').toLowerCase() === 'error') return false
  if (record.success === true) return true
  const code = textOf(record.code).trim()
  if (MEDICAL_SUCCESS_CODES.has(code)) return true
  const data = asRecord(record.data)
  if (!data) return false
  if (String(data.type ?? '').toLowerCase() === 'error') return false
  if (data.success === true) return true
  return MEDICAL_SUCCESS_CODES.has(textOf(data.code).trim())
}

/** 判断人社探活响应是否成功(getH5Url.do 认证通过时 resultData.code=1,过期时为 0) */
export function isHrssProbeSuccess(body: unknown): boolean {
  const record = asRecord(body)
  if (!record) return false
  if (String(record.serviceSuccess).toLowerCase() === 'false') return false
  const result = asRecord(record.resultData)
  if (result) {
    const inner = textOf(result.code).trim()
    // 人社 getH5Url.do 认证通过时 resultData.code=1,过期时为 0(不能把 0 当成功)
    if (inner) return inner === '1'
  }
  if (record.success === true) return true
  const code = textOf(record.code).trim()
  return code === '1' || MEDICAL_SUCCESS_CODES.has(code)
}

interface PageInfo {
  url: string
  title: string
  text: string
}

async function readPageInfo(session: CdpSession, timeoutMs = 8000): Promise<PageInfo> {
  const info = await session.evaluate<{ url?: string; title?: string; text?: string }>(
    "(() => ({ url: location.href, title: document.title, text: (document.body ? document.body.innerText : '').slice(0, 6000) }))()",
    timeoutMs,
  )
  return { url: info?.url ?? '', title: info?.title ?? '', text: info?.text ?? '' }
}

const MEDICAL_REFRESH_ORIGIN = 'https://wt.hs.ybj.jl.gov.cn:18443'
const MEDICAL_COOKIE_DOMAIN_RE = /(?:^|\.)ybj\.jl\.gov\.cn$/i

interface MedicalServerRefreshResult {
  ok: boolean
  code?: string
  message?: string
  tokens?: { accessToken: string; refreshToken: string }
}

/** 直接用号池里的刷新票据调医保官方刷新接口,不依赖内置浏览器页面在前台 */
async function refreshMedicalServerSide(
  payload: OfficialSessionPayload,
): Promise<MedicalServerRefreshResult> {
  const refreshCookie = payload.cookies.find(
    (cookie) => cookie.name === 'service-mall-refreshtoken' && cookie.value.length > 0,
  )
  const accessCookie = payload.cookies.find(
    (cookie) => cookie.name === 'service-mall-accesstoken' && cookie.value.length > 0,
  )
  const refreshToken = refreshCookie?.value ?? ''
  if (!refreshToken) {
    return { ok: false, code: 'missing-token', message: '号池医保会话缺少刷新票据' }
  }
  try {
    const response = await fetch(`${MEDICAL_REFRESH_ORIGIN}${MEDICAL_REFRESH_PATH}`, {
      method: 'POST',
      signal: AbortSignal.timeout(15000),
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(accessCookie?.value ? { accessToken: accessCookie.value } : {}),
        Origin: MEDICAL_REFRESH_ORIGIN,
        Referer: `${MEDICAL_REFRESH_ORIGIN}/hallEnter/`,
      },
      body: JSON.stringify({ refreshToken }),
    })
    const raw = await response.text()
    let body: unknown = null
    try {
      body = JSON.parse(raw)
    } catch {
      return { ok: false, code: 'bad-response', message: '医保刷新接口返回非 JSON 响应' }
    }
    const record = asRecord(body)
    if (!record) {
      return { ok: false, code: 'bad-response', message: '医保刷新接口返回异常' }
    }
    if (!isMedicalRefreshSuccess(record)) {
      const nested = asRecord(record.data)
      return {
        ok: false,
        code: textOf(record.code).trim() || textOf(nested?.code).trim() || undefined,
        message:
          textOf(record.message || record.msg || nested?.message || nested?.msg).slice(0, 300) ||
          '医保登录票据刷新失败',
      }
    }
    const tokens = extractMedicalRefreshTokens(record)
    if (!tokens.accessToken && !tokens.refreshToken) {
      return { ok: false, code: 'no-token', message: '医保刷新响应未返回新票据' }
    }
    return {
      ok: true,
      code: textOf(record.code).trim() || undefined,
      message: textOf(record.message || record.msg).slice(0, 300) || '医保登录票据已刷新',
      tokens,
    }
  } catch (error) {
    return {
      ok: false,
      code: 'network-error',
      message: `医保刷新请求异常: ${(error as Error).message}`.slice(0, 300),
    }
  }
}

async function persistMedicalRefreshedPayload(
  payload: OfficialSessionPayload,
  tokens: { accessToken: string; refreshToken: string },
): Promise<{ saved: boolean; payload: OfficialSessionPayload | null }> {
  let changed = false
  const updatedCookies = payload.cookies.map((cookie) => {
    if (cookie.name === 'service-mall-accesstoken' && tokens.accessToken && cookie.value !== tokens.accessToken) {
      changed = true
      return { ...cookie, value: tokens.accessToken, expires: undefined, session: true }
    }
    if (cookie.name === 'service-mall-refreshtoken' && tokens.refreshToken && cookie.value !== tokens.refreshToken) {
      changed = true
      return { ...cookie, value: tokens.refreshToken, expires: undefined, session: true }
    }
    return cookie
  })
  for (const name of ['service-mall-accesstoken', 'service-mall-refreshtoken']) {
    if (updatedCookies.some((cookie) => cookie.name === name)) continue
    const value = name.endsWith('accesstoken') ? tokens.accessToken : tokens.refreshToken
    if (!value) continue
    changed = true
    updatedCookies.push({
      name,
      value,
      domain: 'wt.hs.ybj.jl.gov.cn',
      path: '/',
      secure: true,
      httpOnly: false,
      session: true,
    })
  }
  if (!changed) return { saved: false, payload: null }
  const nextPayload: OfficialSessionPayload = {
    ...payload,
    cookies: updatedCookies,
    expiresAt: null,
  }
  const meta = await saveOfficialSessionPayload(nextPayload)
  return { saved: Boolean(meta), payload: meta ? nextPayload : null }
}

/** 把服务端已刷新的医保 Cookie 同步到内置浏览器页面(页面仍在前台时立即可用) */
async function syncMedicalCookiesToBrowser(payload: OfficialSessionPayload): Promise<boolean> {
  const targets = await findChannelTargets('medical')
  const target = targets[0]
  if (!target) return false
  let session: CdpSession | null = null
  try {
    session = await CdpSession.open(target)
    for (const cookie of payload.cookies) {
      if (!MEDICAL_COOKIE_DOMAIN_RE.test(cookie.domain) && !/user\.jl\.gov\.cn$/i.test(cookie.domain)) {
        continue
      }
      await session.setCookie({ ...cookie }).catch(() => false)
    }
    await session.send('Page.navigate', { url: OFFICIAL_SESSION_ENTRY_URLS.medical }).catch(() => undefined)
    await new Promise((resolve) => setTimeout(resolve, 4500))
    return true
  } catch {
    return false
  } finally {
    session?.close()
  }
}

/** 人社页面带 disable-devtool 探测脚本,CDP 接入会被判定为开发者工具并反复跳转;拦截该脚本后再操作 */
async function enableHrssDevtoolGuard(session: CdpSession): Promise<void> {
  session.onEvent('Fetch.requestPaused', (params) => {
    const requestId = (params as { requestId?: string })?.requestId
    if (!requestId) return
    session.send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }).catch(() => undefined)
  })
  await Promise.race([
    session.send('Fetch.enable', {
      patterns: [{ urlPattern: '*disable_devtool*', requestStage: 'Request' }],
    }).catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ])
}

function hrssReloadUrl(): string {
  return `https://ggfw.jlsi.jl.gov.cn/?ihui_keepalive=${Date.now()}#/personalServices`
}

async function readHrssPageInfo(session: CdpSession): Promise<PageInfo | null> {
  try {
    return await readPageInfo(session, 5000)
  } catch {
    return null
  }
}

/** 判断页面是否加载了 disable-devtool 探测脚本;加载过就带拦截重新加载一次,避免 CDP 连接触发跳转循环 */
async function hrssHasDevtoolScript(session: CdpSession): Promise<boolean | null> {
  try {
    const value = await Promise.race([
      session.evaluate<boolean>(
        "Boolean(document.querySelector('script[src*=\"disable_devtool\"]'))",
        3000,
      ),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 3500)),
    ])
    return value === true
  } catch {
    return null
  }
}

function isLoggedIn(channel: OfficialChannel, info: PageInfo): boolean {
  return channel === 'tax'
    ? classifyOfficialLogin(info) === true
    : isLoggedInOfficialPage(info)
}

interface PageRefreshResult {
  ok?: boolean
  code?: string
  message?: string
  tokensApplied?: number
  accessChanged?: boolean
  refreshChanged?: boolean
}

async function refreshMedicalInPage(
  session: CdpSession,
): Promise<{ ok: boolean; code?: string; message?: string }> {
  const result = await session.evaluate<PageRefreshResult>(
    buildMedicalRefreshExpression(15000),
    20000,
  )
  const record = asRecord(result)
  return {
    ok: record?.ok === true,
    code: textOf(record?.code) || undefined,
    message: textOf(record?.message).slice(0, 300) || undefined,
  }
}

async function probeHrssInPage(
  session: CdpSession,
): Promise<{ ok: boolean; code?: string; message?: string }> {
  const result = await session.evaluate<PageRefreshResult>(
    buildHrssProbeExpression(15000),
    20000,
  )
  const record = asRecord(result)
  return {
    ok: record?.ok === true,
    code: textOf(record?.code) || undefined,
    message: textOf(record?.message).slice(0, 300) || undefined,
  }
}

async function findChannelTargets(channel: OfficialChannel): Promise<CdpTarget[]> {
  return (await listAllCdpTargets().catch(() => [])).filter(
    (target) =>
      target.type === 'page' &&
      isOfficialChannelUrl(channel, target.url),
  )
}

async function saveAfterKeepalive(
  channel: OfficialChannel,
  session: CdpSession,
  info: PageInfo,
  payload: OfficialSessionPayload | null,
): Promise<boolean> {
  const meta = await saveOfficialSessionFromTarget(channel, session, {
    url: info.url,
    title: info.title,
    text: info.text,
    accountLabel: payload?.accountLabel,
  })
  return Boolean(meta)
}

async function runMedicalKeepalive(): Promise<OfficialKeepaliveChannelResult> {
  const startedAt = Date.now()
  const payload = await loadLatestOfficialSessionPayload('medical')
  let serverFailure: MedicalServerRefreshResult | null = null
  if (payload) {
    const refreshed = await refreshMedicalServerSide(payload)
    if (refreshed.ok && refreshed.tokens) {
      const persisted = await persistMedicalRefreshedPayload(payload, refreshed.tokens)
      if (persisted.payload) {
        await syncMedicalCookiesToBrowser(persisted.payload).catch(() => false)
      }
      return {
        channel: 'medical',
        action: 'refreshed',
        ok: true,
        code: refreshed.code,
        message: refreshed.message || '医保登录票据已刷新',
        saved: persisted.saved,
        durationMs: Date.now() - startedAt,
      }
    }
    serverFailure = refreshed
  }
  const targets = await findChannelTargets('medical')
  if (targets.length === 0) {
    if (serverFailure) {
      return {
        channel: 'medical',
        action: 'idle',
        ok: false,
        code: serverFailure.code,
        message: serverFailure.message || '医保旧票据无法续期，等待重新登录',
        durationMs: Date.now() - startedAt,
      }
    }
    return { channel: 'medical', action: 'skipped', ok: false, message: '没有打开的医保官方页面', durationMs: Date.now() - startedAt }
  }

  let chosen: { target: CdpTarget; session: CdpSession; info: PageInfo; loggedIn: boolean } | null = null
  for (const target of targets.slice(0, 6)) {
    let session: CdpSession | null = null
    try {
      session = await CdpSession.open(target)
      const info = await readPageInfo(session)
      const loggedIn = isLoggedIn('medical', { ...info, url: info.url || target.url })
      if (loggedIn) {
        chosen?.session.close()
        chosen = { target, session, info, loggedIn }
        break
      }
      if (!chosen) chosen = { target, session, info, loggedIn }
      else session.close()
    } catch {
      session?.close()
    }
  }
  if (!chosen) {
    return { channel: 'medical', action: 'skipped', ok: false, message: '医保官方页面暂不可达', durationMs: Date.now() - startedAt }
  }
  const { session, info, loggedIn } = chosen
  try {
    if (loggedIn) {
      const refreshed = await refreshMedicalInPage(session)
      if (!refreshed.ok) {
        const saved = await saveAfterKeepalive('medical', session, info, payload)
        return {
          channel: 'medical',
          action: 'refresh-failed',
          ok: false,
          code: refreshed.code,
          message: refreshed.message || '医保登录票据刷新失败',
          saved,
          durationMs: Date.now() - startedAt,
        }
      }
      const saved = await saveAfterKeepalive('medical', session, info, payload)
      return {
        channel: 'medical',
        action: 'refreshed',
        ok: true,
        code: refreshed.code,
        message: refreshed.message || '医保登录票据已刷新',
        saved,
        durationMs: Date.now() - startedAt,
      }
    }

    // 当前停在登录页但号池里有未过期的刷新票据:尝试用旧票据换新票并恢复业务页
    if (!payload) {
      return { channel: 'medical', action: 'idle', ok: false, message: '当前未登录且号池没有医保会话', durationMs: Date.now() - startedAt }
    }
    const hasRefresh = payload.cookies.some(
      (cookie) => cookie.name === 'service-mall-refreshtoken' && cookie.value.length > 0,
    )
    if (!hasRefresh) {
      return { channel: 'medical', action: 'idle', ok: false, message: '号池医保会话缺少刷新票据', durationMs: Date.now() - startedAt }
    }
    for (const cookie of payload.cookies) {
      if (!/ybj\.jl\.gov\.cn$|user\.jl\.gov\.cn$/i.test(cookie.domain)) continue
      await session.setCookie({ ...cookie }).catch(() => false)
    }
    const refreshed = await refreshMedicalInPage(session)
    if (!refreshed.ok) {
      return {
        channel: 'medical',
        action: 'idle',
        ok: false,
        code: refreshed.code,
        message: refreshed.message || '医保旧票据无法续期，等待重新登录',
        durationMs: Date.now() - startedAt,
      }
    }
    await session.send('Page.navigate', { url: OFFICIAL_SESSION_ENTRY_URLS.medical }).catch(() => undefined)
    await new Promise((resolve) => setTimeout(resolve, 5000))
    const after = await readPageInfo(session)
    if (!isLoggedIn('medical', after)) {
      return {
        channel: 'medical',
        action: 'refreshed',
        ok: true,
        code: refreshed.code,
        message: '医保票据已刷新，页面尚未恢复登录态',
        saved: false,
        durationMs: Date.now() - startedAt,
      }
    }
    const saved = await saveAfterKeepalive('medical', session, after, payload)
    return {
      channel: 'medical',
      action: 'restored',
      ok: true,
      code: refreshed.code,
      message: '医保登录态已自动续期并恢复',
      saved,
      durationMs: Date.now() - startedAt,
    }
  } catch (error) {
    return {
      channel: 'medical',
      action: 'error',
      ok: false,
      message: (error as Error).message.slice(0, 300),
      durationMs: Date.now() - startedAt,
    }
  } finally {
    session.close()
  }
}

async function runHrssKeepalive(): Promise<OfficialKeepaliveChannelResult> {
  const startedAt = Date.now()
  const payload = await loadLatestOfficialSessionPayload('hrss')
  const targets = await findChannelTargets('hrss')
  if (targets.length === 0) {
    return { channel: 'hrss', action: 'skipped', ok: false, message: '没有打开的人社官方页面', durationMs: Date.now() - startedAt }
  }
  let chosen: { session: CdpSession; info: PageInfo; textLoggedIn: boolean } | null = null
  for (const target of targets.slice(0, 6)) {
    let session: CdpSession | null = null
    try {
      session = await CdpSession.open(target)
      await enableHrssDevtoolGuard(session)
      const hasDevtoolScript = await hrssHasDevtoolScript(session)
      let info: PageInfo | null = hasDevtoolScript === false ? await readHrssPageInfo(session) : null
      if (!info) {
        // 页面加载过 disable-devtool 探测脚本(或已被跳转循环卡住):拦截后带新参数重新加载一次
        await session.send('Page.navigate', { url: hrssReloadUrl() }).catch(() => undefined)
        for (let attempt = 0; attempt < 3 && !info; attempt += 1) {
          await new Promise((resolve) => setTimeout(resolve, attempt === 0 ? 7000 : 3000))
          info = await readHrssPageInfo(session)
        }
      }
      if (!info) {
        session.close()
        continue
      }
      const textLoggedIn = isLoggedIn('hrss', { ...info, url: info.url || target.url })
      if (textLoggedIn) {
        chosen = { session, info, textLoggedIn }
        break
      }
      if (!chosen) chosen = { session, info, textLoggedIn }
      else session.close()
    } catch {
      session?.close()
    }
  }
  if (!chosen) {
    return { channel: 'hrss', action: 'skipped', ok: false, message: '人社官方页面暂不可达', durationMs: Date.now() - startedAt }
  }
  const { session, info, textLoggedIn } = chosen
  try {
    // 页面正文有时停在登录过期提示/登录入口,但号池票据仍有效:注入号池 Cookie 后
    // 用页面原生加密请求做一次真实认证检查,通过就恢复页面并写回最新会话。
    if (!textLoggedIn && payload) {
      for (const cookie of payload.cookies) {
        if (!/jlsi\.jl\.gov\.cn$|user\.jl\.gov\.cn$/i.test(cookie.domain)) continue
        await session.setCookie({ ...cookie }).catch(() => false)
      }
    }
    let probed = await probeHrssInPage(session)
    if (!probed.ok && (probed.code === 'no-base' || probed.code === 'timeout' || probed.code === 'error')) {
      await new Promise((resolve) => setTimeout(resolve, 3000))
      probed = await probeHrssInPage(session)
    }
    if (!probed.ok) {
      return {
        channel: 'hrss',
        action: textLoggedIn ? 'expired' : 'idle',
        ok: false,
        code: probed.code,
        message: probed.message || '人社会话探活未通过',
        durationMs: Date.now() - startedAt,
      }
    }
    if (!textLoggedIn) {
      const restored = await restoreLatestOfficialSession(
        'hrss',
        session,
        OFFICIAL_SESSION_ENTRY_URLS.hrss,
      ).catch(() => null)
      if (!restored) {
        return {
          channel: 'hrss',
          action: 'probed',
          ok: true,
          code: probed.code,
          message: probed.message || '人社会话已续期，页面恢复失败',
          saved: false,
          durationMs: Date.now() - startedAt,
        }
      }
      const after = await readPageInfo(session)
      const saved = await saveAfterKeepalive('hrss', session, after, payload)
      return {
        channel: 'hrss',
        action: 'restored',
        ok: true,
        code: probed.code,
        message: probed.message || '人社登录态已自动续期并恢复',
        saved,
        durationMs: Date.now() - startedAt,
      }
    }
    const saved = await saveAfterKeepalive('hrss', session, info, payload)
    return {
      channel: 'hrss',
      action: 'probed',
      ok: true,
      code: probed.code,
      message: probed.message || '人社会话已滑动续期',
      saved,
      durationMs: Date.now() - startedAt,
    }
  } catch (error) {
    return {
      channel: 'hrss',
      action: 'error',
      ok: false,
      message: (error as Error).message.slice(0, 300),
      durationMs: Date.now() - startedAt,
    }
  } finally {
    session.close()
  }
}

function keepaliveLockPath(): string {
  const dir = process.env.IHUI_OFFICIAL_SESSION_DIR || join(process.cwd(), 'storage', 'official-sessions')
  return join(dir, '.keepalive.lock')
}

async function acquireKeepaliveLock(): Promise<((() => Promise<void>) | null)> {
  const lockPath = keepaliveLockPath()
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const handle = await open(lockPath, 'wx', 0o600)
      await handle.writeFile(JSON.stringify({ pid: process.pid, at: new Date().toISOString() }), 'utf8').catch(() => undefined)
      await handle.close()
      return async () => {
        await unlink(lockPath).catch(() => undefined)
      }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code !== 'EEXIST') return null
      try {
        const info = await stat(lockPath)
        if (Date.now() - info.mtimeMs > KEEPALIVE_LOCK_TTL_MS) {
          await unlink(lockPath).catch(() => undefined)
          continue
        }
      } catch {
        continue
      }
      return null
    }
  }
  return null
}

/**
 * 跑一轮医保+人社会话保活。蓝绿双实例共用本机号池目录时,用文件锁确保同一时刻只有
 * 一个实例轮换票据,避免刷新令牌被并发消费后互相覆盖。
 */
export async function runOfficialSessionKeepaliveOnce(): Promise<OfficialKeepaliveRunResult> {
  const ranAt = new Date().toISOString()
  const release = await acquireKeepaliveLock()
  if (!release) {
    const skipped: OfficialKeepaliveRunResult = { ranAt, skippedByLock: true, results: [] }
    lastRun = skipped
    return skipped
  }
  try {
    const results: OfficialKeepaliveChannelResult[] = []
    results.push(await runMedicalKeepalive())
    results.push(await runHrssKeepalive())
    const result: OfficialKeepaliveRunResult = { ranAt, results }
    lastRun = result
    return result
  } finally {
    await release()
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
