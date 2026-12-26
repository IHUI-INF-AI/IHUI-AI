// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * `/copy` REPL 命令接线测试：复制最后一条 assistant 回复，复用既有剪贴板写入实现，
 * 覆盖无回复、写入成功、超限截断与写入失败四种反馈。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ReplState } from '../src/commands/repl.js';
import type { ChatMessage } from '../src/commands/session.js';

const clipboardMock = vi.hoisted(() => ({
  writeClipboardWithOutcome: vi.fn(),
}));

vi.mock('../src/tools/clipboard.js', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, writeClipboardWithOutcome: clipboardMock.writeClipboardWithOutcome };
});

const { handleSlashCommand } = await import('../src/commands/repl.js');

function makeState(history: ChatMessage[]): ReplState {
  return {
    opts: { workspacePath: process.cwd(), modelId: 'test-model', modelChannel: 'platform' },
    history,
    session: null,
    rewindStack: [],
    toolLog: [],
    toolResultMetadata: {},
    queueInterruptOnce: false,
  } as unknown as ReplState;
}

async function run(state: ReplState, command: string): Promise<string> {
  const logs: string[] = [];
  const spy = vi.spyOn(console, 'info').mockImplementation((...args: unknown[]) => {
    logs.push(args.map((a) => String(a)).join(' '));
  });
  await handleSlashCommand(command, state, {} as never);
  spy.mockRestore();
  return logs.join('\n');
}

beforeEach(() => {
  clipboardMock.writeClipboardWithOutcome.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('/copy 复制最后一条 assistant 回复', () => {
  it('取最后一条 assistant 回复并写入剪贴板', async () => {
    clipboardMock.writeClipboardWithOutcome.mockReturnValue({ ok: true, droppedChars: 0, truncated: false });
    const state = makeState([
      { id: '1', role: 'user', content: '第一问' },
      { id: '2', role: 'assistant', content: '旧回复' },
      { id: '3', role: 'user', content: '再问一次' },
      { id: '4', role: 'assistant', content: '最终答案' },
    ]);
    const out = await run(state, '/copy');
    expect(clipboardMock.writeClipboardWithOutcome).toHaveBeenCalledWith('最终答案');
    expect(out).toContain('已复制');
    expect(out).toContain('4');
  });

  it('没有 assistant 回复时明确提示且不触碰剪贴板', async () => {
    const state = makeState([{ id: '1', role: 'user', content: '只有提问' }]);
    const out = await run(state, '/copy');
    expect(out).toContain('还没有可复制');
    expect(clipboardMock.writeClipboardWithOutcome).not.toHaveBeenCalled();
  });

  it('超限截断时如实提示丢弃字数', async () => {
    clipboardMock.writeClipboardWithOutcome.mockReturnValue({ ok: true, droppedChars: 12, truncated: true });
    const state = makeState([{ id: '1', role: 'assistant', content: '超长回复' }]);
    const out = await run(state, '/copy');
    expect(out).toContain('已复制');
    expect(out).toContain('12');
  });

  it('写入失败时明确报错', async () => {
    clipboardMock.writeClipboardWithOutcome.mockReturnValue({ ok: false, droppedChars: 0, truncated: false });
    const state = makeState([{ id: '1', role: 'assistant', content: '答案' }]);
    const out = await run(state, '/copy');
    expect(out).toContain('复制失败');
  });
});
