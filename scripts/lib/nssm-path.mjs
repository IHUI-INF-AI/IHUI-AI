// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// scripts/lib/nssm-path.mjs — nssm.exe 可执行路径的**唯一真相源**（2026-12-27 定）。
// 全仓所有需要调用 nssm 的 Node 脚本一律从本模块取路径，不得再硬编码 System32 或旧目录副本。
// 解析顺序：环境变量覆盖（IHUI_NSSM_PATH > IHUI_NSSM > IHUI_NSSM_EXE）→ <DevEnv>/tools/nssm/nssm-2.24/win64/nssm.exe。
// 盘符不写死：DevEnv 根由 scripts/lib/legacy-paths.mjs 的 DEVENV_ROOT 现读推导。
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { DEVENV_ROOT } from './legacy-paths.mjs'

export const NSSM_REL_PATH = path.join('tools', 'nssm', 'nssm-2.24', 'win64', 'nssm.exe')

export function resolveNssmExe(env = process.env) {
  const override = String(env.IHUI_NSSM_PATH || env.IHUI_NSSM || env.IHUI_NSSM_EXE || '').trim()
  if (override) return override
  return path.join(DEVENV_ROOT, NSSM_REL_PATH)
}

export const NSSM_EXE = resolveNssmExe()

/**
 * 解码 nssm.exe 的输出字节(全仓唯一实现;2027-01-02 从 check-service-binary-paths.mjs 迁入此处,
 * 那边 re-export 保兼容 —— 原先"禁抄第二份"的约定不变,只是真相源下沉到本模块)。
 *
 * 实测(2027-01-02,nssm 2.24 win64,Windows 管道):`nssm get <svc> AppEnvironmentExtra`
 * 输出的是 **UTF-16LE**(无 BOM,首字节形如 `49 00 48 00` = "I\0H\0")。按 utf8 直读会得到
 * 「I\0H\0U\0I\0_…」这种夹 NUL 的键名 —— 键名与基线/CRITICAL_ENV 全对不上,于是
 * 「关键防线开关缺失」成了永不消失的假 breach(service-drift.jsonl 自 2026-12-16 起 2600+ 轮全红)。
 *
 * @returns {{encoding:'empty'|'utf16le'|'utf8', text:string}}
 */
export function decodeNssm(buf) {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.alloc(0)
  if (b.length === 0) return { encoding: 'empty', text: '' }
  let nul = 0
  for (const byte of b) if (byte === 0) nul++
  const ratio = nul / b.length
  if (b[0] === 0xff && b[1] === 0xfe) return { encoding: 'utf16le', text: b.toString('utf16le').replace(/^\uFEFF/, '') }
  if (ratio >= 0.25 && b.length % 2 === 0) return { encoding: 'utf16le', text: b.toString('utf16le') }
  return { encoding: 'utf8', text: b.toString('utf8') }
}

/** 只要解码后的文本。 */
export function decodeNssmOutput(buf) {
  return decodeNssm(buf).text
}

/** 同步小睡(重试退避用,不引第三方依赖)。 */
function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

/**
 * 调一次 nssm 并返回解码后的 stdout 文本。
 *
 * 失败重试:nssm 2.24 win64 读 IHUI-WEB-ROUTER 的 AppEnvironmentExtra 实测约 1/4 概率
 * 以 0xC0000005(访问冲突)退出(8 次采到 2 次);单次失败被当成「采不到」会把整面 env
 * 判成缺失,又是一次假 breach。最多 attempts 次,仍失败才抛出最后一次错误。
 */
export function runNssm(args, { nssmPath = NSSM_EXE, timeoutMs = 15_000, attempts = 4 } = {}) {
  let lastErr
  for (let i = 0; i < attempts; i++) {
    try {
      const buf = execFileSync(nssmPath, args, {
        encoding: 'buffer',
        timeout: timeoutMs,
        windowsHide: true,
        maxBuffer: 4 << 20,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      return decodeNssmOutput(buf)
    } catch (e) {
      lastErr = e
      if (i < attempts - 1) sleepSync(120)
    }
  }
  throw lastErr
}
