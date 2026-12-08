// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第四十五轮：worker 池内 worktree 的产出收割。
 *
 * 这一轮要证明的是一条因果链，不是某个函数返回值：
 *   子代理在隔离工作区改了文件 → 进程退出 → **产出先落 artifacts** → 工作区再被回收。
 *
 * 所以测试里不 mock git，也不 mock 文件系统：临时目录里 init 一个真仓库，
 * 假 proc 只在"退出"这件事上替身（真 fork 会跑 agent loop，要模型凭据，不该进单测）。
 */

import { execFileSync } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { EventEmitter } from 'node:events';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { PassThrough } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';

import { SubagentWorkerPool, defaultWorkerPoolConfig } from '../src/subagents/worker-pool.js';

const GIT = process.env.IHUI_GIT_BIN ?? 'git';
const tempDirs: string[] = [];

function git(cwd: string, args: string[]): string {
  return execFileSync(GIT, args, { cwd, encoding: 'utf8' });
}

function makeRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-pool-harvest-'));
  tempDirs.push(dir);
  git(dir, ['init', '-q']);
  git(dir, ['config', 'user.email', 'test@ihui.local']);
  git(dir, ['config', 'user.name', 'test']);
  fs.writeFileSync(path.join(dir, 'README.md'), '# base\n', 'utf8');
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-qm', 'base']);
  return dir;
}

/** 只在"退出"这件事上替身的子进程 */
class FakeProc extends EventEmitter {
  pid = 4242;
  exitCode: number | null = null;
  signalCode: NodeJS.Signals | null = null;
  killed = false;
  connected = true;
  stdout = new PassThrough();
  stderr = new PassThrough();
  kill(): boolean {
    this.killed = true;
    return true;
  }
  send(_msg: unknown, cb?: (err?: Error | null) => void): boolean {
    cb?.(null);
    return true;
  }
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

/** 找到池刚建出来的那个隔离工作区（.worktrees 下唯一目录） */
function findWorktree(repo: string): string | null {
  const root = path.join(repo, '.worktrees');
  if (!fs.existsSync(root)) return null;
  const dirs = fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory());
  return dirs.length === 0 ? null : path.join(root, dirs[dirs.length - 1]!.name);
}

describe('worker 池的 worktree 收割', () => {
  it('隔离工作区里改的文件，进程退出后先进 artifacts 再回收工作区', async () => {
    const repo = makeRepo();
    const fake: FakeProc[] = [];

    const pool = new SubagentWorkerPool(
      defaultWorkerPoolConfig({ maxWorkers: 1, workspaceSourcePath: repo }),
      {
        forkImpl: (() => {
          // fork 发生时 createWorktree 已经跑完，工作区就在磁盘上
          const wt = findWorktree(repo);
          expect(wt).not.toBeNull();
          if (wt !== null) {
            fs.writeFileSync(path.join(wt, 'agent-output.ts'), 'export const answer = 42;\n', 'utf8');
            // 顺带改一个已跟踪文件，验证 modified 与 added 两类都进清单
            fs.writeFileSync(path.join(wt, 'README.md'), '# base\npool wrote this\n', 'utf8');
          }
          const proc = new FakeProc();
          fake.push(proc);
          setTimeout(() => {
            proc.stdout.write(`${JSON.stringify({ type: 'result', text: '改完了' })}\n`);
            proc.emit('exit', 0, null);
          }, 60);
          return proc as unknown as ChildProcess;
        }) as never,
      },
    );

    try {
      const resp = await pool.spawn({
        persona: 'coder',
        task: '写一个常量',
        isolation: 'worktree',
        timeoutSeconds: 5,
        workspacePath: repo,
      });
      const agentId = resp.subagentId;

      // ① 产出落盘
      const artifactDir = path.join(repo, '.ihui-agent', 'subagent-artifacts', agentId);
      expect(fs.existsSync(path.join(artifactDir, 'changes.json'))).toBe(true);
      expect(fs.existsSync(path.join(artifactDir, 'changes.patch'))).toBe(true);
      const manifest = JSON.parse(
        fs.readFileSync(path.join(artifactDir, 'changes.json'), 'utf8'),
      ) as { changes: Array<{ path: string; status: string }>; applySafe: boolean };
      const paths = manifest.changes.map((c) => c.path).sort();
      expect(paths).toEqual(['README.md', 'agent-output.ts']);
      expect(manifest.changes.find((c) => c.path === 'agent-output.ts')?.status).toBe('added');
      expect(manifest.applySafe).toBe(true);

      // ② 工作区被回收（否则就是磁盘泄漏）
      expect(fs.existsSync(path.join(repo, '.worktrees', agentId))).toBe(false);

      // ③ 结论进了 response（子代理只改文件不说话时，这一行是它唯一的交付说明）
      expect(resp.output ?? '').toContain('收割');
    } finally {
      await pool.shutdown();
    }
  });

  it('收割不可用（非 git 目录）时不阻塞退出，也不冒充有产出', async () => {
    const plain = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-pool-nogit-'));
    tempDirs.push(plain);
    let fake: FakeProc | undefined;

    const pool = new SubagentWorkerPool(
      defaultWorkerPoolConfig({ maxWorkers: 1, workspaceSourcePath: plain }),
      {
        forkImpl: (() => {
          const proc = new FakeProc();
          fake = proc;
          setTimeout(() => proc.emit('exit', 0, null), 30);
          return proc as never;
        }) as never,
      },
    );

    try {
      const resp = await pool.spawn({
        persona: 'coder',
        task: '什么也不做',
        isolation: 'worktree',
        timeoutSeconds: 5,
        workspacePath: plain,
      });
      // 建 worktree 就会失败（非仓库）⇒ 该请求直接 failed，不假装跑过
      expect(resp.status).toBe('failed');
      expect(resp.error ?? '').toContain('worktree creation failed');
      expect(fake).toBeUndefined();
      expect(fs.existsSync(path.join(plain, '.ihui-agent'))).toBe(false);
    } finally {
      await pool.shutdown();
    }
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
