// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工具入参逐片直推（2026-11-30）的三条守门。
 *
 * 背景：本地 OpenAI 兼容 provider 此前只在**流结束后**一次性 JSON.parse，
 * 长参数（写大文件、批量 patch）整段生成期没有中间态，UI 画不出、校验也提前不了。
 * 本用例起一个真 SSE 服务端，把 arguments 拆成三片发送，验证：
 *  ① 每片都回调、delta 原文累加等于最终 arguments；
 *  ② `argsComplete` 只在最后一片为 true（中间态必须是 false）；
 *  ③ 没接回调时行为与旧实现一致（最终 toolCalls 仍正确解析）。
 */

import { createServer, type Server } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';

import { streamOpenAiCompatible, type OpenAiToolArgsDelta } from '../src/provider/local.js';

const servers: Server[] = [];

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise<void>((resolve) => {
          server.close(() => resolve());
        }),
    ),
  );
});

/** 起一个只服务一次 /chat/completions 的 SSE 服务端，返回 URL。 */
async function startSseServer(chunks: readonly string[]): Promise<string> {
  const server = createServer((req, res) => {
    if (req.method !== 'POST') {
      res.writeHead(404).end();
      return;
    }
    req.resume();
    req.on('end', () => {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      for (const chunk of chunks) res.write(chunk);
      res.write('data: [DONE]\n\n');
      res.end();
    });
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('未能取得监听端口');
  return `http://127.0.0.1:${address.port}/chat/completions`;
}

function sse(payload: unknown): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

/** 把一条 tool_call 的 arguments 拆成三段（模拟真实逐字流）。 */
function splitCallFrames(index: number, id: string, name: string, args: string): string[] {
  const third = Math.ceil(args.length / 3);
  const parts = [args.slice(0, third), args.slice(third, third * 2), args.slice(third * 2)];
  return [
    sse({ choices: [{ index: 0, delta: { tool_calls: [{ index, id, type: 'function', function: { name, arguments: '' } }] } }] }),
    sse({ choices: [{ index: 0, delta: { tool_calls: [{ index, function: { arguments: parts[0] } }] } }] }),
    sse({ choices: [{ index: 0, delta: { tool_calls: [{ index, function: { arguments: parts[1] } }] } }] }),
    sse({ choices: [{ index: 0, delta: { tool_calls: [{ index, function: { arguments: parts[2] } }] } }] }),
  ];
}

describe('provider/local：工具入参逐片直推', () => {
  it('每片都回调，delta 累加等于最终 arguments，argsComplete 只在收尾为 true', async () => {
    const args = '{"path":"src/app.ts","content":"const A = 1;\\nconst B = 2;"}';
    const frames = splitCallFrames(0, 'call_1', 'write_file', args);
    const url = await startSseServer(frames);

    const deltas: OpenAiToolArgsDelta[] = [];
    const result = await streamOpenAiCompatible({
      url,
      model: 'test-model',
      messages: [{ role: 'user', content: '写文件' }],
      onToolArgsDelta: (delta) => deltas.push(delta),
    });

    expect(result.error).toBe('');
    expect(result.toolCalls).toHaveLength(1);
    expect(result.toolCalls[0]?.name).toBe('write_file');
    expect(result.toolCalls[0]?.arguments).toEqual(JSON.parse(args));

    expect(deltas).toHaveLength(3);
    expect(deltas.map((item) => item.delta).join('')).toBe(args);
    expect(deltas.at(-1)?.argsText).toBe(args);
    expect(deltas[0]?.argsComplete).toBe(false);
    expect(deltas[1]?.argsComplete).toBe(false);
    expect(deltas[2]?.argsComplete).toBe(true);
    expect(deltas.every((item) => item.name === 'write_file')).toBe(true);
    expect(deltas.every((item) => item.index === 0)).toBe(true);
  });

  it('多条并行 tool_call 各自独立累积，互不串联', async () => {
    const argsA = '{"path":"a.ts"}';
    const argsB = '{"path":"b.ts","limit":40}';
    const frames = [
      ...splitCallFrames(0, 'call_a', 'read_file', argsA),
      ...splitCallFrames(1, 'call_b', 'read_file', argsB),
    ];
    const url = await startSseServer(frames);

    const byIndex = new Map<number, string>();
    const result = await streamOpenAiCompatible({
      url,
      model: 'test-model',
      messages: [{ role: 'user', content: '读两个文件' }],
      onToolArgsDelta: (delta) => byIndex.set(delta.index, delta.argsText),
    });

    expect(result.toolCalls).toHaveLength(2);
    expect(result.toolCalls[0]?.arguments).toEqual(JSON.parse(argsA));
    expect(result.toolCalls[1]?.arguments).toEqual(JSON.parse(argsB));
    expect(byIndex.get(0)).toBe(argsA);
    expect(byIndex.get(1)).toBe(argsB);
  });

  it('不接回调时行为与旧实现一致（纯文本 + 无工具调用）', async () => {
    const url = await startSseServer([
      sse({ choices: [{ index: 0, delta: { content: '你好' } }] }),
      sse({ choices: [{ index: 0, delta: { content: '，世界' }, finish_reason: 'stop' }] }),
    ]);
    const result = await streamOpenAiCompatible({
      url,
      model: 'test-model',
      messages: [{ role: 'user', content: '打招呼' }],
    });
    expect(result.error).toBe('');
    expect(result.text).toBe('你好，世界');
    expect(result.toolCalls).toEqual([]);
    expect(result.finishReason).toBe('stop');
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
