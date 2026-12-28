// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ACP 入口的模型通道持久化回归。
 *
 * ACP 的 `session/set_config_option` 只改 modelId 时,后续 prompt 仍走平台腿;
 * 这里锁住:切模型时同步解析并写入 modelChannel,新建/读取会话都保留该字段。
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  lookupChatChannel: vi.fn(),
  setupAgentTools: vi.fn(),
  runToolLoop: vi.fn(),
}));

vi.mock('../src/commands/model-channel.js', () => ({
  lookupChatChannel: mocks.lookupChatChannel,
  resolveChatChannel: vi.fn(async () => 'platform'),
}));

vi.mock('../src/commands/agent.js', () => ({
  setupAgentTools: mocks.setupAgentTools,
  runToolLoop: mocks.runToolLoop,
}));

const { IhuiAcpAgent } = await import('../src/acp/server.js');
const { loadSession } = await import('../src/commands/session.js');

let tmp: string;
const saved: Record<string, string | undefined> = {};

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-acp-channel-'));
  for (const key of ['IHUI_CLI_SESSIONS_DIR', 'IHUI_CLI_TURNS_DIR', 'IHUI_CLI_GOALS_DIR']) {
    saved[key] = process.env[key];
  }
  process.env.IHUI_CLI_SESSIONS_DIR = path.join(tmp, 'sessions');
  process.env.IHUI_CLI_TURNS_DIR = path.join(tmp, 'turns');
  process.env.IHUI_CLI_GOALS_DIR = path.join(tmp, 'goals');
  mocks.lookupChatChannel.mockReset();
  mocks.setupAgentTools.mockReset();
  mocks.runToolLoop.mockReset();
  mocks.setupAgentTools.mockResolvedValue({ systemPrompt: 'sys', ctx: {} });
  mocks.runToolLoop.mockResolvedValue({ assistantText: 'ok', stopReason: 'end_turn' });
});

afterEach(() => {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe('ACP 模型通道', () => {
  it('新建会话保留启动参数里的 pool 通道', async () => {
    const agent = new IhuiAcpAgent({
      apiUrl: 'http://127.0.0.1:1',
      modelId: 'pool/model-a',
      modelChannel: 'pool',
      maxIterations: 3,
    });
    const { sessionId } = await agent.newSession({ cwd: tmp, mcpServers: [] } as never);
    // newSession 只建内存态;走一次同模型配置写入把会话落盘并验证通道未被目录请求改写。
    await agent.setSessionConfigOption({
      sessionId,
      configId: 'model',
      value: 'pool/model-a',
    });

    expect(loadSession(sessionId)?.modelChannel).toBe('pool');
    expect(mocks.lookupChatChannel).not.toHaveBeenCalled();
  });

  it('session/set_config_option 切号池模型时写入 channel', async () => {
    mocks.lookupChatChannel.mockResolvedValue('pool');
    const agent = new IhuiAcpAgent({
      apiUrl: 'http://127.0.0.1:1',
      modelId: 'platform/model-a',
      modelChannel: 'platform',
      maxIterations: 3,
    });
    const { sessionId } = await agent.newSession({ cwd: tmp, mcpServers: [] } as never);

    await agent.setSessionConfigOption({
      sessionId,
      configId: 'model',
      value: 'pool/model-b',
    });

    expect(mocks.lookupChatChannel).toHaveBeenCalledWith('pool/model-b');
    const savedSession = loadSession(sessionId);
    expect(savedSession?.modelId).toBe('pool/model-b');
    expect(savedSession?.modelChannel).toBe('pool');
  });

  it('prompt 把会话通道透传给 runToolLoop', async () => {
    const agent = new IhuiAcpAgent({
      apiUrl: 'http://127.0.0.1:1',
      modelId: 'pool/model-a',
      modelChannel: 'pool',
      maxIterations: 3,
    });
    const { sessionId } = await agent.newSession({ cwd: tmp, mcpServers: [] } as never);
    const cx = {
      notify: vi.fn(async () => undefined),
      request: vi.fn(async () => ({ outcome: { outcome: 'cancelled' } })),
    };

    await agent.prompt(
      { sessionId, prompt: [{ type: 'text', text: 'hi' }] } as never,
      cx as never,
    );

    expect(mocks.runToolLoop).toHaveBeenCalledWith(
      expect.objectContaining({
        modelId: 'pool/model-a',
        modelChannel: 'pool',
      }),
    );
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
