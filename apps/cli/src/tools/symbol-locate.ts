// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第三十六轮：按符号名定位代码块。
 *
 * 为什么要有这一层：前三十五轮把"SEARCH 没命中时怎么办"做到了自动定位单行，
 * 但所有方案的共同前提都是 —— **模型必须先把原文抄对**。盲测里 30/41 条零命中的
 * SEARCH 与文件没有任何公共前缀，模型是在"凭记忆重写一遍代码"，再高明的相似度
 * 也算不出它想改哪。根因不在文案，在参数形态。
 *
 * 所以补一个不依赖原文的入口：给符号名，工具自己扫出这个声明在文件里的**真实块范围**。
 * 扫的是代码结构（括号配对），不是文本相似度 —— 同一个名字在文件里出现几次、
 * 每次的边界在哪，都是确定性的。
 *
 * 零运行时依赖：不引 typescript 编译器（它在 apps/cli 只是 devDependency，装进
 * 发布产物会带进 ~30MB），这里自带一个够用的词法扫描器：跳过行注释、块注释、
 * 单/双引号字符串、模板字符串（含 ${} 嵌套）、正则字面量。
 *
 * 明确的边界（不假装支持）：
 *   - 不解析 JSX 文本节点里的 `<` / `>`，含 JSX 的文件可能定位失败；
 *   - 返回类型写成对象字面量（`: { a: string }`）时，会把它当成函数体起点，块范围偏大；
 *   - 只识别 function / const|let|var 函数表达式 / class / interface / type / enum /
 *     namespace / 类内方法，对象字面量里的方法不在识别范围内；
 *   - 声明必须独占行首（允许前导空白），同一行 `const a = 1; function f() {}` 不识别。
 * 这些边界都写在错误文案里，定位不到时模型能看懂该换哪条路。
 */

export type SymbolKind = 'function' | 'class' | 'method' | 'variable' | 'type';

export interface SymbolBlock {
  /** 请求定位的符号名（含 Class.method 形式） */
  symbol: string;
  kind: SymbolKind;
  /** 块起点（含该行缩进）在整份文本里的偏移 */
  startOffset: number;
  /** 块终点（闭括号 / 表达式结尾之后，不含尾随换行） */
  endOffset: number;
  /** 1-based 起始行 */
  startLine: number;
  /** 1-based 结束行 */
  endLine: number;
  /** 该块原文（不含末尾换行） */
  text: string;
  /** 声明行首的缩进，整体替换时按它对齐全块 */
  indent: string;
  /** 是否有配对的闭括号；表达式体（`const f = () => 1`）没有闭括号但仍是完整块 */
  hasBody: boolean;
}

export type SymbolLocateFailureCode = 'SYMBOL_NOT_FOUND' | 'SYMBOL_AMBIGUOUS' | 'SYMBOL_UNCLOSED';

export interface SymbolCandidate {
  line: number;
  kind: SymbolKind;
  text: string;
}

export type SymbolLocateResult =
  | { ok: true; block: SymbolBlock }
  | {
      ok: false;
      code: SymbolLocateFailureCode;
      message: string;
      candidates: SymbolCandidate[];
    };

const MAX_CANDIDATES_IN_MESSAGE = 6;
const MAX_NEAR_NAMES = 8;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** 行首偏移表：offset → 1-based 行号用的二分底座 */
function buildLineStarts(content: string): number[] {
  const starts = [0];
  for (let i = 0; i < content.length; i += 1) {
    if (content.charCodeAt(i) === 10) starts.push(i + 1);
  }
  return starts;
}

function offsetToLine(lineStarts: readonly number[], offset: number): number {
  let low = 0;
  let high = lineStarts.length - 1;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if ((lineStarts[mid] as number) <= offset) low = mid;
    else high = mid - 1;
  }
  return low + 1;
}

export function skipLineComment(content: string, i: number): number {
  const nl = content.indexOf('\n', i);
  return nl === -1 ? content.length : nl;
}

export function skipBlockComment(content: string, i: number): number {
  const end = content.indexOf('*/', i + 2);
  return end === -1 ? content.length : end + 2;
}

/** 跳过单/双引号字符串；未闭合时停在行尾，绝不吞掉后续真实代码 */
export function skipQuoted(content: string, i: number): number {
  const quote = content[i] as string;
  let j = i + 1;
  while (j < content.length) {
    const ch = content[j] as string;
    if (ch === '\\') {
      j += 2;
      continue;
    }
    if (ch === quote) return j + 1;
    if (ch === '\n') return j;
    j += 1;
  }
  return content.length;
}

