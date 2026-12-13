// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Rust 文档解析 worker 的 Node 旁路（P1-A）。
 *
 * 开关：
 * - `IHUI_DOCPARSER_BIN` 二进制绝对路径；未配置则完全不走旁路。
 * - `IHUI_DOCPARSER_MODE` = `off`（默认）| `shadow` | `on`。
 *   - off：保持现有 exceljs / mammoth 路径；
 *   - shadow：Rust 与基线各跑一遍，只记差异日志，返回基线结果；
 *   - on：Rust 结果为准，失败自动回落基线。
 *
 * 契约见 `rust/crates/ihui-docparse`：stdout 单行 JSON，错误走 stderr + 退出码 2。
 */

import { execFile } from 'node:child_process'
import { promises as fs } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { fileExtOf } from '@ihui/shared/utils'

import { logger } from '../utils/logger.js'

const execFileAsync = promisify(execFile)
const MAX_BUFFER = 64 * 1024 * 1024
const TIMEOUT_MS = 30_000

export type DocparseMode = 'off' | 'shadow' | 'on'

/** 读取旁路模式，非法值一律按 off（绝不默认改变生产解析路径）。 */
export function getDocparseMode(): DocparseMode {
  const raw = (process.env.IHUI_DOCPARSER_MODE ?? 'off').trim().toLowerCase()
  return raw === 'on' || raw === 'shadow' ? raw : 'off'
}

/** 解析 worker 路径；空值视为未配置。 */
export function getDocparseBinary(): string | null {
  const bin = (process.env.IHUI_DOCPARSER_BIN ?? '').trim()
  return bin || null
}

interface XlsxPayload {
  kind: 'xlsx'
  sheets?: Array<{ name?: string; rows?: unknown[][] }>
  truncated?: boolean
}

interface DocxPayload {
  kind: 'docx'
  text?: string
  truncated?: boolean
}

interface PdfPayload {
  kind: 'pdf'
  pages?: string[]
  text?: string
  truncated?: boolean
}

type DocparseKind = 'xlsx' | 'docx' | 'pdf'

function cellText(cell: unknown): string {
  if (cell === null || cell === undefined) return ''
  return String(cell)
}

/** 把 xlsx 结构化结果还原成与 RAG 切片兼容的制表符文本。 */
function xlsxToText(payload: XlsxPayload): string {
  const sheets = payload.sheets ?? []
  return sheets
    .map((sheet) => (sheet.rows ?? []).map((row) => row.map(cellText).join('\t')).join('\n'))
    .filter((body) => body.length > 0)
    .join('\n\n')
}

/** 影子比对只记长度与公共前缀，不记录任何正文片段，避免日志泄密。 */
function shadowDiff(baseline: string, rust: string): Record<string, unknown> {
  const min = Math.min(baseline.length, rust.length)
  let prefix = 0
  while (prefix < min && baseline[prefix] === rust[prefix]) prefix += 1
  return {
    baselineChars: baseline.length,
    rustChars: rust.length,
    commonPrefix: prefix,
  }
}

async function runRustDocparse(
  kind: DocparseKind,
  buffer: Buffer,
  filename: string,
): Promise<string> {
  const bin = getDocparseBinary()
  if (!bin) throw new Error('IHUI_DOCPARSER_BIN 未配置')

  const ext = fileExtOf(filename)
  const safeExt = /^[a-z0-9]{1,8}$/.test(ext) ? ext : kind
  const dir = await fs.mkdtemp(join(tmpdir(), 'ihui-docparse-'))
  const file = join(dir, `input.${safeExt}`)

  try {
    await fs.writeFile(file, buffer)
    const { stdout } = await execFileAsync(bin, [file], {
      timeout: TIMEOUT_MS,
      maxBuffer: MAX_BUFFER,
      windowsHide: true,
    })
    const payload = JSON.parse(stdout) as XlsxPayload | DocxPayload | PdfPayload
    if (payload.kind === 'xlsx') return xlsxToText(payload)
    if (payload.kind === 'docx' || payload.kind === 'pdf') return payload.text ?? ''
    throw new Error(`未知解析产物 kind=${(payload as { kind?: string }).kind ?? '?'}`)
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined)
  }
}

/**
 * 尝试 Rust 旁路。
 *
 * @returns 需要由调用方直接采用的结果；`null` 表示继续走原实现。
 */
export async function parseWithRustDocparse(opts: {
  kind: DocparseKind
  buffer: Buffer
  filename: string
  baseline: () => Promise<string>
}): Promise<string | null> {
  const mode = getDocparseMode()
  if (mode === 'off' || !getDocparseBinary()) return null

  let rustText: string
  try {
    rustText = await runRustDocparse(opts.kind, opts.buffer, opts.filename)
  } catch (error) {
    logger.warn('[document-parser] Rust 文档解析失败，回落基线实现', {
      kind: opts.kind,
      error: (error as Error).message,
    })
    return null
  }

  if (mode === 'shadow') {
    try {
      const baseline = await opts.baseline()
      if (baseline !== rustText) {
        logger.warn('[document-parser] Rust 文档解析影子差异', {
          kind: opts.kind,
          ...shadowDiff(baseline, rustText),
        })
      }
      return baseline
    } catch (error) {
      logger.warn('[document-parser] 基线解析失败，影子对比跳过', {
        kind: opts.kind,
        error: (error as Error).message,
      })
      return null
    }
  }

  return rustText
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
