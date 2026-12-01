// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第三十七轮：结构闸 —— 编辑之后、落盘之前，先问一句"这份内容还站得住吗"。
 *
 * 为什么需要它：第三十六轮给了"整块重写"的能力，模型可以直接把一个函数整段换掉。
 * 能力越大，写坏的机会越大 —— 少一个 `}`、多一个 `)`、模板字符串没闭合，
 * 全文语法就废了。而现有工具链（包括对标产品）在这一步都是"模型说写就写"，
 * 语法坏了要等下一次编译或运行才发现。
 *
 * 这一层只做一件确定的事：括号是否配对、字符串/模板/注释是否闭合。
 * 不解析语法、不做类型检查 —— 那需要编译器，而编译器在 apps/cli 只是开发依赖。
 *
 * 边界：只对 JS/TS 家族启用（见 `isStructureGatedPath`）。
 * .tsx/.jsx 里 JSX 文本中的单引号会被当成字符串开头（`<p>Don't</p>`），
 * 结构判据会误报，所以这两种扩展名直接不设闸 —— 宁可漏判，不可误拦。
 */

import {
  isRegexAllowedAfter,
  skipBlockComment,
  skipLineComment,
  skipQuoted,
  skipRegex,
  skipTemplate,
} from './symbol-locate.js';

export type StructureIssueKind =
  | 'unclosed-bracket'
  | 'unexpected-close'
  | 'unterminated-string'
  | 'unterminated-template'
  | 'unterminated-regex'
  | 'unterminated-comment';

export interface StructureIssue {
  kind: StructureIssueKind;
  /** 1-based 行号 */
  line: number;
  detail: string;
}

const CLOSERS: Record<string, string> = { '}': '{', ')': '(', ']': '[' };

function countNewlines(text: string): number {
  let n = 0;
  for (let i = 0; i < text.length; i += 1) if (text.charCodeAt(i) === 10) n += 1;
  return n;
}

/**
 * 扫一遍全文，返回**第一层**的结构问题（按行号排序）。
 *
 * 判据只认"配对"这一件事，所以它对格式化、注释风格、缩进全都不敏感 ——
 * 这也是它敢在每次编辑后都跑一遍的原因（O(n)，不看语法树）。
 */
export function checkStructure(content: string): StructureIssue[] {
  const issues: StructureIssue[] = [];
  const stack: Array<{ ch: string; line: number }> = [];
  let line = 1;
  let i = 0;
  // 只到"上一个有意义的字符 + 它所在的词"就够判除号/正则；
  // 少了这一层，`return /[",\n]/.test(s)` 会被判成除号，整段正则体被当成代码扫。
  let prev = '';
  let prevWord = '';
  /** 上一处有意义字符之后出现过空白：再见到标识符必须另起一个词，
   * 否则 `raw` 换行后的 `return` 会被拼成 "rawreturn"，关键字判不出来 */
  let prevGap = true;
  /** 跳过一整段（字符串/模板/正则/注释）之后，词法尾部要跟着更新：
   * 否则后面一个 `/` 会拿"跳过之前"的字符去判除号还是正则 */
  const markAfterSkip = (prevCh: string, gap: boolean): void => {
    prev = prevCh;
    prevWord = '';
    prevGap = gap;
  };

  while (i < content.length) {
    const ch = content[i] as string;
    if (ch === '\n') {
      line += 1;
      i += 1;
      continue;
    }
    if (ch === '/' && content[i + 1] === '/') {
      i = skipLineComment(content, i);
      continue;
    }
    if (ch === '/' && content[i + 1] === '*') {
      const start = line;
      const end = skipBlockComment(content, i);
      if (content.slice(end - 2, end) !== '*/') {
        issues.push({ kind: 'unterminated-comment', line: start, detail: `/* 注释没有闭合（从第 ${start} 行开始）` });
      }
      line += countNewlines(content.slice(i, end));
      i = end;
      markAfterSkip('/', true);
      continue;
    }
    if (ch === '"' || ch === "'") {
      const start = line;
      const end = skipQuoted(content, i);
      if (content[end - 1] !== ch) {
        issues.push({ kind: 'unterminated-string', line: start, detail: `${ch} 字符串没有闭合（第 ${start} 行）` });
      }
      line += countNewlines(content.slice(i, end));
      i = end;
      markAfterSkip(ch, false);
      continue;
    }
    if (ch === '`') {
      const start = line;
      const end = skipTemplate(content, i);
      if (content[end - 1] !== '`') {
        issues.push({ kind: 'unterminated-template', line: start, detail: `模板字符串没有闭合（第 ${start} 行）` });
      }
      line += countNewlines(content.slice(i, end));
      i = end;
      markAfterSkip('`', false);
      continue;
    }
    if (ch === '/' && isRegexAllowedAfter(prev, prevWord)) {
      const start = line;
      const end = skipRegex(content, i);
      if (content[end - 1] !== '/') {
        issues.push({ kind: 'unterminated-regex', line: start, detail: `正则字面量没有闭合（第 ${start} 行）` });
      }
      line += countNewlines(content.slice(i, end));
      i = end;
      markAfterSkip('/', false);
      continue;
    }
    if (ch === '{' || ch === '(' || ch === '[') {
      stack.push({ ch, line });
    } else if (ch === '}' || ch === ')' || ch === ']') {
      const want = CLOSERS[ch] as string;
      const top = stack[stack.length - 1];
      if (top === undefined) {
        issues.push({ kind: 'unexpected-close', line, detail: `第 ${line} 行多了一个 "${ch}"，前面没有对应的 "${want}"` });
      } else if (top.ch !== want) {
        issues.push({
          kind: 'unexpected-close',
          line,
          detail: `第 ${line} 行的 "${ch}" 对不上第 ${top.line} 行的 "${top.ch}"`,
        });
        stack.pop();
      } else {
        stack.pop();
      }
    }
    if (/\s/.test(ch)) {
      prevGap = true;
    } else {
      const prevWasWord = /[A-Za-z0-9_$]/.test(prev) && !prevGap;
      prevWord = /[A-Za-z0-9_$]/.test(ch) ? (prevWasWord ? prevWord + ch : ch) : '';
      prev = ch;
      prevGap = false;
    }
    i += 1;
  }

  for (const open of stack) {
    issues.push({
      kind: 'unclosed-bracket',
      line: open.line,
      detail: `第 ${open.line} 行的 "${open.ch}" 到文件末尾都没闭合`,
    });
  }
  return issues.sort((a, b) => a.line - b.line);
}

/**
 * 只对 JS/TS 家族设闸。
 *
 * .tsx/.jsx 排除：JSX 文本里的撇号（`Don't`）会被词法器当成字符串开头，
 * 整段 JSX 都可能被误判成"字符串没闭合"。宁可漏判，不可误拦。
 * .vue/.svelte/.md/.json 等更不在范围内 —— 它们的结构判据不是括号。
 */
const GATED_EXTENSIONS = ['.ts', '.mts', '.cts', '.js', '.mjs', '.cjs'];

export function isStructureGatedPath(filePath: string): boolean {
  const lower = filePath.toLowerCase();
  return GATED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/** 给模型看的清单：最多五条，多了就折叠成一句"另有 N 处" */
export function formatStructureIssues(issues: readonly StructureIssue[], limit = 5): string {
  const shown = issues.slice(0, limit).map((issue) => `  - ${issue.detail}`);
  if (issues.length > limit) shown.push(`  - ……另有 ${issues.length - limit} 处`);
  return shown.join('\n');
}