/** 跳过模板字符串，`${}` 里按代码递归配对花括号 */
export function skipTemplate(content: string, i: number): number {
  let j = i + 1;
  while (j < content.length) {
    const ch = content[j] as string;
    if (ch === '\\') {
      j += 2;
      continue;
    }
    if (ch === '`') return j + 1;
    if (ch === '$' && content[j + 1] === '{') {
      const end = findClosingBrace(content, j + 1);
      j = end === -1 ? content.length : end;
      continue;
    }
    j += 1;
  }
  return content.length;
}

/** 跳过正则字面量；字符类 `[...]` 里的 `/` 不算结束符 */
export function skipRegex(content: string, i: number): number {
  let j = i + 1;
  let inClass = false;
  while (j < content.length) {
    const ch = content[j] as string;
    if (ch === '\\') {
      j += 2;
      continue;
    }
    if (ch === '\n') return j;
    if (ch === '[') inClass = true;
    else if (ch === ']') inClass = false;
    else if (ch === '/' && !inClass) return j + 1;
    j += 1;
  }
  return content.length;
}

/**
 * 以关键字收尾的位置（`return`、`case`、`typeof` …）后面也是值位置，`/` 是正则开头。
 * 这条是实测补上的：真实源码里 `return /[",\n]/.test(s)` 这种写法，只看前一个字符
 * （`n`）会判成除号，于是把正则体当代码扫，一个 `"` 就能把后面整段吞掉 ——
 * 仓库扫描的 7925 个文件里有 21 个就是这么被误报的。
 */
const REGEX_KEYWORDS = new Set([
  'return',
  'case',
  'typeof',
  'instanceof',
  'in',
  'of',
  'new',
  'delete',
  'void',
  'do',
  'else',
  'yield',
  'await',
  'throw',
]);

/**
 * `/` 是除号还是正则开头：看前一个有意义的字符（和它所在的词）。
 * 值位置（行首、`(`、`,`、`=`、运算符之后、关键字之后）才是正则；
 * `)`、`]`、普通标识符之后是除号。
 */
export function isRegexAllowedAfter(prev: string, prevWord = ''): boolean {
  if (prev === '') return true;
  if (/[A-Za-z0-9_$]/.test(prev)) return REGEX_KEYWORDS.has(prevWord);
  return '(,=:[!&|?{};+-*%<>~^'.includes(prev);
}

/** 词法状态的推进：只记"上一个有意义的字符"、"它所在的词"和"中间有没有隔空白"（够判除号/正则） */
interface LexTail {
  prev: string;
  word: string;
  /** 自上一个有意义字符以来出现过空白：此时再见到标识符必须**另起一个词**，
   * 否则 `raw` 换行后的 `return` 会被拼成 "rawreturn"，关键字判不出来。 */
  gap: boolean;
}

function advanceTail(tail: LexTail, ch: string): void {
  if (/\s/.test(ch)) {
    tail.gap = true;
    return;
  }
  const prevWasWord = /[A-Za-z0-9_$]/.test(tail.prev) && !tail.gap;
  tail.word = /[A-Za-z0-9_$]/.test(ch) ? (prevWasWord ? tail.word + ch : ch) : '';
  tail.prev = ch;
  tail.gap = false;
}

/**
 * 从 `openIndex` 处的 `{` 开始配对，返回闭括号之后的偏移；-1 表示到文件尾都没闭合。
 * 字符串、注释、模板、正则一律跳过 —— 否则代码里一个 `"}"` 就能把块边界算错。
 */
export function findClosingBrace(content: string, openIndex: number): number {
  if (content[openIndex] !== '{') return -1;
  let depth = 0;
  const tail: LexTail = { prev: '', word: '', gap: true };
  let i = openIndex;
  while (i < content.length) {
    const ch = content[i] as string;
    if (ch === '/' && content[i + 1] === '/') {
      i = skipLineComment(content, i);
      continue;
    }
    if (ch === '/' && content[i + 1] === '*') {
      i = skipBlockComment(content, i);
      continue;
    }
    if (ch === '"' || ch === "'") {
      i = skipQuoted(content, i);
      tail.prev = ch;
      tail.word = '';
      continue;
    }
    if (ch === '`') {
      i = skipTemplate(content, i);
      tail.prev = ch;
      tail.word = '';
      continue;
    }
    if (ch === '/' && isRegexAllowedAfter(tail.prev, tail.word)) {
      i = skipRegex(content, i);
      tail.prev = '/';
      tail.word = '';
      continue;
    }
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
    advanceTail(tail, ch);
    i += 1;
  }
  return -1;
}

