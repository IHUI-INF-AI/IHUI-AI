// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 代码面遮罩:把**注释与字符串**抹成等长空格(行号、列号都不变)。
//
// 为什么要有这一份,而不是各门自己写:
//  - 判据若按"原始文本"匹配字面量,就会把**解释这个判据的注释**读成违规 —— 守门 131
//    在 2026-09-26 第一次自跑就栽在这里(给 CategoryInlineBar 补一句说明,工作树读数
//    从预期 115 变 116)。门一旦开始判自己的散文,后人只能把说明删掉,判据反而更难维护。
//  - 字符串也要抹:带协议前缀的 URL 字面量里含"块注释开符"形态,只剥注释不剥字符串的
//    状态机会被带进假注释态(守门 70 实测踩过);反过来不抹字符串,一行里的引号会把
//    整行后半吞掉。
//  - 两处实现必漂移是本仓记过最多次的失败型(§3 共享层优先),所以遮罩只留这一份。
//
// 保长度是硬约束:调用方普遍按"命中行向前/向后回溯若干行"归属(守门 131/102 同型),
// 删字符会让行号错位,把判据整行抹掉更是直接失明。
//
// 已知边界:**旧导出 `maskCommentsAndStrings` 不认正则字面量**(斜杠包着孤立引号时那一行之后
// 到行尾会被当成字符串吞掉 ⇒ **漏判**)。这一型不是假想:守门 118 在 2026-09-26 实测到 HEAD 面
// **24 道门**因为它的私有遮噪器犯同一个错而被判成 no-content(归因错了一次,见该门头注)。
// 但十几道门(131/135/148/150/156 …)的读数钉在这个形态上,**改它的字节级行为 = 让那些门在
// 无人预期时换读数**,所以它被原样保留(现为 `scanSpans(text, { regex: false })` 的投影 ——
// 同一台分词器,只是关掉正则档)。
// 需要"看得见正则字面量"的那一侧请用 **`maskCommentsStringsAndRegex`**(新导出):同一台分词器、
// 同样等长,额外把正则字面量的**体**清空(正则里的 `(` 与 `'` 是模式,不是代码)。
//
// ─── 正则档的两处误切修复(G-1059136 续篇,2026-10-07)────────────────────────
//  门 194 的"未判定 3 枚"根因都在正则档词法上,已修:
//  1) 模板串不感知 `${}` 插值 —— 嵌套反引号(`\`${u.key}\`` 型)被当成"本串闭合",真串被
//     切碎、后文按代码误读(gen-doc-numbers.mjs 实证)。现正则档反引号走插值栈:顶层模板
//     仍是一枚 span,插值内的嵌套模板/串/注释/正则只消费不产 span(span 面与旧同形)。
//  2) 正则起始带"下一字符非空格"守卫 —— `/ {4}let …/g`、`/ effectScope: 'none',/` 这类
//     **以空格开头的正则字面量**被拒认,闭合 `/` 反被当成新正则起点吞掉真 `)`
//     (check-desktop-event-wiring / check-tool-contract-declared 各实证一枚)。守卫已去,
//     代价由 postfix 保守规则兜住:`++ /`、`-- /`(带空白)按除法。
//  兼容档(regex:false)一字未动:反引号仍整串走、插值不感知 —— "嵌套反引号切碎模板串"
//  是该档**已档化的历史边界**(十几道门的读数钉在它上面,改字节级行为 = 让那些门换读数)。
//
// ─── 一台分词器,四个投影 ────────────────────────────────────────────────
// 词法只有一份(`scanSpans`),下面每个导出都是它在不同 span 集合上的投影:
//  - `maskCommentsAndStrings`      注释 + 字符串,正则档关 ⇒ **与历史字节级同形**(兼容面)
//  - `maskCommentsStringsAndRegex` 注释 + 字符串 + 正则体 ⇒ 需要认正则的判定面
//  - `maskComments`                只遮注释、**保留字符串**(模块说明符与 git 动词本身就是字符串)
//  - `blankStrings` / `scanLiterals`  只清字面量体、**保留注释**
// 两处实现一条规则是本仓记过最多次的漂移成因(§3 共享层优先 / §22c),所以各门**不得**再自带
// 分词器 —— 守门 118 曾留着一份"更聪明的"私有遮噪器,2026-09-28 上收到本文件作为唯一实现。
//
// ─── 第二族:脚本语言的注释遮噪(2026-09-28 G-391② 新增导出)────────────────
//  `maskScriptComments(src, dialect)` / `scanScriptCommentSpans(src, dialect)`,
//  dialect ∈ ps | sh | bat | vbs。这一族与上面**共用"等长遮罩"这条硬约束,但不共用词法**:
//  JS 的 `//`、`/* */`、引号语义套到 .ps1/.sh/.bat/.vbs 上两头都错(注释不遮 ⇒ 门判自己的散文;
//  顺手抹字符串 ⇒ `objShell.Run "powershell -File deploy\…"` 这类"引号里的真调用"整型隐身)。
//  所以这一族**只遮注释、不遮字符串**,引号仅用于判"这个 `#`/`'` 是不是注释起始"。
//  动机与判据见守门 37(check-pwsh-version.mjs)的调用侧维度与 AGENTS §27。

