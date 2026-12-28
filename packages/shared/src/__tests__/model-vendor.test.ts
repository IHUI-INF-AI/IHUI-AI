// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  isAutoModelLabel,
  modelChipLabel,
  modelRowLabelOf,
  publicModelLabel,
  resolveModelVendor,
} from '../model-vendor'

describe('模型展示名的单一口径', () => {
  it('自动路由的中英文/带品牌词形态都归一到 null(调用方兜底「自动」)', () => {
    for (const label of [
      null,
      undefined,
      '',
      'auto',
      '自动',
      '智能路由',
      '智能路由 (智汇AI)',
      '智能路由（智汇AI）',
    ]) {
      expect(isAutoModelLabel(label), `${String(label)} 应判自动`).toBe(true)
      expect(modelChipLabel(label), `${String(label)} 不应出现在模型钮`).toBeNull()
    }
  })

  it('具体模型保留短名,只剥平台品牌词', () => {
    expect(publicModelLabel('GLM-5.2 (智汇AI)')).toBe('GLM-5.2')
    expect(modelChipLabel('GLM-5.2 (智汇AI)')).toBe('GLM-5.2')
    expect(modelChipLabel('Kimi-K3')).toBe('Kimi-K3')
  })

  it('模型列表与输入卡同一个出口:自动路由别名可识别', () => {
    expect(publicModelLabel('智能路由 (智汇AI)')).toBe('自动')
    expect(publicModelLabel('智能路由')).toBe('自动')
    expect(publicModelLabel('auto')).toBe('自动')
  })

  it('渠道/计费备注不进模型钮:OpenAI Fast (Pollinations 永久免费) 显示 OpenAI Fast', () => {
    expect(modelChipLabel('OpenAI Fast (Pollinations 永久免费)')).toBe('OpenAI Fast')
    expect(modelChipLabel('Qwen Plus（永久免费）')).toBe('Qwen Plus')
  })

  it('上游路由前缀不是模型名:@cf / openrouter / workbuddy 必须剥掉', () => {
    expect(publicModelLabel('@cf Qwen Qwen2.5 Coder 32B Instruct')).toBe(
      'Qwen2.5 Coder 32B Instruct',
    )
    expect(publicModelLabel('@cf/ibm-granite/granite-4.0-h-micro')).toBe('granite-4.0-h-micro')
    expect(publicModelLabel('@cf Ibm Granite Granite 4.0 H Micro')).toBe('IBM Granite 4.0 H Micro')
    expect(publicModelLabel('@cf Aisingapore Gemma Sea Lion V4 27B It')).toBe(
      'AI Singapore Gemma Sea Lion V4 27B IT',
    )
    expect(publicModelLabel('Gemini 3.8 Flash Lite Tts')).toBe('Gemini 3.8 Flash Lite TTS')
    expect(publicModelLabel('@cf/qwen/qwen2.5-coder-32b-instruct')).toBe(
      'qwen2.5-coder-32b-instruct',
    )
    expect(publicModelLabel('openrouter/anthropic/claude-sonnet-5')).toBe('claude-sonnet-5')
    expect(publicModelLabel('workbuddy/glm-5.4')).toBe('glm-5.4')
    // 双层平台前缀也要一次剥净（号池会再套一层 `cf/`）
    expect(publicModelLabel('cf/@cf/qwen/qwen2.5-coder-32b-instruct')).toBe(
      'qwen2.5-coder-32b-instruct',
    )
    // 不能被当成前缀误伤：没有分隔符或不是已知路由名
    expect(publicModelLabel('@cfx-model')).toBe('@cfx-model')
    expect(publicModelLabel('cf-model')).toBe('cf-model')
  })

  it('腾讯混元内部代号按确定映射展示,不能把 hy4flash 当成无名模型', () => {
    expect(publicModelLabel('hy4flash')).toBe('Hunyuan 4 Flash')
    expect(publicModelLabel('Hy4-Flash')).toBe('Hunyuan 4 Flash')
    // 2026-12-22 李总定规:限免只算我方成本,对外不露出 Free;旧展示名一并归一。
    expect(publicModelLabel('hy4flash-free')).toBe('Hunyuan 4 Flash')
    expect(publicModelLabel('Hunyuan 4 Flash Free')).toBe('Hunyuan 4 Flash')
    expect(publicModelLabel('hy4std')).toBe('Hunyuan 4')
    expect(publicModelLabel('hy4-preview')).toBe('Hunyuan 4 Preview')
    expect(publicModelLabel('hy3')).toBe('Hunyuan 3')
    expect(resolveModelVendor({ id: 'hy4flash', name: 'hy4flash' })).toBe('hunyuan')
    expect(resolveModelVendor({ id: 'Hy4-Flash', name: 'Hy4-Flash' })).toBe('hunyuan')
    expect(publicModelLabel('qmodel_38max')).toBe('Qoder · Qwen3.8 Max')
    expect(publicModelLabel('kmodel')).toBe('Qoder · Kimi K2.7 Code')
  })

  it('运维告警不该写进模型名', () => {
    expect(
      publicModelLabel('GPT-OSS 20B (⚠️ 上游 500/D150 实证,默认链不可用)'),
    ).toBe('GPT-OSS 20B')
    expect(publicModelLabel('GPT-OSS 20B（上游 503 不可用）')).toBe('GPT-OSS 20B')
  })

  it('自动路由与具体模型的边界:不能把「智能路由」误当真实模型名', () => {
    expect(isAutoModelLabel('智能路由')).toBe(true)
    expect(modelChipLabel('智能路由')).toBeNull()
    expect(modelChipLabel('Cursor/智能路由')).toBe('Cursor/智能路由')
  })
})