/** 声明头之后找函数体/类体的 `{`：先跳过参数列表里的括号，再找第一个顶层 `{` */
function findBodyOpen(content: string, from: number): number {
  let paren = 0;
  let bracket = 0;
  let i = from;
  while (i < content.length) {
    const ch = content[i] as string;
    if (ch === '/' && content[i + 1] === '/') {
      i = skipLineComment(content, i);
      continue;
    }
    if (ch === '/' && content[i + 1] === '*') {
      i = skipBlockComment(content, i);
      continue;
    }
    if (ch === '"' || ch === "'") {
      i = skipQuoted(content, i);
      continue;
    }
    if (ch === '`') {
      i = skipTemplate(content, i);
      continue;
    }
    if (ch === '(') paren += 1;
    else if (ch === ')') paren = Math.max(0, paren - 1);
    else if (ch === '[') bracket += 1;
    else if (ch === ']') bracket = Math.max(0, bracket - 1);
    else if (paren === 0 && bracket === 0) {
      if (ch === '{') return i;
      // 表达式体（箭头函数简写）或纯声明：到语句结束都没有花括号
      if (ch === ';') return -1;
    }
    i += 1;
  }
  return -1;
}

interface RawCandidate {
  line: number;
  kind: SymbolKind;
  /** 声明头结束位置（用于 findBodyOpen 的起点） */
  headerEnd: number;
}

function collectTopLevel(content: string, lineStarts: readonly number[], symbol: string): RawCandidate[] {
  const name = escapeRegExp(symbol);
  const patterns: Array<{ kind: SymbolKind; re: RegExp }> = [
    {
      kind: 'function',
      re: new RegExp(
        `^([ \\t]*)(?:export\\s+(?:default\\s+)?)?(?:declare\\s+)?(?:async\\s+)?function\\s*\\*?\\s*${name}\\b`,
      ),
    },
    {
      kind: 'variable',
      re: new RegExp(
        `^([ \\t]*)(?:export\\s+)?(?:const|let|var)\\s+${name}\\b\\s*(?::[^=\\n;]+)?=\\s*(?:async\\s*)?(?:function\\b|\\(|[A-Za-z_$][\\w$]*\\s*=>)`,
      ),
    },
    {
      kind: 'class',
      re: new RegExp(
        `^([ \\t]*)(?:export\\s+(?:default\\s+)?)?(?:declare\\s+)?(?:abstract\\s+)?class\\s+${name}\\b`,
      ),
    },
    {
      kind: 'type',
      re: new RegExp(
        `^([ \\t]*)(?:export\\s+)?(?:declare\\s+)?(?:interface|type|enum|namespace)\\s+${name}\\b`,
      ),
    },
  ];
  const out: RawCandidate[] = [];
  const lines = content.split('\n');
  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx] as string;
    for (const p of patterns) {
      const m = p.re.exec(line);
      if (m) {
        out.push({ line: idx + 1, kind: p.kind, headerEnd: (lineStarts[idx] as number) + m[0].length });
        break;
      }
    }
  }
  return out;
}

interface ClassRange {
  name: string;
  startOffset: number;
  endOffset: number;
  startLine: number;
}

/** 先扫出文件里所有 class 块，方法定位只在类体内进行 —— 这样不会把函数体里的普通调用当成方法声明 */
function collectClassRanges(content: string, lineStarts: readonly number[]): ClassRange[] {
  const out: ClassRange[] = [];
  const re = /^([ \t]*)(?:export\s+(?:default\s+)?)?(?:declare\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)\b/;
  const lines = content.split('\n');
  for (let idx = 0; idx < lines.length; idx += 1) {
    const m = re.exec(lines[idx] as string);
    if (!m) continue;
    const headerStart = (lineStarts[idx] as number) + (m[1] as string).length;
    const bodyOpen = findBodyOpen(content, headerStart + m[0].length);
    if (bodyOpen < 0) continue;
    const bodyEnd = findClosingBrace(content, bodyOpen);
    if (bodyEnd < 0) continue;
    out.push({ name: m[2] as string, startOffset: bodyOpen, endOffset: bodyEnd, startLine: idx + 1 });
  }
  return out;
}

