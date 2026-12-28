// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第二十九轮：`tool_call_id` 绑定的错配口子。
 *
 * 旧实现是"全局 FIFO 队列 + 只在消息没 id 时 shift"。它成立的前提是**只有一个回合、
 * 且队列与消息严格一一对应**;真实会话两条都不满足:
 *   - 中断/部分失败会让队列留下上一轮的 id;
 *   - 会话恢复(从磁盘读历史)会让 tool 消息丢 id。
 * 两种场景下 shift 都会把上一轮的 id 贴到本轮结果上——provider 侧看到的是
 * "结果与调用对不上",要么 400,要么让模型误判调用成功。
 */

import { describe, expect, it } from 'vitest';

import { bindToolCallIds } from '../src/utils/tool-call-id-binding.js';

const assistantWith = (...ids: string[]) => ({
  role: 'assistant',
  content: '',
  tool_calls: ids.map((id) => ({ id, type: 'function', function: { name: 'read_file', arguments: '{}' } })),
});

const toolMsg = (id?: string) => (id === undefined ? { role: 'tool', content: 'ok' } : { role: 'tool', content: 'ok', tool_call_id: id });

describe('bindToolCallIds', () => {
  it('按同一条 assistant 的顺序补齐三条缺失 id', () => {
    const out = bindToolCallIds([assistantWith('a', 'b', 'c'), toolMsg(), toolMsg(), toolMsg()]);
    expect(out.slice(1).map((o) => o.message.tool_call_id)).toEqual(['a', 'b', 'c']);
    expect(out.every((o) => o.bound)).toBe(true);
  });

  it('自带的 id 一律不动,但槽位继续前进', () => {
    const out = bindToolCallIds([assistantWith('a', 'b'), toolMsg('own-id'), toolMsg()]);
    expect(out[1].message.tool_call_id).toBe('own-id');
    // 第二条 tool 占第 2 槽,补 b —— 不是补 a(旧实现会因为第一条带了 id 而让队列停在 a)
    expect(out[2].message.tool_call_id).toBe('b');
  });

  it('跨轮残留不再贴错:第二轮用第二轮的 id', () => {
    const out = bindToolCallIds([
      assistantWith('r1-a', 'r1-b', 'r1-c'),
      toolMsg(), // 中断,只回灌一条
      assistantWith('r2-a', 'r2-b'),
      toolMsg(),
      toolMsg(),
    ]);
    expect(out[1].message.tool_call_id).toBe('r1-a');
    expect(out[3].message.tool_call_id).toBe('r2-a');
    expect(out[4].message.tool_call_id).toBe('r2-b');
  });

  it('对不上的不猜:无前置 assistant 时 bound=false 且是空串', () => {
    const out = bindToolCallIds([toolMsg()]);
    expect(out[0].bound).toBe(false);
    expect(out[0].message.tool_call_id).toBe('');
  });

  it('tool_calls 为空的 assistant 不重置游标', () => {
    const out = bindToolCallIds([assistantWith('a', 'b'), toolMsg(), { role: 'assistant', content: '中间插一句', tool_calls: [] }, toolMsg()]);
    expect(out[3].message.tool_call_id).toBe('b');
  });

  it('不改入参(返回新对象)', () => {
    const input = [{ role: 'tool' as const, content: 'ok' }];
    const out = bindToolCallIds([assistantWith('a'), ...input]);
    expect((input[0] as { tool_call_id?: string }).tool_call_id).toBeUndefined();
    expect(out[1].message.tool_call_id).toBe('a');
    expect(out[1].message).not.toBe(input[0]);
  });
});
