// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 子代理双向消息守门（2026-11-30）。
 *
 * 两个方向各钉一条：
 *  - 主 → 子：`sendFollowup` 投递 `{type:'followup'}`，未知/已退出的 id 必须**明确报错**
 *    而不是静默丢弃（静默丢指令 = 主 agent 以为交代了、子代理从没收到）；
 *  - 子 → 主：progress IPC 折成 `SubagentProgressEvent` 进终态 `progress`，且**有界**
 *    （12 条上限），不能因为子代理跑得久把主进程内存撑大。
 *
 * 全程注入 forkImpl 假 proc，不派生真实子进程。
 */

import { describe, expect, it } from 'vitest';
import { EventEmitter } from 'node:events';
import type { ChildProcess } from 'node:child_process';
import {
  SubagentWorkerPool,
  defaultWorkerPoolConfig,
  findLiveSubagentPool,
  sendSubagentFollowup,
} from '../src/subagents/worker-pool.js';
import type { SubagentSpawnRequest } from '@ihui/types';

class FakeProc extends EventEmitter {
  killed = 0;
  connected = true;
  exitCode: number | null = null;
  readonly sent: unknown[] = [];
  constructor(readonly pid: number) {
    super();
  }
  send(msg: unknown): boolean {
    this.sent.push(msg);
    return true;
  }
  kill(): boolean {
    this.killed += 1;
    queueMicrotask(() => this.emit('exit', 0, null));
    return true;
  }
}

function makeHarness(maxWorkers = 1): { pool: SubagentWorkerPool; procs: FakeProc[] } {
  const procs: FakeProc[] = [];
  const pool = new SubagentWorkerPool(defaultWorkerPoolConfig({ maxWorkers }), {
    forkImpl: () => {
      const proc = new FakeProc(5100 + procs.length);
      procs.push(proc);
      return proc as unknown as ChildProcess;
    },
  });
  return { pool, procs };
}

const REQ: SubagentSpawnRequest = { persona: 'coder', task: '夹具任务' };

async function settleTurns(rounds = 4): Promise<void> {
  for (let i = 0; i < rounds; i += 1) await new Promise((resolve) => setTimeout(resolve, 5));
}

describe('双向消息：主 → 子（sendFollowup）', () => {
  it('运行中投递成功，帧形状是 {type:followup, text}', async () => {
    const { pool, procs } = makeHarness();
    const spawned = pool.spawn(REQ);
    await settleTurns();
    const id = pool.activeSubagentIds()[0]!;
    const sent = pool.sendFollowup(id, '  顺便把测试也补了  ');
    expect(sent.ok).toBe(true);
    expect(procs[0]!.sent.at(-1)).toEqual({ type: 'followup', text: '顺便把测试也补了' });
    await pool.shutdown();
    await expect(spawned).resolves.toBeDefined();
  });

  it('未知 id ⇒ 明确失败（不静默丢弃）', () => {
    const { pool } = makeHarness();
    const sent = pool.sendFollowup('sa_does_not_exist', 'hello');
    expect(sent.ok).toBe(false);
    expect(sent.reason).toContain('不在本池');
  });

  it('空指令 ⇒ 拒绝（空话不许进队列）', async () => {
    const { pool } = makeHarness();
    const spawned = pool.spawn(REQ);
    await settleTurns();
    const id = pool.activeSubagentIds()[0]!;
    expect(pool.sendFollowup(id, '   ').ok).toBe(false);
    await pool.shutdown();
    await expect(spawned).resolves.toBeDefined();
  });

  it('全局出口按 subagentId 找到活池；池 shutdown 后不再命中', async () => {
    const { pool } = makeHarness();
    const spawned = pool.spawn(REQ);
    await settleTurns();
    const id = pool.activeSubagentIds()[0]!;
    expect(findLiveSubagentPool(id)).toBe(pool);
    expect(sendSubagentFollowup(id, '继续').ok).toBe(true);
    await pool.shutdown();
    await expect(spawned).resolves.toBeDefined();
    expect(findLiveSubagentPool(id)).toBeUndefined();
    expect(sendSubagentFollowup(id, '继续').ok).toBe(false);
  });
});

describe('双向消息：子 → 主（progress 上报）', () => {
  it('progress IPC 折成 SubagentProgressEvent，进终态 progress', async () => {
    const { pool, procs } = makeHarness();
    const spawned = pool.spawn(REQ);
    await settleTurns();
    procs[0]!.emit('message', { type: 'progress', tool: 'read_file', call: 1, at: Date.now() });
    procs[0]!.emit('message', { type: 'progress', tool: 'edit_file', call: 2, at: Date.now() });
    procs[0]!.emit('exit', 0, null);
    const response = await spawned;
    expect(response.progress).toHaveLength(2);
    expect(response.progress![0]!.phase).toBe('tool_call');
    expect(response.progress![1]!.tool).toBe('edit_file');
    expect(response.progress![1]!.iteration).toBe(2);
    await pool.shutdown();
  });

  it('进度有界 12 条：跑 20 次只留最近 12 条', async () => {
    const { pool, procs } = makeHarness();
    const spawned = pool.spawn(REQ);
    await settleTurns();
    for (let call = 1; call <= 20; call += 1) {
      procs[0]!.emit('message', { type: 'progress', tool: `tool_${call}`, call, at: Date.now() });
    }
    procs[0]!.emit('exit', 0, null);
    const response = await spawned;
    expect(response.progress).toHaveLength(12);
    expect(response.progress![11]!.tool).toBe('tool_20');
    await pool.shutdown();
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
