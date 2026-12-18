// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 税局会话同步（2026-12-15 重写：彻底去掉「自起浏览器」这条路）。
 *
 * 机主铁律：禁止新开 Chrome/测试窗口，禁止自起 Chromium/Playwright 跑自动化。
 * 所以这里只做一件事 —— 读桌面端（智汇AI）内置浏览器自己的 Cookie 库，把税局会话搬进
 * 号池。不启动任何浏览器进程，不复制任何配置目录。
 *
 * 读库脚本 `scripts/tax-session/read-builtin-cookies.py` 只做两件事：读 SQLite + 解
 * WebView2 的加密（DPAPI 主密钥 → AES-256-GCM），全程无网络、无浏览器。
 */
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  DEFAULT_ACCOUNT_KEY,
  markTaxSessionState,
  pushTaxSessionSnapshot,
  putTaxSession,
  readTaxSession,
  type TaxCredentials,
} from './tax-session-vault.js'

const API_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const REPO_ROOT = resolve(API_DIR, '..', '..')

function firstExisting(candidates: string[]): string {
  return candidates.find((p) => existsSync(p)) || candidates[0] || ''
}

const PYTHON =
  process.env.TAX_BROWSER_PYTHON ||
  firstExisting([
    join(REPO_ROOT, 'apps', 'ai-service', '.venv', 'Scripts', 'python.exe'),
    'D:\\DevEnv\\ihui-prod\\apps\\ai-service\\.venv\\Scripts\\python.exe',
  ])

const BUILTIN_READER =
  process.env.TAX_BUILTIN_READER ||
  firstExisting([
    join(REPO_ROOT, 'scripts', 'tax-session', 'read-builtin-cookies.py'),
    'D:\\IHUI-AI\\scripts\\tax-session\\read-builtin-cookies.py',
  ])

export interface BuiltinImportResult {
  ok: boolean
  reason: string
  cookieCount: number
  source?: string
  changed?: boolean
}

interface RawCookie {
  name: string
  value: string
  domain?: string
  path?: string
  httpOnly?: boolean
  secure?: boolean
}

interface DesktopTaxSnapshot {
  cookies?: RawCookie[]
  localStorage?: Record<string, unknown>
  savedAt?: number | string
  savedAtEpoch?: number
}

const DESKTOP_SNAPSHOT_MAX_AGE_MS = 31 * 24 * 60 * 60 * 1000

/**
 * 桌面端税局会话快照的候选路径。
 *
 * 生产 API 以 Windows 服务运行时，进程用户不一定是登录桌面的管理员账号，
 * 所以除了环境变量 / 当前用户的 LOCALAPPDATA，还要枚举本机用户目录，
 * 找到 `%LOCALAPPDATA%\com.ihui.desktop\etax-session.json`。
 */
export function desktopSnapshotCandidates(): string[] {
  const out = new Set<string>()
  const explicit = process.env.TAX_DESKTOP_SNAPSHOT_FILE?.trim()
  if (explicit) out.add(explicit)
  const localAppData = process.env.LOCALAPPDATA?.trim()
  if (localAppData) {
    out.add(join(localAppData, 'com.ihui.desktop', 'etax-session.json'))
  }
  try {
    out.add(join(homedir(), 'AppData', 'Local', 'com.ihui.desktop', 'etax-session.json'))
  } catch {
    /* homedir 在某些受限环境会抛错 */
  }
  for (const usersRoot of ['C:\\Users', 'D:\\Users']) {
    try {
      for (const name of readdirSync(usersRoot)) {
        out.add(join(usersRoot, name, 'AppData', 'Local', 'com.ihui.desktop', 'etax-session.json'))
      }
    } catch {
      /* 盘符/目录不存在 */
    }
  }
  return [...out]
}

function parseSnapshotSavedAtMs(snap: DesktopTaxSnapshot): number {
  const raw = snap.savedAt
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return raw > 1e12 ? raw : raw * 1000
  }
  if (typeof raw === 'string' && raw.trim()) {
    const asNum = Number(raw)
    if (Number.isFinite(asNum) && asNum > 0) {
      return asNum > 1e12 ? asNum : asNum * 1000
    }
    const parsed = Date.parse(raw)
    if (Number.isFinite(parsed)) return parsed
  }
  const epoch = Number(snap.savedAtEpoch)
  if (Number.isFinite(epoch) && epoch > 0) {
    return epoch > 1e12 ? epoch : epoch * 1000
  }
  return 0
}

