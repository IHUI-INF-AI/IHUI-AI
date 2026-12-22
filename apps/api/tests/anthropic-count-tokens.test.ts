// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​‌‍‍‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​‌‍‍​‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​​‌‌‌​‍‍​‌‌​‌‌⁠

import { describe, expect, it } from 'vitest'
import { countAnthropicInputTokens } from '../src/services/anthropic-adapter.js'

describe('Anthropic count_tokens 本地估算', () => {
  it('统计 system、messages、tools 文本并跳过 image base64 大字段', () => {
    const plain = countAnthropicInputTokens({
      model: 'claude-sonnet',
      system: '你是助手',
      messages: [{ role: 'user', content: '你好' }],
    })
    expect(plain).toBeGreaterThanOrEqual(5)
    const withTools = countAnthropicInputTokens({
      model: 'claude-sonnet',
      system: '你是助手',
      tools: [{ name: 'search', description: '搜索网页', input_schema: { type: 'object' } }],
      messages: [{ role: 'user', content: '你好' }],
    })
    expect(withTools).toBeGreaterThan(plain)
    const image = countAnthropicInputTokens({
      model: 'claude-sonnet',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: '看图' },
            {
              type: 'image',
              source: { type: 'base64', media_type: 'image/png', data: 'A'.repeat(200_000) },
            },
          ],
        },
      ],
    })
    expect(image).toBeGreaterThanOrEqual(1600)
    expect(image).toBeLessThan(2000)
  })

  it('tool_use/tool_result 与空输入有稳定下界', () => {
    const tool = countAnthropicInputTokens({
      model: 'claude-sonnet',
      messages: [
        { role: 'assistant', content: [{ type: 'tool_use', name: 'run', input: { cmd: 'ls' } }] },
        {
          role: 'user',
          content: [
            { type: 'tool_result', tool_use_id: 't1', content: [{ type: 'text', text: 'result' }] },
          ],
        },
      ],
    })
    expect(tool).toBeGreaterThan(5)
    expect(countAnthropicInputTokens(null)).toBe(1)
    expect(countAnthropicInputTokens({ model: 'm', messages: [] })).toBe(1)
  })
})
