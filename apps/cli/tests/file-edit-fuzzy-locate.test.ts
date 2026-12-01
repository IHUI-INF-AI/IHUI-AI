// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第三十一轮：零命中的指路。
 *
 * 第三十一轮实测里，模型拿到"完整文件内容 + 只改第 N 行"仍有一半把 SEARCH 指到相邻行。
 * 它数错行之后，旧文案只说"未找到匹配的文本(已尝试 4 级模糊匹配)"——没告诉它想改的那段
 * 其实在第几行、差在哪个字符，于是下一轮常把 SEARCH 改得更短（更歧义）或换一段无关代码。
 */

import { describe, expect, it } from 'vitest';

import { suggestClosestMatch } from '../src/tools/file-edit.js';

const join = (...lines: string[]) => lines.join('\n');

describe('suggestClosestMatch', () => {
  it('值写错：SEARCH 把 3000 写成 3001，指到那行并给出差异', () => {
    const content = join(
      'export const A = 1;',
      'const port = 3000;',
      '',
      'export const B = 2;',
      '',
      'const port = 3002;',
      'export const C = 3;',
    );
    const s = suggestClosestMatch(content, 'const port = 3001;');
    // 3000 与 3002 的公共前缀一样长，并列时取靠前的一处
    expect(s?.line).toBe(2);
    expect(s?.block).toBe('const port = 3000;');
    expect(s?.mismatch?.offset).toBe(1);
    expect(s?.mismatch?.expected).toBe('const port = 3001;');
    expect(s?.mismatch?.actual).toBe('const port = 3000;');
    expect(s?.score).toBeGreaterThan(0.8);
  });

  it('多行块整体错位一行：起点行被纠正，不一致落在第 1 行', () => {
    const content = join(
      'function f() {',
      '  const a = 1;',
      '  return a;',
      '}',
      '',
      'function g() {',
      '  const b = 2;',
      '  return b;',
      '}',
    );
    const s = suggestClosestMatch(content, join('function f() {', '  const b = 2;', '  return b;'));
    // 后面两行逐行完全一致 ⇒ 证据强于"首行完全一致、后面全错"的第 1 行
    expect(s?.line).toBe(6);
    expect(s?.block).toBe(join('function g() {', '  const b = 2;', '  return b;'));
    expect(s?.mismatch?.offset).toBe(1);
  });

  it('整段被重写：首行还认得出来时仍给建议，差异落在第一行', () => {
    const content = join('export function load(path) {', '  return readFile(path);', '}');
    const s = suggestClosestMatch(content, join('export function load(file) {', '  return read(file);', '}'));
    expect(s?.line).toBe(1);
    expect(s?.mismatch?.offset).toBe(1);
  });

  it('完全不相干：不给建议（指错地方比不给更坏）', () => {
    const content = join('const a = 1;', 'const b = 2;');
    expect(suggestClosestMatch(content, 'SELECT * FROM users WHERE id = 1')).toBeNull();
  });

  it('空 SEARCH 与"内容比 SEARCH 还短"都不给建议', () => {
    const content = join('const a = 1;', 'const b = 2;');
    expect(suggestClosestMatch(content, '')).toBeNull();
    expect(suggestClosestMatch(content, join('const a = 1;', 'const b = 2;', 'const c = 3;'))).toBeNull();
  });

  it('相似度低于阈值不给建议', () => {
    const content = join('alpha beta gamma', 'delta epsilon');
    expect(suggestClosestMatch(content, 'zeta eta theta')).toBeNull();
  });
});