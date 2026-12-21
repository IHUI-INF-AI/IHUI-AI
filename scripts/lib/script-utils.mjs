// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 门禁/运维脚本通用小函数(唯一出口)。
 * 只放跨脚本逐字重复、无语义分歧的基础原语;业务判据留在各自脚本。
 */

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

/** 同步退避:非正数直接返回;执行环境不支持 Atomics.wait 时静默跳过,不阻断主流程。 */
export function sleepSync(ms) {
  const wait = Number(ms)
  if (!(wait > 0)) return
  try {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, wait)
  } catch {
    /* 退避失败不阻断重试语义 */
  }
}

/** 字符下标 → 1 起始行号(越界下标按文本长度截断)。 */
export function lineNumberAt(text, index) {
  const src = String(text ?? '')
  const upto = Math.max(0, Math.min(Number(index) || 0, src.length))
  let line = 1
  for (let i = 0; i < upto; i += 1) if (src.charCodeAt(i) === 10) line += 1
  return line
}

/** 每行起始字符下标表(首项恒为 0),供按行切分/定位复用。 */
export function lineStartsOf(text) {
  const starts = [0]
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1)
  return starts
}

/** 兼容既有脚本命名:lineAt 与 lineNumberAt 同尺(字符下标 → 1 起始行号)。 */
export const lineAt = lineNumberAt

/** 进程是否存活:非法 pid 判死;本进程判活;EPERM 说明存在但无权发信号,判活。 */
export function isPidAlive(pid) {
  const n = Number(pid)
  if (!Number.isInteger(n) || n <= 0) return false
  if (n === process.pid) return true
  try {
    process.kill(n, 0)
    return true
  } catch (e) {
    return e?.code === 'EPERM'
  }
}

/** 计算 sha256 十六进制摘要(字符串按 UTF-8,Buffer 原样)。 */
export function sha256Hex(data) {
  return createHash('sha256').update(data).digest('hex')
}

/** 断言为真,否则抛出带说明的错误。 */
export function assertOk(cond, msg) {
  if (!cond) throw new Error(msg || '断言不成立')
}

/** 在指定仓库根下捕获 git 输出（显式接管 stdio、隐藏窗口，不 trim）。 */
export function gitText(args, cwd) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })
}

/** kebab → Pascal:bottom-action-bar ⇒ BottomActionBar(小程序壳命名口径)。 */
export function pascalOf(kebab) {
  return kebab
    .split('-')
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join('')
}

/** 异步延时(毫秒):发现/巡检脚本轮询退避共用。 */
export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** 计算 sha1 十六进制摘要(字符串按 UTF-8,Buffer 原样)。 */
export function sha1Hex(data) {
  return createHash('sha1').update(data).digest('hex')
}

/** 读取文件并计算 sha256 十六进制摘要。 */
export function sha256FileHex(filePath) {
  return sha256Hex(readFileSync(filePath))
}

/** 加载仓库内 apps/web 的 @playwright/test;调用时才动态 import,不拖慢普通脚本。 */
export function loadWorkspacePlaywright(root) {
  const p = join(root, 'apps/web/node_modules/@playwright/test/index.mjs')
  return import(pathToFileURL(p).href)
}
