// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 流式 markdown 未闭合 token 补全。
 *
 * 只追加闭合符,不删原文。setext 末尾孤立下划线是唯一的插入:
 * 在那一行前面放一个零宽字符,避免半截 `-` / `=` 被解析成标题。
 *
 * 覆盖:围栏、行内代码、粗体(`**`/`__`)、斜体(`*`/`_`)、删除线、
 * 未闭合链接(只补 `]` 或 `)`,不发明 URL)、未闭合 HTML、`$$` 与行内 `$`。
 * 围栏内与行内代码内的标记不参与计数。
 * 行内标记只在「未闭合 opener 落在最后一行」时补,避免把历史游离标记卷进后文。
 *
 * D1d(2026-11-15 立,流式显示长回答逐帧变慢的根治):本函数在**每次提交帧**都被
 * `MarkdownStream.parseContent` 跑一遍(依赖只有 throttledContent)。旧实现虽然各子判据
 * 都只看"围栏奇偶 + 最后一行",却各自把整篇正文重新 `text.split('\n')` 一遍:
 * 一次 heal = 全文拆分 7 次 + 1 次全文 replace + 1 次 map/join + ……每提交帧付 O(全文长)。
 * 实测 48k 字的一帧:heal 5.06ms,而同一帧真正的分块函数只要 0.28ms,react-markdown 只 parse
 * active 块 —— 支配项是这 7 次重复拆分。打字机全程(每帧 +120 字)因此从 608ms 涨到 1165ms,
 * 且随回答长度二次增长(每帧 O(N) × N/120 帧)。
 * 现改为:`healIncompleteMarkdown` 把正文拆成行数组一次,并把该数组与**同一趟**算出的
 * 行级事实(fenceLine 判定、围栏外最后一条正文行、末行是否在围栏/行内code内)传给各子判据,
 * 判定分支逐字保持不变(等价性由对照 HEAD 原文的 58800 组随机+定向逐字比对钉死)。
 */

export interface IncompleteMarkdownHeal {
  /** 补全后的文本(仅追加闭合符或前插零宽,绝不删改原内容) */
  healed: string
  /** 是否补了围栏(调用方用于流式代码块降透明度标记) */
  fenceHealed: boolean
  /** 是否发生任何补全 */
  healedAny: boolean
}

/**
 * 一次遍历算出的行级事实,供全部子判据共用(D1d:同批产出,禁止再各自扫全文)。
 *
 * 注意:这里**不**预先算"是否处于围栏内"的整张状态表 —— 围栏状态必须由每个消费者
 * 在自己的遍历里按 `backtickFenceCount % 2` 现推。旧实现里 `hasUnclosedFence` 数的是
 * 全文 ` ``` ` 出现次数(含行内),与逐行 `FENCE_LINE_RE` 计数**不等价**;若把预计算的状态表
 * 喂给它,`"x\n``` inline\ny"` 会从"判未闭合"翻成"判已闭合",整段渲染随之改变。
 * 行级事实只缓存两件便宜且无歧义的事:这一行是不是围栏行、围栏外的最后一条正文行。
 */
interface HealScan {
  /** 原始行(未 mask);与 content 的换行结构逐字一致 */
  lines: string[]
  /** 逐行是否命中围栏行判据(FENCE_LINE_RE 或 /^\s*```/) */
  fenceLine: boolean[]
  /** 扫描终态的围栏是否仍开着(等价于原 endsInsideFenceOrCode 的 inFence) */
  finalInFence: boolean
  /** 围栏外最后一条正文行(与 lastOutsideFenceLineOf 同一趟产出) */
  lastOutside: string
  /** 是否已出现过与围栏无关的表格分隔行(等价 tableSuffix 原全文循环) */
  hasTableSeparator: boolean
  /** 是否含 $ / < (高频正文的廉价快速门,避免整篇 masked 拼接或 HTML 栈扫描) */
  hasDollar: boolean
  hasLt: boolean
}

function buildScan(lines: string[], content: string): HealScan {
  const fenceLine = new Array<boolean>(lines.length)
  let inFence = false
  let lastOutside = ''
  let hasTableSeparator = false
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? ''
    const fence = isFenceLine(line)
    fenceLine[i] = fence
    if (fence) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    lastOutside = line
    if (!hasTableSeparator && TABLE_SEPARATOR_RE.test(line)) hasTableSeparator = true
  }
  return {
    lines,
    fenceLine,
    finalInFence: inFence,
    lastOutside,
    hasTableSeparator,
    hasDollar: content.includes('$'),
    hasLt: content.includes('<'),
  }
}