/** 判"这个 `/` 是正则还是除法"只看**上一个有效 token**:落在这些字符之后才算正则起始。 */
const REGEX_ALLOWED_AFTER = new Set([
  '(',
  ',',
  '=',
  ':',
  ';',
  '[',
  '!',
  '&',
  '|',
  '?',
  '{',
  '}',
  '+',
  '-',
  '*',
  '%',
  '~',
  '^',
  '<',
  '>',
  '',
])
/**
 * 关键字之后 `/` 必为正则(`return /x/`、`case '/':` 除外 —— 后者先被字符串判据接走)。
 * 只看"上一个有效字符"会把 `return /x/` 认成除法(上一字符是 `n`),那不是保守而是**看不见**;
 * 这一小张表是纯语法事实,不是豁免清单(它不描述任何被审内容,不会腐烂成"某个门在名单里")。
 */
const REGEX_ALLOWED_KEYWORDS = new Set([
  'return',
  'typeof',
  'instanceof',
  'in',
  'of',
  'new',
  'delete',
  'void',
  'case',
  'do',
  'else',
  'yield',
  'await',
])
function isBlankish(c) {
  return c === ' ' || c === '\t' || c === '\n' || c === '\r'
}
/** 纯函数(导出给镜像测试,§22c 禁止在测试里再抄一份判据):该 token 位置上 `/` 是否可为正则起始 */
export function regexCanStart(lastSig, lastWord) {
  return REGEX_ALLOWED_AFTER.has(lastSig) || REGEX_ALLOWED_KEYWORDS.has(lastWord)
}

/** 字符串字面量:从起始引号 i 走到闭合(或换行/EOF)。bodyStart..bodyEnd 是**内部**区间。 */
function readStringSpan(text, i) {
  const q = text[i]
  let j = i + 1
  let body = ''
  while (j < text.length) {
    if (text[j] === '\\') {
      body += text[j] + (text[j + 1] ?? '')
      j += 2
      continue
    }
    if (text[j] === q)
      return { bodyStart: i + 1, bodyEnd: j, end: j + 1, body, closed: true, isTemplate: q === '`' }
    // 非模板串不跨行:判到这里说明引号不成对,宁可放过也不吞掉后半份文件
    if (text[j] === '\n' && q !== '`')
      return { bodyStart: i + 1, bodyEnd: j, end: j, body, closed: false, isTemplate: false }
    body += text[j]
    j += 1
  }
  return { bodyStart: i + 1, bodyEnd: j, end: j, body, closed: false, isTemplate: q === '`' }
}

/** 正则字面量:从起始 `/` 走到闭合 `/` + flags。认不出(closed:false)由调用方按除法处理。 */
function readRegexSpan(text, i) {
  let j = i + 1
  let inClass = false
  while (j < text.length) {
    const d = text[j]
    if (d === '\n') break
    if (d === '\\') {
      j += 2
      continue
    }
    if (inClass) {
      if (d === ']') inClass = false
    } else if (d === '[') inClass = true
    else if (d === '/') {
      j += 1
      let k = j
      while (k < text.length && /[dgimsuvyx]/i.test(text[k])) k += 1
      return { bodyStart: i + 1, bodyEnd: k, end: k, closed: true }
    }
    j += 1
  }
  return { bodyStart: i + 1, bodyEnd: j, end: j, closed: false }
}

