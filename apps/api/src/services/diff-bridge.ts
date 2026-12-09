// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 行级差异 Rust 旁路（P4-A）。
 *
 * - `IHUI_DIFF_BIN`：`ihui-diff` 二进制绝对路径；未配置则完全走原 LCS。
 * - `IHUI_DIFF_MODE`：`off`（默认）| `shadow` | `on`。
 *   - off：原实现；
 *   - shadow：Rust 与 Node 各算一遍，只记差异，返回 Node 基线；
 *   - on：Rust 结果为准，失败自动回落 Node。
 *
 * 契约：`ihui-diff <from> <to> [--max-cells N]`，stdout 单行 JSON
 * `{"additions":N,"deletions":N,"changesList":[...]}`，错误走 stderr + 退出码 2。
 */

import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

import { logger } from '../utils/logger.js'

const execFileAsync = promisify(execFile)
const MAX_BUFFER = 1024 * 1024
const TIMEOUT_MS = 120_000
/** 与 diff-service 的 LCS 预算同值；由本模块单点导出，两边不得各写一份。 */
export const MAX_DIFF_LCS_CELLS = 4_000_000

export type DiffMode = 'off' | 'shadow' | 'on'

export interface RustDiffLine {
  lineNumber: number
  content: string
  diffType: 'add' | 'delete'
}

export interface RustDiffSummary {
  additions: number
  deletions: number
  similarity: number
  changesList: RustDiffLine[]
}

/** 非法值一律按 off，绝不默认改变生产差异路径。 */
export function getDiffMode(): DiffMode {
  const raw = (process.env.IHUI_DIFF_MODE ?? 'off').trim().toLowerCase()
  return raw === 'on' || raw === 'shadow' ? raw : 'off'
}

export function getDiffBinary(): string | null {
  const bin = (process.env.IHUI_DIFF_BIN ?? '').trim()
  return bin || null
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

/** 严格校验跨进程回包；任何一项不合契约都拒绝采用，避免半份结果污染页面。 */
export function parseDiffSummary(raw: string): RustDiffSummary {
  const parsed = JSON.parse(raw) as Partial<RustDiffSummary> | null
  if (!parsed || typeof parsed !== 'object') throw new Error('Rust 差异回包不是对象')
  if (!isNonNegativeInteger(parsed.additions) || !isNonNegativeInteger(parsed.deletions)) {
    throw new Error('Rust 差异回包计数不合法')
  }
  if (typeof parsed.similarity !== 'number' || !Number.isFinite(parsed.similarity) || parsed.similarity < 0 || parsed.similarity > 1) {
    throw new Error('Rust 差异回包相似度不合法')
  }
  if (!Array.isArray(parsed.changesList) || parsed.changesList.length > 100) {
    throw new Error('Rust 差异回包 changesList 不合法')
  }
  for (const item of parsed.changesList) {
    if (!item || typeof item !== 'object') throw new Error('Rust 差异行不是对象')
    if (!isNonNegativeInteger(item.lineNumber)) throw new Error('Rust 差异行号不合法')
    if (typeof item.content !== 'string') throw new Error('Rust 差异行正文不合法')
    if (item.diffType !== 'add' && item.diffType !== 'delete') {
      throw new Error('Rust 差异行类型不合法')
    }
  }
  return {
    additions: parsed.additions,
    deletions: parsed.deletions,
    similarity: parsed.similarity,
    changesList: parsed.changesList,
  }
}

async function runRustDiff(fromPath: string, toPath: string): Promise<RustDiffSummary> {
  const bin = getDiffBinary()
  if (!bin) throw new Error('IHUI_DIFF_BIN 未配置')
  const { stdout } = await execFileAsync(
    bin,
    [fromPath, toPath, '--max-cells', String(MAX_DIFF_LCS_CELLS)],
    {
      timeout: TIMEOUT_MS,
      maxBuffer: MAX_BUFFER,
      windowsHide: true,
    },
  )
  return parseDiffSummary(stdout)
}

/**
 * 尝试 Rust 差异结果。
 *
 * @returns 可直接采用的摘要；`null` 表示继续走原实现。
 */
export async function diffFilesWithRust(
  fromPath: string,
  toPath: string,
): Promise<RustDiffSummary | null> {
  const mode = getDiffMode()
  if (mode === 'off' || !getDiffBinary()) return null
  try {
    return await runRustDiff(fromPath, toPath)
  } catch (error) {
    logger.warn('[diff-service] Rust 差异失败，回落 Node LCS', {
      error: (error as Error).message,
    })
    return null
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
