// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第六轮 Pi 对齐命令接线测试：/thinking、/session、/reload、/resume、!/!! 终端快捷命令。
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ReplState } from '../src/commands/repl.js';
import type { ChatMessage } from '../src/commands/session.js';

const { handleSlashCommand, handleShellShortcut } = await import('../src/commands/repl.js');
const { createSession } = await import('../src/commands/session.js');
const { listSessions: listSessionStates } = await import('../src/sessions/index.js');

let dir = '';
const savedEnv: Record<string, string | undefined> = {};

function makeState(): ReplState {
  const history: ChatMessage[] = [
    { id: 'm1', role: 'user', content: '你好' },
    { id: 'm2', role: 'assistant', content: '你好，有什么可以帮你？' },
  ];
  return {
    opts: { workspacePath: dir, modelId: 'test-model', modelChannel: 'platform' },
    history,
    session: createSession(dir, 'test-model', 'platform'),
    rewindStack: [],
    toolLog: [],
    toolResultMetadata: {},
    queueInterruptOnce: false,
    agentReady: true,
    systemPrompt: 'system',
    ctx: { marker: true },
    skills: [],
    memory: [],
    checkpoints: null,
    agentRunning: false,
  } as unknown as ReplState;
}

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-repl-round6-'));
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

describe('/thinking 思考档位', () => {
  it('支持查看、设置、拒绝非法值并恢复默认', async () => {
    const state = makeState();
    expect(await run(state, '/thinking')).toContain('默认');
    expect(await run(state, '/thinking high')).toContain('high');
    expect(state.reasoningEffort).toBe('high');
    const bad = await run(state, '/thinking turbo');
    expect(bad).toContain('无效');
    expect(state.reasoningEffort).toBe('high');
    await run(state, '/thinking default');
    expect(state.reasoningEffort).toBeUndefined();
  });
});

describe('/session 当前会话摘要', () => {
  it('展示名称、ID、模型、消息数与上下文用量', async () => {
    const state = makeState();
    await run(state, '/name 测试会话');
    const out = await run(state, '/session');
    expect(out).toContain('测试会话');
    expect(out).toContain(state.session!.id);
    expect(out).toContain('test-model');
    expect(out).toContain('消息数: 2');
    expect(out).toContain('上下文:');
  });
});

describe('/reload 资源重载', () => {
  it('使下一次发送重建 agent 上下文', async () => {
    const state = makeState();
    const out = await run(state, '/reload');
    expect(out).toContain('重新加载');
    expect(state.agentReady).toBe(false);
    expect(state.systemPrompt).toBeNull();
    expect(state.ctx).toBeNull();
  });
});

describe('/resume 顶层别名', () => {
  it('无参列出历史会话，带 id 恢复历史', async () => {
    const state = makeState();
    const original = state.history.map((m) => m.content);
    await run(state, '/name 旧会话');
    await run(state, '/new');
    expect(state.history).toEqual([]);
    const list = await run(state, '/resume');
    expect(list).toContain('旧会话');
    const snapshots = listSessionStates();
    expect(snapshots.length).toBeGreaterThan(0);
    const restored = await run(state, `/resume ${snapshots[0]!.id}`);
    expect(restored).toContain('已恢复 session');
    expect(state.history.map((m) => m.content)).toEqual(original);
  });
});

describe('!/!! 终端快捷命令', () => {
  it('! 执行并写入会话历史，!! 仅执行不写入历史', async () => {
    const state = makeState();
    const spy = vi.spyOn(console, 'info').mockImplementation(() => {});
    await handleShellShortcut('!echo shell-ok', state);
    expect(state.history).toHaveLength(3);
    const last = state.history[2]!;
    expect(last.role).toBe('user');
    expect(last.content).toContain('[终端命令] echo shell-ok');
    expect(last.content).toContain('shell-ok');
    await handleShellShortcut('!!echo hidden-ok', state);
    expect(state.history).toHaveLength(3);
    spy.mockRestore();
  });

  it('任务运行中拒绝执行且不写历史', async () => {
    const state = makeState();
    state.agentRunning = true;
    const logs: string[] = [];
    const spy = vi.spyOn(console, 'info').mockImplementation((...args: unknown[]) => {
      logs.push(args.map((a) => String(a)).join(' '));
    });
    await handleShellShortcut('!echo blocked', state);
    expect(state.history).toHaveLength(2);
    expect(logs.join('\n')).toContain('正在运行');
    spy.mockRestore();
  });
});