/**
 * 单遍分词:产出注释 / 字符串 / 正则三类 span(区间语义统一:`start` 含定界符,
 * `bodyStart..bodyEnd` 是需要清空或需要判定的内部区间)。
 * `//` 与块注释开栏 **无条件**当注释,不受 token 位置影响 —— JS 词法本身如此:空正则必须写成
 * `/(?:)/`,而"`/*` 再补一个斜杠"在 JS 里是未闭合的块注释而不是正则。
 * (这一句本身踩过坑:注释里逐字写出那三个字符会**提前终结本块注释**,于是说明文字变成代码。)
 * 所以注释判定不受 lastSig 影响;正则判定只在字符串之外才问。
 *
 * 模板插值栈(G-1059136 续篇,2026-10-07):正则档的反引号串走**插值感知** —— 顶层模板
 * 仍是**一枚** span(区间语义与 `readStringSpan` 同形:闭合时 bodyEnd=闭反引号位、end=其+1),
 * `${}` 插值内的嵌套模板/串/注释/正则只消费不产 span。没有这一层,`` \`${u.key}\` `` 型的
 * 嵌套反引号会被当成"本串在此闭合",真串被切碎、后文按代码误读(gen-doc-numbers.mjs 实证)。
 *
 * 正则起始只去掉"下一字符非空格"的守卫:`/ {4}let …/g` 这类**以空格开头的正则字面量**是
 * 真语法(check-desktop-event-wiring 实证),拒认它们会让闭合 `/` 被当成新正则起点吞掉真
 * `)`。代价由 postfix 保守规则兜住:`++ /`、`-- /`(斜杠前带空白、再前一位是同号)按除法
 * —— `a++ / 2 / 3` 的除法链不得开正则态。
 *
 * `opts.regex === false` 关掉正则档 ⇒ 斜杠永远按普通字符走,引号(**含反引号,整串一枚、
 * 不感知插值**)即使在正则字面量里也当字符串开头。这不是"另一种词法",而是**同一次分词
 * 去掉一个分支** —— 旧导出 `maskCommentsAndStrings` 的历史字节级形态正是这一档(由
 * corpus A/B 逐字节证明,见 `scripts/tests/code-mask.test.mjs` 的 M-legacy 组);
 * "嵌套反引号把模板串切碎"是这一档**已档化的历史边界**(十几道门的读数钉着它,不修)。
 * 默认(不给 opts 或 `regex:true`)认正则:闭合不了的"正则"按除法处理且**什么都不清**,
 * 所以误判方向只会是"少遮"(可能多报),绝不会是"把真 token 吞掉"。
 */
export function scanSpans(text, opts = {}) {
  const useRegex = opts.regex !== false
  const spans = []
  // 模板插值栈:顶层模板开栏时产 1 枚占位 span(spanIdx 指向它),闭合时回填;
  // 插值内嵌套的模板/串(spanIdx:-1)只消费。braceDepth 数插值内的 `{}`,归 0 回模板体。
  const tplStack = []
  let i = 0
  let lastSig = ''
  let lastWord = ''
  while (i < text.length) {
    const tpl = tplStack[tplStack.length - 1]
    if (tpl && !tpl.inInterp) {
      // 模板体内:只认转义、闭合反引号与插值开栏,其余逐字符消费(是文本,不是 token)
      const c = text[i]
      if (c === '\\') {
        i += 2
        continue
      }
      if (c === '`') {
        if (tpl.spanIdx >= 0) {
          const s = spans[tpl.spanIdx]
          s.bodyEnd = i
          s.end = i + 1
          s.closed = true
          s.body = text.slice(s.bodyStart, s.bodyEnd)
        }
        tplStack.pop()
        lastSig = '`'
        lastWord = ''
        i += 1
        continue
      }
      if (c === '$' && text[i + 1] === '{') {
        tpl.inInterp = true
        tpl.braceDepth = 1
        lastSig = '(' // 插值是表达式位置:`${/re/.test(x)}` 的 `/` 须认正则
        lastWord = ''
        i += 2
        continue
      }
      i += 1
      continue
    }
    const inInterp = tpl !== undefined
    const c = text[i]
    if (c === '/' && text[i + 1] === '/') {
      let j = i
      while (j < text.length && text[j] !== '\n') j += 1
      if (!inInterp) spans.push({ kind: 'line', start: i, end: j, bodyStart: i, bodyEnd: j })
      i = j
      continue
    }
    if (c === '/' && text[i + 1] === '*') {
      let j = i + 2
      while (j < text.length && !text.startsWith('*/', j)) j += 1
      const end = Math.min(j + 2, text.length)
      if (!inInterp) spans.push({ kind: 'block', start: i, end, bodyStart: i, bodyEnd: end })
      i = end
      continue
    }
    if (c === "'" || c === '"' || (c === '`' && !useRegex)) {
      // 兼容档反引号照走整串(字节级历史形态,插值不感知);插值内的串只消费不产 span
      const r = readStringSpan(text, i)
      if (!inInterp) spans.push({ kind: 'string', start: i, ...r })
      i = r.end
      lastSig = c
      lastWord = ''
      continue
    }
    if (useRegex && c === '`') {
      if (inInterp) {
        tplStack.push({ spanIdx: -1, inInterp: false, braceDepth: 0 })
      } else {
        spans.push({
          kind: 'string',
          start: i,
          bodyStart: i + 1,
          bodyEnd: i + 1,
          end: i + 1,
          body: '',
          closed: false,
          isTemplate: true,
        })
        tplStack.push({ spanIdx: spans.length - 1, inInterp: false, braceDepth: 0 })
      }
      i += 1
      continue
    }
    if (inInterp && (c === '{' || c === '}')) {
      if (c === '{') {
        tpl.braceDepth += 1
      } else {
        tpl.braceDepth -= 1
        if (tpl.braceDepth === 0) {
          tpl.inInterp = false
          i += 1
          continue
        }
      }
      lastSig = c
      lastWord = ''
      i += 1
      continue
    }
    if (useRegex && c === '/' && regexCanStart(lastSig, lastWord) && text[i + 1] !== undefined) {
      // postfix 保守:`++ /`、`-- /`(带空白)按除法,防 `a++ / 2 / 3` 除法链误切
      const postfix =
        (lastSig === '+' || lastSig === '-') &&
        (text[i - 1] === ' ' || text[i - 1] === '\t') &&
        text[i - 2] === lastSig
      if (!postfix) {
        const r = readRegexSpan(text, i)
        if (r.closed) {
          if (!inInterp) spans.push({ kind: 'regex', start: i, ...r })
          i = r.end
          lastSig = '/'
          lastWord = ''
          continue
        }
      }
      // 闭合不了 ⇒ 按除法,且**不清任何东西**(宁可少遮,绝不吞掉真 token)
      i += 1
      lastSig = '/'
      lastWord = ''
      continue
    }
    // 换行清 lastWord:上一行行尾的关键字词段(如 `if (x) return`)不得把下一行行首的 `/`
    // 误判成正则起始(G-1059136)。lastSig 保留 —— `foo(\n/re/` 的开括号仍须认正则实参。
    if (c === '\n') lastWord = ''
    if (!isBlankish(c)) {
      lastSig = c
      lastWord = /[\w$]/.test(c) ? lastWord + c : ''
    }
    i += 1
  }
  // EOF 仍未闭合的模板:span 收到文本尾(closed:false),与 readStringSpan 的 EOF 语义一致
  for (const tpl of tplStack) {
    if (tpl.spanIdx < 0) continue
    const s = spans[tpl.spanIdx]
    s.bodyEnd = text.length
    s.end = text.length
    s.body = text.slice(s.bodyStart, s.bodyEnd)
  }
  return spans
}

