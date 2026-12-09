// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 大文件摘要的 Rust 旁路（P1-C）。
 *
 * - `IHUI_HASH_BIN`：`ihui-hash` 二进制绝对路径；未配置则完全走 Node crypto。
 * - `IHUI_HASH_MODE`：`off`（默认）| `shadow` | `on`。
 *   - off：原实现；
 *   - shadow：Rust 与 Node 各算一遍，只记差异，返回 Node 结果；
 *   - on：Rust 结果为准，失败自动回落 Node。
 *
 * 契约：`ihui-hash <file> [--chunk-kb N]`，stdout 单行 JSON
 * `{"sha256":"…64hex","md5":"…32hex","bytes":N}`，错误走 stderr + 退出码 2。
 */

import { execFile } from 'node:child_process'
import { createHash, type Hash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { promisify } from 'node:util'

import { logger } from '../utils/logger.js'

const execFileAsync = promisify(execFile)
const MAX_BUFFER = 1024 * 1024
const TIMEOUT_MS = 120_000

export type HashMode = 'off' | 'shadow' | 'on'

export interface FileDigests {
  sha256: string
  md5: string
}

/** 非法值一律按 off，绝不默认改变生产校验路径。 */
export function getHashMode(): HashMode {
  const raw = (process.env.IHUI_HASH_MODE ?? 'off').trim().toLowerCase()
  return raw === 'on' || raw === 'shadow' ? raw : 'off'
}

export function getHashBinary(): string | null {
  const bin = (process.env.IHUI_HASH_BIN ?? '').trim()
  return bin || null
}

const SHA256_RE = /^[0-9a-f]{64}$/
const MD5_RE = /^[0-9a-f]{32}$/

function assertDigests(value: FileDigests, source: string): FileDigests {
  if (!SHA256_RE.test(value.sha256) || !MD5_RE.test(value.md5)) {
    throw new Error(`${source} 摘要格式不合法`)
  }
  return value
}

async function runRustHash(filePath: string): Promise<FileDigests> {
  const bin = getHashBinary()
  if (!bin) throw new Error('IHUI_HASH_BIN 未配置')
  const { stdout } = await execFileAsync(bin, [filePath], {
    timeout: TIMEOUT_MS,
    maxBuffer: MAX_BUFFER,
    windowsHide: true,
  })
  const parsed = JSON.parse(stdout) as { sha256?: string; md5?: string }
  return assertDigests({ sha256: parsed.sha256 ?? '', md5: parsed.md5 ?? '' }, 'Rust')
}

/** 与 upload-integrity 原实现同语义的 Node 基线，用于影子对拍。 */
function nodeHashFile(filePath: string): Promise<FileDigests> {
  return new Promise((resolve, reject) => {
    const sha: Hash = createHash('sha256')
    const md5: Hash = createHash('md5')
    const stream = createReadStream(filePath)
    stream.on('error', reject)
    stream.on('data', (chunk) => {
      sha.update(chunk)
      md5.update(chunk)
    })
    stream.on('end', () => resolve({ sha256: sha.digest('hex'), md5: md5.digest('hex') }))
  })
}

/**
 * 尝试 Rust 摘要。
 *
 * @returns 可直接采用的结果；`null` 表示继续走原实现。
 */
export async function hashFileWithRust(filePath: string): Promise<FileDigests | null> {
  const mode = getHashMode()
  if (mode === 'off' || !getHashBinary()) return null

  let rust: FileDigests
  try {
    rust = await runRustHash(filePath)
  } catch (error) {
    logger.warn('[upload-integrity] Rust 摘要失败，回落 Node crypto', {
      error: (error as Error).message,
    })
    return null
  }

  if (mode === 'shadow') {
    const baseline = await nodeHashFile(filePath)
    if (baseline.sha256 !== rust.sha256 || baseline.md5 !== rust.md5) {
      logger.warn('[upload-integrity] Rust 摘要影子差异', {
        sha256Match: baseline.sha256 === rust.sha256,
        md5Match: baseline.md5 === rust.md5,
      })
    }
    return baseline
  }

  return rust
}
<<<<<<< b1badda8ae36e077ce2ec0af01fda0a193a6989d
=======

/**
 * 单文件 SHA-256(64 位十六进制)。
 *
 * 2026-12-09:diff-service 的二进制比较需要该出口,而本桥此前只导出
 * hashFileWithRust(FileDigests|null),导致 `import { sha256File }` 直接
 * SyntaxError、api 整进程起不来。这里补最小实现:大文件流式读取不整份入内存;
 * Rust 旁路命中时复用其 sha256,未命中回落 Node crypto(与 nodeHashFile 同源)。
 */
export async function sha256File(filePath: string): Promise<string> {
  const rust = await hashFileWithRust(filePath)
  if (rust !== null) return rust.sha256
  return new Promise((resolve, reject) => {
    const sha: Hash = createHash('sha256')
    const stream = createReadStream(filePath)
    stream.on('error', reject)
    stream.on('data', (chunk) => sha.update(chunk))
    stream.on('end', () => resolve(sha.digest('hex')))
  })
}
>>>>>>> 2a9b3ea5b6db45a5b7c5b7145fd2e1ed1e0e25e2
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
