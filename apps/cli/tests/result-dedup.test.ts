// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest';
import {
  DEDUP_ELIGIBLE_TOOLS,
  ReadResultDedup,
  fingerprintArgs,
  formatDedupStats,
  hashOutput,
} from '../src/tools/result-dedup.js';

const ART = '.ihui-agent/artifacts/s1/read-1.txt';

function commitRead(
  dedup: ReadResultDedup,
  opts: Partial<{ args: Record<string, unknown>; output: string; turn: number; artifactPath: string; toolName: string }> = {},
) {
  return dedup.commit({
    toolName: opts.toolName ?? 'read_file',
    args: opts.args ?? { path: 'src/a.ts' },
    output: opts.output ?? 'line1\nline2',
    ok: true,
    turn: opts.turn ?? 1,
    artifactPath: opts.artifactPath ?? ART,
    chars: (opts.output ?? 'line1\nline2').length,
    lines: (opts.output ?? 'line1\nline2').split('\n').length,
  });
}

describe('ReadResultDedup（第四十九轮）', () => {
  it('白名单外的工具一律不折叠（写类相同输出不代表相同状态）', () => {
    const dedup = new ReadResultDedup();
    const probe = dedup.probe({ toolName: 'write_file', args: { path: 'a' }, output: 'x', ok: true, turn: 1 });
    expect(probe.hit).toBe(false);
    if (probe.hit) throw new Error('unreachable');
    expect(probe.reason).toBe('ineligible');
  });

  it('失败结果与空输出都不折叠', () => {
    const dedup = new ReadResultDedup();
    const failed = dedup.probe({ toolName: 'read_file', args: { path: 'a' }, output: 'x', ok: false, turn: 1 });
    const empty = dedup.probe({ toolName: 'read_file', args: { path: 'a' }, output: '', ok: true, turn: 1 });
    expect(failed.hit).toBe(false);
    expect(empty.hit).toBe(false);
    if (failed.hit || empty.hit) throw new Error('unreachable');
    expect(failed.reason).toBe('failed');
    expect(empty.reason).toBe('empty');
  });

  it('首次调用不命中，登记之后同参数同内容才命中', () => {
    const dedup = new ReadResultDedup();
    const first = dedup.probe({ toolName: 'read_file', args: { path: 'src/a.ts' }, output: 'line1\nline2', ok: true, turn: 1 });
    expect(first.hit).toBe(false);
    if (first.hit) throw new Error('unreachable');
    expect(first.reason).toBe('first');

    commitRead(dedup);
    const second = dedup.probe({ toolName: 'read_file', args: { path: 'src/a.ts' }, output: 'line1\nline2', ok: true, turn: 3 });
    expect(second.hit).toBe(true);
    if (!second.hit) throw new Error('unreachable');
    expect(second.artifactPath).toBe(ART);
    expect(second.firstTurn).toBe(1);
    expect(second.times).toBe(2);
    expect(second.chars).toBe('line1\nline2'.length);
  });

  it('复用文案给出产物路径与轮次，且明确"文件改了就不会再命中"', () => {
    const dedup = new ReadResultDedup();
    commitRead(dedup, { turn: 2 });
    const hit = dedup.probe({ toolName: 'read_file', args: { path: 'src/a.ts' }, output: 'line1\nline2', ok: true, turn: 5 });
    if (!hit.hit) throw new Error('应当命中');
    expect(hit.note).toContain(ART);
    expect(hit.note).toContain('第 2 轮');
    expect(hit.note).toContain('本轮第 5 轮');
    expect(hit.note.includes('不会再次命中') || hit.note.includes('不会再命中')).toBe(true);
    expect(hit.note).toContain('不要重复执行原工具');
  });

  it('同参数不同内容：不折叠，且新内容覆盖旧记录', () => {
    const dedup = new ReadResultDedup();
    commitRead(dedup, { output: 'v1' });
    const changed = dedup.probe({ toolName: 'read_file', args: { path: 'src/a.ts' }, output: 'v2', ok: true, turn: 2 });
    expect(changed.hit).toBe(false);
    if (changed.hit) throw new Error('unreachable');
    expect(changed.reason).toBe('changed');

    commitRead(dedup, { output: 'v2', turn: 2 });
    const again = dedup.probe({ toolName: 'read_file', args: { path: 'src/a.ts' }, output: 'v2', ok: true, turn: 3 });
    expect(again.hit).toBe(true);
    if (!again.hit) throw new Error('unreachable');
    expect(again.firstTurn).toBe(2);
  });

  it('参数不同即不同键，内容相同也不命中', () => {
    const dedup = new ReadResultDedup();
    commitRead(dedup, { args: { path: 'src/a.ts' } });
    const other = dedup.probe({ toolName: 'read_file', args: { path: 'src/b.ts' }, output: 'line1\nline2', ok: true, turn: 2 });
    expect(other.hit).toBe(false);
  });

  it('参数书写顺序不影响指纹', () => {
    expect(fingerprintArgs({ path: 'a', offset: 10 })).toBe(fingerprintArgs({ offset: 10, path: 'a' }));
    const dedup = new ReadResultDedup();
    commitRead(dedup, { args: { path: 'src/a.ts', offset: 10, limit: 50 } });
    const hit = dedup.probe({ toolName: 'read_file', args: { limit: 50, path: 'src/a.ts', offset: 10 }, output: 'line1\nline2', ok: true, turn: 2 });
    expect(hit.hit).toBe(true);
  });

  it('undefined 参数被跳过，不会造出两套指纹', () => {
    expect(fingerprintArgs({ path: 'a', limit: undefined })).toBe('path=a');
  });

  it('没有产物路径的登记被忽略：宁可不去重，也不给未来的自己挖坑', () => {
    const dedup = new ReadResultDedup();
    dedup.commit({
      toolName: 'read_file',
      args: { path: 'src/a.ts' },
      output: 'line1',
      ok: true,
      turn: 1,
      artifactPath: '',
      chars: 5,
      lines: 1,
    });
    const probe = dedup.probe({ toolName: 'read_file', args: { path: 'src/a.ts' }, output: 'line1', ok: true, turn: 2 });
    expect(probe.hit).toBe(false);
    if (probe.hit) throw new Error('unreachable');
    expect(probe.reason).toBe('first');
    expect(dedup.stats().records).toBe(0);
  });

  it('容量上限按 LRU 淘汰，命中过的键会被保下来', () => {
    const dedup = new ReadResultDedup(2);
    commitRead(dedup, { args: { path: 'a' }, output: 'A' });
    commitRead(dedup, { args: { path: 'b' }, output: 'B' });
    const hitA = dedup.probe({ toolName: 'read_file', args: { path: 'a' }, output: 'A', ok: true, turn: 3 });
    expect(hitA.hit).toBe(true);
    commitRead(dedup, { args: { path: 'c' }, output: 'C' });
    expect(dedup.stats().records).toBe(2);
    const probeB = dedup.probe({ toolName: 'read_file', args: { path: 'b' }, output: 'B', ok: true, turn: 4 });
    expect(probeB.hit).toBe(false);
    const probeA = dedup.probe({ toolName: 'read_file', args: { path: 'a' }, output: 'A', ok: true, turn: 5 });
    expect(probeA.hit).toBe(true);
  });

  it('命中次数与省下的字符累计进读数', () => {
    const dedup = new ReadResultDedup();
    commitRead(dedup, { output: 'x'.repeat(100) });
    dedup.probe({ toolName: 'read_file', args: { path: 'src/a.ts' }, output: 'x'.repeat(100), ok: true, turn: 2 });
    dedup.probe({ toolName: 'read_file', args: { path: 'src/a.ts' }, output: 'x'.repeat(100), ok: true, turn: 3 });
    const stats = dedup.stats();
    expect(stats.hits).toBe(2);
    expect(stats.savedChars).toBe(200);
    expect(formatDedupStats(stats)).toContain('命中 2 次');
    expect(formatDedupStats(stats)).toContain('省下 200 字符');
  });

  it('哈希把长度带上：截断后的同前缀不会撞上', () => {
    const short = hashOutput('abcdefgh');
    const truncated = hashOutput('abcdefgh'.slice(0, 7));
    expect(short).not.toBe(truncated);
    expect(short).toContain(':8');
    expect(truncated).toContain(':7');
  });

  it('嵌套参数对象走 JSON 原文，仍可稳定比较', () => {
    expect(fingerprintArgs({ glob: ['**/*.ts', '**/*.tsx'], opts: { ignore: ['node_modules'] } })).toBe(
      'glob=[**/*.ts,**/*.tsx]&opts={"ignore":["node_modules"]}',
    );
  });

  it('白名单就是那六枚只读工具，写类不在其中', () => {
    expect([...DEDUP_ELIGIBLE_TOOLS]).toEqual(['read_file', 'grep', 'glob', 'list_dir', 'git_status', 'git_diff']);
    expect(DEDUP_ELIGIBLE_TOOLS.includes('write_file')).toBe(false);
    expect(DEDUP_ELIGIBLE_TOOLS.includes('edit_file')).toBe(false);
  });

  it('实例之间互不可见：两个会话各记各的', () => {
    const a = new ReadResultDedup();
    const b = new ReadResultDedup();
    commitRead(a);
    const probe = b.probe({ toolName: 'read_file', args: { path: 'src/a.ts' }, output: 'line1\nline2', ok: true, turn: 2 });
    expect(probe.hit).toBe(false);
    expect(b.stats().records).toBe(0);
  });

  it('reset 之后指纹与计数都清零', () => {
    const dedup = new ReadResultDedup();
    commitRead(dedup);
    dedup.probe({ toolName: 'read_file', args: { path: 'src/a.ts' }, output: 'line1\nline2', ok: true, turn: 2 });
    dedup.reset();
    expect(dedup.stats()).toEqual({
      records: 0,
      hits: 0,
      savedChars: 0,
      eligibleTools: DEDUP_ELIGIBLE_TOOLS.length,
      unrecoverableRetreats: 0,
    });
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
