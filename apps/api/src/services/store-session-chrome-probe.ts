// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 无头 Chrome 店铺探针（2026-12-29 立）。
 *
 * 立因：APKPure 开发者后台前面是 Cloudflare 托管人机校验，纯 HTTP（Node fetch / curl）
 * 无论怎么换请求头都只能拿到 403 挑战页；而服务器上真实 Chrome 内核 + Chrome/131 的 UA
 * 可以直接放行。所以这条链改由服务端一次性起无头 Chrome（CDP 驱动）：先落到站点首页
 * 过墙，注入会话 Cookie，再在页面内同源 fetch 登录态接口，拿到真实业务响应后立即退出，
 * 绝不常驻、不落任何浏览器配置到业务目录。
 *
 * 约束：只给「纯 HTTP 过不了人机墙」的平台兜底；Chrome 不存在 / 起不来 / 超时一律返回
 * null，让调用方回落到原有纯 HTTP 探针，不改变其它平台的任何行为。
 */

import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import WebSocket from 'ws'

// 实测：Chrome 159 默认 UA 会卡在「请稍候…」挑战页，换 131 的 UA 直接放行（非破解挑战，是真实浏览器指纹）。
const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const DEFAULT_TIMEOUT_MS = 45_000
const CDP_CALL_TIMEOUT_MS = 12_000
const CHALLENGE_TITLE_RE = /请稍候|just a moment|attention required/i

export interface ChromeProbeCookie {
  name: string
  value: string
  domain?: string
  path?: string
  secure?: boolean
  httpOnly?: boolean
  expires?: number
  hostOnly?: boolean
}

export interface ChromeProbeOptions {
  /** 先打开的站点首页（用于过人机墙），须与 apiUrl 同源 */
  warmupUrl: string
  /** 页面内同源 fetch 的登录态接口 */
  apiUrl: string
  cookies: ChromeProbeCookie[]
  timeoutMs?: number
}

export interface ChromeProbeResponse {
  status: number
  body: string
  finalUrl: string
  title: string
}

type CdpCall = (
  method: string,
  params?: Record<string, unknown>,
  sessionId?: string,
) => Promise<Record<string, unknown>>

interface CdpClient {
  call: CdpCall
  close: () => void
}

function resolveChromePath(): string | null {
  const fromEnv = process.env.IHUI_STORE_PROBE_CHROME_PATH?.trim()
  const candidates = [
    ...(fromEnv ? [fromEnv] : []),
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ]
  return candidates.find((candidate) => existsSync(candidate)) ?? null
}