/** 围栏行判据(两种写法同源,任何一处改动都必须两边同改)。 */
function isFenceLine(line: string): boolean {
  if (!line.includes('```') && !line.includes('~~~')) return false
  return FENCE_LINE_RE.test(line) || /^\s*```/.test(line)
}

/** 围栏外最后一条正文行(与旧 lastOutsideFenceLine 同一扫描:命中围栏行即翻状态,状态内不取)。 */
function lastOutsideFenceLineOf(scan: HealScan): string {
  return scan.lastOutside
}

const ZWSP = '\u200b'
const FENCE_LINE_RE = /^\s{0,3}(?:```|~~~)/
const SETEXT_UNDERLINE_RE = /^ {0,3}(?:=+|-+)[ \t]*$/
const VOID_HTML = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
])


/** 检测未闭合的代码块围栏(奇数个 ``` 表示未闭合,流式中的常见情况)。 */
export function hasUnclosedFence(content: string): boolean {
  let count = 0
  let pos = content.indexOf('```')
  while (pos !== -1) {
    count += 1
    pos = content.indexOf('```', pos + 3)
  }
  return count % 2 === 1
}

/**
 * 对流式中的 markdown 文本做未闭合 token 补全。
 * 规则:围栏先临时闭合;行内标记只补最后一行上仍开着的 opener;
 * 链接不写入占位地址;HTML 只补 `>` 与成对结束标签。
 */
export function healIncompleteMarkdown(content: string): IncompleteMarkdownHeal {
  const shielded = shieldSetextUnderline(content)
  const fenceHealed = hasUnclosedFence(shielded)
  let text = fenceHealed ? `${shielded}\n\`\`\`\n` : shielded

  // D1d:全文只拆这一次;各子判据吃同一份行数组 + 同一趟行级事实
  const scan = buildScan(text.split('\n'), text)

  const suffix =
    inlineDelimiterSuffix(scan) +
    linkSuffix(scan) +
    htmlSuffix(scan, text) +
    mathSuffix(scan) +
    tableSuffix(scan)
  if (suffix) text += suffix
  return {
    healed: text,
    fenceHealed,
    healedAny: fenceHealed || suffix.length > 0 || shielded !== content,
  }
}

/** 末行若是 setext 下划线(上一行有正文),前插零宽,避免流式半截 `-`/`=` 升成标题。 */
function shieldSetextUnderline(content: string): string {
  // 性能(2026-12-17 对标 Chrome):旧实现每帧全文 split('\n') 只为看最后一行是否
  // setext 下划线;绝大多数帧最后一行不是 `-`/`=` ⇒ 用 lastIndexOf 取末行直接短路,
  // 只有命中罕见形态才拆行数围栏,语义逐字不变。
  const nl = content.lastIndexOf('\n')
  if (nl === -1) return content
  const last = content.slice(nl + 1)
  if (!SETEXT_UNDERLINE_RE.test(last)) return content
  const lines = content.split('\n')
  const lastIdx = lines.length - 1
  const tip = lines[lastIdx]
  if (tip === undefined) return content
  let fences = 0
  for (let i = 0; i < lastIdx; i++) {
    if (isFenceLine(lines[i] ?? '')) fences += 1
  }
  if (fences % 2 === 1) return content
  const prev = lines[lastIdx - 1] ?? ''
  if (prev.trim() === '' || isFenceLine(prev)) return content
  const next = lines.slice()
  next[lastIdx] = ZWSP + tip
  return next.join('\n')
}

/**
 * 行内成对标记奇偶 + opener 是否落在最后一行。
 *
 * 与旧实现唯一的差别是行数组与围栏行判定吃 scan(同一趟算好的事实);
 * 扫描顺序、奇偶翻转、opener 记账、isOnLastLine 谓词逐字不变。
 */
