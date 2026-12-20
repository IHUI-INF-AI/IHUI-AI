// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 税局会话「浏览器上下文静默重授权」桥（2026-12-18 立）。
 *
 * 背景：税局业务票 tpass_* 与统一身份认证 SSO 主票都绑在真实浏览器内核的
 * 上下文里（Node 直连 authorize 恒 302 回登录页，换 profile 拷贝快照也不认）。
 * 在线服务器上一直在跑本项目桌面端（智汇AI），它内置浏览器的「停靠标签」用的
 * 正是那套已登录过税局的 dock-profile：只要在停靠标签里走一遍 OAuth2 authorize，
 * 税局回调就会在浏览器里直接换发新的业务票；桌面端的页面加载钩子会把新快照
 * 写回本机 etax-session.json。本模块负责：
 *   1) 通过主窗 CDP（仅本机回环）调 Tauri 命令驱动停靠标签导航到 authorize；
 *   2) 轮询等桌面端写出「比故障前更新」的新快照；
 *   3) 把新快照交回调用方（保活进程验证后写回号池）。
 *
 * 全程不新开浏览器、不复制 Chrome 配置目录、不读用户密码/验证码，只复用
 * 项目桌面端自己的内置浏览器窗口。找不到桌面端/调试口时安静返回失败原因。
 */
import { randomBytes } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { CdpSession, type CdpTarget } from './official-channel/cdp-client.js'
import { buildTpassAuthorizeUrl } from './tax-session-recovery.js'
import type { TaxCookie } from './tax-session-renewal.js'

const DEFAULT_DESKTOP_CDP_PORTS = [9444, 9333]
const TAX_DOMAIN_PATTERN = /chinatax\.gov\.cn/i
const TAX_SSO_LOGIN_PATTERN = /tpass\.jilin\.chinatax\.gov\.cn/i

export interface DesktopCdpLike {
  evaluate<T = unknown>(expression: string, timeoutMs?: number): Promise<T>
  navigate?: (url: string) => Promise<void>
  close(): void
}

export interface DesktopSnapshotFile {
  savedAt?: number
  cookies?: unknown
  localStorage?: unknown
}

export interface DesktopSnapshotAccepted {
  cookies: TaxCookie[]
  localStorage: Record<string, string>
  savedAtEpoch: number
}

export interface DesktopDockReauthOptions {
  /** 换票前号池快照 savedAt（Unix 秒）：桌面端写出的新快照必须晚于它才算换票成功。 */
  beforeSavedAtEpoch?: number
  /** 换票前号池业务票（localStorage.xwcj_tpass_token 指向的那枚 Cookie 的值）。 */
  beforeBizToken?: string
  /** 期望换票后最优先使用的业务 Cookie 名（缺省按快照里 tpass_* 首枚比对）。 */
  bizCookieName?: string
  cdpPorts?: number[]
  snapshotFile?: string
  timeoutMs?: number
  pollIntervalMs?: number
  /** 单测注入点：列出某个调试口基地址上的 CDP 目标。 */
  listTargets?: (baseUrl: string) => Promise<CdpTarget[]>
  /** 单测注入点：打开 CDP 连接。 */
  openCdp?: (target: CdpTarget) => Promise<DesktopCdpLike>
  /** 单测注入点：读取桌面端快照文件。 */
  readSnapshot?: (file: string) => DesktopSnapshotFile | null
  sleep?: (ms: number) => Promise<void>
  now?: () => number
}

export interface DesktopDockReauthResult {
  ok: boolean
  reason: string
  snapshot?: DesktopSnapshotAccepted
  finalUrl?: string
}

/** 校验调试端口文本：必须是 1~65535 的纯数字，空串/带参一律拒绝。 */
export function parseDesktopDebugPort(raw: string | null | undefined): number | null {
  const text = String(raw ?? '').trim()
  if (!/^\d{1,5}$/.test(text)) return null
  const port = Number(text)
  return port > 0 && port < 65536 ? Math.floor(port) : null
}

