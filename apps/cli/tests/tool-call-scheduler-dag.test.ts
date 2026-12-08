// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * DAG 依赖调度的事件时间线守门（2026-11-30）。
 *
 * 只看一件事：**同资源保序、异资源并行、纯读全并行、全局屏障串行**。
 * 断言用事件相对位置而不是墙钟时长 —— 定时器抖动会让时长断言变脆，相对顺序是语义。
 */

import { describe, expect, it } from 'vitest';

import { executeToolCallsWithDependencyGraph } from '../src/tools/tool-call-scheduler.js';

type FakeCall = { id: string; read: string[]; write: string[]; ms: number };

const res = (call: FakeCall) => ({ read: call.read, write: call.write });

/** 跑一组调用，返回 (a) 结果顺序 (b) 事件时间线。 */
async function run(calls: FakeCall[], limit = 10) {
  const timeline: string[] = [];
  const results = await executeToolCallsWithDependencyGraph(
    calls,
    () => limit,
    async (call) => {
      timeline.push(`start:${call.id}`);
      await new Promise((resolve) => setTimeout(resolve, call.ms));
      timeline.push(`end:${call.id}`);
      return call.id;
    },
    res,
  );
  return { results, timeline };
}

const indexOf = (timeline: string[], event: string) => timeline.indexOf(event);

describe('DAG 调度：同资源保序', () => {
  it('写 a → 读 a：读必须在写结束之后', async () => {
    const { timeline } = await run([
      { id: 'write-a', read: [], write: ['a.ts'], ms: 30 },
      { id: 'read-a', read: ['a.ts'], write: [], ms: 5 },
    ]);
    expect(indexOf(timeline, 'start:read-a')).toBeGreaterThan(indexOf(timeline, 'end:write-a'));
  });

  it('写 a → 写 a：第二次写必须等第一次', async () => {
    const { timeline } = await run([
      { id: 'write-1', read: [], write: ['a.ts'], ms: 30 },
      { id: 'write-2', read: [], write: ['a.ts'], ms: 5 },
    ]);
    expect(indexOf(timeline, 'start:write-2')).toBeGreaterThan(indexOf(timeline, 'end:write-1'));
  });

  it('读 a → 写 a：写等读（模型"先读后改"的推理前提）', async () => {
    const { timeline } = await run([
      { id: 'read-first', read: ['a.ts'], write: [], ms: 30 },
      { id: 'write-after', read: [], write: ['a.ts'], ms: 5 },
    ]);
    expect(indexOf(timeline, 'start:write-after')).toBeGreaterThan(indexOf(timeline, 'end:read-first'));
  });
});

describe('DAG 调度：异资源并行', () => {
  it('写 a 与 写 b 并行（不再被全局读写闸串起来）', async () => {
    const { timeline } = await run([
      { id: 'write-a', read: [], write: ['a.ts'], ms: 25 },
      { id: 'write-b', read: [], write: ['b.ts'], ms: 25 },
    ]);
    // 两条都起来之后才有第一条结束 ⇒ 真并行
    expect(indexOf(timeline, 'start:write-b')).toBeLessThan(indexOf(timeline, 'end:write-a'));
  });

  it('只读 × 只读：无论同资源与否一律并行', async () => {
    const { timeline } = await run([
      { id: 'read-1', read: ['a.ts'], write: [], ms: 25 },
      { id: 'read-2', read: ['a.ts'], write: [], ms: 25 },
      { id: 'read-3', read: ['b.ts'], write: [], ms: 25 },
    ]);
    expect(indexOf(timeline, 'start:read-2')).toBeLessThan(indexOf(timeline, 'end:read-1'));
    expect(indexOf(timeline, 'start:read-3')).toBeLessThan(indexOf(timeline, 'end:read-1'));
  });
});

describe('DAG 调度：全局屏障', () => {
  it('命令族（write 含 *）与任意读串行', async () => {
    const { timeline } = await run([
      { id: 'run-tests', read: [], write: ['*'], ms: 25 },
      { id: 'read-a', read: ['a.ts'], write: [], ms: 5 },
    ]);
    expect(indexOf(timeline, 'start:read-a')).toBeGreaterThan(indexOf(timeline, 'end:run-tests'));
  });

  it('两条全局屏障之间串行（不做投机）', async () => {
    const { timeline } = await run([
      { id: 'cmd-1', read: [], write: ['*'], ms: 25 },
      { id: 'cmd-2', read: [], write: ['*'], ms: 5 },
    ]);
    expect(indexOf(timeline, 'start:cmd-2')).toBeGreaterThan(indexOf(timeline, 'end:cmd-1'));
  });
});

describe('DAG 调度：结果与上限', () => {
  it('结果顺序与输入一致（不按完成先后重排）', async () => {
    const { results } = await run([
      { id: 'slow', read: [], write: ['a.ts'], ms: 40 },
      { id: 'fast', read: [], write: ['b.ts'], ms: 5 },
      { id: 'medium', read: [], write: ['c.ts'], ms: 20 },
    ]);
    expect(results).toEqual(['slow', 'fast', 'medium']);
  });

  it('层内并行受上限约束（limit=2 ⇒ 第三个不得提前起飞）', async () => {
    const { timeline } = await run(
      [
        { id: 'w1', read: [], write: ['a.ts'], ms: 30 },
        { id: 'w2', read: [], write: ['b.ts'], ms: 30 },
        { id: 'w3', read: [], write: ['c.ts'], ms: 10 },
      ],
      2,
    );
    expect(indexOf(timeline, 'start:w3')).toBeGreaterThan(indexOf(timeline, 'end:w1'));
  });

  it('无资源调用的空数组不建边，整体并行', async () => {
    const { timeline } = await run([
      { id: 'todo', read: [], write: [], ms: 20 },
      { id: 'ask', read: [], write: [], ms: 20 },
    ]);
    expect(indexOf(timeline, 'start:ask')).toBeLessThan(indexOf(timeline, 'end:todo'));
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
