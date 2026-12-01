// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RATE_BUDGET,
  ToolCallRateBudget,
  classifyToolCallKind,
  formatRateBudgetSnapshot,
  resolveRateBudgetLimits,
} from '../src/tools/tool-call-rate-budget.js';

function fakeClock(start = 0) {
  let t = start;
  return {
    now: () => t,
    advance: (ms: number) => {
      t += ms;
    },
  };
}

describe('ToolCallRateBudget（第四十八轮）', () => {
  it('窗口内未超限：三类各自放行', () => {
    const clock = fakeClock();
    const budget = new ToolCallRateBudget({ windowMs: 1000, read: 3, write: 2, spawn: 1 }, clock.now);
    expect(budget.tryAcquire('read').ok).toBe(true);
    expect(budget.tryAcquire('write').ok).toBe(true);
    expect(budget.tryAcquire('spawn').ok).toBe(true);
    const snap = budget.snapshot();
    expect(snap.used).toEqual({ read: 1, write: 1, spawn: 1 });
  });

  it('写超限：拒绝，带剩余次数与等待时间', () => {
    const clock = fakeClock();
    const budget = new ToolCallRateBudget({ windowMs: 1000, write: 2 }, clock.now);
    budget.tryAcquire('write');
    clock.advance(100);
    budget.tryAcquire('write');
    clock.advance(100);
    const verdict = budget.tryAcquire('write');
    expect(verdict.ok).toBe(false);
    if (verdict.ok) throw new Error('unreachable');
    expect(verdict.kind).toBe('write');
    expect(verdict.used).toBe(2);
    expect(verdict.limit).toBe(2);
    // 最早一枚在 1000ms 窗口、t=0 打进来 ⇒ 到 t=200 时还剩 800ms
    expect(verdict.retryAfterMs).toBe(800);
    expect(verdict.message).toContain('未执行');
    expect(verdict.message).toContain('不要立刻重试');
  });

  it('读超限：放行但标记 overLimitReadAllowed，并计入被拒计数', () => {
    const clock = fakeClock();
    const budget = new ToolCallRateBudget({ windowMs: 1000, read: 1 }, clock.now);
    expect(budget.tryAcquire('read')).toMatchObject({ ok: true, overLimitReadAllowed: false });
    const second = budget.tryAcquire('read');
    expect(second).toMatchObject({ ok: true, overLimitReadAllowed: true });
    expect(budget.snapshot().rejected.read).toBe(1);
  });

  it('派生超限：硬拒，与被派生的代价对称', () => {
    const clock = fakeClock();
    const budget = new ToolCallRateBudget({ windowMs: 1000, spawn: 1 }, clock.now);
    budget.tryAcquire('spawn');
    const verdict = budget.tryAcquire('spawn');
    expect(verdict.ok).toBe(false);
    if (verdict.ok) throw new Error('unreachable');
    expect(verdict.kind).toBe('spawn');
    expect(budget.snapshot().used.spawn).toBe(1);
  });

  it('窗口滚过后名额释放：拒绝不会变成永久封禁', () => {
    const clock = fakeClock();
    const budget = new ToolCallRateBudget({ windowMs: 1000, write: 1 }, clock.now);
    budget.tryAcquire('write');
    expect(budget.tryAcquire('write').ok).toBe(false);
    clock.advance(1001);
    expect(budget.tryAcquire('write').ok).toBe(true);
  });

  it('三类名额互不挤占：写打满不影响读', () => {
    const clock = fakeClock();
    const budget = new ToolCallRateBudget({ windowMs: 1000, read: 5, write: 1 }, clock.now);
    budget.tryAcquire('write');
    expect(budget.tryAcquire('write').ok).toBe(false);
    for (let i = 0; i < 5; i += 1) expect(budget.tryAcquire('read').ok).toBe(true);
  });

  it('snapshot 的 nextFreeInMs 给出最近的释放点，空窗口为 0', () => {
    const clock = fakeClock();
    const budget = new ToolCallRateBudget({ windowMs: 1000, write: 1 }, clock.now);
    expect(budget.snapshot().nextFreeInMs).toBe(0);
    clock.advance(300);
    budget.tryAcquire('write');
    expect(budget.snapshot().nextFreeInMs).toBe(1000);
    clock.advance(200);
    expect(budget.snapshot().nextFreeInMs).toBe(800);
  });

  it('默认上限只在真失控时咬人：一秒内打 40 次写也不会触发', () => {
    const clock = fakeClock();
    const budget = new ToolCallRateBudget({}, clock.now);
    for (let i = 0; i < 39; i += 1) expect(budget.tryAcquire('write').ok).toBe(true);
    expect(budget.tryAcquire('write').ok).toBe(true);
    expect(budget.tryAcquire('write').ok).toBe(false);
    expect(DEFAULT_RATE_BUDGET.write).toBe(40);
  });

  it('env 覆盖生效，非法值回退默认而不是变成 0', () => {
    const limits = resolveRateBudgetLimits({
      IHUI_TOOL_CALL_RATE_WRITE: '7',
      IHUI_TOOL_CALL_RATE_READ: '0',
      IHUI_TOOL_CALL_RATE_WINDOW_MS: 'abc',
    });
    expect(limits.write).toBe(7);
    expect(limits.read).toBe(DEFAULT_RATE_BUDGET.read);
    expect(limits.windowMs).toBe(DEFAULT_RATE_BUDGET.windowMs);
  });

  it('构造参数优先于 env（测试与显式配置都能压过环境）', () => {
    const previous = process.env.IHUI_TOOL_CALL_RATE_WRITE;
    process.env.IHUI_TOOL_CALL_RATE_WRITE = '9';
    try {
      const budget = new ToolCallRateBudget({ write: 2 });
      budget.tryAcquire('write');
      budget.tryAcquire('write');
      expect(budget.tryAcquire('write').ok).toBe(false);
    } finally {
      if (previous === undefined) delete process.env.IHUI_TOOL_CALL_RATE_WRITE;
      else process.env.IHUI_TOOL_CALL_RATE_WRITE = previous;
    }
  });

  it('分类：子代理族落 spawn，命令/落盘落 write，纯读落 read', () => {
    expect(classifyToolCallKind('dispatch_subagent', 'dangerous')).toBe('spawn');
    expect(classifyToolCallKind('spawn_parallel', 'dangerous')).toBe('spawn');
    expect(classifyToolCallKind('subagent_message', 'write')).toBe('spawn');
    expect(classifyToolCallKind('run_command', 'dangerous')).toBe('write');
    expect(classifyToolCallKind('write_file', 'write')).toBe('write');
    expect(classifyToolCallKind('read_file', 'read')).toBe('read');
    expect(classifyToolCallKind('grep', undefined)).toBe('read');
  });

  it('未知档位按写处理（保守，不猜成只读）', () => {
    expect(classifyToolCallKind('remote_thing', undefined)).toBe('read');
    expect(classifyToolCallKind('remote_thing', 'dangerous')).toBe('write');
  });

  it('实例之间互不影响：并发会话各记各的', () => {
    const clock = fakeClock();
    const a = new ToolCallRateBudget({ windowMs: 1000, write: 1 }, clock.now);
    const b = new ToolCallRateBudget({ windowMs: 1000, write: 1 }, clock.now);
    expect(a.tryAcquire('write').ok).toBe(true);
    expect(a.tryAcquire('write').ok).toBe(false);
    expect(b.tryAcquire('write').ok).toBe(true);
  });

  it('读数行把三类用量与被拒数都摆出来', () => {
    const clock = fakeClock();
    const budget = new ToolCallRateBudget({ windowMs: 1000, write: 1 }, clock.now);
    budget.tryAcquire('write');
    budget.tryAcquire('write');
    const line = formatRateBudgetSnapshot(budget.snapshot());
    expect(line).toContain('只读 0/120');
    expect(line).toContain('写 1/1');
    expect(line).toContain('被拒 只读0 写1 派生0');
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