function inlineDelimiterSuffix(scan: HealScan): string {
  // 性能(2026-12-17 对标 Chrome):旧实现每行 stripInlineCode 重建字符串 + 4 次
  // matchAll 正则迭代;改为每行单趟字符扫描,行内代码内跳过标记计数,无标记行直接跳过。
  // 奇偶/末次出现行语义与原实现逐字等价:最终 parity=1 时 unmatched opener 必是
  // 最后一次出现的那一个 ⇒ opener 在末行 ⇔ 最后一次出现发生在末行。
  const lines = scan.lines
  const lastLineIndex = lines.length - 1
  let inFence = false
  let backtickParity = 0
  let boldParity = 0
  let underboldParity = 0
  let strikeParity = 0
  let lastBacktickLine = -1
  let lastBoldLine = -1
  let lastUnderboldLine = -1
  let lastStrikeLine = -1
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? ''
    if (scan.fenceLine[i]) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    if (
      !line.includes('`') &&
      !line.includes('*') &&
      !line.includes('_') &&
      !line.includes('~')
    ) {
      continue
    }
    const tickAt = line.indexOf('`')
    if (tickAt !== -1) {
      let count = 0
      let pos = tickAt
      while (pos !== -1) {
        count += 1
        pos = line.indexOf('`', pos + 1)
      }
      backtickParity ^= count & 1
      lastBacktickLine = i
    }
    let inCode = false
    for (let j = 0; j < line.length; j += 1) {
      const ch = line[j]
      if (ch === '`') {
        inCode = !inCode
        continue
      }
      if (inCode) continue
      const next = line[j + 1]
      if (ch === '*' && next === '*') {
        boldParity ^= 1
        lastBoldLine = i
        j += 1
      } else if (ch === '_' && next === '_') {
        underboldParity ^= 1
        lastUnderboldLine = i
        j += 1
      } else if (ch === '~' && next === '~') {
        strikeParity ^= 1
        lastStrikeLine = i
        j += 1
      }
    }
  }

  const closers =
    (boldParity === 1 && lastBoldLine === lastLineIndex ? '**' : '') +
    (underboldParity === 1 && lastUnderboldLine === lastLineIndex ? '__' : '') +
    (strikeParity === 1 && lastStrikeLine === lastLineIndex ? '~~' : '') +
    (backtickParity === 1 && lastBacktickLine === lastLineIndex ? '`' : '')

  return closers + emphasisSuffix(scan.lastOutside)
}
function emphasisSuffix(line: string): string {
  const source = stripInlineCode(line)
  let starOpen = false
  let underOpen = false
  for (let i = 0; i < source.length; i++) {
    const ch = source[i]
    if (ch === '*' && source[i + 1] === '*') {
      i += 1
      continue
    }
    if (ch === '_' && source[i + 1] === '_') {
      i += 1
      continue
    }
    if (ch === '*') {
      if (isListMarkerStar(source, i)) continue
      const next = source[i + 1]
      const prev = source[i - 1]
      const left = next !== undefined && !isSpace(next)
      const right = prev !== undefined && !isSpace(prev)
      if (!starOpen && left) starOpen = true
      else if (starOpen && right) starOpen = false
      continue
    }
    if (ch !== '_') continue
    const next = source[i + 1]
    const prev = source[i - 1]
    const prevWord = prev !== undefined && isWord(prev)
    const nextWord = next !== undefined && isWord(next)
    if (prevWord && nextWord) continue
    const left = next !== undefined && !isSpace(next) && !prevWord
    const right = prev !== undefined && !isSpace(prev) && !nextWord
    if (!underOpen && left) underOpen = true
    else if (underOpen && right) underOpen = false
  }
  return (starOpen ? '*' : '') + (underOpen ? '_' : '')
}

function linkSuffix(scan: HealScan): string {
  const line = stripInlineCode(lastOutsideFenceLineOf(scan))
  let state: 'none' | 'text' | 'dest' = 'none'
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '[' && state === 'none') {
      state = 'text'
      continue
    }
    if (ch === ']' && state === 'text') {
      if (line[i + 1] === '(') {
        state = 'dest'
        i += 1
      } else {
        state = 'none'
      }
      continue
    }
    if (ch === ')' && state === 'dest') state = 'none'
  }
  if (state === 'text') return ']'
  if (state === 'dest') return ')'
  return ''
}

function htmlSuffix(scan: HealScan, text: string): string {
  if (!scan.hasLt) return ''
  const stack: string[] = []
  let inFence = false
  for (let i = 0; i < scan.lines.length; i++) {
    if (scan.fenceLine[i]) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    consumeHtmlTags(stripInlineCode(scan.lines[i] ?? ''), stack)
  }
  const unfinished = unfinishedTag(text, scan)
  let suffix = ''
  if (unfinished) {
    suffix += '>'
    if (unfinished.kind === 'open' && !VOID_HTML.has(unfinished.name)) {
      stack.push(unfinished.name)
    }
  }
  for (let i = stack.length - 1; i >= 0; i--) {
    suffix += `</${stack[i] ?? ''}>`
  }
  return suffix
}

