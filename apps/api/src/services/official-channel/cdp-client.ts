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
import WebSocket from 'ws'

export interface CdpTarget {
  id: string
  type: string
  url: string
  title: string
  webSocketDebuggerUrl: string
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

export async function listCdpTargets(port = DEFAULT_CDP_PORT): Promise<CdpTarget[]> {
  const bases = [`http://127.0.0.1:${port}/json`, `http://127.0.0.1:${port}/json/list`]
  for (const base of bases) {
    try {
      const response = await fetch(base, { signal: AbortSignal.timeout(3000) })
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
        }))
    } catch {
      // 下一个入口继续试
    }
  }
  return []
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

/**
 * 在用户当前内置浏览器里新开一个页面(不加新浏览器进程、不换配置目录,共享已有登录池)。
 * 用于没有现成官方页面时,把已保存的网厅会话恢复到一个可自动操作的页面里。
 */
export async function openCdpTarget(
  url: string,
  port = DEFAULT_CDP_PORT,
): Promise<CdpTarget | null> {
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

  /** 在页面里求值,返回值而非 RemoteObject */
  async evaluate<T = unknown>(expression: string, timeoutMs = 15000): Promise<T> {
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
        setTimeout(() => reject(new Error('页面执行超时')), timeoutMs),
      ),
    ])
    const details = result.exceptionDetails
    if (details) {
      throw new Error(details.exception?.description ?? details.text ?? '页面执行失败')
    }
    return (result.result?.value ?? null) as T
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

/** 找到官方税务页面;没有就返回 null(由调用方给出“请先在浏览器登录”的阻断原因) */
export async function findOfficialTarget(
  isOfficial: (url: string) => boolean,
  port = DEFAULT_CDP_PORT,
): Promise<CdpTarget | null> {
  const targets = await listCdpTargets(port)
  return targets.find((target) => target.type === 'page' && isOfficial(target.url)) ?? null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
