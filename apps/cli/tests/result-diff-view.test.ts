// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DIFF_VIEW_MAX_MATERIALIZE,
  DIFF_VIEW_RENDER_LIMIT,
  diffLineSets,
  formatDiffViewLine,
  readPriorArtifact,
  renderDiffView,
  shouldUseDiffView,
} from '../src/tools/result-diff-view.js';

const lines = (n: number, prefix = 'line') => Array.from({ length: n }, (_, i) => `${prefix} ${i}`).join('\n');

function render(diff: ReturnType<typeof diffLineSets>) {
  return renderDiffView({
    toolName: 'grep',
    argLine: 'pattern=foo&path=src',
    diff,
    turn: 8,
    firstTurn: 3,
    artifactPath: '.ihui-agent/artifacts/s1/grep-2.txt',
  });
}

describe('result-diff-view（第五十轮）', () => {
  it('完全一致时不用差集（那属于上一层的引用）', () => {
    const diff = diffLineSets('a\nb\nc', 'a\nb\nc');
    expect(diff.addedCount).toBe(0);
    expect(diff.removedCount).toBe(0);
    expect(diff.unchangedCount).toBe(3);
    expect(shouldUseDiffView(diff)).toBe(false);
  });

  it('纯新增：计数与未变量都对，且采用差集', () => {
    const diff = diffLineSets('a\nb\nc', 'a\nNEW1\nb\nNEW2\nc');
    expect(diff.addedCount).toBe(2);
    expect(diff.removedCount).toBe(0);
    expect(diff.unchangedCount).toBe(3);
    expect(diff.added.map((e) => e.text)).toEqual(['NEW1', 'NEW2']);
    expect(shouldUseDiffView(diff)).toBe(true);
  });

  it('纯消失：消失的行必须逐条列出，不能只给计数', () => {
    const diff = diffLineSets('keep\nGONE1\nkeep2\nGONE2', 'keep\nkeep2');
    expect(diff.removedCount).toBe(2);
    expect(diff.removed.map((e) => e.text)).toEqual(['GONE1', 'GONE2']);
    const text = render(diff);
    expect(text).toContain('消失');
    expect(text).toContain('- GONE1');
    expect(text).toContain('- GONE2');
  });

  it('顺序变化不算变化（多重集比较，不按位置逐行比）', () => {
    const diff = diffLineSets('a\nb\nc\nd', 'd\nc\nb\na');
    expect(diff.addedCount + diff.removedCount).toBe(0);
    expect(diff.unchangedCount).toBe(4);
    expect(shouldUseDiffView(diff)).toBe(false);
  });

  it('重复行按次数算差，而不是按"出现过"算', () => {
    const diff = diffLineSets('x\nx\ny', 'x\nx\nx\ny');
    expect(diff.addedCount).toBe(1);
    expect(diff.removedCount).toBe(0);
    const merged = diffLineSets('x\nx\ny', 'x\nx\nx\nx\ny');
    expect(merged.addedCount).toBe(2);
    expect(merged.added.length).toBe(1);
    expect(merged.added[0]!.times).toBe(2);
  });

  it('变化过半就不用差集（差集比原文还长时给差集是自欺）', () => {
    const diff = diffLineSets('a\nb\nc\nd', 'A\nB\nC\nd');
    expect(diff.addedCount + diff.removedCount).toBe(6);
    expect(diff.unchangedCount).toBe(1);
    expect(shouldUseDiffView(diff)).toBe(false);
  });

  it('全变（未变量为 0）一律不用差集', () => {
    const diff = diffLineSets('a\nb', 'c\nd');
    expect(diff.unchangedCount).toBe(0);
    expect(shouldUseDiffView(diff)).toBe(false);
  });

  it('变化量与未变量相等时仍采用（判据是"不超过"）', () => {
    const diff = diffLineSets('a\nb\nc', 'a\nb\nX');
    expect(diff.addedCount).toBe(1);
    expect(diff.removedCount).toBe(1);
    expect(diff.unchangedCount).toBe(2);
    expect(shouldUseDiffView(diff)).toBe(true);
  });

  it('展开有上限：600 行新增只展开 500，但计数仍是 600', () => {
    const before = lines(50);
    const after = `${before}\n${Array.from({ length: 600 }, (_, i) => `added ${i}`).join('\n')}`;
    const diff = diffLineSets(before, after);
    expect(diff.addedCount).toBe(600);
    expect(diff.added.length).toBe(DIFF_VIEW_MAX_MATERIALIZE);
  });

  it('渲染每侧最多 20 条，其余只给计数', () => {
    const before = lines(100);
    const after = `${before}\n${Array.from({ length: 30 }, (_, i) => `新增 ${i}`).join('\n')}`;
    const text = render(diffLineSets(before, after));
    expect(text).toContain('新增（列前 20 条，共 30 行）');
    expect(text).toContain('… 另有 10 行未列出');
    expect(text.split('\n').filter((l) => l.startsWith('+ ')).length).toBe(DIFF_VIEW_RENDER_LIMIT);
  });

  it('渲染给出完整原文指针，并写明"参数或源文件变了就不再走差集"', () => {
    const text = render(diffLineSets('a\nb\nc', 'a\nX\nc'));
    expect(text).toContain('.ihui-agent/artifacts/s1/grep-2.txt');
    expect(text).toContain('read_file');
    expect(text).toContain('不会再走差集');
    expect(text).toContain('相对第 3 轮');
    expect(text).toContain('本轮第 8 轮');
  });

  it('读数行区分"采用差集"与"退回全量"', () => {
    const used = diffLineSets('a\nb\nc\nd', 'a\nb\nc\nX');
    expect(formatDiffViewLine(used, true)).toContain('采用差集');
    expect(formatDiffViewLine(used, false)).toContain('退回全量');
    expect(formatDiffViewLine(used, true)).toContain('新增 1');
  });

  it('readPriorArtifact 拒绝穿越到工作区外', () => {
    const root = path.resolve('/tmp/ws');
    const io = {
      resolve: (from: string, to: string) => path.resolve(from, to),
      sep: path.sep,
      statSync: () => ({ isFile: () => true, size: 10 }),
      readFileSync: () => 'should not read',
    };
    expect(readPriorArtifact(root, '../outside.txt', 1024, io)).toBeNull();
    expect(readPriorArtifact(root, '/etc/passwd', 1024, io)).toBeNull();
  });

  it('readPriorArtifact 拒绝目录、超大文件与空路径', () => {
    const root = path.resolve('/tmp/ws');
    const base = {
      resolve: (from: string, to: string) => path.resolve(from, to),
      sep: path.sep,
      readFileSync: () => 'x',
    };
    expect(readPriorArtifact(root, '', 1024, { ...base, statSync: () => ({ isFile: () => true, size: 1 }) })).toBeNull();
    expect(readPriorArtifact(root, 'dir', 1024, { ...base, statSync: () => ({ isFile: () => false, size: 1 }) })).toBeNull();
    expect(readPriorArtifact(root, 'big.txt', 100, { ...base, statSync: () => ({ isFile: () => true, size: 101 }) })).toBeNull();
  });

  it('readPriorArtifact 正常路径返回原文，读取异常一律回 null', () => {
    const root = path.resolve('/tmp/ws');
    const ok = readPriorArtifact(root, 'a.txt', 1024, {
      resolve: (from: string, to: string) => path.resolve(from, to),
      sep: path.sep,
      statSync: () => ({ isFile: () => true, size: 5 }),
      readFileSync: () => 'hello',
    });
    expect(ok).toBe('hello');

    const io = {
      resolve: (from: string, to: string) => path.resolve(from, to),
      sep: path.sep,
      statSync: () => ({ isFile: () => true, size: 5 }),
      readFileSync: () => {
        throw new Error('EACCES');
      },
    };
    expect(readPriorArtifact(root, 'a.txt', 1024, io)).toBeNull();
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
