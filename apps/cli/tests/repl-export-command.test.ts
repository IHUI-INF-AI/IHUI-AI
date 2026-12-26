// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


/**
 * `/export` REPL 命令接线测试：复用既有 ShareManager，把当前会话快照导出为
 * Markdown / HTML / JSON 文件并返回本地短链；非法格式明确拒绝，不落任何文件。
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ReplState } from '../src/commands/repl.js';
import type { ChatMessage } from '../src/commands/session.js';

const { handleSlashCommand } = await import('../src/commands/repl.js');
const { createSession, loadSession } = await import('../src/commands/session.js');
const { listSessions: listSessionStates, loadSession: loadSessionState } = await import('../src/sessions/index.js');

let dir = '';
const savedEnv: Record<string, string | undefined> = {};

function makeState(): ReplState {
  const history: ChatMessage[] = [
    { id: 'm1', role: 'user', content: '帮我看下导出功能' },
    { id: 'm2', role: 'assistant', content: '已经支持导出。' },
  ];
  return {
    opts: { workspacePath: dir, modelId: 'test-model', modelChannel: 'platform' },
    history,
    session: createSession(dir, 'test-model', 'platform'),
    rewindStack: [],
    toolLog: [],
    toolResultMetadata: {},
    queueInterruptOnce: false,
  } as unknown as ReplState;
}

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-repl-export-'));
  for (const k of ['IHUI_CLI_SESSIONS_DIR', 'IHUI_CLI_TURNS_DIR', 'IHUI_CLI_GOALS_DIR', 'IHUI_SESSION_STATE_DIR']) {
    savedEnv[k] = process.env[k];
  }
  process.env.IHUI_CLI_SESSIONS_DIR = path.join(dir, 'sessions');
  process.env.IHUI_SESSION_STATE_DIR = path.join(dir, 'states');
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

describe('/export 命令接线', () => {
  it('/clone 复制当前历史与会话树到新会话，不改当前会话', async () => {
    const state = makeState();
    await run(state, '/tree new 1 side');
    const originalId = state.session!.id;
    const out = await run(state, '/clone');
    const match = /新会话[：:]\s*([^\s（(]+)/.exec(out);
    expect(match?.[1]).toBeTruthy();
    const copiedId = match![1]!;
    expect(copiedId).not.toBe(originalId);
    const copied = loadSession(copiedId);
    expect(copied?.history.map((m) => m.content)).toEqual(['帮我看下导出功能']);
    expect(copied?.tree?.branches.map((b) => b.name)).toEqual(['main', 'side']);
    expect(copied?.tree?.branches.find((b) => b.id === copied.tree?.activeBranchId)?.name).toBe('side');
    expect(state.session!.id).toBe(originalId);
  });
  it('默认导出 Markdown 并先把当前 REPL 历史同步落盘', async () => {
    const state = makeState();
    const out = await run(state, '/export');
    expect(out).toContain('已导出');
    expect(out).toContain('file://');
    const saved = loadSession(state.session!.id);
    expect(saved?.history.map((m) => m.content)).toEqual(['帮我看下导出功能', '已经支持导出。']);
    const files = fs.readdirSync(path.join(dir, '.ihui-agent', 'shared'));
    expect(files.some((f) => f.endsWith('.md'))).toBe(true);
  });

  it('支持显式 html 格式并生成对应文件', async () => {
    const state = makeState();
    const out = await run(state, '/export html');
    expect(out).toContain('file://');
    const files = fs.readdirSync(path.join(dir, '.ihui-agent', 'shared'));
    expect(files.some((f) => f.endsWith('.html'))).toBe(true);
  });

  it('非法格式明确报错且不创建快照目录', async () => {
    const state = makeState();
    const out = await run(state, '/export pdf');
    expect(out).toContain('不支持');
    expect(out).toContain('markdown|html|json');
    expect(fs.existsSync(path.join(dir, '.ihui-agent', 'shared'))).toBe(false);
  });
});

describe('/name 会话命名', () => {
  it('未命名时提示设置，命名后落盘并可在 /name 回显', async () => {
    const state = makeState();
    const before = await run(state, '/name');
    expect(before).toContain('尚未命名');

    const setOut = await run(state, '/name 排查导出问题');
    expect(setOut).toContain('排查导出问题');
    expect(loadSession(state.session!.id)?.name).toBe('排查导出问题');

    const showOut = await run(state, '/name');
    expect(showOut).toContain('排查导出问题');
  });

  it('超长名称被拒绝且不覆盖已有名称', async () => {
    const state = makeState();
    await run(state, '/name 原名称');
    const out = await run(state, `/name ${'长'.repeat(81)}`);
    expect(out).toContain('最多 80');
    expect(state.session!.name).toBe('原名称');
    expect(loadSession(state.session!.id)?.name).toBe('原名称');
  });
});

describe('/new 开启全新会话', () => {
  it('保存旧会话文件与状态快照后切到全新空会话', async () => {
    const state = makeState();
    await run(state, '/name 旧会话');
    const oldId = state.session!.id;
    const out = await run(state, '/new');
    const match = /新会话[：:]\s*([^\s（(]+)/.exec(out);
    expect(match?.[1]).toBeTruthy();
    const freshId = match![1]!;
    expect(freshId).not.toBe(oldId);
    expect(state.session!.id).toBe(freshId);
    expect(state.history).toEqual([]);
    expect(state.session!.history ?? []).toEqual([]);
    const oldSaved = loadSession(oldId);
    expect(oldSaved?.name).toBe('旧会话');
    expect(oldSaved?.history.map((m) => m.content)).toEqual(['帮我看下导出功能', '已经支持导出。']);
    const snapshots = listSessionStates();
    expect(snapshots).toHaveLength(1);
    const snapshot = loadSessionState(snapshots[0]!.id) as (ReturnType<typeof loadSessionState> & { name?: string });
    expect(snapshot?.sessionId).toBe(oldId);
    expect(snapshot?.messages.map((m) => m.content)).toEqual(['帮我看下导出功能', '已经支持导出。']);
    expect(snapshot?.name).toBe('旧会话');
    const listOut = await run(state, '/sessions');
    expect(listOut).toContain('旧会话');
  });

  it('空会话直接切新 id，不产生多余状态快照', async () => {
    const state = makeState();
    state.history = [];
    const before = state.session!.id;
    const out = await run(state, '/new');
    expect(state.session!.id).not.toBe(before);
    expect(out).toContain('新会话');
    expect(listSessionStates()).toHaveLength(0);
  });
});