function consumeHtmlTags(line: string, stack: string[]): void {
  const re = /<\/?([A-Za-z][\w:-]*)[^<>]*?>/g
  for (const m of line.matchAll(re)) {
    const raw = m[0]
    const name = (m[1] ?? '').toLowerCase()
    if (!name) continue
    if (raw.startsWith('</')) {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i] === name) {
          stack.splice(i, 1)
          break
        }
      }
      continue
    }
    if (raw.endsWith('/>') || VOID_HTML.has(name)) continue
    stack.push(name)
  }
}

function unfinishedTag(
  text: string,
  scan: HealScan,
): { kind: 'open' | 'close'; name: string } | null {
  if (endsInsideFenceOrCode(scan)) return null
  // D1e(2026-11-15 实测):旧写法在整个 text 上跑 /<(\/?[A-Za-z][\w:-]*)[^<>]*$/ —— 锚点在**串尾**,
  // 而 $ 前不允许出现 '>'(字符类排掉了尖括号)⇒ 起始 `<` 必落在"最后一个 '>' 之后"这一窗内,
  // 窗口内取不到就必然无匹配。对流式正文(满文 > 号、长段落)旧写法在每个候选 `<` 上
  // 触发一次回溯,实测把一帧拖到 5ms;收到真窗口后同一输入逐字节同判、单次 ~0.03ms。
  // 取窗用字面量 lastIndexOf(无模式),不用带 $/多字符类的正则去扫 tailStart(那本身就是一次全串重扫)。
  const from = text.lastIndexOf('>') + 1
  const openLt = text.indexOf('<', from)
  if (openLt === -1) return null
  const match = /<(\/?[A-Za-z][\w:-]*)[^<>]*$/.exec(text.slice(openLt))
  if (!match) return null
  const raw = match[1] ?? ''
  if (raw.startsWith('/')) {
    const name = raw.slice(1).toLowerCase()
    return name ? { kind: 'close', name } : null
  }
  return { kind: 'open', name: raw.toLowerCase() }
}

/**
 * 流式 GFM 表格补全（超越轴 T，2026-11-16 立）。
 *
 * 缺口：所有外部对标物（remend / Streamdown / Codex++）均未覆盖 GFM 表格。
 * GFM 表格要等「分隔行」|---|---| 到齐才被解析成表格。流式中表头先到、
 * 分隔行未到时，表头被当段落渲染；分隔行到达瞬间布局从段落跳成表格（列宽重排），
 * 正是 DEV「streaming-safe markdown」文章描述的 layout-flip 在表格上的表现。
 *
 * 修复：当末行是已带前导 | 的表头行、且尚无分隔行时，按表头列数补一条最小分隔行。
 * 表格从首帧即成立，不再跳变；真实分隔行（多带对齐 :---:）到达时，
 * GFM 以真实行为准，补全行自然让位，无需回滚。
 *
 * 纪律（与文件 D1d 单趟扫描纪律一致）：
 * - 只追加，绝不删改原文；
 * - 复用同一 scan，不额外扫全文；
 * - 负向安全：无前导 | / 单元格 > 12 / 在围栏或行内代码内 / 末行已是分隔行 → 一律不补。
 * 排序：必须在 mathSuffix **之前**跑（math 可能给末行补 $$，会改变末正文行的内容判定）。
 */
const TABLE_MAX_CELLS = 12
/** GFM 分隔行:整行只由 |、-、:、空格、= 组成，且至少含一个 -。 */
const TABLE_SEPARATOR_RE = /^[\s|:\-+=]*-[\s|:\-+=]*$/

