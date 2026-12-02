// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第四十四轮：扇出产出合并计划。
 *
 * 这一层不碰 git —— 判据全是"磁盘上已有的 manifest 摆在一起会怎样"，
 * 所以测试直接造 artifacts 目录，用真实文件系统（不 mock fs）。
 * 真实 git 的那半截在 subagent-harvest.test.ts 里已经验过。
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import {
  findOverlaps,
  formatMergePlanLine,
  loadArtifacts,
  planMerge,
  renderMergePlan,
  writeMergePlan,
} from '../src/subagents/merge-plan.js';
import type { HarvestChange, HarvestConflict } from '../src/subagents/worktree-harvest.js';

const tempDirs: string[] = [];

function makeSource(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-merge-plan-'));
  tempDirs.push(dir);
  return dir;
}

interface ArtifactSpec {
  agentId: string;
  changes: Array<Pick<HarvestChange, 'path'> & Partial<HarvestChange>>;
  conflicts?: HarvestConflict[];
  applySafe?: boolean;
  /** false ⇒ 不写 changes.patch（模拟补丁被删/为空） */
  withPatch?: boolean;
}

function writeArtifact(source: string, spec: ArtifactSpec): void {
  const dir = path.join(source, '.ihui-agent', 'subagent-artifacts', spec.agentId);
  fs.mkdirSync(dir, { recursive: true });
  const manifest = {
    ok: true,
    agentId: spec.agentId,
    base: 'deadbeef',
    changes: spec.changes.map((change) => ({
      status: 'modified',
      binary: false,
      diffBytes: 12,
      parentState: 'untouched',
      ...change,
    })),
    conflicts: spec.conflicts ?? [],
    applySafe: spec.applySafe ?? true,
  };
  fs.writeFileSync(path.join(dir, 'changes.json'), JSON.stringify(manifest, null, 2), 'utf8');
  if (spec.withPatch !== false) {
    fs.writeFileSync(path.join(dir, 'changes.patch'), 'diff --git a/x b/x\n', 'utf8');
  }
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('loadArtifacts', () => {
  it('目录不存在时返回空数组', () => {
    expect(loadArtifacts(makeSource())).toEqual([]);
  });

  it('按 agentId 稳定排序，不依赖 readdir 顺序', () => {
    const source = makeSource();
    writeArtifact(source, { agentId: 'zeta', changes: [{ path: 'z.ts' }] });
    writeArtifact(source, { agentId: 'alpha', changes: [{ path: 'a.ts' }] });
    writeArtifact(source, { agentId: 'mike', changes: [{ path: 'm.ts' }] });
    expect(loadArtifacts(source).map((item) => item.agentId)).toEqual(['alpha', 'mike', 'zeta']);
  });

  it('manifest 里有改动但没有 patch 文件 ⇒ patchPath 为 null', () => {
    const source = makeSource();
    writeArtifact(source, { agentId: 'empty', changes: [{ path: 'a.ts' }], withPatch: false });
    const [artifact] = loadArtifacts(source);
    expect(artifact?.patchPath).toBeNull();
    expect(artifact?.changes).toHaveLength(1);
  });

  it('没有 manifest 的目录不当作产出', () => {
    const source = makeSource();
    fs.mkdirSync(path.join(source, '.ihui-agent', 'subagent-artifacts', 'junk'), { recursive: true });
    expect(loadArtifacts(source)).toEqual([]);
  });
});

describe('findOverlaps', () => {
  it('两份改同一路径 ⇒ 一条重叠，点名两家', () => {
    const source = makeSource();
    writeArtifact(source, { agentId: 'a1', changes: [{ path: 'src/shared.ts' }] });
    writeArtifact(source, { agentId: 'b2', changes: [{ path: 'src/shared.ts' }] });
    const overlaps = findOverlaps(loadArtifacts(source));
    expect(overlaps).toHaveLength(1);
    expect(overlaps[0]?.path).toBe('src/shared.ts');
    expect(overlaps[0]?.agents).toEqual(['a1', 'b2']);
  });

  it('各改各的 ⇒ 零重叠', () => {
    const source = makeSource();
    writeArtifact(source, { agentId: 'a1', changes: [{ path: 'src/one.ts' }] });
    writeArtifact(source, { agentId: 'b2', changes: [{ path: 'src/two.ts' }] });
    expect(findOverlaps(loadArtifacts(source))).toEqual([]);
  });

  it('同一路径在三家里出现 ⇒ 三家的名字都在，且语义合并', () => {
    const source = makeSource();
    writeArtifact(source, { agentId: 'a1', changes: [{ path: 'f.ts' }] });
    writeArtifact(source, { agentId: 'b2', changes: [{ path: 'f.ts' }] });
    writeArtifact(source, {
      agentId: 'c3',
      changes: [{ path: 'f.ts', status: 'added' }],
    });
    const [overlap] = findOverlaps(loadArtifacts(source));
    expect(overlap?.agents).toEqual(['a1', 'b2', 'c3']);
    expect(overlap?.kinds).toContain('added');
  });
});

describe('planMerge', () => {
  it('两份互不重叠 ⇒ 全部可合，且给出顺序', () => {
    const source = makeSource();
    writeArtifact(source, { agentId: 'b2', changes: [{ path: 'src/two.ts' }] });
    writeArtifact(source, { agentId: 'a1', changes: [{ path: 'src/one.ts' }] });
    const plan = planMerge(loadArtifacts(source));
    expect(plan.canApplyAll).toBe(true);
    expect(plan.order).toEqual(['a1', 'b2']);
    expect(plan.blocked).toEqual([]);
    expect(plan.overlaps).toEqual([]);
  });

  it('两份撞同一文件 ⇒ 两份都阻断（不能替人选谁为准）', () => {
    const source = makeSource();
    writeArtifact(source, { agentId: 'a1', changes: [{ path: 'src/shared.ts' }] });
    writeArtifact(source, { agentId: 'b2', changes: [{ path: 'src/shared.ts' }] });
    const plan = planMerge(loadArtifacts(source));
    expect(plan.canApplyAll).toBe(false);
    expect(plan.applicable).toEqual([]);
    expect(plan.blocked.map((item) => item.agentId)).toEqual(['a1', 'b2']);
    for (const block of plan.blocked) {
      expect(block.reasons.join('')).toContain('src/shared.ts');
    }
  });

  it('一份自身带父区冲突 ⇒ 只阻断那份，另一份照常可合', () => {
    const source = makeSource();
    writeArtifact(source, { agentId: 'a1', changes: [{ path: 'src/one.ts' }] });
    writeArtifact(source, {
      agentId: 'b2',
      changes: [{ path: 'src/two.ts' }],
      conflicts: [{ path: 'src/two.ts', reason: 'both_modified' }],
      applySafe: false,
    });
    const plan = planMerge(loadArtifacts(source));
    expect(plan.canApplyAll).toBe(false);
    expect(plan.applicable).toEqual(['a1']);
    expect(plan.blocked).toHaveLength(1);
    expect(plan.blocked[0]?.agentId).toBe('b2');
    expect(plan.blocked[0]?.reasons.join('')).toContain('both_modified');
  });

  it('没有 patch 的产出即便改动清单干净也不能合', () => {
    const source = makeSource();
    writeArtifact(source, { agentId: 'a1', changes: [{ path: 'src/one.ts' }] });
    writeArtifact(source, { agentId: 'b2', changes: [{ path: 'src/two.ts' }], withPatch: false });
    const plan = planMerge(loadArtifacts(source));
    expect(plan.applicable).toEqual(['a1']);
    expect(plan.blocked[0]?.reasons.join('')).toContain('没有可应用的补丁');
  });

  it('一条阻断把全部理由列出来，不只报第一条', () => {
    const source = makeSource();
    writeArtifact(source, { agentId: 'a1', changes: [{ path: 'src/shared.ts' }] });
    writeArtifact(source, {
      agentId: 'b2',
      changes: [{ path: 'src/shared.ts' }],
      conflicts: [{ path: 'src/shared.ts', reason: 'both_modified' }],
      applySafe: false,
      withPatch: false,
    });
    const plan = planMerge(loadArtifacts(source));
    const block = plan.blocked.find((item) => item.agentId === 'b2');
    expect(block?.reasons).toHaveLength(3);
    expect(block?.reasons.join('')).toContain('没有可应用的补丁');
    expect(block?.reasons.join('')).toContain('both_modified');
    expect(block?.reasons.join('')).toContain('同一批路径');
  });

  it('空目录 ⇒ 不可合且给出说明', () => {
    const plan = planMerge(loadArtifacts(makeSource()));
    expect(plan.artifacts).toEqual([]);
    expect(plan.canApplyAll).toBe(false);
    expect(plan.notes.join('')).toContain('没有找到任何已收割的产出');
  });
});

describe('renderMergePlan / writeMergePlan / formatMergePlanLine', () => {
  it('计划文本含建议顺序与阻断原因', () => {
    const source = makeSource();
    writeArtifact(source, { agentId: 'a1', changes: [{ path: 'src/one.ts' }] });
    writeArtifact(source, { agentId: 'b2', changes: [{ path: 'src/two.ts' }], withPatch: false });
    const text = renderMergePlan(planMerge(loadArtifacts(source)));
    expect(text).toContain('扇出产出合并计划');
    expect(text).toContain('建议顺序');
    expect(text).toContain('git apply');
    expect(text).toContain('阻断');
    expect(text).toContain('没有可应用的补丁');
  });

  it('落盘两份文件且 JSON 可回读', () => {
    const source = makeSource();
    writeArtifact(source, { agentId: 'a1', changes: [{ path: 'src/one.ts' }] });
    const plan = planMerge(loadArtifacts(source));
    const written = writeMergePlan(source, plan);
    expect(fs.existsSync(written.jsonPath)).toBe(true);
    expect(fs.existsSync(written.markdownPath)).toBe(true);
    const parsed = JSON.parse(fs.readFileSync(written.jsonPath, 'utf8')) as { canApplyAll: boolean };
    expect(parsed.canApplyAll).toBe(true);
    expect(fs.readFileSync(written.markdownPath, 'utf8')).toContain('扇出产出合并计划');
  });

  it('一行结论三态：无产出 / 全可合 / 有阻断', () => {
    const empty = planMerge([]);
    expect(formatMergePlanLine(empty)).toContain('无需合并');

    const source = makeSource();
    writeArtifact(source, { agentId: 'a1', changes: [{ path: 'src/one.ts' }] });
    writeArtifact(source, { agentId: 'b2', changes: [{ path: 'src/two.ts' }] });
    const ok = planMerge(loadArtifacts(source));
    expect(formatMergePlanLine(ok)).toContain('a1 → b2');

    const blockedSource = makeSource();
    writeArtifact(blockedSource, { agentId: 'a1', changes: [{ path: 'src/shared.ts' }] });
    writeArtifact(blockedSource, { agentId: 'b2', changes: [{ path: 'src/shared.ts' }] });
    const blocked = planMerge(loadArtifacts(blockedSource));
    expect(formatMergePlanLine(blocked)).toContain('阻断');
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
