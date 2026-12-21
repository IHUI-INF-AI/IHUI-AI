// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * CDP 客户端(2026-12-14)。
 *
 * 内置浏览器启动时带 `--remote-debugging-port=9333`(见 apps/desktop 的
 * embedded_browser.rs / tauri.cdp.json)。这里连的是**用户自己那个已登录的
 * 电子税务局窗口**,而不是另开一个无会话的浏览器 —— 否则永远过不了登录和
 * UKey 校验,也就会永远“代办失败”。
 *
 * 只做四件事:列目标、开连接、在页面里求值/上传材料/截取结果、关闭。文件下载仍由
 * 官方页面自己提供,本客户端不另造一套下载管理。
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import WebSocket from 'ws'

export interface CdpTarget {
  id: string
  type: string
  url: string
  title: string
  webSocketDebuggerUrl: string
  /** 发现该目标的 WebView2 CDP 端口(桌面端主窗、税局保活窗、停靠浏览器可能各占一个端口) */
  port?: number
}

export interface CdpCookie {
  name: string
  value: string
  domain: string
  path: string
  expires?: number
  httpOnly?: boolean
  secure?: boolean
  session?: boolean
  sameSite?: string
}

interface Pending {
  resolve: (value: unknown) => void
  reject: (error: Error) => void
}

export const DEFAULT_CDP_PORT = Number(process.env.IHUI_CDP_PORT ?? 9333)
const CDP_PORT_SCAN_START = 9333
const CDP_PORT_SCAN_END = 9340

function desktopDebugPortFile(): string | null {
  const explicit = process.env.IHUI_WEBVIEW_DEBUG_PORT_FILE
  if (explicit) return explicit
  const localAppData = process.env.LOCALAPPDATA || process.env.APPDATA
  if (!localAppData) return null
  return join(localAppData, 'com.ihui.desktop', 'webview-debug-port.txt')
}

/**
 * 桌面端会同时跑主窗、税局隐藏保活窗和右侧停靠浏览器三个 WebView2 进程，
 * 每个进程各占一个 CDP 端口；不能只连启动时写死的 9333。优先读桌面端调试端口文件
 * 与环境变量，再扫 9333-9340 兜底，按实际 /json/list 结果合并去重。
 */
export function discoverCdpPorts(): number[] {
  const ports: number[] = []
  const add = (value: unknown) => {
    const port = Number(value)
    if (Number.isInteger(port) && port > 0 && port < 65536 && !ports.includes(port)) ports.push(port)
  }
  for (const part of String(process.env.IHUI_CDP_PORT ?? '').split(/[,\s]+/)) add(part)
  try {
    const file = desktopDebugPortFile()
    if (file) {
      const raw = readFileSync(file, 'utf8').trim()
      for (const part of raw.split(/[,\s]+/)) add(part)
    }
  } catch {
    // 端口文件不存在时继续走扫描范围
  }
  for (let port = CDP_PORT_SCAN_START; port <= CDP_PORT_SCAN_END; port += 1) add(port)
  return ports.length > 0 ? ports : [DEFAULT_CDP_PORT]
}

async function fetchJsonTargets(port: number): Promise<CdpTarget[]> {
  const bases = [`http://127.0.0.1:${port}/json`, `http://127.0.0.1:${port}/json/list`]
  for (const base of bases) {
    try {
      const response = await fetch(base, { signal: AbortSignal.timeout(2500) })
      if (!response.ok) continue
      const data = (await response.json()) as unknown
      if (!Array.isArray(data)) continue
      return data
        .filter((item): item is CdpTarget => {
          const row = item as Partial<CdpTarget>
          return typeof row.id === 'string' && typeof row.webSocketDebuggerUrl === 'string'
        })
        .map((row) => ({
          id: row.id,
          type: row.type ?? 'page',
          url: row.url ?? '',
          title: row.title ?? '',
          webSocketDebuggerUrl: row.webSocketDebuggerUrl,
          port,
        }))
    } catch {
      // 下一个入口继续试
    }
  }
  return []
}