function collectMethods(
  content: string,
  lineStarts: readonly number[],
  symbol: string,
  classFilter: string | null,
): RawCandidate[] {
  const name = escapeRegExp(symbol);
  const classes = collectClassRanges(content, lineStarts).filter(
    (c) => classFilter === null || c.name === classFilter,
  );
  const out: RawCandidate[] = [];
  const lines = content.split('\n');
  const methodRe = new RegExp(
    `^([ \\t]+)(?:public\\s+|private\\s+|protected\\s+|static\\s+|async\\s+|readonly\\s+|override\\s+|get\\s+|set\\s+)*${name}\\s*(?:<[^\\n]*?>)?\\s*(?=\\()`,
  );
  const fieldRe = new RegExp(
    `^([ \\t]+)(?:public\\s+|private\\s+|protected\\s+|static\\s+|readonly\\s+|override\\s+)*${name}\\s*(?::[^=\\n]+)?=\\s*(?:async\\s*)?(?=\\(|function\\b)`,
  );
  for (const cls of classes) {
    for (let idx = cls.startLine; idx < lines.length; idx += 1) {
      const lineOffset = lineStarts[idx] as number;
      if (lineOffset >= cls.endOffset) break;
      const line = lines[idx] as string;
      const m = methodRe.exec(line) ?? fieldRe.exec(line);
      if (!m) continue;
      // 必须真的声明了块（后面跟 { 或者换行跟 {），不是一行调用
      const headerEnd = lineOffset + m[0].length;
      const bodyOpen = findBodyOpen(content, headerEnd);
      if (bodyOpen < 0) continue;
      if (bodyOpen >= cls.endOffset) continue;
      out.push({ line: idx + 1, kind: 'method', headerEnd });
    }
  }
  return out;
}

function buildBlock(
  content: string,
  lineStarts: readonly number[],
  cand: RawCandidate,
  symbol: string,
): { ok: true; block: SymbolBlock } | { ok: false; code: SymbolLocateFailureCode; detail: string } {
  const startOffset = lineStarts[cand.line - 1] as number;
  const lineText = (content.slice(startOffset).split('\n')[0] as string) ?? '';
  const indentMatch = /^[ \t]*/.exec(lineText);
  const indent = indentMatch ? indentMatch[0] : '';

  const bodyOpen = findBodyOpen(content, cand.headerEnd);
  let endOffset: number;
  if (bodyOpen >= 0) {
    const bodyEnd = findClosingBrace(content, bodyOpen);
    if (bodyEnd < 0) {
      return {
        ok: false,
        code: 'SYMBOL_UNCLOSED',
        detail: `第 ${cand.line} 行开始的 "${symbol}" 花括号没有闭合（文件可能被截断，或者声明里混进了不配对的括号）`,
      };
    }
    endOffset = bodyEnd;
    // 同一行尾随的 `;` 也归入块，避免留下一枚孤立的语句结束符
    while (endOffset < content.length && (content[endOffset] === ' ' || content[endOffset] === ';')) {
      endOffset += 1;
    }
  } else {
    // 表达式体：到本行语句结束
    const nl = content.indexOf('\n', cand.headerEnd);
    endOffset = nl === -1 ? content.length : nl;
    while (endOffset > startOffset && (content[endOffset - 1] as string) === '\r') endOffset -= 1;
  }

  const endLine = offsetToLine(lineStarts, Math.max(startOffset, endOffset - 1));
  return {
    ok: true,
    block: {
      symbol,
      kind: cand.kind,
      startOffset,
      endOffset,
      startLine: cand.line,
      endLine,
      text: content.slice(startOffset, endOffset),
      indent,
      hasBody: bodyOpen >= 0,
    },
  };
}