/** 按掩码把字面量体清空(保留引号本身与换行),用于"标识符还在、串内假调用不可见"的那一遍。 */
export function blankByMask(text, mask) {
  let out = ''
  for (let i = 0; i < text.length; i++) out += mask[i] && text[i] !== '\n' ? ' ' : text[i]
  return out
}

/**
 * 字面量掩码(遮注释之后的那一遍):产出「该字符是否在**字面量体内**」的掩码,外加字符串原文
 * (供首段白名单判据用)。正则字面量的体同样计入掩码 —— 正则里的 `readFileSync(` 是模式不是调用。
 */
export function scanLiterals(text) {
  const mask = new Uint8Array(text.length)
  const strings = []
  for (const s of scanSpans(text)) {
    if (s.kind === 'string') {
      for (let j = s.bodyStart; j < s.bodyEnd; j++) mask[j] = 1
      strings.push({
        start: s.start,
        end: s.end,
        body: s.body,
        closed: s.closed,
        isTemplate: s.isTemplate,
      })
    } else if (s.kind === 'regex') {
      for (let j = s.bodyStart; j < s.bodyEnd; j++) mask[j] = 1
    }
  }
  return { mask, strings, blanked: blankByMask(text, mask) }
}

/** 把给定 span 集合遮成等长文本(换行永远保留 —— 行号是各门回溯归属的坐标)。 */
function blankSpans(src, kinds, { regex = true } = {}) {
  const out = src.split('')
  const blank = makeBlankSpan(out)
  for (const s of scanSpans(src, { regex })) {
    if (!kinds.includes(s.kind)) continue
    // 正则只清体(定界符与 flags 留着,免得把 `/…/` 的形态本身抹成不可识别)
    if (s.kind === 'regex') blank(s.bodyStart, s.bodyEnd)
    else blank(s.start, s.end)
  }
  return out.join('')
}

/**
 * 词法扫描的**唯一一遍**(对外契约沿用 2026-09-28 那版,给守门 150 的 jsx-scope 用):
 * 返回被抹掉的区间清单,`kind` 区分注释与字符串。
 *
 * 为什么要把区间也交出去而不只交文本:调用方有时需要知道"这一段被抹是因为它是字符串,
 * 还是因为它是注释" —— JSX 扫描器要跳过字符串字面量里的 `<View`,却必须把注释抹掉后的
 * 空白当普通空白。只给一份抹平文本就得再抄一个词法器,而"两处算同一件事必漂移"是
 * 本仓记过最多次的失效型(§3 共享层优先)。
 *
 * 本函数是 `scanSpans(src, { regex: false })` 的**投影**,不是第二台机器:关掉正则档就逐字
 * 回到那版朴素走法的区间语义 —— 十几道门(131/135/148/150/156)钉着的正是它。需要认正则的
 * 判定面请改用 `maskCommentsStringsAndRegex`(同一次分词,把正则档打开)。
 *
 * @param {string} src
 * @returns {{start: number, end: number, kind: 'comment'|'string'}[]} 按 start 升序
 */