export async function listCdpTargets(port?: number): Promise<CdpTarget[]> {
  const ports = typeof port === 'number' && Number.isInteger(port) ? [port] : discoverCdpPorts()
  const batches = await Promise.all(ports.map(async (candidate) => fetchJsonTargets(candidate)))
  const seen = new Set<string>()
  const targets: CdpTarget[] = []
  for (const batch of batches) {
    for (const target of batch) {
      if (seen.has(target.webSocketDebuggerUrl)) continue
      seen.add(target.webSocketDebuggerUrl)
      targets.push(target)
    }
  }
  return targets
}

/** 跨全部已发现端口列出页面目标(与 listCdpTargets 不传端口同义,供后台监听/会话入池显式调用) */
export async function listAllCdpTargets(): Promise<CdpTarget[]> {
  return listCdpTargets()
}

async function fetchBrowserWebSocketUrl(port: number): Promise<string | null> {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/json/version`, {
      signal: AbortSignal.timeout(3000),
    })
    if (!response.ok) return null
    const data = (await response.json()) as { webSocketDebuggerUrl?: unknown }
    return typeof data.webSocketDebuggerUrl === 'string' ? data.webSocketDebuggerUrl : null
  } catch {
    return null
  }
}

/** 选取右侧停靠浏览器的端口：优先有主站/官网页面 target 的进程，避开只有税局登录页的隐藏保活窗 */
async function resolveDockCdpPort(): Promise<number> {
  const ports = discoverCdpPorts()
  const scored = await Promise.all(
    ports.map(async (port) => {
      const targets = await fetchJsonTargets(port)
      if (targets.length === 0) return { port, score: -1 }
      let score = 0
      for (const target of targets) {
        try {
          const host = new URL(target.url).hostname.toLowerCase()
          if (host === 'aizhs.top' || host.endsWith('.aizhs.top')) score = Math.max(score, 100)
          else if (/chinatax\.gov\.cn|jlsi\.jl\.gov\.cn|ybj\.jl\.gov\.cn/.test(host)) {
            score = Math.max(score, 10)
          }
        } catch {
          // 非 http(s) 的 target 不参与评分
        }
      }
      return { port, score: score > 0 ? score : 1 }
    }),
  )
  scored.sort((a, b) => b.score - a.score || a.port - b.port)
  return scored[0]?.port ?? DEFAULT_CDP_PORT
}

async function openCdpTargetOnPort(url: string, port: number): Promise<CdpTarget | null> {
  let targetId: string | null = null
  const browserWsUrl = await fetchBrowserWebSocketUrl(port)
  if (browserWsUrl) {
    let browser: CdpSession | null = null
    try {
      browser = await CdpSession.open({
        id: 'browser',
        type: 'browser',
        url: '',
        title: '',
        webSocketDebuggerUrl: browserWsUrl,
        port,
      })
      const created = await browser.send<{ targetId?: string }>('Target.createTarget', { url })
      targetId = typeof created?.targetId === 'string' ? created.targetId : null
    } catch {
      targetId = null
    } finally {
      browser?.close()
    }
  }
  if (!targetId) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`, {
        method: 'PUT',
        signal: AbortSignal.timeout(4000),
      })
      if (response.ok) {
        const created = (await response.json()) as Partial<CdpTarget>
        if (typeof created.id === 'string' && typeof created.webSocketDebuggerUrl === 'string') {
          return {
            id: created.id,
            type: created.type ?? 'page',
            url: created.url ?? url,
            title: created.title ?? '',
            webSocketDebuggerUrl: created.webSocketDebuggerUrl,
            port,
          }
        }
      }
    } catch {
      // 调试口不支持新建时返回空,由调用方回退为“请先打开页面”
    }
    return null
  }
  for (let i = 0; i < 20; i += 1) {
    const targets = await listCdpTargets(port)
    const found = targets.find((target) => target.id === targetId)
    if (found) return found
    await new Promise((resolve) => setTimeout(resolve, 150))
  }
  const targets = await listCdpTargets(port)
  return targets.find((target) => target.id === targetId) ?? null
}

export async function openCdpTarget(url: string, port?: number): Promise<CdpTarget | null> {
  if (typeof port === 'number' && Number.isInteger(port)) return openCdpTargetOnPort(url, port)
  const resolved = await resolveDockCdpPort()
  return openCdpTargetOnPort(url, resolved)
}

export class CdpSession {
  private nextId = 1
  private pending = new Map<number, Pending>()
  private listeners = new Map<string, Set<(params: unknown) => void>>()

