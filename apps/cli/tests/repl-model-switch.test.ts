// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 会话内 `/model <id>` 换模型链路判据：目录命中才切换、通道随目录走、会话落盘、
 * 提示词刷新；目录未命中拒绝切换且不改动任何状态。
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type * as ApiClient from '@ihui/api-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReplState } from '../src/commands/repl.js';
import type { ChatMessage } from '../src/commands/session.js';

const { fetchChatModelsMock } = vi.hoisted(() => ({ fetchChatModelsMock: vi.fn() }));

vi.mock('@ihui/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof ApiClient>();
  return { ...actual, fetchChatModels: fetchChatModelsMock };
});

const { handleSlashCommand } = await import('../src/commands/repl.js');
const { createSession, loadSession } = await import('../src/commands/session.js');

const MODEL_CATALOG = {
  models: [
    { id: 'old-model', name: '旧模型', provider: 'p', channel: 'platform', capabilities: { tools: true } },
    { id: 'pool-model', name: '号池模型', provider: 'p', channel: 'pool', capabilities: { tools: true } },
    { id: 'video-model', name: '视频模型', provider: 'p', capabilities: { tools: false } },
    { id: 'vision-only', name: '仅视觉模型', provider: 'p', capabilities: { vision: true } },
    { id: 'legacy-model', name: '旧后端模型', provider: 'p', channel: 'platform' },
  ],
};

let dir = '';
const savedEnv: Record<string, string | undefined> = {};

function makeState(): ReplState {
  const history: ChatMessage[] = [{ id: 'm1', role: 'user', content: 'hi' }];
  return {
    opts: { workspacePath: dir, modelId: 'old-model', modelChannel: 'platform' },
    history,
    session: createSession(dir, 'old-model', 'platform'),
  } as unknown as ReplState;
}

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-repl-model-'));
  savedEnv.IHUI_CLI_SESSIONS_DIR = process.env.IHUI_CLI_SESSIONS_DIR;
  process.env.IHUI_CLI_SESSIONS_DIR = path.join(dir, 'sessions');
  fetchChatModelsMock.mockReset();
  fetchChatModelsMock.mockResolvedValue(MODEL_CATALOG);
});

afterEach(() => {
  vi.restoreAllMocks();
  if (savedEnv.IHUI_CLI_SESSIONS_DIR === undefined) delete process.env.IHUI_CLI_SESSIONS_DIR;
  else process.env.IHUI_CLI_SESSIONS_DIR = savedEnv.IHUI_CLI_SESSIONS_DIR;
  fs.rmSync(dir, { recursive: true, force: true });
});

async function run(state: ReplState, command: string): Promise<string> {
  const logs: string[] = [];
  vi.spyOn(console, 'info').mockImplementation((...args: unknown[]) => {
    logs.push(args.map((a) => String(a)).join(' '));
  });
  const rl = { setPrompt: vi.fn() } as unknown as { setPrompt: (s: string) => void };
  await handleSlashCommand(command, state, rl as never);
  return logs.join('\n');
}

describe('/model 换模型链路', () => {
  it('目录命中：切换模型与通道、写回会话并落盘、刷新提示词', async () => {
    const state = makeState();
    const out = await run(state, '/model pool-model');
    expect(state.opts.modelId).toBe('pool-model');
    expect(state.opts.modelChannel).toBe('pool');
    expect(state.session?.modelId).toBe('pool-model');
    expect(state.session?.modelChannel).toBe('pool');
    expect(out).toContain('模型已切换为: pool-model');
    expect(out).toContain('号池通道');
    const saved = loadSession(state.session!.id);
    expect(saved?.modelId).toBe('pool-model');
    expect(saved?.modelChannel).toBe('pool');
  });

  it('目录未命中：拒绝切换且模型、通道、会话原样不动', async () => {
    const state = makeState();
    state.opts.modelId = 'old-model';
    state.opts.modelChannel = 'platform';
    const out = await run(state, '/model ghost-model');
    expect(out).toContain('未切换');
    expect(state.opts.modelId).toBe('old-model');
    expect(state.opts.modelChannel).toBe('platform');
    expect(state.session?.modelId).toBe('old-model');
  });

  it('切换后再次切回：通道随目录切换，不残留上一次的号池通道', async () => {
    const state = makeState();
    await run(state, '/model pool-model');
    expect(state.opts.modelChannel).toBe('pool');
    await run(state, '/model old-model');
    expect(state.opts.modelId).toBe('old-model');
    expect(state.opts.modelChannel).toBe('platform');
    expect(loadSession(state.session!.id)?.modelChannel).toBe('platform');
  });

  it('未声明支持工具调用的模型拒绝切换；缺 capabilities 的旧后端模型按未知保留', async () => {
    const state = makeState();
    const blocked = await run(state, '/model video-model');
    expect(blocked).toContain('未声明支持工具调用');
    expect(state.opts.modelId).toBe('old-model');

    const visionOnly = await run(state, '/model vision-only');
    expect(visionOnly).toContain('未声明支持工具调用');
    expect(state.opts.modelId).toBe('old-model');

    const legacy = await run(state, '/model legacy-model');
    expect(legacy).toContain('模型已切换为: legacy-model');
    expect(state.opts.modelId).toBe('legacy-model');
    expect(state.opts.modelChannel).toBe('platform');
  });

  it('/models 列表只列支持工具调用的模型，旧后端缺能力字段不误藏', async () => {
    const state = makeState();
    const out = await run(state, '/models --all');
    expect(out).toContain('old-model');
    expect(out).toContain('pool-model');
    expect(out).toContain('legacy-model');
    expect(out).not.toContain('video-model');
    expect(out).not.toContain('vision-only');
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
