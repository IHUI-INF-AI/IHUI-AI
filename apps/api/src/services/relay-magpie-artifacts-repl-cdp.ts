/**
 * artifact_repl 的真实浏览器内核后端：只附着（attach）到已经存在的 CDP 页面目标，
 * 绝不自起 Chromium/Playwright，也不新建可见顶层窗口。
 *
 * 目标来源按优先级：
 * 1. `MAGPIE_REPL_CDP_WS_URL`：外部已托管浏览器页面目标的调试 WebSocket；
 * 2. `MAGPIE_REPL_CDP_HTTP`：外部已托管浏览器调试 HTTP 入口（`/json/list`）；
 * 3. 本机既有 WebView2 调试端口（复用 official-channel/cdp-client 的发现逻辑），
 *    只选 URL 已指向当前产物、或由 `MAGPIE_REPL_CDP_TARGET_ID` 指定的页面。
 *
 * 找不到合适的已有目标时返回 null，由 repl.ts 回落 dom-lite 沙箱。
 * 页面导航只允许发生在明确选中的产物页目标上；不会劫持税局/登录等其它页面。
 */
import { config } from '../config/index.js'
import { CdpSession, listAllCdpTargets, type CdpTarget } from './official-channel/cdp-client.js'

export interface CdpReplBrowserOptions {
  artifactId: string
  version: number
  baseUrl?: string
}

export interface CdpReplQueryItem {
  index: number
  tag: string
  id: string
  classes: string
  text: string
  value: string
  href: string
  rect?: { x: number; y: number; w: number; h: number }
}

export interface CdpReplState {
  title: string
  readyState: string
  url: string
  text: string
  counts: { elements: number; buttons: number; inputs: number; links: number }
  errors: string[]
  logs: string[]
  mode: 'cdp'
}

