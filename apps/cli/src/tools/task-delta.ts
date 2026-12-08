// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 后台任务的**增量**读取（第五十七轮）。
 *
 * 立因（真实对标）：Claude Code 的 `Monitor` 与 Cursor 的 shell 监控都是"命令跑着，
 * 每出一行就往模型那边送一行"。我们这边是"快照式"读取——每次 `getTaskOutput` 拿一份
 * 当前窗口的投影。长任务里这会踩两个坑：
 *   · 上一次读过的内容下次还读一遍，同样的日志进两次上下文；
 *   · 两次读之间刷过的错误行会被后面的刷屏顶出窗口，模型永远看不到。
 *
 * 这一层只做**游标 + 切行**：给定任务当前窗口与"读到哪了"，产出"这一次新增的完整行"。
 *
 * 四条纪律：
 *   ① **游标按字符走，不按行号**。行号在窗口滑动时会平移，字符累计量是单调的。
 *   ② **半行不出**。窗口末尾没有换行的那一段留到下次——把半行喂给模型比不喂更糟。
 *   ③ **窗口覆盖要如实报**。尾窗只有 1MiB，游标落在窗口之前时，中间的字符**真的读不到了**，
 *      返回 `gapStdoutChars` 而不是假装连续。
 *   ④ **限额在批上**。一批最多 N 行 / M 字符，超出的留到下次，游标只推进到已出的部分。
 */

import { clampLine } from './stream-monitor.js'

export interface DeltaSource {
  id: string
  status: string
  totalStdoutChars: number
  stdoutBuf: string
  totalStderrChars: number
  stderrBuf: string
  exitedAt?: string
  exitCode?: number | null
}

export interface DeltaCursor {
  stdout: number
  stderr: number
}

export interface DeltaOptions {
  maxLinesPerBatch?: number
  maxCharsPerBatch?: number
  maxLineChars?: number
}

export interface TaskDelta {
  id: string
  status: string
  stdoutLines: string[]
  stderrLines: string[]
  nextCursor: DeltaCursor
  /** 游标落在尾窗之前、真正读不到的新增字符数 */
  gapStdoutChars: number
  gapStderrChars: number
  /** 本批因限额留下、下次继续的行数 */
  deferredLines: number
  truncatedLines: number
  exitedAt?: string
  exitCode?: number | null
}

const DEFAULT_OPTIONS = { maxLinesPerBatch: 50, maxCharsPerBatch: 8000, maxLineChars: 2000 }

interface SliceResult {
  lines: string[]
  nextOffset: number
  deferred: number
  truncated: number
  gap: number
}

/**
 * 从某个窗口里切出"从 cursor 起的新增完整行"。
 * cursor 是**绝对字符量**（与 totalChars 同一坐标系）。
 */
function sliceDelta(windowBuf: string, totalChars: number, cursor: number, options: Required<DeltaOptions>): SliceResult {
  const windowStart = totalChars - windowBuf.length
  const from = Math.max(cursor, windowStart)
  const gap = Math.max(0, windowStart - cursor)
  const raw = windowBuf.slice(from - windowStart)
  const lastNl = raw.lastIndexOf('\n')
  if (lastNl < 0) {
    // 没有任何完整行：游标不动（半行留到下次）
    return { lines: [], nextOffset: from, deferred: 0, truncated: 0, gap }
  }
  const complete = raw.slice(0, lastNl)
  const all = complete.split('\n')
  const lines: string[] = []
  let chars = 0
  let truncated = 0
  let consumed = 0
  for (const line of all) {
    const { text, truncated: cut } = clampLine(line, options.maxLineChars)
    const cost = text.length + 1
    if (lines.length > 0 && (lines.length >= options.maxLinesPerBatch || chars + cost > options.maxCharsPerBatch)) break
    lines.push(text)
    chars += cost
    if (cut) truncated += 1
    consumed += line.length + 1
  }
  const deferred = all.length - lines.length
  return { lines, nextOffset: from + consumed, deferred, truncated, gap }
}

/**
 * 读一次增量。纯函数：同样的 (source, cursor) 永远得到同样的结果，可重放、可单测。
 */
export function readTaskDelta(source: DeltaSource, cursor: DeltaCursor, options: DeltaOptions = {}): TaskDelta {
  const cfg = { ...DEFAULT_OPTIONS, ...options }
  const out = sliceDelta(source.stdoutBuf, source.totalStdoutChars, cursor.stdout, cfg)
  const err = sliceDelta(source.stderrBuf, source.totalStderrChars, cursor.stderr, cfg)
  return {
    id: source.id,
    status: source.status,
    stdoutLines: out.lines,
    stderrLines: err.lines,
    nextCursor: { stdout: out.nextOffset, stderr: err.nextOffset },
    gapStdoutChars: out.gap,
    gapStderrChars: err.gap,
    deferredLines: out.deferred + err.deferred,
    truncatedLines: out.truncated + err.truncated,
    exitedAt: source.exitedAt,
    exitCode: source.exitCode,
  }
}

/** 初始游标（从头读就是 0；接续读就传上次的 nextCursor） */
export function zeroCursor(): DeltaCursor {
  return { stdout: 0, stderr: 0 }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