  private constructor(private readonly socket: WebSocket) {
    socket.on('message', (raw) => {
      let parsed: {
        id?: number
        method?: string
        params?: unknown
        result?: unknown
        error?: { message?: string }
      }
      try {
        parsed = JSON.parse(raw.toString()) as typeof parsed
      } catch {
        return
      }
      if (typeof parsed.method === 'string') {
        const handlers = this.listeners.get(parsed.method)
        if (handlers) {
          for (const handler of handlers) {
            try {
              handler(parsed.params)
            } catch {
              // 观察者失败不影响 CDP 主流程
            }
          }
        }
      }
      if (typeof parsed.id !== 'number') return
      const entry = this.pending.get(parsed.id)
      if (!entry) return
      this.pending.delete(parsed.id)
      if (parsed.error) entry.reject(new Error(parsed.error.message ?? '浏览器调用失败'))
      else entry.resolve(parsed.result)
    })
    socket.on('close', () => {
      for (const entry of this.pending.values()) entry.reject(new Error('浏览器连接已断开'))
      this.pending.clear()
      this.listeners.clear()
    })
  }

  /** 连接是否仍然打开(后台常驻监听用它判断要不要重连) */
  isOpen(): boolean {
    return this.socket.readyState === WebSocket.OPEN
  }

  /** 订阅 CDP 事件(如 Network.requestWillBeSent / Network.responseReceived),返回取消订阅函数 */
  onEvent(method: string, handler: (params: unknown) => void): () => void {
    const set = this.listeners.get(method) ?? new Set<(params: unknown) => void>()
    set.add(handler)
    this.listeners.set(method, set)
    return () => {
      set.delete(handler)
      if (set.size === 0) this.listeners.delete(method)
    }
  }

  /** 读取整个内置浏览器当前 Cookie 池(用于自动保存官方网厅登录会话) */
  async getAllCookies(): Promise<CdpCookie[]> {
    try {
      const result = await this.send<{ cookies?: CdpCookie[] }>('Network.getAllCookies')
      if (Array.isArray(result?.cookies)) return result.cookies
    } catch {
      // 某些 WebView 版本没有 Network.getAllCookies,退到 Storage.getCookies
    }
    const result = await this.send<{ cookies?: CdpCookie[] }>('Storage.getCookies')
    return Array.isArray(result?.cookies) ? result.cookies : []
  }

  /** 把已保存的官方网厅 Cookie 注回内置浏览器 */
  async setCookie(cookie: CdpCookie): Promise<boolean> {
    if (!cookie.name || !cookie.domain) return false
    const params: Record<string, unknown> = {
      name: cookie.name,
      value: cookie.value,
      domain: cookie.domain,
      path: cookie.path || '/',
      secure: cookie.secure !== false,
      httpOnly: Boolean(cookie.httpOnly),
    }
    if (typeof cookie.expires === 'number' && cookie.expires > 0) {
      params.expires = cookie.expires
    }
    if (cookie.sameSite) {
      const normalized =
        cookie.sameSite.charAt(0).toUpperCase() + cookie.sameSite.slice(1).toLowerCase()
      if (normalized === 'Strict' || normalized === 'Lax' || normalized === 'None') {
        params.sameSite = normalized
      }
    }
    try {
      const result = await this.send<{ success?: boolean }>('Network.setCookie', params)
      return result?.success !== false
    } catch {
      return false
    }
  }

  static async open(target: CdpTarget): Promise<CdpSession> {
    const socket = new WebSocket(target.webSocketDebuggerUrl, { handshakeTimeout: 5000 })
    await new Promise<void>((resolve, reject) => {
      socket.once('open', () => resolve())
      socket.once('error', (err) =>
        reject(err instanceof Error ? err : new Error('浏览器连接失败')),
      )
    })
    return new CdpSession(socket)
  }