describe('模型行展示名(2026-12-15 李总定档:代号/档位/前缀拼通道)', () => {
  it('账号池内部代号 → 通道 · 中文代号,不编造模型名', () => {
    expect(modelRowLabelOf({ id: 'dmodel', provider: 'qoder' })).toBe('Qoder · D 模型')
    expect(modelRowLabelOf({ id: 'dfmodel', provider: 'qoder' })).toBe('Qoder · DF 模型')
    expect(modelRowLabelOf({ id: 'kmodel_latest', provider: 'qoder' })).toBe(
      'Qoder · K 模型（最新）',
    )
    expect(modelRowLabelOf({ id: 'qfmodel', provider: 'qoder' })).toBe('Qoder · QF 模型')
    // 没有通道信息时也不能退化成裸代号
    expect(modelRowLabelOf({ id: 'jmodel' })).toBe('J 模型')
  })

  it('路由档位 → 通道 · 中文语义', () => {
    expect(modelRowLabelOf({ id: 'auto', provider: 'qoder' })).toBe('Qoder · 自动选择')
    expect(modelRowLabelOf({ id: 'default', provider: 'cursor' })).toBe('Cursor · 默认')
    expect(modelRowLabelOf({ id: 'balanced-model', provider: 'workbuddy' })).toBe(
      'WorkBuddy · 均衡模式',
    )
    expect(modelRowLabelOf({ id: 'deep-model', provider: 'workbuddy' })).toBe('WorkBuddy · 深度模式')
    expect(modelRowLabelOf({ id: 'Auto-Model', provider: 'swiftapi' })).toBe('SwiftAPI · 自动模式')
  })

  it('平台前缀包装 → 通道 · 官方模型名', () => {
    expect(modelRowLabelOf({ id: 'sn-glm-5-3', provider: 'raccoon' })).toBe('小浣熊 · glm-5-3')
    expect(modelRowLabelOf({ id: 'person-qwen4-max', provider: 'doubao' })).toBe(
      '豆包 · qwen4-max',
    )
    // 带人工展示名时以展示名为准
    expect(
      modelRowLabelOf({ id: 'sn-glm-5-3', name: 'GLM 5.3', provider: 'raccoon' }),
    ).toBe('小浣熊 · GLM 5.3')
  })

  it('普通真实模型名不加通道前缀', () => {
    expect(modelRowLabelOf({ id: 'claude-opus-5', name: 'Claude Opus 5', provider: 'llm7' })).toBe(
      'Claude Opus 5',
    )
    expect(modelRowLabelOf({ id: 'gpt-5.6-luna', provider: 'llm7' })).toBe('gpt-5.6-luna')
  })

  it('同步器挂在名字后面的接入平台括号要剥掉', () => {
    // DB 里就是 `Kimi-K2.7-Code (Qoder)` 这种形态,平台归属已由通道段表达
    expect(publicModelLabel('Kimi-K2.7-Code (Qoder)')).toBe('Kimi-K2.7-Code')
    expect(publicModelLabel('Qwen3.8-Max （Qoder）')).toBe('Qwen3.8-Max')
    // 不是平台名的括号不能被误剥
    expect(publicModelLabel('Gemma 4 27B IT')).toBe('Gemma 4 27B IT')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