export function maskedSpans(src) {
  if (typeof src !== 'string') return []
  return scanSpans(src, { regex: false })
    .filter((s) => s.kind !== 'regex')
    .map((s) => ({ start: s.start, end: s.end, kind: s.kind === 'string' ? 'string' : 'comment' }))
}
/**
 * 兼容导出:**行为与历史逐字节同形**(正则档关闭 ⇒ 正则里的引号照旧被当字符串开头)。
 * 十几道门(131/135/148/150 …)的读数钉在这一形态上,不得换。需要认正则请改用
 * `maskCommentsStringsAndRegex`。
 *
 * @param {string} src 源码全文
 * @returns {string} 等长文本,注释与字符串内容替换为空格(换行保留)
 */
export function maskCommentsAndStrings(src) {
  if (typeof src !== 'string') return ''
  return blankSpans(src, ['line', 'block', 'string'], { regex: false })
}

/**
 * 新导出(2026-09-28,守门 118 遮噪器上收后给"需要认正则"那一侧用):
 * 遮注释 + 字符串 + **正则字面量的体**,等长、行号不漂。
 *
 * 为什么要有第二个导出而不是把上面那个改强:上面那条的字节级形态是别人的门的现读数基线
 * (改它 = 让 131/135/148/150 在无人预期时换读数);而"正则里的 `(` 也算括号"会让按括号
 * 配平取实参的判据把真调用读成"配不平"(守门 156 现读的 4 处未判定里,3 处正是这一型)。
 * 两条各服务一侧,但**分词只有一台** —— 这是"两处算同一件事必须共用一份实现"的落点。
 *
 * @param {string} src 源码全文
 * @returns {string} 等长文本:注释与字符串整段清空,正则字面量清其体(含 flags),换行保留
 */
export function maskCommentsStringsAndRegex(src) {
  if (typeof src !== 'string') return ''
  return blankSpans(src, ['line', 'block', 'string', 'regex'])
}

/**
 * 只遮注释、**保留字符串字面量**的那一层遮噪(原住在守门 118,2026-09-28 上收到此)。
 *
 * 为什么不复用 `maskCommentsAndStrings`:那一档连字符串一起抹掉(它服务的判据是"变量名/调用
 * 不能被注释或夹具字符串冒充"),而 118 那一侧要认的两样东西**本身就是字符串** ——
 * `from './lib/face-reader.mjs'` 的模块说明符,和 `['cat-file', …]` 的 git 动词。
 * 直接套连字符串一起抹的那档,结果是合规的门被读成"没导入"、散写的门被读成"没读 git"。
 * 两处判的不是同一件事,所以各有一层遮噪 —— 但**分词器只许一台**(都走 `scanSpans`)。
 */
export function maskComments(src) {
  if (typeof src !== 'string') return ''
  let out = ''
  let pos = 0
  for (const s of scanSpans(src)) {
    if (s.kind !== 'line' && s.kind !== 'block') continue
    out += src.slice(pos, s.start)
    // 行注释整段删掉(与 118 旧实现同形);块注释逐字符换空白但保住换行,列位与行号不漂
    const body = src.slice(s.start, s.end)
    out += s.kind === 'line' ? '' : body.replace(/[^\n]/g, ' ')
    pos = s.end
  }
  return out + src.slice(pos)
}

/**
 * 只抹 `'…'` 与 `"…"` 两类引号串,**保留模板字面量**(等长遮罩,换行照旧保留)。
 *
 * 给"必须读模板字面量内容"的门用。立因(2026-10-18,守门 `check-alert-identity-volatility`):
 * 那把尺子判的就是 `` dedupKey: `stall;class=…` `` 里的插值,而它的自检夹具把反例写成
 * **单引号串内嵌反引号**;`blankStrings` 连反引号一起抹 ⇒ 用它等于把门做瞎(它连真代码都读不到),
 * 而完全不抹 ⇒ 它咬自己的夹具(实测自检档 6 条假红,全在示例串里)。
 * 这一档是同一次 `scanSpans` 的投影,不是第二台词法器(§0.6)。
 */
