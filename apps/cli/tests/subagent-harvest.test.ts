// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第四十三轮：worktree 产出收割。
 *
 * 用真实 git 仓库做（临时目录里 init + worktree add），不 mock git —— 这一层要验的正是
 * "git 到底怎么判"，mock 掉了就只剩自说自话。断言分两类：
 *   ① 纯函数（porcelain 解析 / 状态归类 / 父侧对照）；
 *   ② 端到端（真改文件 → 收割 → patch 能在父工作区 apply）。
 */

import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import {
  classifyStatus,
  conflictOf,
  formatHarvestLine,
  harvestWorktreeChanges,
  MAX_HARVEST_PATCH_BYTES,
  parentStateOf,
  parsePorcelainZ,
} from '../src/subagents/worktree-harvest.js';

const GIT = process.env.IHUI_GIT_BIN ?? 'git';

const cleanups: Array<() => void> = [];

afterEach(() => {
  while (cleanups.length > 0) {
    const fn = cleanups.pop();
    try {
      fn?.();
    } catch {
      // 清理失败不影响断言结论
    }
  }
});

function git(cwd: string, args: string[]): string {
  return execFileSync(GIT, args, { cwd, encoding: 'utf8' });
}

interface Sandbox {
  source: string;
  worktree: string;
  agentId: string;
}

/** 建一个真实仓库 + 一个真实 worktree（分支 sub/<id>，基线是首个 commit） */
function sandbox(): Sandbox {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-harvest-'));
  const source = path.join(root, 'repo');
  fs.mkdirSync(source);
  git(source, ['init', '-q']);
  git(source, ['config', 'user.email', 'test@ihui.local']);
  git(source, ['config', 'user.name', 'ihui-test']);
  git(source, ['config', 'commit.gpgsign', 'false']);
  fs.writeFileSync(path.join(source, 'README.md'), 'base\n', 'utf8');
  git(source, ['add', '-A']);
  git(source, ['commit', '-q', '-m', 'base']);

  const worktree = path.join(root, 'wt');
  const agentId = 'agent-1';
  git(source, ['worktree', 'add', '-q', '-b', `sub/${agentId}`, worktree, 'HEAD']);

  cleanups.push(() => {
    try {
      fs.rmSync(root, { recursive: true, force: true });
    } catch {
      // 目录可能已被 git 挪走
    }
  });

  return { source, worktree, agentId };
}

describe('纯函数：porcelain 解析与状态归类', () => {
  it('解析普通行与重命名行（-z 的 NUL 分隔 + 原路径）', () => {
    const raw = ' M src/a.ts\0?? new.md\0R  src/b.ts\0src/old.ts\0';
    const rows = parsePorcelainZ(raw);
    expect(rows.map((row) => row.path)).toEqual(['src/a.ts', 'new.md', 'src/b.ts']);
    expect(rows[2]!.from).toBe('src/old.ts');
  });

  it('含空格的路径不做引号转义', () => {
    const rows = parsePorcelainZ(' M docs/设计 文档.md\0');
    expect(rows[0]!.path).toBe('docs/设计 文档.md');
  });

  it('状态归类：untracked 算新增，删除优先，重命名单独一档', () => {
    expect(classifyStatus({ x: '?', y: '?', path: 'a' })).toBe('added');
    expect(classifyStatus({ x: 'A', y: ' ', path: 'a' })).toBe('added');
    expect(classifyStatus({ x: 'M', y: ' ', path: 'a' })).toBe('modified');
    expect(classifyStatus({ x: ' ', y: 'M', path: 'a' })).toBe('modified');
    expect(classifyStatus({ x: 'D', y: ' ', path: 'a' })).toBe('deleted');
    expect(classifyStatus({ x: 'R', y: ' ', path: 'a' })).toBe('renamed');
  });

  it('父侧对照：未动 / 动过 / 已删 / 新增撞已有', () => {
    const source = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-parent-'));
    cleanups.push(() => fs.rmSync(source, { recursive: true, force: true }));
    fs.writeFileSync(path.join(source, 'exists.md'), 'x', 'utf8');

    expect(
      parentStateOf({ relativePath: 'exists.md', sourcePath: source, childStatus: 'modified', parentDirty: new Set() }),
    ).toBe('untouched');
    expect(
      parentStateOf({
        relativePath: 'exists.md',
        sourcePath: source,
        childStatus: 'modified',
        parentDirty: new Set(['exists.md']),
      }),
    ).toBe('modified');
    expect(
      parentStateOf({
        relativePath: 'gone.md',
        sourcePath: source,
        childStatus: 'deleted',
        parentDirty: new Set(['gone.md']),
      }),
    ).toBe('deleted');
    expect(
      parentStateOf({ relativePath: 'exists.md', sourcePath: source, childStatus: 'added', parentDirty: new Set() }),
    ).toBe('already_exists');
  });

  it('冲突判定与父侧对照一一对应', () => {
    expect(conflictOf({ path: 'a', status: 'modified', binary: false, diffBytes: 1, parentState: 'modified' })).toBe(
      'both_modified',
    );
    expect(conflictOf({ path: 'a', status: 'modified', binary: false, diffBytes: 1, parentState: 'deleted' })).toBe(
      'parent_deleted',
    );
    expect(conflictOf({ path: 'a', status: 'added', binary: false, diffBytes: 1, parentState: 'already_exists' })).toBe(
      'parent_file_exists',
    );
    expect(conflictOf({ path: 'a', status: 'modified', binary: false, diffBytes: 1, parentState: 'untouched' })).toBeNull();
  });
});

