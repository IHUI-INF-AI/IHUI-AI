// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { execFileSync, execSync, spawnSync } from 'node:child_process'

/** 同步执行命令并 trim stdout；第二参可为 allowFail 布尔值或 execSync 选项对象（含 allowFail）。 */
export function runTrimmedCommand(cmd, allowFailOrOpts = false) {
  const isObj = typeof allowFailOrOpts === 'object' && allowFailOrOpts !== null
  const opts = isObj ? { ...allowFailOrOpts } : {}
  const allowFail = isObj ? Boolean(opts.allowFail) : Boolean(allowFailOrOpts)
  delete opts.allowFail
  try {
    // 不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
    return execSync(cmd, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      ...opts,
    }).trim()
  } catch (e) {
    if (allowFail) return null
    throw e
  }
}

/** 同步执行文件并捕获 stdout；安全告警类脚本共用（显式三通道、64MB 缓冲）。 */
export function runCapturedCommand(file, args, { cwd, timeoutMs } = {}) {
  const r = execFileSync(file, args, {
    cwd,
    encoding: 'utf8',
    timeout: timeoutMs,
    windowsHide: true,
    maxBuffer: 64 << 20,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  return String(r || '')
}

/** 同步运行 node 参数数组并合并 stdout/stderr 为逐行读数；一次性 QA 脚本共用。 */
export function runNodeArgs(args, { cwd, timeoutMs = 120000 } = {}) {
  const r = spawnSync('node', args, {
    windowsHide: true,
    encoding: 'utf8',
    cwd,
    timeout: timeoutMs,
  })
  return {
    status: r.status,
    out: ((r.stdout || '') + (r.stderr || '')).split('\n').filter((l) => l.trim()),
  }
}

/** 构造绑定仓库根目录的捕获执行器(形参 file,args,timeoutMs)。 */
export function makeRootCapturedRunner(root) {
  return (file, args, timeoutMs) => runCapturedCommand(file, args, { cwd: root, timeoutMs })
}

/** 构造绑定仓库根目录的 Node 参数运行器(一次性 QA 脚本共用)。 */
export function makeRootNodeArgsRunner(root) {
  return (args) => runNodeArgs(args, { cwd: root })
}