  send<T = unknown>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    const id = this.nextId++
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (value: unknown) => void, reject })
      this.socket.send(JSON.stringify({ id, method, params }), (err) => {
        if (err) {
          this.pending.delete(id)
          reject(err)
        }
      })
    })
  }

  /**
   * 唤醒被停靠浏览器隐藏的后台标签页。
   *
   * 停靠浏览器每个标签是一个独立 WebView2;切到别的标签后,后台 WebView 会被系统
   * 休眠,CDP Runtime.evaluate 随之超时(之前表现成“医保/人社页面明明已登录,接口
   * 却报未登录”或状态接口卡 40 秒)。这里用 CDP 把生命周期拉回 active 并标记到
   * 前台;只改页面可见状态,不会切换停靠标签条上的当前标签,也不抢用户焦点。
   */
  async wakePage(): Promise<void> {
    const bestEffort = async (method: string, params: Record<string, unknown> = {}) => {
      await Promise.race([
        this.send(method, params).catch(() => undefined),
        new Promise((resolve) => setTimeout(resolve, 1200)),
      ])
    }
    await bestEffort('Page.setWebLifecycleState', { state: 'active' })
    await bestEffort('Page.bringToFront')
  }

  /** 在页面里求值,返回值而非 RemoteObject;后台标签超时自动唤醒后重试一次 */
  async evaluate<T = unknown>(expression: string, timeoutMs = 15000): Promise<T> {
    const deadline = Date.now() + timeoutMs
    let lastError: Error = new Error('页面执行超时')
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const remaining = Math.max(300, deadline - Date.now())
      // 先给活跃页一个较短窗口:正常页面毫秒级返回;超时多半是后台标签休眠,
      // 立刻唤醒再用剩余预算重试,避免每个后台页白等满 15 秒。
      const budget = attempt === 0 && timeoutMs > 4000 ? Math.min(remaining, 2500) : remaining
      try {
        const result = await Promise.race([
          this.send<{
            result?: { value?: unknown }
            exceptionDetails?: { text?: string; exception?: { description?: string } }
          }>('Runtime.evaluate', {
            expression,
            returnByValue: true,
            awaitPromise: true,
            userGesture: true,
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('页面执行超时')), budget),
          ),
        ])
        const details = result.exceptionDetails
        if (details) {
          throw new Error(details.exception?.description ?? details.text ?? '页面执行失败')
        }
        return (result.result?.value ?? null) as T
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error))
        const isTimeout = /页面执行超时/.test(lastError.message)
        if (!isTimeout || attempt > 0 || deadline - Date.now() <= 300) throw lastError
        await this.wakePage()
        await new Promise((resolve) => setTimeout(resolve, 120))
      }
    }
    throw lastError
  }

  /** 在页面里求值并保留对象引用(供文件上传等需要 DOM 句柄的 CDP 调用) */
  async evaluateObject(expression: string, timeoutMs = 15000): Promise<string | null> {
    const result = await Promise.race([
      this.send<{
        result?: { objectId?: string; subtype?: string; value?: unknown }
        exceptionDetails?: { text?: string; exception?: { description?: string } }
      }>('Runtime.evaluate', {
        expression,
        returnByValue: false,
        awaitPromise: true,
        userGesture: true,
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('页面执行超时')), timeoutMs),
      ),
    ])
    const details = result.exceptionDetails
    if (details) {
      throw new Error(details.exception?.description ?? details.text ?? '页面执行失败')
    }
    return result.result?.objectId ?? null
  }

  /** 给页面上的 input[type=file] 挂载本机材料文件 */
  async setFileInputFiles(objectId: string, files: string[]): Promise<void> {
    await this.send('DOM.enable')
    await this.send('DOM.setFileInputFiles', { files, objectId })
  }

  /** 截取官方页面当前画面(PNG),用于停保办结凭据留痕 */
  async captureScreenshot(): Promise<Buffer> {
    await this.send('Page.enable')
    const result = await this.send<{ data?: string }>('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: false,
    })
    const data = result?.data
    if (!data) throw new Error('官方页面截图失败')
    return Buffer.from(data, 'base64')
  }

  close(): void {
    try {
      this.socket.close()
    } catch {
      // 已断开就不必再关
    }
  }
}

/**
 * 找到官方页面;不传端口时跨全部已发现端口查找。
 * 多个候选中优先已进入业务页面的目标,其次才是登录入口页。
 */
export async function findOfficialTarget(
  isOfficial: (url: string) => boolean,
  port?: number,
): Promise<CdpTarget | null> {
  const targets = await listCdpTargets(port)
  const matches = targets.filter((target) => target.type === 'page' && isOfficial(target.url))
  if (matches.length === 0) return null
  const loginRe = /(?:personLogin|unitLogin|\/login(?:[/?#]|$)|#\/login)/i
  return matches.find((target) => !loginRe.test(target.url)) ?? matches[0] ?? null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
