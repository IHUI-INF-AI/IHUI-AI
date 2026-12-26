// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * WP3 `/tree` 命令接线测试：直接调 handleSlashCommand，验证开分支/列支线/切换/摘要提示词
 * 与会话树落盘，钉住「纯函数好用但命令没接上」的假绿。
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ReplState } from '../src/commands/repl.js';
import type { ChatMessage } from '../src/commands/session.js';

vi.mock('../src/commands/agent.js', async (importOriginal) => {
  const orig = (await importOriginal()) as Record<string, unknown>;
  return { ...orig, sampleOneShotText: vi.fn() };
});

const { handleSlashCommand } = await import('../src/commands/repl.js');
const { createSession, loadSession } = await import('../src/commands/session.js');
const { sampleOneShotText } = await import('../src/commands/agent.js');
const mockedSample = vi.mocked(sampleOneShotText);

let dir = '';
let sessionsDir = '';
const savedEnv: Record<string, string | undefined> = {};

function makeState(): ReplState {
  const history: ChatMessage[] = [
    { id: 'm1', role: 'user', content: 'u1' },
    { id: 'm2', role: 'assistant', content: 'a1' },
    { id: 'm3', role: 'user', content: 'u2' },
    { id: 'm4', role: 'assistant', content: 'a2' },
  ];
  return {
    opts: { workspacePath: dir, modelId: 'test-model', modelChannel: 'platform' },
    history,
    session: createSession(dir, 'test-model', 'platform'),
  } as unknown as ReplState;
}

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-repl-tree-'));
  sessionsDir = path.join(dir, 'sessions');
  for (const k of ['IHUI_CLI_SESSIONS_DIR', 'IHUI_CLI_TURNS_DIR', 'IHUI_CLI_GOALS_DIR']) {
    savedEnv[k] = process.env[k];
  }
  process.env.IHUI_CLI_SESSIONS_DIR = sessionsDir;
  process.env.IHUI_CLI_TURNS_DIR = path.join(dir, 'turns');
  process.env.IHUI_CLI_GOALS_DIR = path.join(dir, 'goals');
});