/**
 * 从桌面端隐藏保活窗口写下的本地税局会话快照同步号池。
 *
 * 桌面端（智汇AI）的隐藏保活窗口每 8 分钟刷新 Cookie 并回写
 * `%LOCALAPPDATA%\com.ihui.desktop\etax-session.json`，里面同时包含跨子域 Cookie
 * 与 `localStorage.xwcj_tpass_token`。生产 API 与桌面端在同一台 Windows 机器上，
 * 服务端可以直接读这个已验真的快照，不需要依赖桌面主窗口是否登录了智汇AI，
 * 从而避免「主窗口没登录 → 拿不到 auth_token → 税局会话永远进不了号池」。
 */
export async function importFromDesktopSnapshot(
  accountKey: string = DEFAULT_ACCOUNT_KEY,
): Promise<BuiltinImportResult> {
  let lastReason = '桌面端本地税局会话快照不存在或不可读'
  for (const candidate of desktopSnapshotCandidates()) {
    let snap: DesktopTaxSnapshot
    try {
      if (!statSync(candidate).isFile()) continue
      snap = JSON.parse(readFileSync(candidate, 'utf8')) as DesktopTaxSnapshot
    } catch {
      continue
    }
    const cookies = Array.isArray(snap.cookies)
      ? snap.cookies.filter((c) => c && typeof c.name === 'string' && c.name.trim() && typeof c.value === 'string' && c.value)
      : []
    const localStorage: Record<string, string> = {}
    if (snap.localStorage && typeof snap.localStorage === 'object') {
      for (const [k, v] of Object.entries(snap.localStorage)) {
        if (typeof v === 'string') localStorage[k] = v
      }
    }
    if (!cookies.length) {
      lastReason = '桌面端会话快照缺少 Cookie'
      continue
    }
    if (!localStorage['xwcj_tpass_token']?.trim()) {
      lastReason = '桌面端会话快照不含税局登录令牌'
      continue
    }
    const savedMs = parseSnapshotSavedAtMs(snap)
    if (!savedMs) {
      lastReason = '桌面端会话快照缺少有效时间'
      continue
    }
    if (Date.now() - savedMs > DESKTOP_SNAPSHOT_MAX_AGE_MS) {
      lastReason = '桌面端会话快照已超过 31 天'
      continue
    }
    const existing = await readTaxSession(accountKey)
    const prev = existing.creds
    const prevSavedMs = Math.max(
      prev?.savedAt ? Date.parse(prev.savedAt) || 0 : 0,
      prev?.localStorageSavedAt ? Date.parse(prev.localStorageSavedAt) || 0 : 0,
    )
    if (prevSavedMs >= savedMs) {
      return {
        ok: false,
        reason: '桌面端会话快照尚未更新',
        cookieCount: cookies.length,
        source: 'desktop-snapshot',
        changed: false,
      }
    }
    const pushed = await pushTaxSessionSnapshot(
      {
        cookies,
        localStorage,
        savedAt: new Date(savedMs).toISOString(),
      },
      accountKey,
    )
    if (pushed.ok) {
      return {
        ok: true,
        reason: '已从桌面端本地会话快照同步号池',
        cookieCount: pushed.cookieCount,
        source: 'desktop-snapshot',
        changed: true,
      }
    }
    lastReason = pushed.reason || '桌面端快照写入号池失败'
  }
  return { ok: false, reason: lastReason, cookieCount: 0, source: 'desktop-snapshot', changed: false }
}

/** 读取器是否在位（脚本 + 解释器），不启动任何进程。 */
export function browserChannelAvailable(): boolean {
  try {
    return existsSync(PYTHON) && existsSync(BUILTIN_READER)
  } catch {
    return false
  }
}

