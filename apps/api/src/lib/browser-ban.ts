// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 浏览器禁令（机主 2026-12-15 三次纠正后立法，最高优先级）
 *
 * 机主铁律：禁止新开 Chrome 窗口/测试窗口，禁止新建或复制 Chrome 配置目录；
 * 自动化、调试、验证同样禁止自起 Chromium / Playwright 自带内核做“测试窗口”。
 * 任何需要真浏览器内核的操作只有两个合法载体：
 *   ① 项目桌面端（智汇AI）的内置浏览器；
 *   ② 用户真实在用的浏览器窗口。
 *
 * 本模块是代码层硬闸：进程内一旦有人试图 spawn Chromium 系可执行文件，
 * 或 require/import playwright、puppeteer，立即抛错并写审计日志。
 * 这不是“口头禁用”，而是把能力从运行时摘掉——想用也没有入口。
 */

import { createRequire } from 'node:module'
import Module, { syncBuiltinESMExports } from 'node:module'
import path from 'node:path'

const requireCjs = createRequire(import.meta.url)

/** Chromium 系可执行文件特征（命令行首段或含 --user-data-dir 的浏览器启动） */
const BROWSER_BIN_RE = /(chrome|chromium|chromium-browser|msedge|headless_shell|firefox|playwright(?:\/|\\).*\.exe)/i
/** 被整体封杀的浏览器自动化包 */
const BANNED_PACKAGES = [
  'playwright',
  'playwright-core',
  '@playwright/test',
  'puppeteer',
  'puppeteer-core',
  'chrome-remote-interface',
]

let installed = false

function ban(reason: string, detail: string): never {
  const msg = `[浏览器禁令] ${reason}｜详情：${detail}｜按机主铁律，本进程禁止自起 Chromium。合法做法：走桌面端内置浏览器，或读取机主真实浏览器窗口的会话。`
  // 审计：只落一行，不打印凭据，不抛堆栈给用户
  try {
    // eslint-disable-next-line no-console
    console.error(msg)
  } catch {
    /* noop */
  }
  const err = new Error(msg)
  err.name = 'BrowserBanError'
  throw err
}

function firstString(args: unknown[]): string {
  const head = args[0]
  if (typeof head === 'string') return head
  if (Array.isArray(head)) return head.map(String).join(' ')
  if (head && typeof head === 'object' && 'file' in (head as Record<string, unknown>)) {
    const file = (head as Record<string, unknown>).file
    const rest = (head as Record<string, unknown>).args
    return `${String(file)} ${Array.isArray(rest) ? rest.join(' ') : ''}`
  }
  return ''
}

function looksLikeBrowserLaunch(args: unknown[]): boolean {
  const probe = firstString(args)
  if (!probe) return false
  // 取可执行名（可能带路径/引号）
  // 路径可能带空格（C:\Program Files\...\chrome.exe），不能只取第一段 token
  const base = path.basename(probe.split(/\s+/)[0] ?? '')
  if (BROWSER_BIN_RE.test(base)) return true
  // 整串里出现浏览器可执行名（含带空格路径、引号包裹）同样算自起浏览器
    if (/(?:^|[\s\\/"'])(chrome|chromium|msedge|headless_shell|firefox)(?:\.exe)?(?:["'\s]|$)/i.test(probe)) return true
  // node 起 playwright CLI 或 --user-data-dir 指向浏览器配置，同样算自起浏览器
  if (/--user-data-dir/i.test(probe)) return true
  if (/\bplaywright\b/i.test(probe) && /\b(launch|install|open)\b/i.test(probe)) return true
  return false
}

/**
 * 安装禁令。幂等；可重复调用。
 * 覆盖 child_process 的全部启动入口（spawn/spawnSync/exec/execFile/fork 及其 promisify 版本），
 * 以及 require/import 浏览器自动化包。
 */
export function installBrowserBan(): void {
  if (installed) return
  installed = true

  const cp = requireCjs('node:child_process') as Record<string, unknown> & {
    spawn: (...a: unknown[]) => unknown
    spawnSync: (...a: unknown[]) => unknown
    exec: (...a: unknown[]) => unknown
    execSync: (...a: unknown[]) => unknown
    execFile: (...a: unknown[]) => unknown
    execFileSync: (...a: unknown[]) => unknown
    fork: (...a: unknown[]) => unknown
  }

  const wrap = <T extends (...a: unknown[]) => unknown>(name: string, fn: T): T =>
    function patched(this: unknown, ...args: unknown[]) {
      if (looksLikeBrowserLaunch(args)) ban(`拦截 child_process.${name} 启动浏览器`, firstString(args).slice(0, 200))
      return fn.apply(this, args)
    } as unknown as T

  cp.spawn = wrap('spawn', cp.spawn)
  cp.spawnSync = wrap('spawnSync', cp.spawnSync)
  cp.exec = wrap('exec', cp.exec)
  cp.execSync = wrap('execSync', cp.execSync)
  cp.execFile = wrap('execFile', cp.execFile)
  cp.execFileSync = wrap('execFileSync', cp.execFileSync)
  cp.fork = wrap('fork', cp.fork)

  // 关键：ESM 侧 import { spawn } from 'node:child_process' 是实例化期快照，
  // 不把内置模块的 ESM 导出同步过来，补丁只对 require 生效。syncBuiltinESMExports
  // 让 ESM 命名导入也指向被包过的函数——否则「禁令装了但拦不住」
  syncBuiltinESMExports()

  // 包级封锁：playwright / puppeteer 一经加载即抛错（在 import 阶段就断掉）
  const originalLoad = (Module as unknown as { _load: (request: string, parent: unknown, isMain: boolean) => unknown })._load
  ;(Module as unknown as { _load: unknown })._load = function patchedLoad(
    this: unknown,
    request: string,
    parent: unknown,
    isMain: boolean,
  ) {
    if (BANNED_PACKAGES.some((p) => request === p || request.startsWith(`${p}/`))) {
      ban(`拦截加载浏览器自动化包 ${request}`, 'package-load')
    }
    return originalLoad.call(this, request, parent, isMain)
  }
}

/** 供健康检查/后台页读取的禁令状态 */
export function browserBanStatus(): { installed: boolean; bannedPackages: string[]; rule: string } {
  return {
    installed,
    bannedPackages: BANNED_PACKAGES,
    rule: '禁止自起 Chromium；只允许桌面端内置浏览器或机主真实浏览器窗口',
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
