// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * tool 消息的 tool_call_id 绑定(2026-12-01 立,G-fc-toolcall-id)。
 *
 * 立因:回灌工具结果时,`role:'tool'` 的消息必须带 `tool_call_id`(OpenAI 协议硬要求)。
 * 原实现用一个**跨轮不重置的全局队列**(`pendingToolCallIds`)按 FIFO 兜底,只在消息自身
 * 没有 id 时才消费队列。这有两个错配口子:
 *
 *   ① 队列跨轮残留:第一轮 push 了 N 个 id 但只回灌了部分(中断/部分失败),剩余 id 留到
 *      下一轮,下一轮任何一条"无 id 的 tool 消息"会先 shift 到**上一轮**的 id;
 *   ② 会话恢复:历史消息从磁盘读回时 tool 消息可能丢 id,而新 run 的队列是空的,shift 拿到
 *      空串,provider 会直接拒绝整条请求(实测 400)。
 *
 * 正确判据不是"全局第几个",而是"它响应的那条 assistant 消息里的第几个 tool_calls"。
 * 所以这里按"最近一条带 tool_calls 的 assistant"重建配对,遇到新的 assistant 就重置游标。
 * 消息自带 `tool_call_id` 的优先用自带值(原生闭环优先),只对缺失的补。
 */

export interface ToolCallBindingMessage {
  role: string;
  content: string;
  tool_calls?: ReadonlyArray<{ id: string }>;
  tool_call_id?: string;
}

export interface ToolCallBindingResult<T> {
  message: T & { tool_call_id?: string };
  /** 补出的 id 是否真有对应调用;false 表示这条 tool 消息对不上任何 assistant 调用 */
  bound: boolean;
}

/**
 * 逐条补齐 tool_call_id(不修改入参,返回新对象)。
 *
 * 纪律:
 *   - 只补缺失的,已有值一律不动——原生闭环的正确性高于兜底;
 *   - 游标只随 tool 消息前进;assistant 每出现一次带 tool_calls 的消息就重置;
 *   - 对不上的不猜:返回空串并标 `bound=false`,由调用方决定丢弃还是保留,不静默编造 id。
 */
export function bindToolCallIds<T extends ToolCallBindingMessage>(
  messages: readonly T[],
): Array<ToolCallBindingResult<T>> {
  let pendingIds: readonly string[] = [];
  let cursor = 0;

  return messages.map((message) => {
    if (message.role === 'assistant' && Array.isArray(message.tool_calls) && message.tool_calls.length > 0) {
      pendingIds = message.tool_calls.map((call) => call.id);
      cursor = 0;
      return { message, bound: true };
    }

    if (message.role !== 'tool') return { message, bound: true };

    const slot = cursor;
    cursor += 1;

    const own = message.tool_call_id;
    if (own !== undefined && own !== '') return { message, bound: true };

    const id = pendingIds[slot];
    if (id === undefined) return { message: { ...message, tool_call_id: '' }, bound: false };
    return { message: { ...message, tool_call_id: id }, bound: true };
  });
}