function runBuiltinReader(): Promise<{
  ok: boolean
  reason: string
  source?: string
  cookies?: RawCookie[]
}> {
  return new Promise((resolve) => {
    let stdout = ''
    let stderr = ''
    let settled = false
    const done = (r: { ok: boolean; reason: string; source?: string; cookies?: RawCookie[] }) => {
      if (settled) return
      settled = true
      resolve(r)
    }

    let child: ChildProcess
    try {
      child = spawn(PYTHON, [BUILTIN_READER, '--all'], {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
      })
    } catch (error) {
      done({ ok: false, reason: `拉不起读取器：${(error as Error).message}` })
      return
    }
    // stdio 显式配了 pipe，正常情况两根管道都在；但类型上 stdout/stderr 可是 null，
    // 真为空说明子进程没建立管道，此时挂监听会抛 TypeError，直接判失败更可诊断。
    if (!child.stdout || !child.stderr) {
      done({ ok: false, reason: '读取器进程未建立输出管道（stdout/stderr 为空）' })
      return
    }
    child.stdout.on('data', (c: Buffer) => (stdout += c.toString('utf8')))
    child.stderr.on('data', (c: Buffer) => {
      if (stderr.length < 2048) stderr += c.toString('utf8')
    })
    child.on('error', (e) => done({ ok: false, reason: `读取器异常：${e.message}` }))
    child.on('close', () => {
      const line = stdout.trim().split(/\r?\n/).filter(Boolean).pop() || ''
      if (!line) {
        done({ ok: false, reason: `读取器没有输出：${stderr.slice(0, 160)}` })
        return
      }
      try {
        done(JSON.parse(line))
      } catch {
        done({ ok: false, reason: '读取器输出无法解析' })
      }
    })
    const timer = setTimeout(() => {
      try {
        child.kill()
      } catch {
        /* 已退出 */
      }
      done({ ok: false, reason: '读取内置浏览器超时' })
    }, 60_000)
    if (typeof timer.unref === 'function') timer.unref()
  })
}

function fingerprint(cookies: RawCookie[]): string {
  const parts = cookies
    .map((c) => `${c.domain || ''}|${c.name}|${(c.value || '').length}|${(c.value || '').slice(-8)}`)
    .sort()
  return parts.join(';')
}

/**
 * 从桌面端内置浏览器同步税局会话。
 *
 * 诚实口径：Cookie 能证明「用户登过」，证明不了「税局还认」。所以同步进来只标
 * `degraded`（待真实业务调用确认），不标 healthy —— 不重演之前那种假健康。
 */
export async function importFromBuiltinBrowser(
  accountKey: string = DEFAULT_ACCOUNT_KEY,
): Promise<BuiltinImportResult> {
  const result = await runBuiltinReader()
  if (!result.ok || !result.cookies?.length) {
    return {
      ok: false,
      reason: result.reason || '内置浏览器里还没有可用的税局会话',
      cookieCount: 0,
    }
  }

  const cookies = result.cookies.filter((c) => c && c.name && c.value)
  const existing = await readTaxSession(accountKey)
  const prev = (existing.creds || {}) as TaxCredentials
  const prevFp = fingerprint((prev.cookies || []) as RawCookie[])
  const nextFp = fingerprint(cookies)
  if (prevFp && prevFp === nextFp) {
    return {
      ok: false,
      reason: '内置浏览器会话与号池一致，没有新内容',
      cookieCount: cookies.length,
      source: result.source,
      changed: false,
    }
  }

  const tokenCookie = cookies.find((c) => c.name === 'token')
  const next: TaxCredentials = {
    ...prev,
    cookies: cookies.map((c) => ({
      name: c.name,
      value: c.value,
      domain: c.domain,
      path: c.path,
      httpOnly: c.httpOnly,
      secure: c.secure,
    })),
    token: tokenCookie?.value || prev.token,
    savedAt: new Date().toISOString(),
    note: '由桌面端内置浏览器同步（待真实调用确认）',
  }

  await putTaxSession(next, { accountKey, displayName: prev.companyName || undefined })
  await markTaxSessionState(
    accountKey,
    'degraded',
    '已从内置浏览器同步会话，尚未经真实业务调用确认',
  )

  return {
    ok: true,
    reason: '已从桌面端内置浏览器同步会话（待真实调用确认）',
    cookieCount: cookies.length,
    source: result.source,
    changed: true,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
