// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildMasterTierModelOptions,
  buildModelPickerOptions,
  formatModelDisplayLabel,
  groupByCategory,
  groupModelPickerOptions,
  groupModelPickerOptionsByPlatform,
  splitByTier,
  type ModelPickerCatalogModel,
} from '../model-picker'

function catalogModel(
  overrides: Partial<ModelPickerCatalogModel> & { id: string },
): ModelPickerCatalogModel {
  return {
    name: overrides.id,
    provider: 'openai',
    channel: 'platform',
    category: 'chat',
    model_tier: 'latest',
    health_status: 'healthy',
    ...overrides,
  }
}

describe('model-picker shared core', () => {
  it('formats raw model codes the same way on Web and RN', () => {
    expect(formatModelDisplayLabel('gpt-4o-mini', 'gpt-4o-mini', 'openai')).toBe('GPT 4O Mini')
    expect(formatModelDisplayLabel('给我起个名', 'custom-name', 'openai')).toBe('给我起个名')
  })

  it('keeps chat and vision as separate categories in Web order', () => {
    const grouped = groupByCategory([
      { value: 'img-1', label: 'Flux Pro', category: 'image', tier: 'latest' },
      { value: 'v-1', label: 'GPT-4o', category: 'vision', tier: 'latest' },
      { value: 'c-1', label: 'DeepSeek V4', category: 'chat', tier: 'latest' },
    ])
    expect(grouped.map(([category]) => category)).toEqual(['chat', 'vision', 'image'])
  })

  it('drops legacy/non-selectable entries just like Web splitByTier', () => {
    const { primary } = splitByTier([
      { value: 'a', label: 'Old', category: 'chat', tier: 'legacy' },
      { value: 'b', label: 'Embed', category: 'embedding', tier: 'latest' },
      { value: 'c', label: 'Current', category: 'chat', tier: 'latest' },
    ])
    expect(primary.map((item) => item.value)).toEqual(['c'])
  })

  it('expands routes by pool scope and keeps only that scope in the picker', () => {
    const catalog: ModelPickerCatalogModel[] = [
      catalogModel({
        id: 'platform-handle',
        name: 'DeepSeek V4',
        channel: 'platform',
        points_multiplier: 0,
        routes: [
          {
            id: 'platform-handle',
            channel: 'platform',
            provider: 'deepseek',
            health_status: 'healthy',
            points_multiplier: 0,
          },
        ],
      }),
      catalogModel({
        id: 'pool-handle',
        name: 'DeepSeek V4',
        channel: 'pool',
        pool_scope: 'personal',
        model_key: 'pool|deepseek-v4',
        points_multiplier: 0,
        routes: [
          {
            id: 'pool-handle',
            channel: 'pool',
            pool_scope: 'personal',
            provider: 'trae',
            bare_model: 'deepseek-v4',
            health_status: 'healthy',
            points_multiplier: 0,
            account_count: 3,
          },
        ],
      }),
    ]
    const personal = buildModelPickerOptions(catalog, 'personal')
    expect(personal).toHaveLength(1)
    expect(personal[0]).toMatchObject({
      channel: 'pool',
      poolScope: 'personal',
      pointsMultiplier: 0,
      label: 'DeepSeek V4',
    })
    const ops = buildModelPickerOptions(catalog, 'ops')
    expect(ops).toHaveLength(1)
    expect(ops[0]).toMatchObject({
      id: 'platform-handle',
      channel: 'platform',
      pointsMultiplier: 0,
    })
  })

  it('管理员全量视图:个人档也保留平台+个人+运营池全部模型,不丢 SwiftAPI 等平台通道', () => {
    const catalog: ModelPickerCatalogModel[] = [
      catalogModel({
        id: 'swiftapi/claude-sonnet',
        name: 'Claude Sonnet Swift',
        provider: 'swiftapi',
        channel: 'platform',
      }),
      catalogModel({
        id: 'trae/gpt-5.4',
        name: 'GPT 5.4 Personal',
        provider: 'trae',
        channel: 'pool',
        pool_scope: 'personal',
      }),
      catalogModel({
        id: 'workbuddy/ops-model',
        name: 'Ops Model',
        provider: 'workbuddy',
        channel: 'pool',
        pool_scope: 'ops',
      }),
    ]
    const options = buildModelPickerOptions(catalog, 'personal', true)
    expect(options.map((item) => item.id).sort()).toEqual([
      'swiftapi/claude-sonnet',
      'trae/gpt-5.4',
      'workbuddy/ops-model',
    ])
    expect(options.find((item) => item.id === 'swiftapi/claude-sonnet')?.channel).toBe('platform')
    expect(options.find((item) => item.id === 'workbuddy/ops-model')?.poolScope).toBe('ops')
  })

  it('总管档位模型只留平台/运营号池通道，并把号池裸 id 转成提供方句柄', () => {
    const catalog: ModelPickerCatalogModel[] = [
      catalogModel({
        id: 'gemini/gemini-2.5-flash',
        name: 'Gemini 2.5 Flash',
        provider: 'gemini',
        channel: 'platform',
        points_multiplier: 0,
      }),
      catalogModel({
        id: 'person-deepseek-v4-1-flash-261017',
        name: 'DeepSeek V4.1 Flash',
        provider: 'doubao',
        channel: 'pool',
        pool_scope: 'ops',
        points_multiplier: 0,
      }),
      catalogModel({
        id: 'gfmodel',
        name: 'Qoder Flash',
        provider: 'qoder',
        channel: 'pool',
        pool_scope: 'ops',
        points_multiplier: 0,
      }),
      catalogModel({
        id: 'grok-4.6',
        name: 'Grok 4.6',
        provider: 'cursor',
        channel: 'pool',
        pool_scope: 'personal',
        points_multiplier: 0,
      }),
    ]
    const options = buildMasterTierModelOptions(catalog)
    expect(options.map((item) => item.value)).toEqual(
      expect.arrayContaining([
        'gemini/gemini-2.5-flash',
        'doubao/person-deepseek-v4-1-flash-261017',
        'qoder/gfmodel',
      ]),
    )
    expect(options.some((item) => item.label === 'Grok 4.6')).toBe(false)
    expect(options.some((item) => item.label.includes('Grok 4.6'))).toBe(false)
  })

  it('preserves points multiplier and groups with a caller-provided i18n label', () => {
    const catalog: ModelPickerCatalogModel[] = [
      catalogModel({
        id: 'paid-vision',
        name: 'GPT-4o',
        category: 'vision',
        points_multiplier: 3,
      }),
      catalogModel({ id: 'free-chat', name: 'GLM-5', points_multiplier: 0 }),
    ]
    const options = buildModelPickerOptions(catalog, 'ops')
    const groups = groupModelPickerOptions(options, (category) =>
      category === 'chat' ? '对话推理' : '视觉理解',
    )
    expect(groups.map((group) => [group.title, group.models.length])).toEqual([
      ['对话推理', 1],
      ['视觉理解', 1],
    ])
    expect(options.find((item) => item.id === 'paid-vision')?.pointsMultiplier).toBe(3)
    expect(options.find((item) => item.id === 'free-chat')?.pointsMultiplier).toBe(0)
  })

  it('groups admin picker options by platform in vendor order and keeps category order inside each group', () => {
    const groups = groupModelPickerOptionsByPlatform([
      { value: 'img', label: 'Image', category: 'image', provider: 'openai' },
      { value: 'wb-chat', label: 'WB Chat', category: 'chat', provider: 'workbuddy' },
      { value: 'oa-chat', label: 'OA Chat', category: 'chat', provider: 'openai' },
      { value: 'wb-vision', label: 'WB Vision', category: 'vision', provider: 'workbuddy' },
      { value: 'misc', label: 'Misc', category: 'chat', provider: 'unknown-vendor' },
    ])
    expect(groups.map((group) => [group.vendor, group.items.map((item) => item.value)])).toEqual([
      ['workbuddy', ['wb-chat', 'wb-vision']],
      ['openai', ['oa-chat', 'img']],
      ['unknown-vendor', ['misc']],
    ])
  })

  it('passes active promotion and base multiplier through to picker options', () => {
    const promotion = {
      id: 'promo-new-year',
      name: '跨年盛惠',
      discountMultiplier: 0.6,
      discountLabel: '6折',
      startsAt: '2026-12-20T00:00:00.000Z',
      endsAt: '2026-12-31T08:00:00.000Z',
    }
    const options = buildModelPickerOptions(
      [
        catalogModel({
          id: 'platform-promo',
          name: 'OpenAI Fast',
          channel: 'platform',
          points_multiplier: 0.06,
          base_points_multiplier: 0.1,
          promotion,
        }),
        catalogModel({
          id: 'pool-promo',
          name: 'DeepSeek V4',
          channel: 'pool',
          pool_scope: 'personal',
          points_multiplier: 0.3,
          routes: [
            {
              id: 'pool-promo',
              channel: 'pool',
              pool_scope: 'personal',
              provider: 'trae',
              health_status: 'healthy',
              points_multiplier: 0.3,
              base_points_multiplier: 0.5,
              promotion,
            },
          ],
        }),
      ],
      'ops',
    )
    expect(options[0]).toMatchObject({
      id: 'platform-promo',
      pointsMultiplier: 0.06,
      basePointsMultiplier: 0.1,
      promotion,
    })
    const personal = buildModelPickerOptions(
      [
        catalogModel({
          id: 'pool-promo',
          name: 'DeepSeek V4',
          channel: 'pool',
          pool_scope: 'personal',
          points_multiplier: 0.3,
          routes: [
            {
              id: 'pool-promo',
              channel: 'pool',
              pool_scope: 'personal',
              provider: 'trae',
              health_status: 'healthy',
              points_multiplier: 0.3,
              base_points_multiplier: 0.5,
              promotion,
            },
          ],
        }),
      ],
      'personal',
    )
    expect(personal[0]).toMatchObject({
      pointsMultiplier: 0.3,
      basePointsMultiplier: 0.5,
      promotion,
    })
  })

  it('只放行探活 healthy 的通道,down/pending/unknown 与非健康 ASR 都不进入选择器', () => {
    const options = buildModelPickerOptions(
      [
        catalogModel({ id: 'healthy-chat', name: 'Healthy Chat' }),
        catalogModel({ id: 'down-chat', name: 'Down Chat', health_status: 'down' }),
        catalogModel({ id: 'pending-chat', name: 'Pending Chat', health_status: 'pending' }),
        catalogModel({ id: 'unknown-chat', name: 'Unknown Chat', health_status: 'unknown' }),
        catalogModel({
          id: 'down-asr',
          name: 'Down ASR',
          category: 'asr',
          health_status: 'down',
        }),
        catalogModel({
          id: 'healthy-asr',
          name: 'Healthy ASR',
          category: 'asr',
          health_status: 'healthy',
        }),
      ],
      'ops',
    )
    expect(options.map((item) => item.id)).toEqual(['healthy-chat', 'healthy-asr'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
