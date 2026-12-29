// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * qoder 桥请求体:工具回执必须转成 user,且末条必须是 user
 *
 * 背景(2026-12-15 实测):桥硬约束「最后一条消息必须是 user」。OpenAI 形态的多轮
 * 工具对话里末条恒为 role:'tool'(工具回执),直接透传必被桥 400 拒绝 —— 线上表现
 * 是「第一轮工具调用成功、第二轮 400 Bad Request」,8 个可用账号全部作废。
 * 本档钉住:① tool 回执就地转 user 且带 tool_call_id 标注;② 转换后末条仍非 user
 * 时补一条续跑提示;③ 普通 user/assistant 消息逐字不动;④ 文本工具协议仍作为
 * system 消息注入在最前。
 */
import { describe, it, expect } from 'vitest'
import { buildBridgeBody } from '../src/services/upstream-adapters/qoder-adapter.js'
import type { NormalizedChatRequest } from '../src/services/relay-upstream-adapters.js'

function req(messages: NormalizedChatRequest['messages'], tools?: unknown[]): NormalizedChatRequest {
  return { model: 'qmodel_38max', messages, stream: false, tools }
}

describe('qoder buildBridgeBody:工具回执转 user', () => {
  it('末条 tool 回执 → 转成 user 且带 tool_call_id 标注', () => {
    const body = buildBridgeBody(
      req([
        { role: 'user', content: '列文件' },
        { role: 'assistant', content: '' },
        { role: 'tool', content: 'README.md src/', tool_call_id: 'call_1' },
      ]),
    )
    const msgs = body.messages as Array<{ role: string; content: unknown }>
    expect(msgs).toHaveLength(3)
    expect(msgs[2]!.role).toBe('user')
    expect(String(msgs[2]!.content)).toContain('【工具结果 call_1】')
    expect(String(msgs[2]!.content)).toContain('README.md src/')
    // 末条必须是 user —— 桥的硬约束
    expect(msgs[msgs.length - 1]!.role).toBe('user')
  })

  it('不带 tool_call_id 的 tool 回执同样转 user(用无 id 标注)', () => {
    const body = buildBridgeBody(
      req([
        { role: 'user', content: 'x' },
        { role: 'tool', content: 'ok' },
      ]),
    )
    const msgs = body.messages as Array<{ role: string; content: unknown }>
    expect(msgs[1]!.role).toBe('user')
    expect(String(msgs[1]!.content)).toContain('【工具结果】')
  })

  it('末条是 assistant 时补一条 user 续跑提示', () => {
    const body = buildBridgeBody(
      req([
        { role: 'user', content: 'x' },
        { role: 'assistant', content: '我在想' },
      ]),
    )
    const msgs = body.messages as Array<{ role: string; content: unknown }>
    expect(msgs).toHaveLength(3)
    expect(msgs[2]!.role).toBe('user')
    expect(msgs[msgs.length - 1]!.role).toBe('user')
  })

  it('末条已是 user 时不补提示(不加噪声)', () => {
    const body = buildBridgeBody(req([{ role: 'user', content: 'hi' }]))
    const msgs = body.messages as Array<{ role: string }>
    expect(msgs).toHaveLength(1)
  })

  it('普通 user/assistant 消息逐字保留,文本工具协议仍注入在最前', () => {
    const body = buildBridgeBody(
      req(
        [
          { role: 'user', content: '第一句' },
          { role: 'assistant', content: '答一句' },
        ],
        [{ type: 'function', function: { name: 'list_files', parameters: { type: 'object' } } }],
      ),
    )
    const msgs = body.messages as Array<{ role: string; content: unknown }>
    expect(msgs[0]!.role).toBe('system')
    expect(msgs[1]).toEqual({ role: 'user', content: '第一句' })
    expect(msgs[2]).toEqual({ role: 'assistant', content: '答一句' })
  })

  it('非字符串 content 序列化成文本(桥只吃字符串)', () => {
    const body = buildBridgeBody(
      req([
        { role: 'user', content: 'x' },
        { role: 'tool', content: [{ type: 'text', text: 'ok' }], tool_call_id: 'c9' },
      ]),
    )
    const msgs = body.messages as Array<{ role: string; content: unknown }>
    expect(typeof msgs[1]!.content).toBe('string')
    expect(String(msgs[1]!.content)).toContain('ok')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