export function blankQuoteStrings(src) {
  if (typeof src !== 'string') return ''
  const out = src.split('')
  for (const s of scanSpans(src)) {
    if (s.kind !== 'string' || s.isTemplate) continue
    for (let j = s.start; j < s.end && j < out.length; j++) if (out[j] !== '\n') out[j] = ' '
  }
  return out.join('')
}

/**
 * 在文本上把**字符串与正则字面量的体**清空(保留引号/斜杠本身与换行)。
 * 用于"标识符还在、串内假调用不可见"的那一遍;必须是 `scanLiterals` 的一行投影,
 * 不得再自带一遍状态机(那台朴素机器就是 24 道门被判 no-content 的原因)。
 */
export function blankStrings(text) {
  return scanLiterals(text).blanked
}

// ─── 脚本语言遮噪(2026-09-28 G-391② 新增导出;既有导出行为一字未动)──────────
//
// 为什么**不**复用上面那台 JS 分词器:JS 语义里 `//`、`/* */`、`'…'`、`"…"`、`` `…` `` 才是
// 注释与字符串;而 shell/PowerShell 的 `#`、batch 的 `REM`/`::`、VBScript 的 `'` 各有各的词法。
// 把 JS 语义套到脚本文件上,两个方向都会错:
//  ① 不遮各语言自己的注释 ⇒ 门把**文档散文**判成违规(`deploy/win/ihui-deploy.ps1` 的用法块
//     逐字写着 `powershell -ExecutionPolicy Bypass -File deploy\win\ihui-deploy.ps1`,那是一行
//     `#` 注释)。守门 70/131 记过同型:判据失效的表现不是安静,而是开始咬自己的解释文字。
//  ② 顺手把**字符串**也抹掉 ⇒ 门对这一族**整型失明**,因为脚本语言的真调用恰恰写在引号里:
//     VBScript `objShell.Run "powershell -File deploy\win\x.ps1", 1`(§26 的计划任务包装形态)、
//     batch `start powershell -File deploy\...`、PowerShell `Start-Process powershell -ArgumentList
//     '-File','deploy\x.ps1'`。抹引号等于没收这把尺子。
// ⇒ 所以这一档**只遮注释、不遮字符串**;引号在这里只用来判"这个 `#`/`'` 到底是不是注释起始",
//    被跳过的引号内容**逐字留在面上**。这与 JS 档"注释+字符串都遮"是两条不同的判据,不是松紧差异。
//
// 等长遮罩仍是硬约束(本文件顶部那条):各门按行回溯并报行号,删字符会让坐标整体错位。
// `\n` 与 `\r` 都原样保留 —— 脚本文件在 Windows 检出常是 CRLF,把 `\r` 抹成空格虽不改变
// `split(/\r?\n/)` 的行数,但让"遮罩前后逐字符可比"这条性质变窄,没必要省。

/** 支持的脚本方言(封闭集)。新增方言必须同笔有消费方与正向证明用例(§"新登记角色必须同笔有消费方")。 */
export const SCRIPT_COMMENT_DIALECTS = Object.freeze(['ps', 'sh', 'bat', 'vbs'])

/** 从 `from`(指向起始引号)跳过一段字符串,返回**闭引号之后**的下标。不产出遮罩:引号内容要留在面上。 */
function skipQuoted(
  src,
  from,
  quote,
  { escape = null, doubleEscape = false, stopAtNewline = false },
) {
  const n = src.length
  let j = from + 1
  while (j < n) {
    const d = src[j]
    if (stopAtNewline && d === '\n') return j
    if (escape && d === escape) {
      j += 2
      continue
    }
    if (d === quote) {
      if (doubleEscape && src[j + 1] === quote) {
        j += 2
        continue
      }
      return j + 1
    }
    j += 1
  }
  return n
}

/** 把 `from` 到行尾(不含换行)登记为遮罩区间,返回行尾下标。 */
function lineCommentToEol(spans, src, from) {
  let j = from
  while (j < src.length && src[j] !== '\n') j += 1
  spans.push([from, j])
  return j
}

/**
 * PowerShell:`<# … #>` 块注释、`#` 行注释(须落在词首:行首/空白/`;` 之后)、
 * 单引号串(`''` 转义)、双引号串(反引号转义 + `""`)、`@'…'@` / `@"…"@` here-string。
 * 串与 here-string **只跳过不遮**(其中 `#` 是字面量,不是注释)。
 */
