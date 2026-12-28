import { describe, expect, it } from 'vitest'
import { buildCodexModelCatalog } from '../src/services/relay-codex-catalog.js'

describe('Codex model_catalog_json 形状映射', () => {
  it('映射上下文、能力、思考档位并跳过重复/无效条目', () => {
    const { catalog, leftOut } = buildCodexModelCatalog([
      {
        id: 'deepseek/v4',
        owned_by: 'deepseek',
        context_window: 32000,
        capabilities: ['vision', 'tools'],
        thinking: { supported: true, levels: ['low', 'high'], default_level: 'low' },
      },
      { id: 'deepseek/v4', owned_by: 'dup' },
      { id: '' },
      { id: 'plain-model', owned_by: 'ihui' },
    ])
    expect(leftOut).toBe(0)
    expect(catalog.models).toHaveLength(2)
    expect(catalog.models[0]).toMatchObject({
      slug: 'deepseek/v4',
      display_name: 'deepseek/v4',
      context_window: 32000,
      effective_context_window_percent: 85,
      default_reasoning_level: 'low',
      supports_parallel_tool_calls: true,
      supports_image_detail_original: true,
      input_modalities: ['text', 'image'],
      supports_reasoning_summaries: true,
      truncation_policy: { mode: 'bytes', limit: 10000 },
    })
    expect(catalog.models[0]!.supported_reasoning_levels.map((x) => x.effort)).toEqual([
      'low',
      'high',
    ])
    expect(catalog.models[1]).toMatchObject({
      slug: 'plain-model',
      context_window: 128000,
      effective_context_window_percent: 95,
      supports_reasoning_summaries: false,
      default_reasoning_level: 'medium',
    })
  })

  it('超过字节上限时保留靠前条目并返回 leftOut', () => {
    const entries = Array.from({ length: 10 }, (_, i) => ({ id: `model-${i}`, owned_by: 'x' }))
    const one = buildCodexModelCatalog([entries[0]], 1_000_000)
    const oneBytes = Buffer.byteLength(JSON.stringify(one.catalog), 'utf8')
    const trimmed = buildCodexModelCatalog(entries, oneBytes * 2)
    expect(trimmed.catalog.models.length).toBeGreaterThanOrEqual(1)
    expect(trimmed.catalog.models.length).toBeLessThan(10)
    expect(trimmed.leftOut).toBe(10 - trimmed.catalog.models.length)
    expect(trimmed.catalog.models[0]!.slug).toBe('model-0')
  })

  it('空目录与非数组输入返回空 models', () => {
    expect(buildCodexModelCatalog(null).catalog).toEqual({ models: [] })
    expect(buildCodexModelCatalog([])).toEqual({ catalog: { models: [] }, leftOut: 0 })
  })
})