afterEach(() => {
  vi.restoreAllMocks();
  for (const [k, v] of Object.entries(savedEnv)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

async function run(state: ReplState, command: string): Promise<string> {
  const logs: string[] = [];
  const spy = vi.spyOn(console, 'info').mockImplementation((...args: unknown[]) => {
    logs.push(args.map((a) => String(a)).join(' '));
  });
  await handleSlashCommand(command, state, {} as never);
  spy.mockRestore();
  return logs.join('\n');
}

describe('/tree 命令接线', () => {
  it('new 在指定消息处开分支并切换：当前历史回放到分叉点，原分支保留', async () => {
    const state = makeState();
    const out = await run(state, '/tree new 2 side');
    expect(out).toContain('side');
    expect(state.history.map((m) => m.content)).toEqual(['u1', 'a1']);
    expect(state.session?.tree?.branches.map((b) => b.name)).toEqual(['main', 'side']);
    expect(state.session?.tree?.activeBranchId).not.toBe('main');

    const back = await run(state, '/tree switch main');
    expect(back).toContain('main');
    expect(state.history.map((m) => m.content)).toEqual(['u1', 'a1', 'u2', 'a2']);
  });

  it('list 显示所有支线与消息数', async () => {
    const state = makeState();
    await run(state, '/tree new 2 side');
    const out = await run(state, '/tree list');
    expect(out).toContain('side');
    expect(out).toContain('main');
    expect(out).toMatch(/2\s*条消息/);
    expect(out).toMatch(/4\s*条消息/);
  });

  it('不带序号的 new 在当前分支末尾开分支；重名报错不改树', async () => {
    const state = makeState();
    await run(state, '/tree new fresh');
    expect(state.history.map((m) => m.content)).toEqual(['u1', 'a1', 'u2', 'a2']);
    expect(state.session?.tree?.activeBranchId).not.toBe('main');

    const dup = await run(state, '/tree new 1 fresh');
    expect(dup).toContain('已存在');
    expect(state.session?.tree?.branches).toHaveLength(2);
  });

  it('switch 未知支线报错且历史不变', async () => {
    const state = makeState();
    const out = await run(state, '/tree switch nope');
    expect(out).toContain('不存在');
    expect(state.history.map((m) => m.content)).toEqual(['u1', 'a1', 'u2', 'a2']);
  });

  it('merge 调用模型生成摘要并追加回主线，切到主线后摘要可见且落盘', async () => {
    const state = makeState();
    await run(state, '/tree new 2 side');
    mockedSample.mockReset();
    mockedSample.mockResolvedValue('  支线结论：改用方案 B。  ');
    const out = await run(state, '/tree merge side');
    expect(mockedSample).toHaveBeenCalledTimes(1);
    const call = mockedSample.mock.calls[0]?.[0];
    expect(call?.messages[0]?.content).toContain('【用户】u1');
    expect(call?.messages[0]?.content).toContain('请直接输出摘要正文');
    expect(out).toContain('已把支线「side」');
    expect(state.session?.tree?.activeBranchId).toBe('main');
    const last = state.history.at(-1);
    expect(last?.role).toBe('system');
    expect(last?.content).toContain('【支线「side」摘要】');
    expect(last?.content).toContain('支线结论：改用方案 B');
    expect(last?.content).not.toContain('  支线结论');
    expect(state.history.map((m) => m.content).slice(0, 4)).toEqual(['u1', 'a1', 'u2', 'a2']);

    const saved = loadSession(state.session!.id);
    expect(saved?.tree?.branches.find((b) => b.id === 'main')?.headId).toBe(last?.id);
    expect(saved?.history.at(-1)?.content).toContain('支线结论：改用方案 B');
  });

  it('merge 模型失败时明确报错且会话树与历史原样不动', async () => {
    const state = makeState();
    await run(state, '/tree new 2 side');
    const before = JSON.stringify(state.session?.tree);
    mockedSample.mockReset();
    mockedSample.mockRejectedValue(new Error('通道不可用'));
    const out = await run(state, '/tree merge side');
    expect(out).toContain('摘要生成失败');
    expect(out).toContain('通道不可用');
    expect(JSON.stringify(state.session?.tree)).toBe(before);
    expect(state.history.map((m) => m.content)).toEqual(['u1', 'a1']);
  });

  it('merge 模型返回空摘要时不写假摘要，树不动', async () => {
    const state = makeState();
    await run(state, '/tree new 2 side');
    const before = JSON.stringify(state.session?.tree);
    mockedSample.mockReset();
    mockedSample.mockResolvedValue('   \n  ');
    const out = await run(state, '/tree merge side');
    expect(out).toContain('空摘要');
    expect(JSON.stringify(state.session?.tree)).toBe(before);
  });

  it('merge 主线直接拒绝且不调用模型；未知支线报找不到', async () => {
    const state = makeState();
    mockedSample.mockReset();
    const mainOut = await run(state, '/tree merge');
    expect(mainOut).toContain('主线无需合并');
    expect(mockedSample).not.toHaveBeenCalled();

    const missingOut = await run(state, '/tree merge nope');
    expect(missingOut).toContain('找不到支线');
    expect(mockedSample).not.toHaveBeenCalled();
  });

  it('树随会话落盘：重新从磁盘读取会话仍带 tree 与分支', async () => {
    const state = makeState();
    await run(state, '/tree new 2 side');
    const saved = loadSession(state.session!.id);
    expect(saved?.tree?.branches.map((b) => b.name)).toEqual(['main', 'side']);
    expect(saved?.history.map((m) => m.content)).toEqual(['u1', 'a1']);
  });

  it('switch --summarize 折叠离开支线独有内容并追加到目标支线后切换', async () => {
    const state = makeState();
    await run(state, '/tree new 2 side');
    await run(state, '/tree switch main');
    mockedSample.mockReset();
    mockedSample.mockResolvedValue('  主线多出来的讨论结论。  ');
    const out = await run(state, '/tree switch side --summarize');
    expect(mockedSample).toHaveBeenCalledTimes(1);
    const prompt = mockedSample.mock.calls[0]?.[0]?.messages[0]?.content;
    expect(prompt).toContain('【用户】u2');
    expect(prompt).toContain('【助手】a2');
    expect(prompt).not.toContain('【用户】u1');
    expect(state.session?.tree?.activeBranchId).not.toBe('main');
    expect(state.history.map((m) => m.content)).toEqual([
      'u1',
      'a1',
      '【支线「main」摘要】\n主线多出来的讨论结论。',
    ]);
    expect(out).toContain('side');
    const main = state.session?.tree?.branches.find((b) => b.id === 'main');
    expect(main?.headId).toBe('n4');
  });

  it('switch --summarize 失败或空摘要时保持原分支不切换，不写假摘要', async () => {
    const state = makeState();
    await run(state, '/tree new 2 side');
    await run(state, '/tree switch main');
    const before = JSON.stringify(state.session?.tree);
    mockedSample.mockReset();
    mockedSample.mockRejectedValue(new Error('通道不可用'));
    const failed = await run(state, '/tree switch side --summarize');
    expect(failed).toContain('通道不可用');
    expect(state.session?.tree?.activeBranchId).toBe('main');
    expect(JSON.stringify(state.session?.tree)).toBe(before);
    mockedSample.mockResolvedValue('   ');
    const empty = await run(state, '/tree switch side --summarize');
    expect(empty).toContain('空摘要');
    expect(state.session?.tree?.activeBranchId).toBe('main');
    expect(JSON.stringify(state.session?.tree)).toBe(before);
  });

  it('未知子命令给出用法提示', async () => {
    const state = makeState();
    const out = await run(state, '/tree wat');
    expect(out).toContain('/tree new');
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
