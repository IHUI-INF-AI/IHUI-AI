// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, vi } from 'vitest'
import { parseWorkbuddyModelEntries } from '../src/services/upstream-adapters/workbuddy-adapter.js'
import {
  parseCodeArtsModelEntries,
  parseCodeArtsRatioDisplay,
  codeartsAdapter,
} from '../src/services/upstream-adapters/codearts-adapter.js'
import { parseRaccoonModelEntries } from '../src/services/upstream-adapters/raccoon-adapter.js'
import { opencodeAdapter } from '../src/services/upstream-adapters/opencode-adapter.js'
import { loomyAdapter } from '../src/services/upstream-adapters/loomy-adapter.js'
import { cursorAdapter } from '../src/services/upstream-adapters/cursor-adapter.js'
import type { AdapterAccountContext } from '../src/services/relay-upstream-adapters.js'

describe('WorkBuddy 真实上游目录解析', () => {
  it('credits 字符串解析真实倍率,窗口/输出/视觉/工具全部保留', () => {
    const models = parseWorkbuddyModelEntries(
      JSON.stringify({
        code: 0,
        data: {
          models: [
            {
              id: 'glm-5.3',
              name: 'GLM-5.3',
              credits: 'x0.29 credits',
              maxInputTokens: 256000,
              maxOutputTokens: 32000,
              supportsImages: true,
              supportsToolCall: true,
              vendor: 'zhipu',
              tags: ['badge:限时免费:#FF0000'],
            },
            { id: 'free-x', name: 'Free X', credits: 'x0.00' },
          ],
        },
      }),
    )
    expect(models).not.toBeNull()
    expect(models?.[0]).toMatchObject({
      id: 'glm-5.3',
      name: 'GLM-5.3',
      pointsMultiplier: 0.29,
      contextLength: 256000,
      maxOutputTokens: 32000,
      supportsVision: true,
      supportsToolCall: true,
    })
    expect(models?.[1]?.pointsMultiplier).toBe(0)
    expect(models?.[1]?.contextLength).toBeUndefined()
  })
})

describe('CodeArts 真实内置模型目录解析', () => {
  it('ratio_display 才是倍率;区间取最大档;skip enable=false', () => {
    expect(parseCodeArtsRatioDisplay('0.7x')).toBe(0.7)
    expect(parseCodeArtsRatioDisplay('0.08x~0.18x')).toBe(0.18)
    expect(parseCodeArtsRatioDisplay('0.07x')).toBe(0.07)
    const models = parseCodeArtsModelEntries({
      builtinModels: [
        {
          model_id: 'GLM-5.2',
          model_name: 'GLM-5.2',
          enable: true,
          credit: [{ ratio: 0.05, ratio_display: '0.18x' }, { ratio_display: '0.08x' }],
          time_slots: ['off_peak', 'default'],
          context_window: 198000,
          max_tokens: 32000,
          supports_images: false,
          model_category: '文本生成',
        },
        { model_id: 'disabled-x', enable: false, credit: [{ ratio_display: '9x' }] },
      ],
    })
    expect(models).toHaveLength(1)
    expect(models?.[0]).toMatchObject({
      id: 'GLM-5.2',
      name: 'GLM-5.2',
      pointsMultiplier: 0.18,
      contextLength: 198000,
      maxOutputTokens: 32000,
      supportsVision: false,
    })
    expect(models?.[0]?.rawMetadata?.['time_slots']).toEqual(['off_peak', 'default'])
  })

  it('adapter listModelsDetailed 接到同一解析并返回 ok:true', async () => {
    const fetchImpl = vi.fn(async () => ({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          builtinModels: [
            {
              model_id: 'm1',
              model_name: 'M1',
              enable: true,
              credit: [{ ratio_display: '0.08x~0.18x' }],
              context_window: 128000,
            },
          ],
        }),
    }))
    const ctx = {
      row: { uid: 'u1' },
      credentials: { token: 't', secrets: { accessKeyId: 'ak', secretAccessKey: 'sk' } },
    } as unknown as AdapterAccountContext
    const r = await codeartsAdapter.listModelsDetailed!(ctx, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
    })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.models?.[0]?.pointsMultiplier).toBe(0.18)
  })
})