describe('端到端：真实 worktree 收割', () => {
  it('干净 worktree：零改动，明确出声（不假装有产出）', () => {
    const box = sandbox();
    const result = harvestWorktreeChanges({
      worktreePath: box.worktree,
      sourcePath: box.source,
      agentId: box.agentId,
    });
    expect(result.ok).toBe(true);
    expect(result.changes).toEqual([]);
    expect(result.patchPath).toBeNull();
    expect(result.notes.join('|')).toContain('干净');
    expect(formatHarvestLine(result)).toContain('无改动');
  });

  it('改一个文件：patch 落盘，父工作区 apply --check 通过', () => {
    const box = sandbox();
    fs.writeFileSync(path.join(box.worktree, 'README.md'), 'base\nsubagent line\n', 'utf8');
    const result = harvestWorktreeChanges({
      worktreePath: box.worktree,
      sourcePath: box.source,
      agentId: box.agentId,
    });
    expect(result.ok).toBe(true);
    expect(result.changes.map((change) => change.path)).toEqual(['README.md']);
    expect(result.changes[0]!.status).toBe('modified');
    expect(result.patchPath).not.toBeNull();
    expect(result.applyCheckStatus).toBe(0);
    expect(result.applySafe).toBe(true);
    expect(result.applyCommand).toContain('git apply');
    expect(fs.readFileSync(result.patchPath!, 'utf8')).toContain('subagent line');
    // 摘要里给出了改动与回灌命令
    const summary = fs.readFileSync(result.summaryPath!, 'utf8');
    expect(summary).toContain('README.md');
    expect(summary).toContain('git apply');
  });

  it('新增文件与删除文件都进 patch（untracked 不是瞎子）', () => {
    const box = sandbox();
    fs.writeFileSync(path.join(box.worktree, 'fresh.md'), '新文件\n', 'utf8');
    fs.rmSync(path.join(box.worktree, 'README.md'));
    const result = harvestWorktreeChanges({
      worktreePath: box.worktree,
      sourcePath: box.source,
      agentId: box.agentId,
    });
    const byPath = new Map(result.changes.map((change) => [change.path, change.status]));
    expect(byPath.get('fresh.md')).toBe('added');
    expect(byPath.get('README.md')).toBe('deleted');
    expect(fs.readFileSync(result.patchPath!, 'utf8')).toContain('fresh.md');
    expect(result.applySafe).toBe(true);
  });

  it('父也改了同一文件：判 both_modified，不自动回灌', () => {
    const box = sandbox();
    fs.writeFileSync(path.join(box.worktree, 'README.md'), 'base\nsub\n', 'utf8');
    // 父工作区同时改了它
    fs.writeFileSync(path.join(box.source, 'README.md'), 'base\nparent\n', 'utf8');
    const result = harvestWorktreeChanges({
      worktreePath: box.worktree,
      sourcePath: box.source,
      agentId: box.agentId,
    });
    expect(result.conflicts).toEqual([{ path: 'README.md', reason: 'both_modified' }]);
    expect(result.applySafe).toBe(false);
    expect(result.applyCheckStatus).toBeNull();
    // patch 仍然产出（供人看），只是不给"可安全回灌"的结论
    expect(result.patchPath).not.toBeNull();
    expect(formatHarvestLine(result)).toContain('不可自动回灌');
  });

  it('子代理新增撞上父侧已有同名文件：判 parent_file_exists', () => {
    const box = sandbox();
    fs.writeFileSync(path.join(box.worktree, 'conflict.md'), 'sub\n', 'utf8');
    fs.writeFileSync(path.join(box.source, 'conflict.md'), 'parent\n', 'utf8');
    const result = harvestWorktreeChanges({
      worktreePath: box.worktree,
      sourcePath: box.source,
      agentId: box.agentId,
    });
    expect(result.conflicts).toEqual([{ path: 'conflict.md', reason: 'parent_file_exists' }]);
    expect(result.applySafe).toBe(false);
  });

  it('patch 超上限：只留清单，明说没产出 patch', () => {
    const box = sandbox();
    fs.writeFileSync(path.join(box.worktree, 'README.md'), `${'x'.repeat(400)}\n`, 'utf8');
    const result = harvestWorktreeChanges({
      worktreePath: box.worktree,
      sourcePath: box.source,
      agentId: box.agentId,
      maxPatchBytes: 200,
    });
    expect(result.patchPath).toBeNull();
    expect(result.notes.join('|')).toContain('超过上限');
    expect(result.applySafe).toBe(false);
    expect(MAX_HARVEST_PATCH_BYTES).toBeGreaterThan(200);
  });

  it('worktree 不存在：ok=false 且带原因（不是"零改动"）', () => {
    const result = harvestWorktreeChanges({
      worktreePath: path.join(os.tmpdir(), 'ihui-does-not-exist-xyz'),
      sourcePath: os.tmpdir(),
      agentId: 'ghost',
    });
    expect(result.ok).toBe(false);
    expect(result.error).toContain('worktree 不存在');
    expect(formatHarvestLine(result)).toContain('收割失败');
  });

  it('产物落在 .ihui-agent/subagent-artifacts/<id>/ 下', () => {
    const box = sandbox();
    fs.writeFileSync(path.join(box.worktree, 'README.md'), 'base\nx\n', 'utf8');
    const result = harvestWorktreeChanges({
      worktreePath: box.worktree,
      sourcePath: box.source,
      agentId: box.agentId,
    });
    const expectedDir = path.join(box.source, '.ihui-agent', 'subagent-artifacts', box.agentId);
    expect(result.manifestPath).toBe(path.join(expectedDir, 'changes.json'));
    expect(fs.existsSync(result.manifestPath!)).toBe(true);
    expect(fs.existsSync(result.summaryPath!)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(result.manifestPath!, 'utf8'));
    expect(manifest.applySafe).toBe(true);
    expect(manifest.changes[0].path).toBe('README.md');
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