function scanPsSpans(src) {
  const spans = []
  const n = src.length
  let i = 0
  while (i < n) {
    const c = src[i]
    if (c === '<' && src[i + 1] === '#') {
      let j = i + 2
      while (j < n && !(src[j] === '#' && src[j + 1] === '>')) j += 1
      const end = j < n ? j + 2 : n // 未闭合 ⇒ 注释起始已确认,遮到文件末尾
      spans.push([i, end])
      i = end
      continue
    }
    // here-string:开栏 `@'` / `@"` 之后本行只允许空白,否则那不是 here-string(`$a = @'x'@` 之外
    // 还有 `@'` 出现在串/注释里的形态 —— 判据不认它,继续按普通字符走)
    if (c === '@' && (src[i + 1] === "'" || src[i + 1] === '"')) {
      let j = i + 2
      while (j < n && src[j] !== '\n' && (src[j] === ' ' || src[j] === '\t' || src[j] === '\r'))
        j += 1
      if (j < n && src[j] === '\n') {
        const q = src[i + 1]
        const term = `${q}@`
        let k = j + 1
        let found = -1
        while (k < n) {
          if (src.startsWith(term, k) && (k === j + 1 || src[k - 1] === '\n')) {
            found = k
            break
          }
          k += 1
        }
        i = found < 0 ? n : found + term.length // 找不到闭栏 ⇒ 余下全篇按 here-string 体跳过
        continue
      }
      i += 1
      continue
    }
    if (c === "'") {
      i = skipQuoted(src, i, "'", { doubleEscape: true })
      continue
    }
    if (c === '"') {
      i = skipQuoted(src, i, '"', { escape: '`', doubleEscape: true })
      continue
    }
    if (c === '#' && (i === 0 || /[\s;]/.test(src[i - 1]))) {
      i = lineCommentToEol(spans, src, i)
      continue
    }
    i += 1
  }
  return spans
}

/**
 * POSIX shell / bash:行内 `'…'`(无转义)、`"…"` 与 `` `…` ``(反斜杠转义)只跳过不遮;
 * `#` **只在词首**才是注释(行首或空白/`;`/`(`/`&`/`|` 之后)——
 * `${x#pat}`、`a#b` 里的 `#` 不是注释,遮了就是把真 token 抹掉。
 */
