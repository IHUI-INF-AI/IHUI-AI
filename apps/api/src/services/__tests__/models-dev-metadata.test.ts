// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * models.dev 元数据单测（2026-12-20 立）。
 * 钉住：模型名归一（大小写/点下划线/日期尾缀）与索引的多种命中路径（全名、尾名、provider 前缀）。
 */
import { describe, it, expect, vi } from 'vitest'

vi.mock('../../db/index.js', () => ({ db: {}, dbRead: {} }))
vi.mock('../../utils/logger.js', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}))

import { buildModelsDevIndex, modelsDevMetaToWire, normalizeModelId } from '../models-dev-metadata.js'

describe('normalizeModelId', () => {
  it('小写、点/下划线转连字符、去 8 位日期尾缀', () => {
    expect(normalizeModelId(' Claude_Sonnet_4.5 ')).toBe('claude-sonnet-4-5')
    expect(normalizeModelId('gpt-5-20250807')).toBe('gpt-5')
    expect(normalizeModelId('deepseek_v3')).toBe('deepseek-v3')
  })
})

describe('buildModelsDevIndex', () => {
  const raw = {
    anthropic: {
      id: 'anthropic',
      models: {
        'claude-sonnet-4-5': {
          id: 'claude-sonnet-4-5',
          name: 'Claude Sonnet 4.5',
          description: 'Anthropic 的均衡模型',
          reasoning: true,
          tool_call: true,
          limit: { context: 200000, output: 64000 },
          cost: { input: 3, output: 15 },
        },
      },
    },
    openrouter: {
      id: 'openrouter',
      models: {
        'anthropic/claude-sonnet-4-5': {
          id: 'anthropic/claude-sonnet-4-5',
          name: 'Claude Sonnet 4.5 (OR)',
          tool_call: true,
          limit: { context: 1000000, output: 64000 },
        },
      },
    },
    openai: {
      id: 'openai',
      models: {
        'gpt-5': { id: 'gpt-5', name: 'GPT-5', tool_call: true },
      },
    },
  }
  const index = buildModelsDevIndex(raw)

  it('全名、去供应商前缀尾名都能命中', () => {
    expect(index.get('claude-sonnet-4-5')?.name).toBe('Claude Sonnet 4.5')
    expect(index.get('anthropic/claude-sonnet-4-5')).toBeTruthy()
  })

  it('元数据字段完整转成结构化值（缺省 null）', () => {
    const meta = index.get('anthropic/claude-sonnet-4-5')
    expect(meta?.reasoning).toBe(true)
    expect(meta?.toolCall).toBe(true)
    expect(meta?.contextLimit).toBe(200000)
    expect(meta?.outputLimit).toBe(64000)
    expect(meta?.costInput).toBe(3)
    const gpt = index.get('gpt-5')
    expect(gpt?.reasoning).toBe(false)
    expect(gpt?.contextLimit).toBeNull()
    expect(gpt?.costInput).toBeNull()
  })

  it('归一化后的模型名可命中（Claude_Sonnet_4.5）', () => {
    expect(index.get(normalizeModelId('Claude_Sonnet_4.5'))?.name).toBe('Claude Sonnet 4.5')
  })

  it('未知模型 → undefined；空 raw 不抛错', () => {
    expect(index.get('no-such-model')).toBeUndefined()
    expect(buildModelsDevIndex({}).size).toBe(0)
  })

  it('公开接口线上形态：有值字段带出、null 字段整键省略、无元数据返回 null', () => {
    const wire = modelsDevMetaToWire({
      id: 'x',
      name: 'GPT-5',
      description: '旗舰模型',
      reasoning: true,
      toolCall: true,
      contextLimit: 400000,
      outputLimit: null,
      costInput: 1.25,
      costOutput: 10,
    })
    expect(wire).toEqual({
      name: 'GPT-5',
      description: '旗舰模型',
      reasoning: true,
      tool_call: true,
      context_limit: 400000,
      cost_input: 1.25,
      cost_output: 10,
    })
    expect('output_limit' in (wire as unknown as Record<string, unknown>)).toBe(false)
    expect(modelsDevMetaToWire(null)).toBeNull()
  })
})