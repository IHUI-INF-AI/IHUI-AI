// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 倍率覆盖面的纯判据测试(2026-11-23 立)。
 *
 * 钉住四件事:
 *   ① 显式 0 必须保留(不能把"免费"当成"没配"回落成 1);
 *   ② 有 DB 值就覆盖关键词推断;
 *   ③ 裸模型名 / provider 前缀 / 号池 `[provider]` 后缀都能命中同一份覆盖;
 *   ④ 空值/坏值回落推断,不改现价。
 */
import { describe, expect, it } from 'vitest'
import { inferPointsMultiplierFromRules } from '@ihui/shared'
import {
  buildPointsMultiplierOverrideMap,
  buildTokenCostPer1kMap,
  findPointsMultiplierGroupMembers,
  inferPointsMultiplier,
  isProviderScopedPointsMultiplierProvider,
  lookupPointsMultiplierForProvider,
  lookupPointsMultiplierOverride,
  lookupProviderPointsMultiplierOverride,
  lookupTokenCostPer1kFromMap,
  normalizePointsModelId,
  parsePointsMultiplierOverride,
  resolvePointsMultiplierWithOverride,
} from '../src/services/points-multiplier.js'

describe('points multiplier override', () => {
  it('不再存在任何 1/30 展示换算,实际扣费倍率直接等于展示倍率', () => {
    // 日常基准 = 成本×3;展示与实际扣费同源,任何 /30 或 ×30 的隐藏刻度都不得回潮。
    expect(resolvePointsMultiplierWithOverride('claude-opus-5-5', 34.56)).toBe(34.56)
    expect(resolvePointsMultiplierWithOverride('claude-opus-5-5', 4.76)).toBe(4.76)
    expect(resolvePointsMultiplierWithOverride('claude-opus-5-5', 0)).toBe(0)
  })

  it('显式 0 是合法覆盖,不得回落成推断值', () => {
    expect(parsePointsMultiplierOverride('0.00')).toBe(0)
    expect(resolvePointsMultiplierWithOverride('claude-opus-5-5', 0)).toBe(0)
  })

  it('非空 DB 值覆盖关键词推断;空值/坏值回落推断', () => {
    expect(resolvePointsMultiplierWithOverride('claude-opus-5-5', 10)).toBe(10)
    expect(resolvePointsMultiplierWithOverride('claude-opus-5-5', null)).toBe(30)
    expect(resolvePointsMultiplierWithOverride('claude-opus-5-5', undefined)).toBe(30)
    expect(resolvePointsMultiplierWithOverride('claude-opus-5-5', Number.NaN)).toBe(30)
    expect(resolvePointsMultiplierWithOverride('claude-opus-5-5', -1)).toBe(30)
  })

  it('裸名、provider 前缀、号池后缀三种写法命中同一覆盖', () => {
    const map = buildPointsMultiplierOverrideMap([
      {
        modelId: 'claude-opus-5-5',
        providerCode: 'opencode',
        pointsMultiplier: '10.00',
      },
    ])
    expect(lookupPointsMultiplierOverride(map, 'claude-opus-5-5')).toBe(10)
    expect(lookupPointsMultiplierOverride(map, 'opencode/claude-opus-5-5')).toBe(10)
    expect(lookupPointsMultiplierOverride(map, 'claude-opus-5-5 [opencode]')).toBe(10)
  })

  it('同模型跨渠道取值冲突时不再取最高，各渠道只用自己行的倍率', () => {
    const map = buildPointsMultiplierOverrideMap([
      { modelId: 'gpt-5.6', providerCode: 'ihui', pointsMultiplier: '10.00' },
      { modelId: 'gpt-5.6', providerCode: 'openrouter', pointsMultiplier: '30.00' },
      { modelId: 'free-model', providerCode: 'x', pointsMultiplier: '' },
    ])
    expect(lookupPointsMultiplierOverride(map, 'gpt-5.6')).toBeUndefined()
    expect(lookupPointsMultiplierForProvider(map, 'ihui', 'gpt-5.6')).toBe(10)
    expect(lookupPointsMultiplierForProvider(map, 'openrouter', 'gpt-5.6')).toBe(30)
    expect(lookupPointsMultiplierOverride(map, 'free-model')).toBeUndefined()
  })

  it('模型名归一:大小写/空白/号池后缀', () => {
    expect(normalizePointsModelId('  OpenCode/Claude-Opus-5-5 [opencode] ')).toBe(
      'opencode/claude-opus-5-5',
    )
  })

  it('同一逻辑模型跨平台/号池/端口各自保留本渠道倍率，不再被最高价抬走', () => {
    const map = buildPointsMultiplierOverrideMap([
      {
        modelId: 'sn-kimi-k3-1-pro',
        displayName: 'Kimi-K3.1-Pro',
        providerCode: 'raccoon',
        pointsMultiplier: '1.00',
      },
      {
        modelId: 'kimi-k3.1-pro',
        displayName: 'Kimi-K3.1-Pro',
        providerCode: 'workbuddy',
        pointsMultiplier: '0.97',
      },
      {
        modelId: '0',
        displayName: '快速',
        providerCode: 'doubao',
        pointsMultiplier: '1.00',
      },
      {
        modelId: 'fast-model',
        displayName: '快速',
        providerCode: 'workbuddy',
        pointsMultiplier: '0.15',
      },
    ])
    expect(lookupPointsMultiplierForProvider(map, 'raccoon', 'sn-kimi-k3-1-pro')).toBe(1)
    expect(lookupPointsMultiplierForProvider(map, 'workbuddy', 'kimi-k3.1-pro')).toBe(0.97)
    // 该全局键只有 WorkBuddy 一家登记（其他渠道用带前缀别名），不会串到别家
    expect(lookupPointsMultiplierOverride(map, 'kimi-k3.1-pro')).toBe(0.97)
    expect(lookupPointsMultiplierForProvider(map, 'doubao', '0')).toBe(1)
    expect(lookupPointsMultiplierForProvider(map, 'workbuddy', 'fast-model')).toBe(0.15)
    expect(lookupPointsMultiplierForProvider(map, 'cursor', 'fast-model')).toBe(0.15)
  })

  it('WorkBuddy 同组多行取更低售价防止误解锁高价，且不跨渠道取 Cursor 行', () => {
    const map = buildPointsMultiplierOverrideMap([
      {
        modelId: 'default',
        displayName: 'Default',
        providerCode: 'workbuddy',
        pointsMultiplier: '2.20',
      },
      {
        modelId: 'auto',
        displayName: 'Auto',
        providerCode: 'workbuddy',
        pointsMultiplier: '1.00',
      },
      {
        modelId: 'default',
        displayName: 'Auto',
        providerCode: 'cursor',
        pointsMultiplier: '1.00',
      },
    ])
    expect(lookupPointsMultiplierForProvider(map, 'workbuddy', 'default')).toBe(2.2)
    expect(lookupPointsMultiplierForProvider(map, 'workbuddy', 'auto')).toBe(1)
    expect(lookupPointsMultiplierForProvider(map, 'cursor', 'default')).toBe(1)
    expect(lookupPointsMultiplierForProvider(map, 'cursor', 'cursor-default', 'Auto')).toBe(1)
    expect(lookupPointsMultiplierForProvider(map, 'cursor', 'auto')).toBe(1)
  })

  it('WorkBuddy 按上游 credits 独立取自己的行，不被平台同款高倍率抬走', () => {
    const map = buildPointsMultiplierOverrideMap([
      {
        modelId: 'glm-5.4',
        displayName: 'GLM-5.4',
        providerCode: 'openrouter',
        pointsMultiplier: '9.51',
        isRelayPublic: true,
      },
      {
        modelId: 'glm-5.4',
        displayName: 'GLM-5.4',
        providerCode: 'workbuddy',
        pointsMultiplier: '0.69',
        isRelayPublic: true,
      },
      {
        modelId: 'deepseek-v4.1-flash',
        displayName: 'DeepSeek-V4.1-Flash',
        providerCode: 'workbuddy',
        pointsMultiplier: '0.11',
        isRelayPublic: true,
      },
      {
        modelId: 'hy4flash-free',
        displayName: 'HY4 Flash Free',
        providerCode: 'workbuddy',
        pointsMultiplier: '0.00',
        isRelayPublic: true,
      },
    ])
    // 各渠道按自己的行取价，冲突全局键不串价
    expect(lookupPointsMultiplierOverride(map, 'glm-5.4')).toBeUndefined()
    expect(lookupPointsMultiplierForProvider(map, 'openrouter', 'glm-5.4')).toBe(9.51)
    // 所有非空渠道都做渠道隔离；WorkBuddy 只看自己的行，并支持前缀/大小写
    expect(isProviderScopedPointsMultiplierProvider('WorkBuddy')).toBe(true)
    expect(isProviderScopedPointsMultiplierProvider('openrouter')).toBe(true)
    expect(lookupProviderPointsMultiplierOverride(map, 'workbuddy', 'glm-5.4')).toBe(0.69)
    expect(lookupPointsMultiplierForProvider(map, 'workbuddy', 'glm-5.4')).toBe(0.69)
    expect(lookupPointsMultiplierForProvider(map, 'WORKBUDDY', 'GLM-5.4')).toBe(0.69)
    expect(lookupPointsMultiplierForProvider(map, 'workbuddy', 'workbuddy/glm-5.4')).toBe(0.69)
    expect(lookupPointsMultiplierForProvider(map, 'workbuddy', 'deepseek-v4.1-flash')).toBe(0.11)
    expect(lookupPointsMultiplierForProvider(map, 'workbuddy', 'hy4flash-free')).toBe(0)
  })

  it('个人号池历史别名按同一逻辑模型归组：person- 前缀与日期后缀自动对齐公开档', () => {
    const map = buildPointsMultiplierOverrideMap([
      {
        modelId: 'kimi-k3.1-pro-highspeed',
        providerCode: 'trae',
        pointsMultiplier: '1.91',
        isRelayPublic: true,
      },
      {
        modelId: 'mimo-v2.6-flash',
        providerCode: 'mimo',
        pointsMultiplier: '0.61',
        isRelayPublic: true,
      },
      {
        modelId: 'person-kimi-k3-1-pro-highspeed-261111',
        providerCode: 'doubao',
        pointsMultiplier: '1.00',
        isRelayPublic: false,
      },
      {
        modelId: 'person-mimo-v2-6-flash',
        providerCode: 'doubao',
        pointsMultiplier: '1.00',
        isRelayPublic: false,
      },
    ])
    // 跨渠道人个号池别名不再被公开档高价抬走，各自只用自己的倍率
    expect(
      lookupPointsMultiplierForProvider(map, 'doubao', 'person-kimi-k3-1-pro-highspeed-261111'),
    ).toBe(1)
    expect(
      lookupPointsMultiplierForProvider(map, 'doubao', 'person-mimo-v2-6-flash'),
    ).toBe(1)
    expect(lookupPointsMultiplierForProvider(map, 'trae', 'kimi-k3.1-pro-highspeed')).toBe(1.91)
    expect(lookupPointsMultiplierForProvider(map, 'mimo', 'mimo-v2.6-flash')).toBe(0.61)
    expect(lookupPointsMultiplierOverride(map, 'person-kimi-k3-1-pro-highspeed-261111')).toBe(1)
  })

  it('DeepSeek V4.1 Flash 含 1017 快照后缀按渠道各自取价，:batch 不混入', () => {
    const map = buildPointsMultiplierOverrideMap([
      {
        modelId: 'deepseek-v4.1-flash',
        displayName: 'DeepSeek-V4.1-Flash',
        providerCode: 'workbuddy',
        pointsMultiplier: '2.60',
        isRelayPublic: true,
      },
      {
        modelId: 'deepseek-v4.1-flash-1017',
        displayName: 'DeepSeek: DeepSeek V4.1 Flash 1017',
        providerCode: 'openrouter',
        pointsMultiplier: '2.60',
        isRelayPublic: true,
      },
      {
        modelId: 'deepseek-v41-flash-1017',
        displayName: 'DeepSeek V4.1 Flash 1017',
        providerCode: 'cursor',
        pointsMultiplier: '4.76',
        isRelayPublic: true,
      },
      {
        modelId: 'sn-deepseek-v4-1-flash-1017',
        displayName: 'DeepSeek-V4.1-Flash-1017',
        providerCode: 'raccoon',
        pointsMultiplier: '0.25',
        isRelayPublic: false,
      },
      {
        modelId: 'person-deepseek-v4-1-flash-261017',
        displayName: 'DeepSeek V4.1 Flash',
        providerCode: 'doubao',
        pointsMultiplier: '1.00',
        isRelayPublic: false,
      },
      {
        modelId: 'deepseek-v4.1-flash:batch',
        displayName: 'DeepSeek: DeepSeek V4.1 Flash (batch)',
        providerCode: 'openrouter',
        pointsMultiplier: '1.00',
        isRelayPublic: true,
      },
    ])
    expect(lookupPointsMultiplierForProvider(map, 'workbuddy', 'deepseek-v4.1-flash')).toBe(2.6)
    expect(lookupPointsMultiplierForProvider(map, 'workbuddy', 'deepseek-v4.1-flash-1017')).toBe(2.6)
    expect(lookupPointsMultiplierForProvider(map, 'openrouter', 'deepseek-v4.1-flash-1017')).toBe(2.6)
    expect(lookupPointsMultiplierForProvider(map, 'cursor', 'deepseek-v41-flash-1017')).toBe(4.76)
    expect(lookupPointsMultiplierForProvider(map, 'raccoon', 'sn-deepseek-v4-1-flash-1017')).toBe(0.25)
    expect(lookupPointsMultiplierForProvider(map, 'raccoon', 'raccoon/sn-deepseek-v4-1-flash-1017')).toBe(0.25)
    expect(lookupPointsMultiplierForProvider(map, 'doubao', 'person-deepseek-v4-1-flash-261017')).toBe(1)
    expect(lookupPointsMultiplierForProvider(map, 'openrouter', 'deepseek-v4.1-flash:batch')).toBe(1)
    expect(lookupPointsMultiplierOverride(map, 'deepseek-v4.1-flash')).toBe(2.6)
  })

  it('后台改一个渠道倍率时只联动同渠道同逻辑模型，跨渠道与 :batch 不混入', () => {
    const rows = [
      {
        id: 1,
        modelId: 'deepseek-v4.1-flash',
        displayName: 'DeepSeek-V4.1-Flash',
        providerCode: 'workbuddy',
        pointsMultiplier: '4.76',
        isRelayPublic: true,
      },
      {
        id: 2,
        modelId: 'deepseek-v41-flash-1017',
        displayName: 'DeepSeek V4.1 Flash 1017',
        providerCode: 'workbuddy',
        pointsMultiplier: '4.76',
        isRelayPublic: true,
      },
      {
        id: 3,
        modelId: 'chinese/x-other',
        displayName: 'Other',
        providerCode: 'workbuddy',
        pointsMultiplier: '4.76',
        isRelayPublic: true,
      },
      {
        id: 4,
        modelId: 'deepseek-v4.1-flash:batch',
        displayName: 'DeepSeek: DeepSeek V4.1 Flash (batch)',
        providerCode: 'workbuddy',
        pointsMultiplier: '1.00',
        isRelayPublic: true,
      },
      {
        id: 5,
        modelId: 'deepseek-v41-flash-1017',
        displayName: 'DeepSeek V4.1 Flash 1017',
        providerCode: 'cursor',
        pointsMultiplier: '4.76',
        isRelayPublic: true,
      },
    ]
    expect(findPointsMultiplierGroupMembers(rows, rows[0]!).map((r) => r.id)).toEqual([1, 2])
  })

  it('加号型号不得与无加号型号并组:Command R+ / Command A+ 不抬价 Command R / Command A', () => {
    const map = buildPointsMultiplierOverrideMap([
      {
        modelId: 'command-r-08-2024',
        displayName: 'Cohere: Command R (08-2024)',
        providerCode: 'openrouter',
        pointsMultiplier: '1.30',
        isRelayPublic: true,
      },
      {
        modelId: 'command-r-plus-08-2024',
        displayName: 'Cohere: Command R+ (08-2024)',
        providerCode: 'openrouter',
        pointsMultiplier: '21.60',
        isRelayPublic: true,
      },
      {
        modelId: 'command-a',
        displayName: 'Cohere: Command A',
        providerCode: 'openrouter',
        pointsMultiplier: '1.00',
        isRelayPublic: true,
      },
      {
        modelId: 'command-a-plus',
        displayName: 'Cohere: Command A+',
        providerCode: 'openrouter',
        pointsMultiplier: '3.24',
        isRelayPublic: true,
      },
    ])
    expect(lookupPointsMultiplierOverride(map, 'command-r-08-2024')).toBe(1.3)
    expect(lookupPointsMultiplierOverride(map, 'command-r-plus-08-2024')).toBe(21.6)
    expect(lookupPointsMultiplierOverride(map, 'command-a')).toBe(1)
    expect(lookupPointsMultiplierOverride(map, 'command-a-plus')).toBe(3.24)
  })

  it('同组有公开行时不让非公开遗留 1x 抬价；无公开行的直连模型保留自身倍率', () => {
    const map = buildPointsMultiplierOverrideMap([
      {
        modelId: 'whisper-large-v3-turbo',
        providerCode: 'groq',
        pointsMultiplier: '1.00',
        isRelayPublic: false,
      },
      {
        modelId: '@cf/openai/whisper-large-v3-turbo',
        providerCode: 'cloudflare_workers_ai',
        pointsMultiplier: '0.05',
        isRelayPublic: true,
      },
      {
        modelId: 'openai-fast',
        providerCode: 'pollinations',
        pointsMultiplier: '0.10',
        isRelayPublic: false,
      },
    ])
    expect(lookupPointsMultiplierForProvider(map, 'cloudflare_workers_ai', '@cf/openai/whisper-large-v3-turbo')).toBe(0.05)
    expect(lookupPointsMultiplierForProvider(map, 'groq', 'groq/whisper-large-v3-turbo')).toBe(1)
    expect(lookupPointsMultiplierForProvider(map, 'pollinations', 'pollinations/openai-fast')).toBe(0.1)
  })
})

