// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 子代理追加指令队列 —— 行为测试（2026-11-30）。
 *
 * 钉住的是"轮内实时插话"的**接收端契约**：
 *   - FIFO：先说的先注入；
 *   - 有界 4：超了丢最旧并**显式回报**，不静默吞；
 *   - 空指令不收；
 *   - onConsume 只在真正 take 时触发（父进程事件流上的 [followup] 一行由此而来）；
 *   - 源码守门：runTurn 必须把 take 挂到 runAgent 的 drainInterjections，
 *     否则"轮内实时"会悄悄退化成"轮次边界"（本票修复前的行为）。
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_FOLLOWUP_LIMIT, createFollowupQueue } from '../src/subagents/followup-queue.js';

const here = dirname(fileURLToPath(import.meta.url));

describe('createFollowupQueue', () => {
  it('FIFO：先入队的先被 take', () => {
    const q = createFollowupQueue();
    q.push('第一条');
    q.push('第二条');
    expect(q.take()).toBe('第一条');
    expect(q.take()).toBe('第二条');
    expect(q.take()).toBeNull();
  });

  it('空 / 非字符串 / 全空白一律不收，且不占位', () => {
    const q = createFollowupQueue();
    expect(q.push('').accepted).toBe(false);
    expect(q.push('   \n\t ').accepted).toBe(false);
    expect(q.push(undefined).accepted).toBe(false);
    expect(q.push(42).accepted).toBe(false);
    expect(q.size).toBe(0);
  });

  it('入队前 trim：前后空白不进入上下文', () => {
    const q = createFollowupQueue();
    q.push('  别动 b.ts  \n');
    expect(q.take()).toBe('别动 b.ts');
  });

  it('有界：超过 4 条丢最旧，并把被丢的那条显式回报', () => {
    const q = createFollowupQueue();
    const dropped: Array<string | null> = [];
    for (let i = 1; i <= 6; i++) dropped.push(q.push(`第${i}条`).dropped);
    expect(q.size).toBe(DEFAULT_FOLLOWUP_LIMIT);
    // 前 4 条都不挤人；第 5、6 条各挤掉一条最旧的
    expect(dropped).toEqual([null, null, null, null, '第1条', '第2条']);
    expect(q.take()).toBe('第3条');
    expect(q.take()).toBe('第4条');
    expect(q.take()).toBe('第5条');
    expect(q.take()).toBe('第6条');
  });

  it('limit 非法值回落默认 4，合法值向下取整', () => {
    expect(createFollowupQueue({ limit: 0 }).limit).toBe(DEFAULT_FOLLOWUP_LIMIT);
    expect(createFollowupQueue({ limit: -2 }).limit).toBe(DEFAULT_FOLLOWUP_LIMIT);
    expect(createFollowupQueue({ limit: Number.NaN }).limit).toBe(DEFAULT_FOLLOWUP_LIMIT);
    expect(createFollowupQueue({ limit: 2.9 }).limit).toBe(2);
  });

  it('onConsume 只在 take 时触发一次，push 不触发', () => {
    const onConsume = vi.fn();
    const q = createFollowupQueue({ onConsume });
    q.push('只入队');
    expect(onConsume).toHaveBeenCalledTimes(0);
    q.take();
    expect(onConsume).toHaveBeenCalledTimes(1);
    expect(onConsume).toHaveBeenCalledWith('只入队');
  });

  it('onConsume 抛错被吞掉：注入语义不受事件流写失败影响', () => {
    const q = createFollowupQueue({
      onConsume: () => {
        throw new Error('stdout 断了');
      },
    });
    q.push('仍然要注入');
    expect(q.take()).toBe('仍然要注入');
  });

  it('源码守门：runTurn 把 take 挂进 drainInterjections（轮内实时不得退化）', () => {
    const src = readFileSync(join(here, '../src/subagents/worker-entry.ts'), 'utf8');
    expect(src).toContain('drainInterjections');
    expect(src).toMatch(/drainInterjections:\s*\(\)\s*=>\s*\{[\s\S]{0,200}followups\.take\(\)/);
    // 轮次边界兜底仍在（否则跨轮次的剩余指令会丢）
    expect(src).toMatch(/while\s*\(\s*followups\.size\s*>\s*0\s*\)/);
    // 旧的无界数组实现不得复活
    expect(src).not.toContain('pendingFollowups');
  });

  it('源码守门：runAgent 真的把 drainInterjections 透给 runToolLoop（否则能力又成死代码）', () => {
    const src = readFileSync(join(here, '../src/commands/agent.ts'), 'utf8');
    // AgentOptions 必须声明该字段（runAgent 的入口）
    expect(src).toMatch(/export interface AgentOptions \{[\s\S]{0,4000}drainInterjections\?: \(\) => InterjectionBlock\[\]/);
    // runToolLoop 调用点必须透传（未传时零开销的展开写法）
    expect(src).toMatch(/runToolLoop\(\{[\s\S]{0,2000}drainInterjections/);
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
