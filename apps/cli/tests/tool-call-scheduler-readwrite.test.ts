// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 读写分离调度（2026-11-30）的守门。
 *
 * 协议只有三条，用例就只测这三条，不测实现细节：
 *  ① 连续只读并行（且受上限约束）；
 *  ② 非只读串行，并且必须等它之前的只读全部结束；
 *  ③ 它之后的只读必须等它结束。
 *
 * 用"事件时间线"断言，不看 sleep 时长：`start:*` / `end:*` 的相对位置就是协议本身。
 */

import { describe, expect, it } from 'vitest';

import { executeToolCallsWithReadWriteGate } from '../src/tools/tool-call-scheduler.js';

interface Call {
  readonly name: string;
  readonly readOnly: boolean;
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe('tool-call-scheduler：读写分离', () => {
  it('读-读-写-读：只读并行、写串行且等前面只读、后面的读等写', async () => {
    const timeline: string[] = [];
    const calls: Call[] = [
      { name: 'read_a', readOnly: true },
      { name: 'read_b', readOnly: true },
      { name: 'write_c', readOnly: false },
      { name: 'read_d', readOnly: true },
    ];

    const results = await executeToolCallsWithReadWriteGate(
      calls,
      () => 10,
      async (call, index) => {
        timeline.push(`start:${call.name}`);
        await sleep(index === 2 ? 40 : 20);
        timeline.push(`end:${call.name}`);
        return `r${index}`;
      },
      (call) => call.readOnly,
    );

    expect(results).toEqual(['r0', 'r1', 'r2', 'r3']);
    // 只读 a/b 并行：b 开始时 a 还没结束
    expect(timeline.indexOf('start:read_b')).toBeLessThan(timeline.indexOf('end:read_a'));
    // 写必须等两枚读都结束
    expect(timeline.indexOf('start:write_c')).toBeGreaterThan(timeline.indexOf('end:read_a'));
    expect(timeline.indexOf('start:write_c')).toBeGreaterThan(timeline.indexOf('end:read_b'));
    // 写之后的读必须等写结束
    expect(timeline.indexOf('start:read_d')).toBeGreaterThan(timeline.indexOf('end:write_c'));
  });

  it('只读批受并发上限约束（5 枚、上限 2 ⇒ 峰值并发 ≤ 2）', async () => {
    const calls: Call[] = Array.from({ length: 5 }, (_, i) => ({ name: `read_${i}`, readOnly: true }));
    let inFlight = 0;
    let peak = 0;

    await executeToolCallsWithReadWriteGate(
      calls,
      () => 2,
      async () => {
        inFlight += 1;
        peak = Math.max(peak, inFlight);
        await sleep(15);
        inFlight -= 1;
        return null;
      },
      (call) => call.readOnly,
    );

    expect(peak).toBeLessThanOrEqual(2);
    expect(peak).toBeGreaterThan(1);
  });

  it('两枚写之间不重叠（严格串行）', async () => {
    const timeline: string[] = [];
    const calls: Call[] = [
      { name: 'write_a', readOnly: false },
      { name: 'read_b', readOnly: true },
      { name: 'write_c', readOnly: false },
    ];

    await executeToolCallsWithReadWriteGate(
      calls,
      () => 10,
      async (call) => {
        timeline.push(`start:${call.name}`);
        await sleep(15);
        timeline.push(`end:${call.name}`);
        return null;
      },
      (call) => call.readOnly,
    );

    expect(timeline.indexOf('start:write_c')).toBeGreaterThan(timeline.indexOf('end:write_a'));
    expect(timeline.indexOf('start:write_c')).toBeGreaterThan(timeline.indexOf('end:read_b'));
  });

  it('错误语义与 Promise.all 一致：一枚 reject 整批 reject', async () => {
    const calls: Call[] = [
      { name: 'read_a', readOnly: true },
      { name: 'read_b', readOnly: true },
    ];
    await expect(
      executeToolCallsWithReadWriteGate(
        calls,
        () => 10,
        async (call) => {
          if (call.name === 'read_b') throw new Error('boom');
          return null;
        },
        (call) => call.readOnly,
      ),
    ).rejects.toThrow('boom');
  });

  it('全只读时退化为受上限的批次并行（与旧调度器同吞吐）', async () => {
    const calls: Call[] = Array.from({ length: 6 }, (_, i) => ({ name: `read_${i}`, readOnly: true }));
    const order: string[] = [];
    const results = await executeToolCallsWithReadWriteGate(
      calls,
      () => 3,
      async (call, index) => {
        order.push(call.name);
        await sleep(5);
        return index;
      },
      (call) => call.readOnly,
    );
    expect(results).toEqual([0, 1, 2, 3, 4, 5]);
    expect(order).toHaveLength(6);
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
