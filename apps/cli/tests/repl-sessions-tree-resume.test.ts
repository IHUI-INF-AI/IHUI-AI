// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * `/sessions resume` 还原会话树的判据：退出时随 sessions 状态落盘的 tree 字段，
 * 恢复时保留各支线且当前历史与激活支线一致；旧数据无 tree 或树与消息不匹配时回退重建。
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReplState } from '../src/commands/repl.js';

const { handleSlashCommand } = await import('../src/commands/repl.js');
const { createSession, loadSession, saveSession } = await import('../src/commands/session.js');
const { resolveSession } = await import('../src/index.js');
const { saveSession: saveSessionState } = await import('../src/sessions/index.js');
const { buildTreeFromHistory, forkAt } = await import('../src/sessions/session-tree.js');

let dir = '';
const savedEnv: Record<string, string | undefined> = {};
const ENV_KEYS = ['IHUI_CLI_SESSIONS_DIR', 'IHUI_SESSION_STATE_DIR', 'IHUI_SESSION_PRUNE_DISABLED'];

function makeState(): ReplState {
  return {
    opts: { workspacePath: dir, modelId: 'test-model', modelChannel: 'platform' },
    history: [],
    session: createSession(dir, 'test-model', 'platform'),
  } as unknown as ReplState;
}

function seedTree() {
  const tree0 = buildTreeFromHistory([
    { role: 'user', content: 'u1' },
    { role: 'assistant', content: 'a1' },
    { role: 'user', content: 'u2' },
    { role: 'assistant', content: 'a2' },
  ]);
  const forked = forkAt(tree0, 'n2', 'side');
  if (!forked.ok) throw new Error('fork failed');
  return forked.tree;
}

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-repl-resume-tree-'));
  for (const k of ENV_KEYS) savedEnv[k] = process.env[k];
  process.env.IHUI_CLI_SESSIONS_DIR = path.join(dir, 'cli-sessions');
  process.env.IHUI_SESSION_STATE_DIR = path.join(dir, 'state-sessions');
  process.env.IHUI_SESSION_PRUNE_DISABLED = '1';
});