/** 定位失败时给的名字线索：文件里都声明了什么，帮模型换个名字再试 */
function nearNames(content: string): string[] {
  const re =
    /^[ \t]*(?:export\s+(?:default\s+)?)?(?:declare\s+)?(?:async\s+)?(?:function|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/gm;
  const names: string[] = [];
  let m: RegExpExecArray | null = re.exec(content);
  while (m && names.length < MAX_NEAR_NAMES) {
    const n = m[1] as string;
    if (!names.includes(n)) names.push(n);
    m = re.exec(content);
  }
  return names;
}

/**
 * 按符号名定位代码块。
 *
 * 唯一命中才返回；同名多处一律拒绝并列出候选 —— "猜一个"在这层是不允许的，
 * 因为改错函数的代价比多问一句高得多。
 */
export function locateSymbol(content: string, symbol: string): SymbolLocateResult {
  const raw = symbol.trim();
  if (!raw) {
    return {
      ok: false,
      code: 'SYMBOL_NOT_FOUND',
      message: 'symbol 参数是空的。要按符号定位，请给出函数名/类名/方法名（方法可用 Class.method）。',
      candidates: [],
    };
  }

  const lineStarts = buildLineStarts(content);
  const dot = raw.indexOf('.');
  const className = dot > 0 ? raw.slice(0, dot) : null;
  const memberName = dot > 0 ? raw.slice(dot + 1) : raw;

  const candidates: RawCandidate[] = [];
  if (className === null) {
    candidates.push(...collectTopLevel(content, lineStarts, memberName));
    candidates.push(...collectMethods(content, lineStarts, memberName, null));
  } else {
    const classCand = collectTopLevel(content, lineStarts, className).filter((c) => c.kind === 'class');
    if (classCand.length === 0) {
      return {
        ok: false,
        code: 'SYMBOL_NOT_FOUND',
        message: `文件里没有名为 "${className}" 的 class，无法定位 ${raw}。`,
        candidates: [],
      };
    }
    if (classCand.length > 1) {
      return {
        ok: false,
        code: 'SYMBOL_AMBIGUOUS',
        message: `文件里有 ${classCand.length} 个 "${className}" 类声明，定位 ${raw} 前请先确认是哪一个：\n${classCand
          .slice(0, MAX_CANDIDATES_IN_MESSAGE)
          .map((c) => `  第 ${c.line} 行`)
          .join('\n')}`,
        candidates: classCand.map((c) => ({
          line: c.line,
          kind: c.kind,
          text: (content.slice(lineStarts[c.line - 1] as number).split('\n')[0] as string) ?? '',
        })),
      };
    }
    candidates.push(...collectMethods(content, lineStarts, memberName, className));
  }

  const uniq = new Map<number, RawCandidate>();
  for (const c of candidates) if (!uniq.has(c.line)) uniq.set(c.line, c);
  const list = [...uniq.values()].sort((a, b) => a.line - b.line);

  if (list.length === 0) {
    const names = nearNames(content);
    const hint = names.length > 0 ? `\n文件里能识别的声明有：${names.join('、')}` : '';
    return {
      ok: false,
      code: 'SYMBOL_NOT_FOUND',
      message:
        `文件里没有找到符号 "${raw}" 的声明。只识别 function / const|let|var 函数表达式 / class / ` +
        `interface / type / enum / 类内方法，且声明要独占行首。${hint}\n` +
        '不确定名字时，先用 read_file 看一下，或者退回 search+replace。',
      candidates: [],
    };
  }

  if (list.length > 1) {
    const shown = list.slice(0, MAX_CANDIDATES_IN_MESSAGE);
    return {
      ok: false,
      code: 'SYMBOL_AMBIGUOUS',
      message:
        `"${raw}" 在文件里有 ${list.length} 处声明，按符号定位不会替你挑：\n${shown
          .map((c) => {
            const lineText = (content.slice(lineStarts[c.line - 1] as number).split('\n')[0] as string) ?? '';
            const trimmed = lineText.trim().slice(0, 100);
            return `  第 ${c.line} 行 (${c.kind}): ${trimmed}`;
          })
          .join('\n')}${list.length > shown.length ? `\n  ……另有 ${list.length - shown.length} 处` : ''}\n` +
        '处理办法：① 名字写全（类内方法用 Class.method）；② 改用 search+replace，把上下文写长一点；' +
        '③ 如果本来就想全部替换，用 replace_all。',
      candidates: list.map((c) => ({
        line: c.line,
        kind: c.kind,
        text: (content.slice(lineStarts[c.line - 1] as number).split('\n')[0] as string) ?? '',
      })),
    };
  }

  const built = buildBlock(content, lineStarts, list[0] as RawCandidate, raw);
  if (!built.ok) {
    return { ok: false, code: built.code, message: built.detail, candidates: [] };
  }
  return { ok: true, block: built.block };
}

/**
 * 整体替换：模型给的新块如果缩进和原块不一致，按原块缩进整体重新对齐 ——
 * 缩进错位会让后面的 diff 看起来像"改了两百行"，这是编辑工具最常见的噪声来源。
 *
 * 基准取**新块第一行的缩进**：模型写整块时通常保持它自己的相对缩进（首行顶格、
 * 内部两格），把这一层剥掉再补回原块缩进，相对结构原样保留。
 */
export function reindentBlock(replaceText: string, indent: string): string {
  let body = replaceText.replace(/\r\n/g, '\n');
  if (body.endsWith('\n')) body = body.slice(0, -1);
  const lines = body.split('\n');
  const firstNonEmpty = lines.find((line) => line.trim().length > 0);
  if (firstNonEmpty === undefined) return body;
  const base = /^[ \t]*/.exec(firstNonEmpty)?.[0] ?? '';
  if (base === indent) return body;
  return lines
    .map((line) => {
      if (line.trim().length === 0) return '';
      const own = /^[ \t]*/.exec(line)?.[0] ?? '';
      const rest = line.slice(Math.min(own.length, base.length));
      return indent + rest;
    })
    .join('\n');
}