function scanShSpans(src) {
  const spans = []
  const n = src.length
  let i = 0
  while (i < n) {
    const c = src[i]
    if (c === "'") {
      i = skipQuoted(src, i, "'", {})
      continue
    }
    if (c === '"') {
      i = skipQuoted(src, i, '"', { escape: '\\' })
      continue
    }
    if (c === '`') {
      i = skipQuoted(src, i, '`', { escape: '\\' })
      continue
    }
    if (c === '#' && (i === 0 || /[\s;&(|]/.test(src[i - 1]))) {
      i = lineCommentToEol(spans, src, i)
      continue
    }
    i += 1
  }
  return spans
}

/**
 * batch / cmd:**没有字符串语义**(引号只是分组),所以这里绝不跳引号 ——
 * `powershell -File "deploy\win\x.ps1"` 是要判的对象,不是要遮的噪声。
 * 注释只有落在**命令起始位**才算:`REM`/`rem`(不区分大小写,前随空白与可选 `@`)与 `::`。
 * 命令起始位 = 行首,或 `&`/`|`/`(`/`)` 之后跳过空白与可选 `@` 的位置。
 */
function scanBatSpans(src) {
  const spans = []
  const n = src.length
  let i = 0
  let atCommandStart = true
  while (i < n) {
    const c = src[i]
    if (c === '\n') {
      atCommandStart = true
      i += 1
      continue
    }
    if (c === ' ' || c === '\t' || c === '\r') {
      i += 1
      continue
    }
    if (atCommandStart && c === '@') {
      i += 1
      continue // `@rem` / `@echo`:回显开关不吃掉命令起始位
    }
    if (atCommandStart) {
      if (c === ':' && src[i + 1] === ':') {
        i = lineCommentToEol(spans, src, i)
        continue
      }
      if (/^rem\b/i.test(src.slice(i, i + 5)) || /^rem$/i.test(src.slice(i))) {
        const after = src[i + 3]
        if (after === undefined || /[\s]/.test(after)) {
          i = lineCommentToEol(spans, src, i)
          continue
        }
      }
    }
    if (c === '&' || c === '|' || c === '(' || c === ')') {
      atCommandStart = true
      i += 1
      continue
    }
    atCommandStart = false
    i += 1
  }
  return spans
}

/**
 * VBScript:串只用 `"`(`""` 转义,不跨行),串里的 `'` **不是**注释起始 ——
 * `objShell.Run "powershell -File deploy\win\x.ps1", 1` 里若把行首撇号规则裸套,
 * 后面任何撇号都会把真调用吃掉。另支持 `Rem` 语句(须落在语句起始位)。
 */
function scanVbsSpans(src) {
  const spans = []
  const n = src.length
  let i = 0
  let atStatementStart = true
  while (i < n) {
    const c = src[i]
    if (c === '\n') {
      atStatementStart = true
      i += 1
      continue
    }
    if (c === ' ' || c === '\t' || c === '\r') {
      i += 1
      continue
    }
    if (c === '"') {
      i = skipQuoted(src, i, '"', { doubleEscape: true, stopAtNewline: true })
      atStatementStart = false
      continue
    }
    if (c === "'") {
      i = lineCommentToEol(spans, src, i)
      continue
    }
    if (
      atStatementStart &&
      /^rem(\s|$)/i.test(src.slice(i, i + 5)) &&
      (src[i + 3] === undefined || /[\s]/.test(src[i + 3]))
    ) {
      i = lineCommentToEol(spans, src, i)
      continue
    }
    if (c === ':') {
      atStatementStart = true
      i += 1
      continue
    }
    atStatementStart = false
    i += 1
  }
  return spans
}

const SCRIPT_SPAN_SCANNERS = {
  ps: scanPsSpans,
  sh: scanShSpans,
  bat: scanBatSpans,
  vbs: scanVbsSpans,
}

/** 某方言的注释区间清单 `[start, end)`(升序,不重叠)。导出给镜像测试判"遮了哪些",不只判文本。 */
export function scanScriptCommentSpans(src, dialect) {
  if (typeof src !== 'string') return []
  const scanner = SCRIPT_SPAN_SCANNERS[dialect]
  // 未知方言**抛错**,不静默返回原文:调用方漏映射时,静默 = 门把全部注释当代码判(误报),
  // 而"把没判写成判过了"是本仓最高频失效型 —— 两种都要当场喊,抛错比产假账便宜。
  if (!scanner) {
    throw new Error(
      `未知脚本方言:${JSON.stringify(dialect)}(支持:${SCRIPT_COMMENT_DIALECTS.join(', ')})`,
    )
  }
  return scanner(src)
}

/**
 * 脚本语言的**等长**注释遮罩:注释区间换成空格(除 `\n`/`\r`),引号内容与代码逐字保留。
 * @param {string} src 原文
 * @param {'ps'|'sh'|'bat'|'vbs'} dialect 方言
 * @returns {string} 与 `src` 等长、同行号可对齐的遮罩面
 */
export function maskScriptComments(src, dialect) {
  if (typeof src !== 'string') return ''
  const spans = scanScriptCommentSpans(src, dialect) // 未知方言在这里抛错,不产出遮罩面
  if (spans.length === 0) return src
  const out = src.split('')
  for (const [from, to] of spans) {
    for (let k = from; k < to && k < out.length; k++) {
      if (out[k] !== '\n' && out[k] !== '\r') out[k] = ' '
    }
  }
  return out.join('')
}

/**
 * Python 面的**等长**注释遮罩(2026-12-17):`#` 到行尾换成空格,字符串/三引号 docstring
 * 内原样保留(判据要读字符串里的广告名单,所以只遮注释不遮串)。
 * 为什么不用 JS 词法:`maskedSpans` 不认 Python 三引号与 `#`,真仓 mcp_server.py 的
 * docstring 里成对/未闭合反引号会把后文吞成模板串,导致文件尾追加的注释 arm 漏遮。
 * 处理 `'`/`"`/`'''`/`"""`、反斜杠转义与未闭合单行串。
 * @param {string} src 原文
 * @returns {string} 与原文等长、同行号可对齐的遮罩面
 */
export function maskPythonComments(src) {
  if (typeof src !== 'string') return ''
  const s = src.replace(/\r\n/g, '\n')
  const out = s.split('')
  let i = 0
  while (i < s.length) {
    const c = s[i]
    if (c === '#') {
      while (i < s.length && s[i] !== '\n') {
        out[i] = ' '
        i += 1
      }
      continue
    }
    if (c === '"' || c === "'") {
      const triple = s.startsWith(c.repeat(3), i)
      const quote = triple ? c.repeat(3) : c
      i += quote.length
      while (i < s.length) {
        if (s[i] === '\\') {
          i += 2
          continue
        }
        if (s.startsWith(quote, i)) {
          i += quote.length
          break
        }
        if (!triple && s[i] === '\n') break
        i += 1
      }
      continue
    }
    i += 1
  }
  return out.join('')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 生成把 [from, to) 内非换行字符抹成空格的写入器(保留换行与行号)。 */
export function makeBlankSpan(out) {
  return (from, to) => {
    for (let k = Math.max(0, from); k < to && k < out.length; k++) if (out[k] !== '\n') out[k] = ' '
  }
}

/** 把 [from,to) 区间内非换行字符标进 hidden 掩码。 */
export function markHiddenRange(hidden, src, from, to) {
  const end = Math.min(to, src.length)
  for (let k = from; k < end; k++) if (src[k] !== '\n') hidden[k] = 1
}