function readDesktopDebugPortFile(file: string): number | null {
  try {
    return parseDesktopDebugPort(readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function desktopDebugPortFiles(): string[] {
  const files: Array<{ file: string; mtimeMs: number }> = []
  const addFile = (file: string) => {
    try {
      const st = statSync(file)
      if (!st.isFile() || files.some((item) => item.file === file)) return
      files.push({ file, mtimeMs: st.mtimeMs })
    } catch {
      // 该位置没有调试端口文件
    }
  }
  const localAppData = String(process.env.LOCALAPPDATA || '').trim()
  if (localAppData) addFile(join(localAppData, 'com.ihui.desktop', 'webview-debug-port.txt'))
  const usersRoot = join(String(process.env.SystemDrive || 'C:'), 'Users')
  try {
    for (const name of readdirSync(usersRoot)) {
      addFile(join(usersRoot, name, 'AppData', 'Local', 'com.ihui.desktop', 'webview-debug-port.txt'))
    }
  } catch {
    // 枚举用户目录失败时只保留自身目录候选
  }
  return files.sort((a, b) => b.mtimeMs - a.mtimeMs).map((item) => item.file)
}

/**
 * 解析桌面端调试口候选端口：
 *   1. TAX_DESKTOP_CDP_PORT 显式配置（单端口，优先级最高）；
 *   2. IHUI_WEBVIEW_DEBUG_PORT 环境变量与 `%LOCALAPPDATA%\com.ihui.desktop\webview-debug-port.txt`
 *      （含用户目录兜底扫描）—— 桌面端内置浏览器的真实调试口来自这里，可能是随机的 93xx 端口；
 *   3. 9444（本机实测活跃口）与 9333（默认口）作为历史兼容兜底。
 * 调试端口文件存在时必须优先尝试，否则默认端口找不到 9335 这类随机口，自动重授权会一直静默失败。
 */
export function resolveDesktopCdpPorts(): number[] {
  const raw = String(process.env.TAX_DESKTOP_CDP_PORT || '').trim()
  const configured = parseDesktopDebugPort(raw)
  if (raw && configured) return [configured]
  const ports: number[] = []
  const add = (port: number | null) => {
    if (port && !ports.includes(port)) ports.push(port)
  }
  add(parseDesktopDebugPort(process.env.IHUI_WEBVIEW_DEBUG_PORT))
  for (const file of desktopDebugPortFiles()) {
    add(readDesktopDebugPortFile(file))
    if (ports.length > 0 && ports[0] !== 9444 && ports[0] !== 9333) break
  }
  for (const port of DEFAULT_DESKTOP_CDP_PORTS) add(port)
  return ports
}

/**
 * 在「用户目录根」（默认 C:\Users）下扫描各用户桌面端写出的 etax-session.json，
 * 取最近修改的一份。保活进程以 LocalSystem 运行时 %LOCALAPPDATA% 指向系统配置目录、
 * 看不到用户态桌面端写出的快照，就靠这条兜底找到真实文件。
 */
export function findDesktopSnapshotUnderUsersRoot(usersRoot: string): string {
  try {
    let bestPath = ''
    let bestMtimeMs = -1
    for (const name of readdirSync(usersRoot)) {
      const candidate = join(usersRoot, name, 'AppData', 'Local', 'com.ihui.desktop', 'etax-session.json')
      try {
        const st = statSync(candidate)
        if (!st.isFile()) continue
        if (st.mtimeMs > bestMtimeMs) {
          bestMtimeMs = st.mtimeMs
          bestPath = candidate
        }
      } catch {
        // 该用户没有桌面端数据目录，换下一个
      }
    }
    return bestPath
  } catch {
    return ''
  }
}

/**
 * 解析桌面端快照文件路径。
 * 优先用启动器显式配置的 TAX_DESKTOP_SNAPSHOT_FILE；未配置时先看本进程 %LOCALAPPDATA%，
 * 不存在（LocalSystem 场景）则扫描 C:\Users\* 找最近修改的桌面端快照。
 */
export function resolveDesktopSnapshotFile(): string {
  const explicit = String(process.env.TAX_DESKTOP_SNAPSHOT_FILE || '').trim()
  if (explicit) return explicit
  const localAppData = String(process.env.LOCALAPPDATA || '').trim()
  const ownCandidate = localAppData ? join(localAppData, 'com.ihui.desktop', 'etax-session.json') : ''
  if (ownCandidate && existsSync(ownCandidate)) return ownCandidate
  const usersRoot = join(String(process.env.SystemDrive || 'C:'), 'Users')
  const scanned = findDesktopSnapshotUnderUsersRoot(usersRoot)
  if (scanned) return scanned
  return ownCandidate
}

export function readDesktopSnapshotFile(file: string): DesktopSnapshotFile | null {
  try {
    if (!file || !existsSync(file)) return null
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    return parsed as DesktopSnapshotFile
  } catch {
    return null
  }
}

async function listTargetsOnBase(baseUrl: string): Promise<CdpTarget[]> {
  for (const path of ['/json/list', '/json']) {
    try {
      const res = await fetch(`${baseUrl}${path}`, { signal: AbortSignal.timeout(2500) })
      if (!res.ok) continue
      const data = (await res.json()) as unknown
      if (!Array.isArray(data)) continue
      const targets: CdpTarget[] = []
      for (const item of data) {
        const row = item as Partial<CdpTarget>
        if (typeof row.id !== 'string' || typeof row.webSocketDebuggerUrl !== 'string') continue
        targets.push({
          id: row.id,
          type: row.type ?? 'page',
          url: row.url ?? '',
          title: row.title ?? '',
          webSocketDebuggerUrl: row.webSocketDebuggerUrl,
        })
      }
      if (targets.length) return targets
    } catch {
      // 下一个入口继续试
    }
  }
  return []
}

function normalizeSnapshotCookies(raw: unknown): TaxCookie[] {
  if (!Array.isArray(raw)) return []
  const out: TaxCookie[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const c = item as Partial<TaxCookie>
    if (typeof c.name !== 'string' || !c.name.trim() || typeof c.value !== 'string') continue
    const expires = Number(c.expires)
    out.push({
      name: c.name.trim().slice(0, 120),
      value: c.value,
      ...(typeof c.domain === 'string' ? { domain: c.domain } : {}),
      path: typeof c.path === 'string' && c.path ? c.path : '/',
      httpOnly: Boolean(c.httpOnly),
      secure: c.secure !== false,
      ...(Number.isFinite(expires) && expires > 0 ? { expires: Math.trunc(expires) } : {}),
    })
  }
  return out
}

function normalizeSnapshotLocalStorage(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v !== 'string') continue
    out[k.slice(0, 200)] = v.slice(0, 20_000)
  }
  return out
}

/**
 * 判定一份桌面端快照是否算「本轮换票产生的新快照」：
 *   - 必须带税局登录令牌（localStorage.xwcj_tpass_token），否则登录页/失效页不算数；
 *   - savedAt 必须晚于故障前号池快照（时间未推进视为旧快照）；
 *   - 业务票值必须与故障前不同（避免「只是重存了旧票」被当成复活）。
 */
export function evaluateDesktopSnapshot(
  raw: DesktopSnapshotFile | null,
  before: { savedAtEpoch?: number; bizToken?: string; bizCookieName?: string } = {},
): { ok: true; snapshot: DesktopSnapshotAccepted } | { ok: false; reason: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, reason: '桌面端快照不存在或无法解析' }
  const cookies = normalizeSnapshotCookies(raw.cookies)
  if (!cookies.length) return { ok: false, reason: '桌面端快照不含 Cookie' }
  const localStorage = normalizeSnapshotLocalStorage(raw.localStorage)
  const token = String(localStorage.xwcj_tpass_token ?? '').trim()
  if (!token) return { ok: false, reason: '桌面端快照不含税局登录令牌' }
  const savedAt = Number(raw.savedAt)
  const savedAtEpoch = Number.isFinite(savedAt) && savedAt > 0 ? Math.floor(savedAt) : 0
  if (savedAtEpoch <= 0) return { ok: false, reason: '桌面端快照缺少 savedAt' }
  if (before.savedAtEpoch && savedAtEpoch <= before.savedAtEpoch) {
    return { ok: false, reason: '桌面端快照时间未推进' }
  }
  const wantedName = before.bizCookieName || token
  if (before.bizToken) {
    const bizCookie = cookies.find((c) => c.name === wantedName)
    if (!bizCookie) return { ok: false, reason: '桌面端快照缺少业务票 Cookie' }
    if (bizCookie.value === before.bizToken) {
      return { ok: false, reason: '桌面端快照业务票值未变化' }
    }
  }
  return { ok: true, snapshot: { cookies, localStorage, savedAtEpoch } }
}