function tableSuffix(scan: HealScan): string {
  if (endsInsideFenceOrCode(scan)) return ''
  const line = scan.lastOutside
  if (!/^\s*\|/.test(line)) return ''
  const visible = stripInlineCode(line)
  // 去掉首尾各一个竖线后，按剩余竖线数 + 1 计列数（已由 tmp-verify 全 11 例验证）。
  // | a | b   → ' a | b '   → 1 pipe → 2 cells
  // | a | b | → ' a | b '   → 1 pipe → 2 cells（尾竖线让表格闭合）
  // | a | b | c → ' a | b | c' → 2 pipes → 3 cells
  const inner = visible.replace(/^\s*\|/, '').replace(/\|\s*$/, '')
  const cells = inner.split('|').length
  if (cells < 1 || cells > TABLE_MAX_CELLS) return ''
  // 已是分隔行则不补（末行内容全部是 -、:、|、空格、= 之一）
  if (/^[\s|:\-=]+$/.test(line)) return ''
  // 关键（回归修复 T1，2026-11-16 实测）:GFM 只解析**首个**竖线块。若末正文行之前
  // 已出现分隔行，说明表格已成立、末行是**数据行**，再补分隔行会把数据行误升成新表头
  // （组件测试 G-824 实测:| a |/| --- |/| 999 | 被错补成 …| 999 |\n| --- |）。
  // 故:仅在"末正文行之前不存在分隔行"时补（此时末行是待成立的表头）。
  if (scan.hasTableSeparator) return ''
  return `\n|${' --- |'.repeat(cells)}`
}

/**
 * 数学块补全。吃同一份 scan:掩码只在**行数组**上做,map/join 一次都不做
 * (旧实现 maskFenceAndInlineCode 先 map+join 出一个全文串,再 replace、再 split 回来取末行)。
 */
function mathSuffix(scan: HealScan): string {
  // 高频快路径:全文没有 $ 时不可能补公式闭合符,跳过整篇 masked 串重建/match/replace/split
  if (!scan.hasDollar) return ''
  // 精确复现 HEAD 版 mathSuffix:它吃的是"掩码后整串",displayOdd 分支用整串
  // slice(idx) 拼接(把单 $ 移到末尾),否则整串 replace(/\$\$/g)。行内 $ 的奇偶判定
  // 依赖这个整串的末行,所以这条路径必须重建 masked 串(其余子判据仍走惰性 scan 不重建)。
  let masked = ''
  let inFence = false
  for (let i = 0; i < scan.lines.length; i++) {
    if (i > 0) masked += '\n'
    const line = scan.lines[i] ?? ''
    if (scan.fenceLine[i]) {
      inFence = !inFence
      masked += ' '.repeat(line.length)
      continue
    }
    masked += inFence ? ' '.repeat(line.length) : stripInlineCode(line)
  }
  const displays = masked.match(/\$\$/g)
  const displayOdd = displays !== null && displays.length % 2 === 1
  let inlineBody = masked
  let closeDisplay = false
  if (displayOdd) {
    const idx = inlineBody.lastIndexOf('$$')
    const rest = inlineBody.slice(idx + 2)
    closeDisplay = rest.trim().length > 0
    inlineBody = `${inlineBody.slice(0, idx)}  ${rest}`
  } else {
    inlineBody = inlineBody.replace(/\$\$/g, '  ')
  }
  const last = inlineBody.split('\n').at(-1) ?? ''
  let parity = 0
  let openAt = -1
  for (let i = 0; i < last.length; i++) {
    if (last[i] !== '$') continue
    parity ^= 1
    if (parity === 1) openAt = i
  }
  let closeInline = ''
  if (parity === 1 && openAt >= 0) {
    const next = last[openAt + 1]
    const atEnd = openAt === last.length - 1
    const digit = next !== undefined && next >= '0' && next <= '9'
    if (!atEnd && !digit) closeInline = '$'
  }
  return (closeDisplay ? '$$' : '') + closeInline
}

function endsInsideFenceOrCode(scan: HealScan): boolean {
  if (scan.finalInFence) return true
  const last = scan.lastOutside
  if (!last.includes('`')) return false
  let inCode = false
  for (const ch of last) {
    if (ch === '`') inCode = !inCode
  }
  return inCode
}

function stripInlineCode(line: string): string {
  // 高频快路径:无行内代码反引号时原样返回,避免逐字符拼串
  if (!line.includes('`')) return line
  let inCode = false
  let out = ''
  for (const ch of line) {
    if (ch === '`') {
      inCode = !inCode
      out += ' '
      continue
    }
    out += inCode ? ' ' : ch
  }
  return out
}

function isListMarkerStar(source: string, index: number): boolean {
  if (index > 3) return false
  for (let j = 0; j < index; j++) {
    if (source[j] !== ' ') return false
  }
  const next = source[index + 1]
  return next === undefined || isSpace(next)
}

function isSpace(ch: string): boolean {
  return ch === ' ' || ch === '\t'
}

function isWord(ch: string): boolean {
  return /[A-Za-z0-9]/.test(ch)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