function truncate(s: string, max: number): string {
  const text = String(s ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  return text.length > max ? `${text.slice(0, max)}…` : text
}

function normalizeBase(input: string): string {
  return input.replace(/\/+$/, '')
}

function publicBase(): string {
  const envBase = String(process.env.MAGPIE_REPL_PUBLIC_BASE ?? '').trim()
  if (envBase) return normalizeBase(envBase)
  const configured = String(config.PUBLIC_BASE_URL ?? '').trim()
  if (configured) return normalizeBase(configured)
  return `http://127.0.0.1:${config.PORT}`
}

function artifactUrl(opts: CdpReplBrowserOptions): string {
  return `${normalizeBase(opts.baseUrl || publicBase())}/a/${opts.artifactId}@${opts.version}/`
}

async function fetchRemoteTargets(base: string): Promise<CdpTarget[]> {
  const response = await fetch(`${normalizeBase(base)}/json/list`, {
    signal: AbortSignal.timeout(2500),
  })
  if (!response.ok) return []
  const data = (await response.json()) as unknown
  if (!Array.isArray(data)) return []
  return data
    .filter(
      (item): item is CdpTarget =>
        !!item &&
        typeof item === 'object' &&
        typeof (item as Partial<CdpTarget>).webSocketDebuggerUrl === 'string',
    )
    .map((item) => ({
      id: String(item.id ?? ''),
      type: String(item.type ?? 'page'),
      url: String(item.url ?? ''),
      title: String(item.title ?? ''),
      webSocketDebuggerUrl: item.webSocketDebuggerUrl,
    }))
}

async function createRemoteTarget(base: string, url: string): Promise<CdpTarget | null> {
  try {
    const response = await fetch(`${normalizeBase(base)}/json/new?${encodeURIComponent(url)}`, {
      method: 'PUT',
      signal: AbortSignal.timeout(3000),
    })
    if (!response.ok) return null
    const row = (await response.json()) as Partial<CdpTarget>
    if (typeof row.webSocketDebuggerUrl !== 'string') return null
    return {
      id: String(row.id ?? ''),
      type: String(row.type ?? 'page'),
      url: String(row.url ?? url),
      title: String(row.title ?? ''),
      webSocketDebuggerUrl: row.webSocketDebuggerUrl,
    }
  } catch {
    return null
  }
}

function matchesArtifact(target: CdpTarget, artifactId: string, version: number): boolean {
  if (target.type !== 'page' && target.type !== 'webview') return false
  const url = target.url || ''
  if (version > 0) {
    return url.includes(`/a/${artifactId}@${version}`)
  }
  return new RegExp(`/a/${artifactId}(?:@\\d+)?(?:[/?#]|$)`).test(url)
}

function pickTarget(targets: CdpTarget[], opts: CdpReplBrowserOptions): CdpTarget | null {
  const wantedId = String(process.env.MAGPIE_REPL_CDP_TARGET_ID ?? '').trim()
  if (wantedId) {
    const explicit = targets.find((t) => t.id === wantedId && t.webSocketDebuggerUrl)
    if (explicit) return explicit
  }
  const preferred = targets.find((t) => matchesArtifact(t, opts.artifactId, opts.version))
  if (preferred) return preferred
  // 同一产物的旧版本/最新版页面可以直接导航到当前版本。
  return targets.find((t) => matchesArtifact(t, opts.artifactId, 0)) ?? null
}

async function resolveTarget(opts: CdpReplBrowserOptions): Promise<{
  target: CdpTarget | null
  remoteHttp: string
}> {
  const wsUrl = String(process.env.MAGPIE_REPL_CDP_WS_URL ?? '').trim()
  if (wsUrl) {
    return {
      target: { id: 'env-ws', type: 'page', url: '', title: '', webSocketDebuggerUrl: wsUrl },
      remoteHttp: '',
    }
  }
  const httpBase = String(process.env.MAGPIE_REPL_CDP_HTTP ?? '').trim()
  if (httpBase) {
    const targets = await fetchRemoteTargets(httpBase).catch(() => [])
    const picked = pickTarget(targets, opts)
    if (picked) return { target: picked, remoteHttp: httpBase }
    if (String(process.env.MAGPIE_REPL_CDP_CREATE ?? '') === '1') {
      const created = await createRemoteTarget(httpBase, artifactUrl(opts))
      return { target: created, remoteHttp: httpBase }
    }
    return { target: null, remoteHttp: httpBase }
  }
  if (String(process.env.MAGPIE_REPL_CDP ?? '') === 'off') return { target: null, remoteHttp: '' }
  const targets = await listAllCdpTargets().catch(() => [])
  return { target: pickTarget(targets, opts), remoteHttp: '' }
}

export class CdpReplBrowser {
  private closed = false
  private logLines: string[] = []
  private errorLines: string[] = []

  private constructor(
    private readonly session: CdpSession,
    readonly url: string,
  ) {}

  static async open(opts: CdpReplBrowserOptions): Promise<CdpReplBrowser | null> {
    let resolved: { target: CdpTarget | null; remoteHttp: string }
    try {
      resolved = await resolveTarget(opts)
    } catch {
      return null
    }
    if (!resolved.target) return null
    let session: CdpSession
    try {
      session = await CdpSession.open(resolved.target)
    } catch {
      return null
    }
    const url = artifactUrl(opts)
    const browser = new CdpReplBrowser(session, url)
    try {
      await session.send('Runtime.enable').catch(() => undefined)
      await session.send('Page.enable').catch(() => undefined)
      session.onEvent('Runtime.consoleAPICalled', (params) => {
        const row = params as {
          type?: string
          args?: Array<{ value?: unknown; description?: string }>
        }
        const text = (row.args ?? [])
          .map((a) => (a.value !== undefined ? String(a.value) : String(a.description ?? '')))
          .join(' ')
        if (text) browser.logLines.push(truncate(text, 400))
        if (browser.logLines.length > 50) browser.logLines.splice(0, browser.logLines.length - 50)
      })
      session.onEvent('Runtime.exceptionThrown', (params) => {
        const row = params as {
          exceptionDetails?: { text?: string; exception?: { description?: string } }
        }
        const text =
          row.exceptionDetails?.exception?.description ??
          row.exceptionDetails?.text ??
          'page exception'
        browser.errorLines.push(truncate(text, 400))
        if (browser.errorLines.length > 50)
          browser.errorLines.splice(0, browser.errorLines.length - 50)
      })
      await session.wakePage()
      const needsNavigate =
        resolved.target.id === 'env-ws' ||
        !resolved.target.url ||
        resolved.target.url === 'about:blank' ||
        !resolved.target.url.includes(`/a/${opts.artifactId}@${opts.version}`)
      if (needsNavigate) {
        const loaded = new Promise<void>((resolve) => {
          const off = session.onEvent('Page.loadEventFired', () => {
            off()
            resolve()
          })
          const timer = setTimeout(() => {
            off()
            resolve()
          }, 12000)
          timer.unref?.()
        })
        await session.send('Page.navigate', { url })
        await loaded
        await session.wakePage()
      }
      return browser
    } catch {
      session.close()
      return null
    }
  }

  private async evalPage<T>(expression: string, timeoutMs = 10000): Promise<T> {
    return this.session.evaluate<T>(expression, timeoutMs)
  }

  async evaluate(expression: string, timeoutMs: number): Promise<unknown> {
    return this.evalPage<unknown>(`(async () => (${expression}\n))()`, timeoutMs)
  }

  async state(): Promise<CdpReplState> {
    const raw = await this.evalPage<{
      title?: string
      readyState?: string
      url?: string
      text?: string
      counts?: CdpReplState['counts']
    }>(
      `(() => {
        const q = (s) => document.querySelectorAll(s).length
        return {
          title: document.title || '',
          readyState: document.readyState || '',
          url: location.href,
          text: (document.body && document.body.innerText) || '',
          counts: {
            elements: q('*'),
            buttons: q('button, input[type="button"], input[type="submit"]'),
            inputs: q('input, textarea, select'),
            links: q('a[href]'),
          },
        }
      })()`,
    )
    return {
      title: raw?.title ?? '',
      readyState: raw?.readyState ?? '',
      url: raw?.url ?? this.url,
      text: truncate(raw?.text ?? '', 4000),
      counts: raw?.counts ?? { elements: 0, buttons: 0, inputs: 0, links: 0 },
      errors: this.errorLines.slice(-20),
      logs: this.logLines.slice(-20),
      mode: 'cdp',
    }
  }

  async query(args: {
    selector: string
    text: string
    limit: number
  }): Promise<{ count: number; items: CdpReplQueryItem[] }> {
    const selector = JSON.stringify(args.selector)
    const text = JSON.stringify(args.text)
    const limit = Math.max(1, Math.min(200, Math.round(args.limit)))
    const out = await this.evalPage<{ count: number; items: CdpReplQueryItem[] }>(
      `(() => {
        const selector = ${selector}
        const needle = ${text}
        let list = []
        if (selector) {
          try { list = Array.from(document.querySelectorAll(selector)) } catch (e) { list = [] }
        } else if (needle) {
          const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim()
          list = Array.from(document.querySelectorAll('*')).filter((el) => norm(el.innerText || el.textContent).includes(needle))
        }
        const items = list.slice(0, ${limit}).map((el, index) => {
          const r = el.getBoundingClientRect()
          return {
            index,
            tag: el.tagName.toLowerCase(),
            id: el.id || '',
            classes: typeof el.className === 'string' ? el.className : '',
            text: String(el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 300),
            value: 'value' in el ? String(el.value ?? '') : '',
            href: el.getAttribute ? (el.getAttribute('href') || '') : '',
            rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
          }
        })
        return { count: list.length, items }
      })()`,
    )
    return { count: Number(out?.count ?? 0), items: out?.items ?? [] }
  }

  async click(args: {
    selector: string
    index: number
    text: string
  }): Promise<Record<string, unknown>> {
    const selector = JSON.stringify(args.selector)
    const index = Number.isInteger(args.index) && args.index >= 0 ? args.index : 0
    const text = JSON.stringify(args.text)
    const out = await this.evalPage<{
      ok: boolean
      message?: string
      clicked?: Record<string, unknown>
    }>(
      `(() => {
        const selector = ${selector}
        const text = ${text}
        const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim()
        let el = null
        if (selector) {
          try { el = document.querySelectorAll(selector)[${index}] || null } catch (e) { el = null }
          if (!el) return { ok: false, message: 'no element matches ' + selector }
        } else if (text) {
          const candidates = Array.from(document.querySelectorAll('button, a, input[type="button"], input[type="submit"], [role="button"], summary, [onclick], label, li, div, span'))
          el = candidates.find((c) => norm(c.innerText || c.textContent).includes(text)) || null
          if (!el) return { ok: false, message: 'no clickable element contains ' + text }
        } else {
          return { ok: false, message: 'click needs selector or text' }
        }
        if (el.scrollIntoView) el.scrollIntoView({ block: 'center', inline: 'center' })
        if (typeof el.click === 'function') el.click()
        else el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
        const r = el.getBoundingClientRect()
        return {
          ok: true,
          clicked: {
            tag: el.tagName.toLowerCase(),
            id: el.id || '',
            classes: typeof el.className === 'string' ? el.className : '',
            text: String(el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 300),
            rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
          },
        }
      })()`,
    )
    if (!out?.ok) throw new Error(out?.message || 'click failed')
    return out.clicked ?? {}
  }

  async type(args: {
    selector: string
    text: string
    clear: boolean
  }): Promise<Record<string, unknown>> {
    const selector = JSON.stringify(args.selector)
    const text = JSON.stringify(args.text)
    const clear = args.clear ? 'true' : 'false'
    const out = await this.evalPage<{
      ok: boolean
      message?: string
      typed?: Record<string, unknown>
    }>(
      `(() => {
        const selector = ${selector}
        const text = ${text}
        const clear = ${clear}
        let el = null
        try { el = document.querySelector(selector) } catch (e) { el = null }
        if (!el) return { ok: false, message: 'no element matches ' + selector }
        if (el.scrollIntoView) el.scrollIntoView({ block: 'center', inline: 'center' })
        if (typeof el.focus === 'function') el.focus()
        const tag = el.tagName.toLowerCase()
        const setValue = (value) => {
          const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
          const desc = Object.getOwnPropertyDescriptor(proto, 'value')
          if (desc && desc.set) desc.set.call(el, value)
          else el.value = value
        }
        if (tag === 'input' || tag === 'textarea') {
          setValue((clear ? '' : String(el.value || '')) + text)
          el.dispatchEvent(new Event('input', { bubbles: true }))
          el.dispatchEvent(new Event('change', { bubbles: true }))
        } else if (tag === 'select') {
          const opts = Array.from(el.options || [])
          const hit = opts.find((o) => String(o.value) === text || String(o.textContent || '').trim() === text.trim()) || opts[0]
          if (hit) el.value = hit.value
          el.dispatchEvent(new Event('input', { bubbles: true }))
          el.dispatchEvent(new Event('change', { bubbles: true }))
        } else if (el.isContentEditable) {
          const base = clear ? '' : String(el.textContent || '')
          el.textContent = base + text
          el.dispatchEvent(new InputEvent('input', { bubbles: true, data: text, inputType: 'insertText' }))
        } else {
          return { ok: false, message: 'element ' + tag + ' is not editable' }
        }
        return {
          ok: true,
          typed: {
            tag,
            id: el.id || '',
            classes: typeof el.className === 'string' ? el.className : '',
            value: 'value' in el ? String(el.value ?? '') : String(el.textContent || '').slice(0, 300),
          },
        }
      })()`,
    )
    if (!out?.ok) throw new Error(out?.message || 'type failed')
    return out.typed ?? {}
  }

  errors(): string[] {
    return this.errorLines.slice(-10)
  }

  close(): void {
    if (this.closed) return
    this.closed = true
    try {
      this.session.close()
    } catch {
      // ignore
    }
  }
}

export async function openArtifactCdpBrowser(
  artifactId: string,
  version: number,
  baseUrl?: string,
): Promise<CdpReplBrowser | null> {
  return CdpReplBrowser.open({ artifactId, version, baseUrl })
}