afterEach(() => {
  vi.restoreAllMocks();
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k];
    else process.env[k] = savedEnv[k];
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

async function run(state: ReplState, command: string): Promise<string> {
  const logs: string[] = [];
  vi.spyOn(console, 'info').mockImplementation((...args: unknown[]) => {
    logs.push(args.map((a) => String(a)).join(' '));
  });
  await handleSlashCommand(command, state, { setPrompt: vi.fn() } as never);
  return logs.join('\n');
}

describe('/sessions resume 保留会话树分支', () => {
  it('带 tree 的会话恢复后保留旁支，激活旁支的当前历史与消息一致，可切回主线', async () => {
    const tree = seedTree();
    saveSessionState({
      id: 'sess-with-tree',
      sessionId: 'sess-with-tree',
      createdAt: '2026-12-26T00:00:00.000Z',
      updatedAt: '2026-12-26T00:00:00.000Z',
      model: 'test-model',
      messages: [
        { role: 'user', content: 'u1' },
        { role: 'assistant', content: 'a1' },
      ],
      status: 'completed',
      cwd: dir,
      ...({ tree } as Record<string, unknown>),
    } as Parameters<typeof saveSessionState>[0]);

    const state = makeState();
    const out = await run(state, '/sessions resume sess-with-tree');
    expect(out).toContain('已恢复 session sess-with-tree');
    expect(state.history.map((m) => m.content)).toEqual(['u1', 'a1']);
    expect(state.session?.tree?.branches.map((b) => b.name)).toEqual(['main', 'side']);
    expect(state.session?.tree?.activeBranchId).not.toBe('main');

    const list = await run(state, '/tree list');
    expect(list).toContain('side');
    expect(list).toContain('main');

    await run(state, '/tree switch main');
    expect(state.history.map((m) => m.content)).toEqual(['u1', 'a1', 'u2', 'a2']);
  });

  it('恢复后当前会话身份切到被恢复 id，切换支线写回同一份会话文件', async () => {
    const tree = seedTree();
    saveSessionState({
      id: 'sess-identity',
      sessionId: 'sess-identity',
      createdAt: '2026-12-26T00:00:00.000Z',
      updatedAt: '2026-12-26T00:00:00.000Z',
      model: 'test-model',
      messages: [
        { role: 'user', content: 'u1' },
        { role: 'assistant', content: 'a1' },
      ],
      status: 'completed',
      cwd: dir,
      ...({ tree } as Record<string, unknown>),
    } as Parameters<typeof saveSessionState>[0]);

    const state = makeState();
    await run(state, '/sessions resume sess-identity');
    expect(state.session?.id).toBe('sess-identity');

    await run(state, '/tree switch main');
    const saved = loadSession('sess-identity');
    expect(saved?.tree?.activeBranchId).toBe('main');
    expect(saved?.history.map((m) => m.content)).toEqual(['u1', 'a1', 'u2', 'a2']);
  });

  it('旧格式会话（无 tree 字段）仍能正常恢复并惰性建线性树', async () => {
    saveSessionState({
      id: 'sess-legacy',
      sessionId: 'sess-legacy',
      createdAt: '2026-12-26T00:00:00.000Z',
      updatedAt: '2026-12-26T00:00:00.000Z',
      model: 'test-model',
      messages: [
        { role: 'user', content: 'hello' },
        { role: 'assistant', content: 'world' },
      ],
      status: 'completed',
      cwd: dir,
    } as Parameters<typeof saveSessionState>[0]);

    const state = makeState();
    const out = await run(state, '/sessions resume sess-legacy');
    expect(out).toContain('已恢复 session sess-legacy');
    expect(state.history.map((m) => m.content)).toEqual(['hello', 'world']);
    expect(state.session?.tree?.branches.map((b) => b.name)).toEqual(['main']);
    expect(state.session?.tree?.nodes).toHaveLength(2);
  });

  it('tree 与消息条数不匹配时回退按消息重建，不拿坏树污染当前历史', async () => {
    const tree = seedTree();
    saveSessionState({
      id: 'sess-mismatch',
      sessionId: 'sess-mismatch',
      createdAt: '2026-12-26T00:00:00.000Z',
      updatedAt: '2026-12-26T00:00:00.000Z',
      model: 'test-model',
      messages: [
        { role: 'user', content: 'only-one' },
      ],
      status: 'completed',
      cwd: dir,
      ...({ tree } as Record<string, unknown>),
    } as Parameters<typeof saveSessionState>[0]);

    const state = makeState();
    await run(state, '/sessions resume sess-mismatch');
    expect(state.history.map((m) => m.content)).toEqual(['only-one']);
    expect(state.session?.tree?.branches.map((b) => b.name)).toEqual(['main']);
    expect(state.session?.tree?.nodes).toHaveLength(1);
  });

  it('sessions 状态文件是 JSON 全量快照，tree 扩展字段读回原样保留', () => {
    // 这里直接验证状态文件读回保留 tree 字段（saveSessionState 是 JSON 全量快照，未知字段原样保留）
    const tree = seedTree();
    saveSessionState({
      id: 'sess-persist-tree',
      sessionId: 'sess-persist-tree',
      createdAt: '2026-12-26T00:00:00.000Z',
      updatedAt: '2026-12-26T00:00:00.000Z',
      messages: [{ role: 'user', content: 'u1' }],
      status: 'completed',
      ...({ tree } as Record<string, unknown>),
    } as Parameters<typeof saveSessionState>[0]);
    const raw = JSON.parse(
      fs.readFileSync(path.join(process.env.IHUI_SESSION_STATE_DIR!, 'sess-persist-tree.json'), 'utf-8'),
    ) as { tree?: { branches?: unknown[] } };
    expect(raw.tree?.branches).toHaveLength(2);
  });

  it('--resume 带上旧会话里与激活支线一致的会话树，--continue 同样恢复', () => {
    const tree = seedTree();
    const legacy = createSession(dir, 'test-model', 'platform');
    legacy.id = 'sess-resume-tree';
    legacy.history = [
      { id: 'm1', role: 'user', content: 'u1' },
      { id: 'm2', role: 'assistant', content: 'a1' },
    ];
    legacy.tree = tree;
    saveSession(legacy);
    vi.spyOn(console, 'info').mockImplementation(() => {});

    const resumed = resolveSession({ resume: 'sess-resume-tree' });
    expect(resumed.history?.map((m) => m.content)).toEqual(['u1', 'a1']);
    expect(resumed.tree?.branches.map((b) => b.name)).toEqual(['main', 'side']);
    expect(resumed.tree?.activeBranchId).not.toBe('main');

    const continued = resolveSession({ continue: true });
    expect(continued.sessionId).toBe('sess-resume-tree');
    expect(continued.tree?.branches.map((b) => b.name)).toEqual(['main', 'side']);
  });

  it('--resume 遇到内容漂移的 tree 不还原分支，回退线性历史', () => {
    const tree = seedTree();
    const legacy = createSession(dir, 'test-model', 'platform');
    legacy.id = 'sess-stale-tree';
    legacy.history = [
      { id: 'm1', role: 'user', content: 'u1' },
      { id: 'm2', role: 'assistant', content: '后来被改过的回复' },
    ];
    legacy.tree = tree;
    saveSession(legacy);
    vi.spyOn(console, 'info').mockImplementation(() => {});

    expect(resolveSession({ resume: 'sess-stale-tree' }).tree).toBeUndefined();
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
