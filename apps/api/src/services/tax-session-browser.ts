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
import { existsSync } from 'node:fs'

import {
  DEFAULT_ACCOUNT_KEY,
  markTaxSessionState,
  putTaxSession,
  readTaxSession,
  type TaxCredentials,
} from './tax-session-vault.js'

const PYTHON =
  process.env.TAX_BROWSER_PYTHON ||
  'D:\\DevEnv\\ihui-prod\\apps\\ai-service\\.venv\\Scripts\\python.exe'

const BUILTIN_READER =
  process.env.TAX_BUILTIN_READER || 'D:\\IHUI-AI\\scripts\\tax-session\\read-builtin-cookies.py'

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