interface SnapshotPollOptions {
  timeoutMs: number
  pollIntervalMs: number
  sleep: (ms: number) => Promise<void>
  now: () => number
  readSnapshot: (file: string) => DesktopSnapshotFile | null
  snapshotFile: string
  beforeSavedAtEpoch?: number
  beforeBizToken?: string
  bizCookieName?: string
  readUrl: () => Promise<string>
}

async function waitForDesktopSnapshot(
  opts: SnapshotPollOptions,
): Promise<
  | { ok: true; snapshot: DesktopSnapshotAccepted }
  | { ok: false; reason: string; finalUrl: string }
> {
  const deadline = opts.now() + opts.timeoutMs
  let finalUrl = ''
  let sawCallback = false
  let sawSsoLogin = false
  let lastSkipReason = ''
  while (opts.now() < deadline) {
    await opts.sleep(opts.pollIntervalMs)
    const evaluated = evaluateDesktopSnapshot(opts.readSnapshot(opts.snapshotFile), {
      savedAtEpoch: opts.beforeSavedAtEpoch,
      bizToken: opts.beforeBizToken,
      bizCookieName: opts.bizCookieName,
    })
    if (evaluated.ok) return { ok: true, snapshot: evaluated.snapshot }
    lastSkipReason = evaluated.reason
    try {
      const u = await opts.readUrl()
      if (u) {
        finalUrl = u
        if (/\/tpass\/code/i.test(u)) sawCallback = true
        if (TAX_SSO_LOGIN_PATTERN.test(u) && /login/i.test(u)) sawSsoLogin = true
      }
    } catch {
      // 页面刷新瞬间取不到 URL 属于正常，下一拍再读
    }
  }
  const hint = sawCallback
    ? '已走到授权码回调但未等到新快照落盘'
    : sawSsoLogin
      ? '统一认证跳回了登录页（SSO 主票已失效，需要一次人工登录）'
      : `桌面端静默重授权超时（当前页：${finalUrl || '未知'}）`
  return { ok: false, reason: `${hint}；${lastSkipReason}`, finalUrl }
}