describe('points multiplier keyword inference (2026-11-23 cost anomalies)', () => {
  it('轻量后缀优先于父型号,不再把 cheap flash/ocr 抬到 3x/30x', () => {
    expect(inferPointsMultiplier('deepseek-v4.1-flash')).toBe(1)
    expect(inferPointsMultiplier('deepseek-ocr')).toBe(1)
    expect(inferPointsMultiplier('gpt-5-image-mini')).toBe(1)
    expect(inferPointsMultiplier('gpt-5.6-luna')).toBe(1)
    expect(inferPointsMultiplier('hunyuan-2.0-thinking')).toBe(1)
  })

  it('thinking 不再等于旗舰;低成本 thinking 模型按标准档兜底', () => {
    expect(inferPointsMultiplier('thinkingmachines/inkling')).toBe(3)
    expect(inferPointsMultiplier('thinkingmachines/inkling-small')).toBe(1)
    expect(inferPointsMultiplier('qwen3-235b-a22b-thinking-2507')).toBe(3)
  })

  it('sao10k 8B 这类名字不再误判旗舰', () => {
    expect(inferPointsMultiplier('sao10k/l3-8b-lunaris-v1')).toBe(1)
    expect(inferPointsMultiplier('sao10k/l3.1-euryale-70b')).toBe(1)
  })

  it('真实旗舰与高级家族保持原档位', () => {
    expect(inferPointsMultiplier('claude-opus-5-5')).toBe(30)
    expect(inferPointsMultiplier('gpt-5.5')).toBe(30)
    expect(inferPointsMultiplier('gpt-5.6-terra-pro')).toBe(30)
    expect(inferPointsMultiplier('gpt-5.4')).toBe(10)
    expect(inferPointsMultiplier('gpt-5-image')).toBe(10)
    expect(inferPointsMultiplier('gemini-2.5-pro')).toBe(10)
  })
})