async function waitForDevTools(port: number, timeoutMs: number): Promise<string | null> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`, {
        signal: AbortSignal.timeout(1500),
      })
      if (res.ok) {
        const body = (await res.json()) as { webSocketDebuggerUrl?: string }
        if (body.webSocketDebuggerUrl) return body.webSocketDebuggerUrl
      }
    } catch {
      // 浏览器还没把调试端口拉起来，继续等
    }
    await sleep(300)
  }
  return null
}

function connectCdp(wsUrl: string, timeoutMs: number): Promise<CdpClient> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl)
    let seq = 0
    const pending = new Map<
      number,
      { resolve: (value: Record<string, unknown>) => void; reject: (err: Error) => void }
    >()
    const connectTimer = setTimeout(() => {
      try {
        ws.terminate()
      } catch {
        // 已断开
      }
      reject(new Error('CDP 连接超时'))
    }, timeoutMs)

    ws.on('open', () => {
      clearTimeout(connectTimer)
      ws.on('message', (raw: unknown) => {
        let message: { id?: number; result?: Record<string, unknown>; error?: { message?: string } }
        try {
          message = JSON.parse(String(raw)) as typeof message
        } catch {
          return
        }
        if (typeof message.id !== 'number') return
        const slot = pending.get(message.id)
        if (!slot) return
        pending.delete(message.id)
        if (message.error) slot.reject(new Error(message.error.message ?? 'CDP 调用失败'))
        else slot.resolve(message.result ?? {})
      })
      resolve({
        call: (method, params = {}, sessionId) =>
          new Promise((res, rej) => {
            const id = ++seq
            const timer = setTimeout(() => {
              pending.delete(id)
              rej(new Error(`CDP ${method} 超时`))
            }, CDP_CALL_TIMEOUT_MS)
            pending.set(id, {
              resolve: (value) => {
                clearTimeout(timer)
                res(value)
              },
              reject: (err) => {
                clearTimeout(timer)
                rej(err)
              },
            })
            const payload: Record<string, unknown> = { id, method, params }
            if (sessionId) payload.sessionId = sessionId
            ws.send(JSON.stringify(payload))
          }),
        close: () => {
          try {
            ws.close()
          } catch {
            // 已断开
          }
        },
      })
    })
    ws.on('error', (err: Error) => {
      clearTimeout(connectTimer)
      reject(err)
    })
  })
}

async function readPageState(
  call: CdpCall,
  sessionId: string,
): Promise<{ title: string; href: string }> {
  const res = await call(
    'Runtime.evaluate',
    { expression: 'JSON.stringify({t:document.title,h:location.href})', returnByValue: true },
    sessionId,
  )
  const raw = String((res.result as { value?: unknown } | undefined)?.value ?? '{}')
  try {
    const parsed = JSON.parse(raw) as { t?: unknown; h?: unknown }
    return { title: String(parsed.t ?? ''), href: String(parsed.h ?? '') }
  } catch {
    return { title: '', href: '' }
  }
}

/** 把桌面端快照里的 Cookie 域转成 CDP `Network.setCookie` 认的形态。 */
function chromeCookieDomain(cookie: ChromeProbeCookie): string | null {
  const raw = (cookie.domain ?? '').trim().toLowerCase()
  if (!raw) return null
  const bare = raw.replace(/^\./, '')
  if (!bare) return null
  return cookie.hostOnly ? bare : `.${bare}`
}

let probeInFlight = false

/**
 * 用服务端本机无头 Chrome 过 Cloudflare 人机墙后，在页面内同源 fetch 接口拿业务响应。
 * 任何一步失败都返回 null（由调用方回落纯 HTTP 探针），不抛错。
 */
export async function fetchViaHeadlessChrome(
  opts: ChromeProbeOptions,
): Promise<ChromeProbeResponse | null> {
  const chromePath = resolveChromePath()
  if (!chromePath || probeInFlight) return null
  probeInFlight = true
  const timeoutMs = Math.max(10_000, opts.timeoutMs ?? DEFAULT_TIMEOUT_MS)
  const deadline = Date.now() + timeoutMs
  const port = 9300 + Math.floor(Math.random() * 600)
  const expectedHost = new URL(opts.warmupUrl).host
  let profileDir = ''
  let child: ChildProcess | null = null
  let client: CdpClient | null = null
  try {
    profileDir = mkdtempSync(join(tmpdir(), 'ihui-store-probe-'))
    child = spawn(
      chromePath,
      [
        '--headless=new',
        `--remote-debugging-port=${port}`,
        `--user-data-dir=${profileDir}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-extensions',
        '--disable-background-networking',
        '--disable-sync',
        '--window-size=1280,900',
        `--user-agent=${CHROME_UA}`,
        'about:blank',
      ],
      { stdio: 'ignore', windowsHide: true },
    )

    const wsUrl = await waitForDevTools(port, Math.min(15_000, timeoutMs))
    if (!wsUrl) return null
    client = await connectCdp(wsUrl, 8_000)
    const call = client.call

    const created = await call('Target.createTarget', { url: 'about:blank' })
    const targetId = String(created.targetId ?? '')
    if (!targetId) return null
    const attached = await call('Target.attachToTarget', { targetId, flatten: true })
    const sessionId = String(attached.sessionId ?? '')
    if (!sessionId) return null
    await call('Network.enable', {}, sessionId)
    await call('Page.enable', {}, sessionId)

    const navigateAndWaitPass = async (url: string): Promise<boolean> => {
      await call('Page.navigate', { url }, sessionId)
      while (Date.now() < deadline) {
        await sleep(700)
        const state = await readPageState(call, sessionId)
        if (!state.href.includes(expectedHost)) continue
        if (state.title && !CHALLENGE_TITLE_RE.test(state.title)) return true
      }
      return false
    }

    if (!(await navigateAndWaitPass(opts.warmupUrl))) return null

    for (const cookie of opts.cookies) {
      if (!cookie.name || typeof cookie.value !== 'string' || cookie.value.length === 0) continue
      const domain = chromeCookieDomain(cookie)
      if (!domain) continue
      const params: Record<string, unknown> = {
        name: cookie.name,
        value: cookie.value,
        domain,
        path: cookie.path || '/',
        secure: cookie.secure !== false,
      }
      if (cookie.httpOnly) params.httpOnly = true
      if (typeof cookie.expires === 'number' && cookie.expires > 0) params.expires = cookie.expires
      try {
        await call('Network.setCookie', params, sessionId)
      } catch {
        // 单个 Cookie 写不进去不拖垮整次探测，登录态由随后接口响应判定
      }
    }

    // 带上会话 Cookie 重载一次首页，等浏览器把该带的 Cookie 都带上再发同源 fetch
    if (!(await navigateAndWaitPass(opts.warmupUrl))) return null

    const expression = `fetch(${JSON.stringify(opts.apiUrl)}, {credentials:'include', headers:{Accept:'application/json, text/plain, */*'}}).then(r=>r.text().then(t=>JSON.stringify({status:r.status,body:t}))).catch(e=>JSON.stringify({status:0,body:String(e)}))`
    const evaluated = await call(
      'Runtime.evaluate',
      { expression, awaitPromise: true, returnByValue: true },
      sessionId,
    )
    const raw = String((evaluated.result as { value?: unknown } | undefined)?.value ?? '')
    let parsed: { status?: unknown; body?: unknown }
    try {
      parsed = JSON.parse(raw) as typeof parsed
    } catch {
      return null
    }
    if (typeof parsed.status !== 'number') return null
    const pageState = await readPageState(call, sessionId).catch(() => ({ title: '', href: '' }))
    return {
      status: parsed.status,
      body: String(parsed.body ?? ''),
      finalUrl: pageState.href || opts.apiUrl,
      title: pageState.title,
    }
  } catch {
    return null
  } finally {
    try {
      await client?.call('Browser.close')
    } catch {
      // 浏览器可能已自行退出
    }
    client?.close()
    try {
      child?.kill()
    } catch {
      // 进程可能已退出
    }
    await sleep(300)
    if (profileDir) {
      try {
        rmSync(profileDir, { recursive: true, force: true })
      } catch {
        // 临时目录清理失败不影响探测结果
      }
    }
    probeInFlight = false
  }
}
