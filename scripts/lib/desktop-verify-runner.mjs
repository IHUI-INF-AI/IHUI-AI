// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 桌面端一次性验证脚本的"硬超时 + 清整棵进程树"单源工具(2026-12-31 立)。
 *
 * 立因(真实事故):临时验证脚本用 `spawnSync(... tauri dev)` 且不设超时,而 `tauri dev`
 * 本身是常驻进程 —— 父脚本永远等不到退出、会话卡死 30 分钟,最后留下一个可见的开发端窗口
 * 和 `node → tauri dev → cargo → ihui-desktop.exe` 整条孤儿进程链。
 *
 * 判据:任何**自动化**启动桌面开发端的地方都必须有硬超时,并且超时/异常退出时按进程树清理
 * (Windows `taskkill /PID <pid> /T /F`,不是只杀父 shell —— 只杀父进程会留下 cargo / exe)。
 * 交互式常驻入口(scripts/desktop-dev-saas.mjs)默认不设超时,由使用方按需传 timeoutMs。
 */
import { spawn, spawnSync } from 'node:child_process'
import path from 'node:path'

/**
 * Windows 自带 taskkill 的绝对路径。
 *
 * 2026-12-31 根治(卡死/孤儿残留的真实触发条件):agent 会话的受限 PATH 经常不含
 * System32,裸名 `taskkill` 只会得到 spawnSync ENOENT,而旧代码失败不抛 ⇒ 超时/看门狗
 * 看起来执行了清理,实际一个进程都没杀,验证脚本仍卡死并留下整棵孤儿树。所有清理路径
 * 一律走 SystemRoot\System32\taskkill.exe 绝对路径,不依赖 PATH。
 */
export function taskkillPath(env = process.env) {
  const root = String(env.SystemRoot || env.windir || 'C:\\Windows').replace(/[\\/]+$/, '')
  return path.win32.join(root, 'System32', 'taskkill.exe')
}

/** 结束指定 PID 的整棵进程树(失败不抛)。 */
export function killProcessTree(pid, { platform = process.platform, env = process.env } = {}) {
  const id = Number(pid)
  if (!Number.isInteger(id) || id <= 0) return
  if (platform === 'win32') {
    spawnSync(taskkillPath(env), ['/PID', String(id), '/T', '/F'], {
      stdio: 'ignore',
      windowsHide: true,
    })
    return
  }
  try {
    process.kill(-id, 'SIGKILL')
  } catch {
    try {
      process.kill(id, 'SIGKILL')
    } catch {}
  }
}

/**
 * 孤儿看门狗:独立隐藏进程每 500ms 检查"父脚本 PID"与"子进程 PID"。
 * 一旦父脚本被外部强杀(工具超时、窗口关闭等来不及执行 cleanup 的情况),由看门狗补上一刀,
 * 结束子进程整棵树;子进程自己退出则看门狗自动收工。这样即使父进程被硬杀也不会留下孤儿窗口。
 */
export function spawnOrphanWatchdog(parentPid, childPid, { platform = process.platform, env = process.env } = {}) {
  const pp = Number(parentPid)
  const cp = Number(childPid)
  if (!Number.isInteger(pp) || pp <= 0 || !Number.isInteger(cp) || cp <= 0) return null
  const isWin = platform === 'win32'
  const taskkill = taskkillPath(env)
  const code = `
const { spawnSync } = require('node:child_process');
const pp = ${pp}, cp = ${cp}, isWin = ${JSON.stringify(isWin)}, taskkill = ${JSON.stringify(taskkill)};
const alive = (pid) => { try { process.kill(pid, 0); return true } catch { return false } };
const killTree = () => {
  if (isWin) {
    try { spawnSync(taskkill, ['/PID', String(cp), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); } catch {}
  } else {
    try { process.kill(-cp, 'SIGKILL'); } catch { try { process.kill(cp, 'SIGKILL'); } catch {} }
  }
};
const timer = setInterval(() => {
  if (!alive(cp)) { clearInterval(timer); process.exit(0); }
  if (!alive(pp)) { killTree(); clearInterval(timer); process.exit(0); }
}, 500);
`
  const watchdog = spawn(process.execPath, ['-e', code], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  })
  watchdog.unref?.()
  return watchdog
}

/**
 * 启动并等待一个一次性验证子进程;超时到点强制结束整棵进程树并返回 code=124。
 * @param {string} command
 * @param {string[]} args
 * @param {object} [options]
 * @param {number} [options.timeoutMs] 默认 120000(≤0 表示不设超时,仅交互式场景使用)
 * @param {string} [options.cwd]
 * @param {NodeJS.ProcessEnv} [options.env]
 * @param {boolean} [options.shell]
 * @param {import('node:child_process').StdioOptions} [options.stdio] 默认 'inherit'
 * @param {boolean} [options.windowsHide] 默认 true
 * @returns {Promise<{code: number, signal: string|null, timedOut: boolean, error?: string}>}
 */
export function runWithHardTimeout(command, args, options = {}) {
  const {
    timeoutMs = 120_000,
    cwd,
    env,
    shell = false,
    stdio = 'inherit',
    windowsHide = true,
  } = options
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd, env, shell, stdio, windowsHide })
    const watchdogs = [spawnOrphanWatchdog(process.pid, child.pid)]
    // 父会话(agent 工具 shell / 终端)被硬杀时,脚本进程本身会变成孤儿继续挂着;同样补刀清子树,
    // 让子进程退出事件把脚本自然带回 finish(),不留下长达数小时的孤儿编译/隐藏窗口。
    if (process.ppid > 0 && process.ppid !== process.pid) {
      watchdogs.push(spawnOrphanWatchdog(process.ppid, child.pid))
    }
    let settled = false
    let timer = null
    const finish = (result) => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      for (const w of watchdogs) {
        try {
          w?.kill()
        } catch {}
      }
      resolve(result)
    }
    const parsedTimeout = Number(timeoutMs)
    const effectiveTimeout = Number.isFinite(parsedTimeout) ? parsedTimeout : 120_000
    if (effectiveTimeout > 0) {
      timer = setTimeout(() => {
        // 根因(2026-12-31):父会话被硬杀后 stdout 管道可能无读端,console.log 同步写入会
        // 永久阻塞。超时清理路径**禁止写日志**,必须先杀掉整棵进程树并结算,否则会卡死自己。
        killProcessTree(child.pid)
        finish({ code: 124, signal: null, timedOut: true })
      }, effectiveTimeout)
    }
    child.once('error', (err) => {
      const msg = err?.message ?? String(err)
      finish({ code: 1, signal: null, timedOut: false, error: msg })
    })
    child.once('exit', (code, signal) => {
      finish({ code: code ?? (signal ? 1 : 0), signal: signal ?? null, timedOut: false })
    })
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