describe('points multiplier 委托一致性(收敛到共享规则源)', () => {
  // 8 个代表样本覆盖五档 + 显式映射 + 免费/经济/标准/高级/旗舰;
  // 既钉住 api 接线层与共享规则源逐值相等,也钉住档位不漂回旧口径。
  const MULTIPLIER_SAMPLES: ReadonlyArray<readonly [string, number]> = [
    ['gpt-5.4', 10],
    ['gpt-5', 10],
    ['claude-3-opus', 30],
    ['claude-3-5-sonnet', 3],
    ['thinkingmachines/inkling', 3],
    ['deepseek-v4.1-flash', 1],
    ['opencode_zen/gpt-5', 0],
    ['ihui/glm-5.3', 30],
  ]

  it('inferPointsMultiplier 与 inferPointsMultiplierFromRules 逐值相等,且档位符合预期', () => {
    for (const [modelId, expected] of MULTIPLIER_SAMPLES) {
      expect(inferPointsMultiplier(modelId)).toBe(expected)
      expect(inferPointsMultiplier(modelId)).toBe(inferPointsMultiplierFromRules(modelId))
    }
  })
})
describe('token 活动保底成本按渠道隔离', () => {
  const map = buildTokenCostPer1kMap([
    { providerCode: 'codearts', modelId: 'kimi-k3.1-pro', costInput: 1.872, costOutput: 9.36 },
    { providerCode: 'trae', modelId: 'kimi-k3.1-pro', costInput: 1.3, costOutput: 6.8 },
    { providerCode: 'swiftapi', modelId: 'kimi-k3.1-pro', costInput: 0.1872, costOutput: 0.936 },
  ])

  it('同名模型按各自渠道取成本，不跨渠道取最高', () => {
    expect(lookupTokenCostPer1kFromMap(map, 'kimi-k3.1-pro', null, 'trae')).toBe(6.8)
    expect(lookupTokenCostPer1kFromMap(map, 'kimi-k3.1-pro', null, 'swiftapi')).toBe(0.936)
    expect(lookupTokenCostPer1kFromMap(map, 'kimi-k3.1-pro', null, 'codearts')).toBe(9.36)
  })

  it('渠道缺成本时返回 null，不借别家高价压低折扣', () => {
    expect(lookupTokenCostPer1kFromMap(map, 'kimi-k3.1-pro', null, 'workbuddy')).toBeNull()
  })

  it('无渠道上下文时才回落全局兜底', () => {
    expect(lookupTokenCostPer1kFromMap(map, 'kimi-k3.1-pro')).toBe(9.36)
    expect(lookupTokenCostPer1kFromMap(map, 'unknown-model')).toBeNull()
  })
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
