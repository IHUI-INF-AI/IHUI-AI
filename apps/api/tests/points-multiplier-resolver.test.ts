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
  findPointsMultiplierGroupMembers,
  inferPointsMultiplier,
  isProviderScopedPointsMultiplierProvider,
  lookupPointsMultiplierForProvider,
  lookupPointsMultiplierOverride,
  lookupProviderPointsMultiplierOverride,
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

  it('同模型多行取组内最高倍率，不被低价行拉回 1x', () => {
    const map = buildPointsMultiplierOverrideMap([
      { modelId: 'gpt-5.6', providerCode: 'ihui', pointsMultiplier: '10.00' },
      { modelId: 'gpt-5.6', providerCode: 'openrouter', pointsMultiplier: '30.00' },
      { modelId: 'free-model', providerCode: 'x', pointsMultiplier: '' },
    ])
    expect(lookupPointsMultiplierOverride(map, 'gpt-5.6')).toBe(30)
    expect(lookupPointsMultiplierOverride(map, 'free-model')).toBeUndefined()
  })

  it('模型名归一:大小写/空白/号池后缀', () => {
    expect(normalizePointsModelId('  OpenCode/Claude-Opus-5-5 [opencode] ')).toBe(
      'opencode/claude-opus-5-5',
    )
  })

  it('同一逻辑模型跨平台/号池/端口统一倍率:取组内最高倍率,不被 1x 号池行覆盖', () => {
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
    expect(lookupPointsMultiplierOverride(map, 'sn-kimi-k3-1-pro')).toBe(1)
    expect(lookupPointsMultiplierOverride(map, 'kimi-k3.1-pro')).toBe(1)
    expect(
      lookupPointsMultiplierOverride(map, 'person-kimi-k3-1-pro-261111', 'Kimi K3.1 Pro'),
    ).toBe(1)
    expect(lookupPointsMultiplierOverride(map, '0', '快速')).toBe(1)
    expect(lookupPointsMultiplierOverride(map, 'fast-model', '快速')).toBe(1)
  })

  it('WorkBuddy 同组多行时同样取最高倍率，不再用较低档拉平整组', () => {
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
    expect(lookupPointsMultiplierOverride(map, 'default')).toBe(2.2)
    expect(lookupPointsMultiplierOverride(map, 'auto')).toBe(2.2)
    expect(lookupPointsMultiplierOverride(map, 'cursor-default', 'Auto')).toBe(2.2)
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
    // 通用覆盖仍保持全渠道统一，供平台/其他渠道使用
    expect(lookupPointsMultiplierOverride(map, 'glm-5.4')).toBe(9.51)
    expect(lookupPointsMultiplierForProvider(map, 'openrouter', 'glm-5.4')).toBe(9.51)
    // WorkBuddy 只取自己 provider 行的官方 credits，并支持前缀/大小写
    expect(isProviderScopedPointsMultiplierProvider('WorkBuddy')).toBe(true)
    expect(isProviderScopedPointsMultiplierProvider('openrouter')).toBe(false)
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
    expect(lookupPointsMultiplierOverride(map, 'person-kimi-k3-1-pro-highspeed-261111')).toBe(1.91)
    expect(lookupPointsMultiplierOverride(map, 'person-mimo-v2-6-flash')).toBe(0.61)
  })

  it('DeepSeek V4.1 Flash 含 1017 快照后缀的渠道别名全组统一取最高 4.76，不误并 :batch', () => {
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
    for (const id of [
      'deepseek-v4.1-flash',
      'deepseek-v4.1-flash-1017',
      'deepseek-v41-flash-1017',
      'sn-deepseek-v4-1-flash-1017',
      'person-deepseek-v4-1-flash-261017',
      'raccoon/sn-deepseek-v4-1-flash-1017',
    ]) {
      expect(lookupPointsMultiplierOverride(map, id)).toBe(4.76)
    }
    expect(lookupPointsMultiplierOverride(map, 'deepseek-v4.1-flash:batch')).toBe(1)
  })

  it('后台改一个渠道倍率时能找出同逻辑模型全组行，:batch 不混入', () => {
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
        providerCode: 'cursor',
        pointsMultiplier: '4.76',
        isRelayPublic: true,
      },
      {
        id: 3,
        modelId: 'chinese/x-other',
        displayName: 'Other',
        providerCode: 'openrouter',
        pointsMultiplier: '4.76',
        isRelayPublic: true,
      },
      {
        id: 4,
        modelId: 'deepseek-v4.1-flash:batch',
        displayName: 'DeepSeek: DeepSeek V4.1 Flash (batch)',
        providerCode: 'openrouter',
        pointsMultiplier: '1.00',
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
    expect(lookupPointsMultiplierOverride(map, '@cf/openai/whisper-large-v3-turbo')).toBe(0.05)
    expect(lookupPointsMultiplierOverride(map, 'groq/whisper-large-v3-turbo')).toBe(0.05)
    expect(lookupPointsMultiplierOverride(map, 'pollinations/openai-fast')).toBe(0.1)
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
