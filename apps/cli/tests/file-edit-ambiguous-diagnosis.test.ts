// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第三十轮：多处命中的诊断必须给"在哪几行"和"换成什么才唯一"。
 *
 * 旧文案只说 "Found N matches ... provide more surrounding context"，模型不知道多在哪、
 * 要加多少上下文——于是下一轮常把 SEARCH 改得更短（更歧义），或换一处不相干的代码。
 * 重复模板（同一段代码贴两遍）更是扩上下文永远不唯一，只有 replace_all 能解，
 * 旧文案不会告诉它这件事。
 */

import { describe, expect, it } from 'vitest';

import { diagnoseAmbiguousReplace } from '../src/tools/file-edit.js';

const join = (...lines: string[]) => lines.join('\n');

describe('diagnoseAmbiguousReplace', () => {
  it('两处同文：行号正确，每处都能给出唯一的上下文块', () => {
    const content = join(
      'export const A = 1;',
      'const port = 3000;',
      '',
      'export const B = 2;',
      '',
      'const port = 3000;',
      'export const C = 3;',
    );
    const d = diagnoseAmbiguousReplace(content, 'const port = 3000;');
    expect(d.count).toBe(2);
    expect(d.lines).toEqual([2, 6]);
    expect(d.hits[0]?.lineText).toBe('const port = 3000;');
    expect(d.hits[0]?.uniqueSnippet).toContain('export const A = 1;');
    // 第二处由它**后面**独有的 C 行区分（前后各扩 1 行即可唯一），不需要带前面的 B
    expect(d.hits[1]?.uniqueSnippet).toContain('export const C = 3;');
    expect(d.noUniqueContext).toBe(false);
  });

  it('周期性重复段：扩到上限仍重复 ⇒ noUniqueContext，劝 replace_all', () => {
    const unit = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const content = [...unit, ...unit, ...unit].join('\n');
    const d = diagnoseAmbiguousReplace(content, 'a');
    expect(d.count).toBe(3);
    expect(d.lines).toEqual([1, 8, 15]);
    expect(d.noUniqueContext).toBe(true);
    expect(d.hits.every((hit) => hit.uniqueSnippet === null)).toBe(true);
  });

  it('跨行 SEARCH：行号取起点行', () => {
    const content = join(
      'function f() {',
      '  return 1;',
      '}',
      'function g() {',
      '  return 1;',
      '}',
    );
    const d = diagnoseAmbiguousReplace(content, '  return 1;\n}');
    expect(d.lines).toEqual([2, 5]);
  });

  it('行号是 1-based，且第一行命中就是 1', () => {
    const content = join('x', 'y', 'x');
    const d = diagnoseAmbiguousReplace(content, 'x');
    expect(d.lines).toEqual([1, 3]);
  });

  it('零命中不给假诊断（count=0、noUniqueContext=false）', () => {
    const d = diagnoseAmbiguousReplace('abc', 'zzz');
    expect(d.count).toBe(0);
    expect(d.lines).toEqual([]);
    expect(d.noUniqueContext).toBe(false);
  });

  it('expandUp/expandDown 与实际扩行一致', () => {
    const content = join('A1', 'B1', 'hit', 'C1', 'D1', 'hit', 'E1');
    const d = diagnoseAmbiguousReplace(content, 'hit');
    const first = d.hits[0]!;
    expect(first.uniqueSnippet).not.toBeNull();
    // 原 SEARCH 占 1 行，加上上下各扩的行数 = 块的总行数
    expect(first.uniqueSnippet!.split('\n').length).toBe(1 + (first.expandUp ?? 0) + (first.expandDown ?? 0));
  });
});
