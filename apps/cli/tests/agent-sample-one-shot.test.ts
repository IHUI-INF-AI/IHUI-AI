// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * sampleOneShotText 单测：/tree merge 与上下文压缩共用的单回合文本采样，
 * 钉住「复用 streamChat、累积增量、原样传模型通道、失败往上抛」。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ApiClient from '@ihui/api-client';

type StreamOpts = {
  model: string;
  channel?: string;
  messages: Array<{ role: string; content: string }>;
  stream?: boolean;
  signal?: AbortSignal;
  onDelta: (delta: string) => void;
};

const { streamChatMock } = vi.hoisted(() => ({ streamChatMock: vi.fn<(opts: StreamOpts) => Promise<void>>() }));

vi.mock('@ihui/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof ApiClient>();
  return { ...actual, streamChat: streamChatMock };
});

const { sampleOneShotText } = await import('../src/commands/agent.js');

beforeEach(() => {
  streamChatMock.mockReset();
});

describe('sampleOneShotText', () => {
  it('累积流式增量并原样传递模型、通道与消息', async () => {
    streamChatMock.mockImplementation(async (opts) => {
      opts.onDelta('你好');
      opts.onDelta('，世界');
    });
    const text = await sampleOneShotText({
      model: 'test-model',
      modelChannel: 'pool',
      messages: [{ role: 'user', content: '写摘要' }],
      timeoutMs: 5_000,
    });
    expect(text).toBe('你好，世界');
    expect(streamChatMock).toHaveBeenCalledTimes(1);
    const passed = streamChatMock.mock.calls[0]?.[0];
    expect(passed?.model).toBe('test-model');
    expect(passed?.channel).toBe('pool');
    expect(passed?.stream).toBe(true);
    expect(passed?.messages).toEqual([{ role: 'user', content: '写摘要' }]);
  });

  it('通道失败原样往上抛，不吞错也不返回假摘要', async () => {
    streamChatMock.mockRejectedValue(new Error('upstream 502'));
    await expect(
      sampleOneShotText({ model: 'test-model', messages: [{ role: 'user', content: 'x' }] }),
    ).rejects.toThrow('upstream 502');
  });

  it('超过超时时间会中止请求', async () => {
    streamChatMock.mockImplementation(
      (opts) =>
        new Promise<void>((_resolve, reject) => {
          opts.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    await expect(
      sampleOneShotText({
        model: 'test-model',
        messages: [{ role: 'user', content: 'x' }],
        timeoutMs: 20,
      }),
    ).rejects.toThrow('aborted');
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
