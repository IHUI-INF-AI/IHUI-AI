// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第五十四轮测试：引用的可取回性闸。
 *
 * 分两层验：闸本身（六种不可取回形态各一条），以及它接到去重表上之后的行为
 * （不可取回时不折叠、记录被摘掉、退全量计数累加）。
 */

import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import {
  createArtifactRecoverability,
  describeUnrecoverable,
  nodeArtifactProbe,
  resolveWithinWorkspace,
  verifyArtifactRecoverable,
  type ArtifactProbe,
} from '../src/tools/artifact-recoverability.js';
import { ReadResultDedup, hashOutput } from '../src/tools/result-dedup.js';

const WS = path.resolve(os.tmpdir(), 'ihui-ws-fake');

function probeOf(map: Record<string, { size: number; isFile?: boolean; mtimeMs?: number }>): ArtifactProbe {
  return {
    stat(absPath) {
      const hit = map[absPath.replace(/\\/g, '/')] ?? map[absPath];
      if (!hit) return null;
      return { size: hit.size, isFile: hit.isFile ?? true, mtimeMs: hit.mtimeMs ?? 1_000 };
    },
  };
}

const NOW = () => 2_000;

describe('verifyArtifactRecoverable', () => {
  it('工作区内的非空普通文件 ⇒ ok', () => {
    const artifact = path.resolve(WS, '.ihui/artifacts/a1.txt');
    const verdict = verifyArtifactRecoverable('.ihui/artifacts/a1.txt', {
      workspacePath: WS,
      probe: probeOf({ [artifact]: { size: 128 } }),
      now: NOW,
    });
    expect(verdict.ok).toBe(true);
    expect(verdict.reason).toBe('ok');
  });

  it('用 .. 越出工作区 ⇒ outside-workspace', () => {
    const verdict = verifyArtifactRecoverable('../../etc/passwd', { workspacePath: WS, probe: probeOf({}) });
    expect(verdict.ok).toBe(false);
    expect(verdict.reason).toBe('outside-workspace');
  });

  it('绝对路径越界 ⇒ outside-workspace', () => {
    const outside = process.platform === 'win32' ? 'C:/Windows/win.ini' : '/etc/passwd';
    const verdict = verifyArtifactRecoverable(outside, { workspacePath: WS, probe: probeOf({}) });
    expect(verdict.ok).toBe(false);
    expect(verdict.reason).toBe('outside-workspace');
  });

  it('产物不存在 ⇒ missing', () => {
    const verdict = verifyArtifactRecoverable('.ihui/artifacts/gone.txt', { workspacePath: WS, probe: probeOf({}) });
    expect(verdict.reason).toBe('missing');
  });

  it('路径指向目录 ⇒ not-a-file', () => {
    const dir = path.resolve(WS, '.ihui/artifacts');
    const verdict = verifyArtifactRecoverable('.ihui/artifacts', {
      workspacePath: WS,
      probe: probeOf({ [dir]: { size: 64, isFile: false } }),
    });
    expect(verdict.reason).toBe('not-a-file');
  });

  it('0 字节产物 ⇒ empty（等于没落盘）', () => {
    const artifact = path.resolve(WS, '.ihui/a0.txt');
    const verdict = verifyArtifactRecoverable('.ihui/a0.txt', {
      workspacePath: WS,
      probe: probeOf({ [artifact]: { size: 0 } }),
    });
    expect(verdict.reason).toBe('empty');
  });

  it('超过保留期 ⇒ expired', () => {
    const artifact = path.resolve(WS, '.ihui/old.txt');
    const verdict = verifyArtifactRecoverable('.ihui/old.txt', {
      workspacePath: WS,
      probe: probeOf({ [artifact]: { size: 100, mtimeMs: 1_000 } }),
      ttlMs: 500,
      now: () => 5_000,
    });
    expect(verdict.reason).toBe('expired');
  });

  it('未过保留期 ⇒ 仍可回收', () => {
    const artifact = path.resolve(WS, '.ihui/young.txt');
    const verdict = verifyArtifactRecoverable('.ihui/young.txt', {
      workspacePath: WS,
      probe: probeOf({ [artifact]: { size: 100, mtimeMs: 1_000 } }),
      ttlMs: 10_000,
      now: () => 5_000,
    });
    expect(verdict.ok).toBe(true);
  });

  it('反斜杠相对路径也能正确解析（Windows 形状）', () => {
    const artifact = path.resolve(WS, '.ihui/artifacts/x.txt');
    const verdict = verifyArtifactRecoverable('.ihui\\artifacts\\x.txt', {
      workspacePath: WS,
      probe: probeOf({ [artifact]: { size: 10 } }),
      now: NOW,
    });
    expect(verdict.ok).toBe(true);
  });

  it('resolveWithinWorkspace 对工作区根自身判为越界（避免整目录当产物）', () => {
    const { inside } = resolveWithinWorkspace(WS, '.');
    expect(inside).toBe(false);
  });

  it('describeUnrecoverable 覆盖五种失败原因', () => {
    expect(describeUnrecoverable({ ok: false, reason: 'missing', absPath: '' })).toContain('不存在');
    expect(describeUnrecoverable({ ok: false, reason: 'expired', absPath: '' })).toContain('保留期');
    expect(describeUnrecoverable({ ok: false, reason: 'outside-workspace', absPath: '' })).toContain('越出工作区');
    expect(describeUnrecoverable({ ok: false, reason: 'not-a-file', absPath: '' })).toContain('不是普通文件');
    expect(describeUnrecoverable({ ok: false, reason: 'empty', absPath: '' })).toContain('0 字节');
  });

  it('真实磁盘：写入后可回收，删除后判 missing', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-recov-'));
    const file = path.join(dir, 'a.txt');
    fs.writeFileSync(file, 'hello', 'utf8');
    const can = createArtifactRecoverability({ workspacePath: dir, probe: nodeArtifactProbe() });
    expect(can(file)).toBe(true);
    fs.unlinkSync(file);
    expect(can(file)).toBe(false);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('接到去重表上的行为', () => {
  function commitOne(dedup: ReadResultDedup, output: string, turn = 1) {
    dedup.commit({
      toolName: 'read_file',
      args: { path: 'a.txt' },
      output,
      ok: true,
      turn,
      artifactPath: '.ihui/artifacts/a.txt@1',
      chars: output.length,
      lines: output.split('\n').length,
    });
  }

  it('产物取不回 ⇒ 不折叠、记录被摘掉、退全量计数 +1', () => {
    let alive = true;
    const dedup = new ReadResultDedup(200, { recoverable: () => alive });
    commitOne(dedup, 'body');

    const probe = dedup.probe({ toolName: 'read_file', args: { path: 'a.txt' }, output: 'body', ok: true, turn: 2 });
    expect(probe.hit).toBe(true);

    alive = false;
    const second = dedup.probe({ toolName: 'read_file', args: { path: 'a.txt' }, output: 'body', ok: true, turn: 3 });
    expect(second.hit).toBe(false);
    expect(second.reason).toBe('artifact-unrecoverable');
    expect(dedup.stats().records).toBe(0);
    expect(dedup.stats().unrecoverableRetreats).toBe(1);
  });

  it('摘掉之后重新登记，下一轮可再次命中', () => {
    let alive = false;
    const dedup = new ReadResultDedup(200, { recoverable: () => alive });
    commitOne(dedup, 'body');
    expect(dedup.probe({ toolName: 'read_file', args: { path: 'a.txt' }, output: 'body', ok: true, turn: 2 }).hit).toBe(false);

    alive = true;
    commitOne(dedup, 'body', 3);
    expect(dedup.probe({ toolName: 'read_file', args: { path: 'a.txt' }, output: 'body', ok: true, turn: 4 }).hit).toBe(true);
  });

  it('不注入 recoverable 时行为与旧版一致（命中不受影响）', () => {
    const dedup = new ReadResultDedup();
    commitOne(dedup, 'body');
    const probe = dedup.probe({ toolName: 'read_file', args: { path: 'a.txt' }, output: 'body', ok: true, turn: 2 });
    expect(probe.hit).toBe(true);
    expect(dedup.stats().unrecoverableRetreats).toBe(0);
  });

  it('内容哈希仍按长度区分（截断同前缀不撞）', () => {
    expect(hashOutput('abcdef')).not.toBe(hashOutput('abc'));
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
