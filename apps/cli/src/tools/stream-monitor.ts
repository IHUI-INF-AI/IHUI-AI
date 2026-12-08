// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 后台输出的逐行回喂（第五十七轮）。
 *
 * 立因（真实对标）：Claude Code 有 `Monitor` 工具——把后台命令的**每一行输出**
 * 回喂给模型，模型能对日志变化中途反应；Cursor 的 shell 工具也是"执行并监控输出"。
 * 我们这边只有"整块拉取"（`TaskOutput` 一次性取走已有输出），长任务里等于
 * 每隔一段时间读一份快照，中间发生的错误行会被后面的刷屏盖掉。
 *
 * 这一层只做**切分与限额**，不做调度：给定一段新增字节流，产出"本次可以回喂的行批"。
 *
 * 四条纪律，都是为了"回喂不制造新的上下文灾难"：
 *
 *   ① **半行不急着发**。`push('ERROR: conn')` 只缓冲不发，等下一次块补齐再出——
 *      否则模型会看到一堆被切断的行，读起来比整块还差。
 *   ② **`\r` 是覆盖不是换行**。进度条 `10%\r20%\r100%\n` 只留最后一段，否则
 *      一次 `npm run build` 能产出上千行"同一行的历史"。
 *   ③ **限额在批上，不在单行上**。批超限先出前 N 行、剩下的留到下次，
 *      这样模型永远收到完整行、且单次回喂有上界。
 *   ④ **超长行保留头尾**。一行 10 万字符的压缩包似的 JSON 只留前 1200 与后 800，
 *      中间标出截断长度——模型仍能判断"这是什么"，但不会吃掉窗口。
 */

export interface LineStreamOptions {
  /** 单批最多多少行，默认 20 */
  maxLinesPerBatch?: number
  /** 单批最多多少字符，默认 4000 */
  maxCharsPerBatch?: number
  /** 单行超过多少字符就截断，默认 2000 */
  maxLineChars?: number
}

export interface StreamBatch {
  /** 可以整行回喂的内容 */
  lines: string[]
  /** 本批因限额而留到下次的行数（不是丢弃） */
  deferredLines: number
  /** 本批被截断的行数 */
  truncatedLines: number
  /** 原始字节数（用于统计压缩比） */
  sourceChars: number
}

export interface LineStreamStats {
  totalLines: number
  emittedLines: number
  truncatedLines: number
  pendingChars: number
}

export interface LineStream {
  push(chunk: string): StreamBatch | null
  flush(): StreamBatch | null
  stats(): LineStreamStats
}

const DEFAULTS = {
  maxLinesPerBatch: 20,
  maxCharsPerBatch: 4000,
  maxLineChars: 2000,
}

/** 超长行保留头尾：头 1200、尾 800，中间标出被截掉多少字符 */
export function clampLine(line: string, maxLineChars: number): { text: string; truncated: boolean } {
  if (line.length <= maxLineChars) return { text: line, truncated: false }
  const head = Math.floor(maxLineChars * 0.6)
  const tail = maxLineChars - head
  const cut = line.length - head - tail
  return {
    text: `${line.slice(0, head)}…[截断 ${cut} 字符]…${line.slice(-tail)}`,
    truncated: true,
  }
}

/** `\r` 覆盖语义：只保留最后一个 `\r` 之后的片段（进度条场景） */
export function applyCarriageReturn(line: string): string {
  const idx = line.lastIndexOf('\r')
  return idx >= 0 ? line.slice(idx + 1) : line
}

/**
 * 造一个行流。纯对象，不碰 IO、不持有外部句柄——调用方负责把后台进程的 chunk 喂进来。
 */
export function createLineStream(options: LineStreamOptions = {}): LineStream {
  const cfg = { ...DEFAULTS, ...options }
  let pending = ''
  const queue: string[] = []
  let totalLines = 0
  let emittedLines = 0
  let truncatedLines = 0
  let pendingChars = 0

  function enqueue(raw: string) {
    // CRLF 与单 CR 都在这里归一
    const withoutCr = applyCarriageReturn(raw.endsWith('\r') ? raw.slice(0, -1) : raw)
    const { text, truncated } = clampLine(withoutCr, cfg.maxLineChars)
    if (truncated) truncatedLines += 1
    queue.push(text)
    totalLines += 1
    pendingChars += text.length + 1
  }

  function take(): StreamBatch | null {
    if (queue.length === 0) return null
    const lines: string[] = []
    let chars = 0
    let sourceChars = 0
    while (queue.length > 0 && lines.length < cfg.maxLinesPerBatch) {
      const next = queue[0] as string
      const cost = next.length + 1
      if (lines.length > 0 && chars + cost > cfg.maxCharsPerBatch) break
      queue.shift()
      lines.push(next)
      chars += cost
      sourceChars += cost
    }
    emittedLines += lines.length
    pendingChars -= sourceChars
    if (lines.length === 0) return null
    return { lines, deferredLines: queue.length, truncatedLines, sourceChars }
  }

  return {
    push(chunk: string): StreamBatch | null {
      if (typeof chunk !== 'string' || chunk.length === 0) return null
      pending += chunk
      // 只处理完整的换行；最后一段留在 pending
      let start = 0
      for (let i = 0; i < pending.length; i += 1) {
        if (pending[i] === '\n') {
          enqueue(pending.slice(start, i))
          start = i + 1
        }
      }
      pending = pending.slice(start)
      pendingChars = pending.length + queue.reduce((acc, l) => acc + l.length + 1, 0)
      return take()
    },
    flush(): StreamBatch | null {
      if (pending.length > 0) {
        enqueue(pending)
        pending = ''
      }
      return take()
    },
    stats(): LineStreamStats {
      return { totalLines, emittedLines, truncatedLines, pendingChars }
    },
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