/**
 * 主入口：驱动本项目桌面端停靠浏览器静默走一遍统一认证授权，等它写出新快照。
 * 任何一步失败都返回 { ok:false, reason } 而不抛错，调用方据此记日志/等下一轮。
 */
export async function tryDesktopDockReauth(
  opts: DesktopDockReauthOptions = {},
): Promise<DesktopDockReauthResult> {
  const ports = opts.cdpPorts ?? resolveDesktopCdpPorts()
  const snapshotFile = opts.snapshotFile ?? resolveDesktopSnapshotFile()
  const timeoutMs = opts.timeoutMs ?? 45_000
  const pollIntervalMs = opts.pollIntervalMs ?? 2000
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const now = opts.now ?? Date.now
  const readSnapshot = opts.readSnapshot ?? readDesktopSnapshotFile
  const listTargets = opts.listTargets ?? listTargetsOnBase
  const openCdp =
    opts.openCdp ??
    (async (target: CdpTarget): Promise<DesktopCdpLike> => {
      const session = await CdpSession.open(target)
      return {
        evaluate: <T = unknown>(expression: string, timeoutMs?: number) =>
          session.evaluate<T>(expression, timeoutMs),
        navigate: async (url: string) => {
          await session.send('Page.navigate', { url })
        },
        close: () => session.close(),
      }
    })

  if (!snapshotFile) {
    return { ok: false, reason: '未配置桌面端快照文件路径（TAX_DESKTOP_SNAPSHOT_FILE）' }
  }

  // 0) 桌面端内置浏览器的独立 WebView2 调试口（如 9335）可以直接看到税局停靠标签。
  //    普通启动时主窗不开 Tauri 调试口，不能只依赖主窗 invoke；只要发现税局标签，
  //    就直接用 CDP Page.navigate 走统一认证授权，桌面端 on_page_load 钩子会照常换票落盘。
  for (const port of ports) {
    for (const base of [`http://127.0.0.1:${port}`, `http://[::1]:${port}`]) {
      const targets = await listTargets(base)
      if (!targets.length) continue
      const taxTargets = targets.filter(
        (target) =>
          target.type === 'page' &&
          Boolean(target.webSocketDebuggerUrl) &&
          TAX_DOMAIN_PATTERN.test(target.url || ''),
      )
      for (const target of taxTargets) {
        let dockCdp: DesktopCdpLike | null = null
        try {
          dockCdp = await openCdp(target)
          if (typeof dockCdp.navigate !== 'function') {
            dockCdp.close()
            continue
          }
          const authorizeUrl = buildTpassAuthorizeUrl(randomBytes(16).toString('hex'))
          await dockCdp.navigate(authorizeUrl)
          const polled = await waitForDesktopSnapshot({
            timeoutMs,
            pollIntervalMs,
            sleep,
            now,
            readSnapshot,
            snapshotFile,
            beforeSavedAtEpoch: opts.beforeSavedAtEpoch,
            beforeBizToken: opts.beforeBizToken,
            bizCookieName: opts.bizCookieName,
            readUrl: async () => {
              try {
                return await dockCdp!.evaluate<string>('location.href', 3000)
              } catch {
                return ''
              }
            },
          })
          if (polled.ok) {
            return {
              ok: true,
              reason: '桌面端内置浏览器已静默换发新税局会话快照',
              snapshot: polled.snapshot,
            }
          }
          return {
            ok: false,
            reason: `桌面端停靠税局标签静默重授权未完成：${polled.reason}`,
            finalUrl: polled.finalUrl,
          }
        } catch {
          // 该标签不可导航/连接失败，继续找下一个税局标签或回退主窗桥
        } finally {
          try {
            dockCdp?.close()
          } catch {
            // 已断开就不必再关
          }
        }
      }
    }
  }

  // 1) 在候选端口里找带 Tauri 桥的本项目主窗页面（停靠浏览器只能由主窗 Tauri 命令驱动）。
  let cdp: DesktopCdpLike | null = null
  search: for (const port of ports) {
    for (const base of [`http://127.0.0.1:${port}`, `http://[::1]:${port}`]) {
      const targets = await listTargets(base)
      if (!targets.length) continue
      // 优先选非税局页（主窗 aizhs.top）；所有 Tauri webview 都有 __TAURI_INTERNALS__，
      // 隐藏保活窗/税局页排在后面兜底，保证先试到真正的宿主主窗。
      const ordered = [...targets].sort(
        (a, b) => Number(TAX_DOMAIN_PATTERN.test(a.url)) - Number(TAX_DOMAIN_PATTERN.test(b.url)),
      )
      for (const target of ordered) {
        if (target.type !== 'page' || !target.webSocketDebuggerUrl) continue
        let candidate: DesktopCdpLike | null = null
        try {
          candidate = await openCdp(target)
          const hasBridge = await candidate.evaluate<boolean>(
            "typeof window !== 'undefined' && typeof window.__TAURI_INTERNALS__ === 'object' && !!window.__TAURI_INTERNALS__ && typeof window.__TAURI_INTERNALS__.invoke === 'function'",
            3000,
          )
          if (hasBridge) {
            cdp = candidate
            break search
          }
        } catch {
          // 不是可求值页面（或连接失败），换下一个目标
        }
        try {
          candidate?.close()
        } catch {
          // 忽略
        }
      }
    }
  }
  if (!cdp) {
    return { ok: false, reason: '未发现本项目桌面端调试口（桌面端未运行或未开启调试端口）' }
  }

  const session = cdp
  const evalInvoke = async (
    command: string,
    args?: Record<string, unknown>,
    timeoutMs = 5000,
  ): Promise<unknown> => {
    const payload = args ? JSON.stringify(args) : 'undefined'
    const expr =
      `window.__TAURI_INTERNALS__.invoke(${JSON.stringify(command)}, ${payload})` +
      '.then(function(x){return JSON.stringify(x===undefined?null:x)})' +
      '.catch(function(e){return JSON.stringify({__err:String(e)})})'
    const raw = await session.evaluate<string>(expr, timeoutMs)
    try {
      return JSON.parse(String(raw))
    } catch {
      return null
    }
  }

  try {
    let tabs: Array<{ id: number; url?: string; active?: boolean }> = []
    try {
      const tabsRes = (await evalInvoke('embedded_browser_dock_tabs')) as {
        tabs?: Array<{ id: number; url?: string; active?: boolean }>
      } | null
      if (tabsRes && Array.isArray(tabsRes.tabs)) tabs = tabsRes.tabs
    } catch {
      tabs = []
    }

    const state = randomBytes(16).toString('hex')
    const authorizeUrl = buildTpassAuthorizeUrl(state)
    const taxTab = tabs.find((t) => TAX_DOMAIN_PATTERN.test(String(t.url || '')))

    if (!taxTab) {
      // 没有税局标签：新建一个停靠标签直达授权地址（所有停靠标签共用同一 dock-profile）。
      const opened = await evalInvoke('embedded_browser_dock_new_tab', { url: authorizeUrl }, 8000)
      if (opened && typeof opened === 'object' && '__err' in (opened as Record<string, unknown>)) {
        return {
          ok: false,
          reason: `桌面端新建税局标签失败：${String((opened as Record<string, unknown>).__err)}`,
        }
      }
    } else {
      if (!taxTab.active) {
        const switched = await evalInvoke('embedded_browser_dock_switch_tab', { id: taxTab.id })
        if (switched && typeof switched === 'object' && '__err' in (switched as Record<string, unknown>)) {
          return {
            ok: false,
            reason: `桌面端切换税局标签失败：${String((switched as Record<string, unknown>).__err)}`,
          }
        }
        await sleep(300)
      }
      const navigated = await evalInvoke(
        'embedded_browser_dock_navigate',
        { url: authorizeUrl },
        8000,
      )
      if (
        navigated &&
        typeof navigated === 'object' &&
        '__err' in (navigated as Record<string, unknown>)
      ) {
        return {
          ok: false,
          reason: `桌面端停靠浏览器导航授权失败：${String((navigated as Record<string, unknown>).__err)}`,
        }
      }
    }

    // 2) 轮询等桌面端写出新快照（桌面端页面加载钩子写完本地后 savedAt 才会推进）。
    const polled = await waitForDesktopSnapshot({
      timeoutMs,
      pollIntervalMs,
      sleep,
      now,
      readSnapshot,
      snapshotFile,
      beforeSavedAtEpoch: opts.beforeSavedAtEpoch,
      beforeBizToken: opts.beforeBizToken,
      bizCookieName: opts.bizCookieName,
      readUrl: async () => {
        try {
          const u = await evalInvoke('embedded_browser_dock_url', undefined, 3000)
          return typeof u === 'string' ? u : ''
        } catch {
          return ''
        }
      },
    })
    if (polled.ok) {
      return {
        ok: true,
        reason: '桌面端内置浏览器已静默换发新税局会话快照',
        snapshot: polled.snapshot,
      }
    }
    return { ok: false, reason: polled.reason, finalUrl: polled.finalUrl }
  } catch (error) {
    return { ok: false, reason: `桌面端静默重授权异常：${(error as Error).message}` }
  } finally {
    try {
      session.close()
    } catch {
      // 已断开就不必再关
    }
  }
}