describe('Raccoon 真实 model_catalog 解析', () => {
  it('billing_effective_multiplier 优先、context_window/max_tokens、tags 视觉', () => {
    const models = parseRaccoonModelEntries({
      data: {
        categories: [
          {
            models: [
              {
                name: 'raccoon-pro',
                model_name: 'raccoon-pro',
                description: 'Raccoon-Pro',
                display_description: '适合通用对话、代码开发、复杂分析和推理任务',
                visible: true,
                tags: ['vision', 'reasoning'],
                params: { context_window: 1000000, max_tokens: 100000 },
                billing_multiplier: 2,
                billing_effective_multiplier: 1,
                billing_status: 'discount',
              },
            ],
          },
        ],
      },
    })
    expect(models?.[0]).toMatchObject({
      id: 'raccoon-pro',
      name: 'Raccoon-Pro',
      pointsMultiplier: 1,
      contextLength: 1000000,
      maxOutputTokens: 100000,
      supportsVision: true,
    })
  })
})

describe('OpenCode / Loomy / Cursor 富清单解析', () => {
  it('OpenCode:免费模型真实倍率 0,limit/capabilities/modalities 全解析', async () => {
    const fetchImpl = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        data: [
          {
            id: 'mimo-v2.6-free',
            name: 'MiMo V2.6 Free',
            type: 'chat',
            modalities: { input: ['text', 'image'], output: ['text'] },
            capabilities: { tools: { supported: true }, reasoning: { supported: true } },
            limit: { context: 200000, output: 64000 },
            cost: { text: { input: { price: 0 }, output: { price: 0 } } },
          },
          {
            id: 'paid',
            name: 'Paid',
            type: 'chat',
            modalities: { input: ['text'] },
            capabilities: { tools: { supported: true } },
            limit: { context: 400000, output: 128000 },
            cost: { text: { input: { price: 3 }, output: { price: 15 } } },
          },
        ],
      }),
    }))
    const ctx = { row: {}, credentials: { token: 'oc' } } as unknown as AdapterAccountContext
    const r = await opencodeAdapter.listModelsDetailed!(ctx, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
    })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.models?.[0]).toMatchObject({
        id: 'mimo-v2.6-free',
        pointsMultiplier: 0,
        contextLength: 200000,
        maxOutputTokens: 64000,
        supportsToolCall: true,
        supportsVision: true,
      })
      expect(r.models?.[1]).toMatchObject({ id: 'paid', supportsVision: false })
      expect(r.models?.[1]?.pointsMultiplier).toBeUndefined()
    }
  })

  it('Loomy:context_length/max_output_tokens/capabilities 保留', async () => {
    const fetchImpl = vi.fn(async () => ({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          object: 'list',
          data: [
            {
              id: 'spark-x2.6',
              name: 'Spark X2.6',
              type: 'chat',
              context_length: 1048576,
              max_output_tokens: 131072,
              capabilities: { vision: false, function_calling: true, reasoning: true },
            },
          ],
        }),
    }))
    const ctx = {
      row: {},
      credentials: { token: 'loomy-session-token' },
    } as unknown as AdapterAccountContext
    const r = await loomyAdapter.listModelsDetailed!(ctx, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
    })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.models?.[0]).toMatchObject({
        id: 'spark-x2.6',
        name: 'Spark X2.6',
        contextLength: 1048576,
        maxOutputTokens: 131072,
        supportsToolCall: true,
        supportsVision: false,
      })
    }
  })

  it('Cursor:clientDisplayName/上下文上限(含 Max 模式)/supportsImages 保留', async () => {
    const fetchImpl = vi.fn(async () => ({
      status: 200,
      ok: true,
      text: async () =>
        JSON.stringify({
          models: [
            {
              name: 'gpt-5.2',
              clientDisplayName: 'GPT-5.2',
              supportsImages: true,
              supportsThinking: true,
              supportsAgent: true,
              contextTokenLimit: 200000,
              contextTokenLimitForMaxMode: 400000,
              vendorName: 'OpenAI',
            },
          ],
        }),
    }))
    const ctx = {
      row: { machineId: 'mid' },
      credentials: { token: 'cur-token', secrets: {} },
    } as unknown as AdapterAccountContext
    const r = await cursorAdapter.listModelsDetailed!(ctx, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
    })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.models?.[0]).toMatchObject({
        id: 'gpt-5.2',
        name: 'GPT-5.2',
        contextLength: 400000,
        supportsVision: true,
      })
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
