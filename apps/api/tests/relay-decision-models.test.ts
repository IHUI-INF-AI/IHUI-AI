// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it } from 'vitest'
import {
  detectDecisionModel,
  modelKindsFromExtraConfig,
  normalizeDecisionModelAlias,
  normalizeStoredModelKind,
  storedModelKindOf,
} from '../src/services/relay-decision-models.js'
import { modelMatchesKindFilter } from '../src/services/relay-retrieval-service.js'

describe('System One 决策模型分类（对标 Magpie 目录 decision 标记）', () => {
  const original = process.env.RELAY_DECISION_MODELS
  afterEach(() => {
    if (original === undefined) delete process.env.RELAY_DECISION_MODELS
    else process.env.RELAY_DECISION_MODELS = original
  })

  it('识别各厂商决策模型与代理前缀后的裸名', () => {
    for (const id of [
      'decision-model',
      'decision-model-preview',
      'bailian/decision-model',
      'qwen-decision',
      'bailian-decision',
      'volcengine-decision',
      'perplexity-decision',
      'pplx-decider-v1.3',
      'pplx-decider-flash-v1.3',
      'perplexity-ai/pplx-decider-v1.3',
      'google/gemini-decision-2',
      'gemini-decision-12',
      'doubao-seed-2-1-lite-260915',
      'office/doubao-seed-2-1-lite-260915',
      'typesafe/jev-latest',
      'openrouter/~typesafe/jev-latest',
      'clef-latest',
      'provider/clef-2',
    ]) {
      expect(detectDecisionModel(id), id).toBe(true)
    }
    for (const id of ['gpt-4o', 'claude-sonnet-5', 'gemini-2.5-pro', 'deepseek-v4', 'bge-m3']) {
      expect(detectDecisionModel(id), id).toBe(false)
    }
  })

  it('支持环境变量追加自定义决策模型名（完整名与裸名）', () => {
    process.env.RELAY_DECISION_MODELS = 'custom-jev, office/clef'
    expect(detectDecisionModel('custom-jev')).toBe(true)
    expect(detectDecisionModel('provider/custom-jev')).toBe(true)
    expect(detectDecisionModel('clef')).toBe(true)
    expect(detectDecisionModel('office/clef')).toBe(true)
    expect(detectDecisionModel('claude-sonnet-5')).toBe(false)
  })

  it('别名归一：decision-model-preview 读作 decision-model（保留代理前缀）', () => {
    expect(normalizeDecisionModelAlias('decision-model-preview')).toBe('decision-model')
    expect(normalizeDecisionModelAlias('bailian/decision-model-preview')).toBe(
      'bailian/decision-model',
    )
    expect(normalizeDecisionModelAlias('decision-model')).toBe('decision-model')
    expect(normalizeDecisionModelAlias('claude-sonnet-5')).toBe('claude-sonnet-5')
  })

  it('目录 kind 过滤：decision 单独列出，chat 隐藏，all 包含', () => {
    expect(modelMatchesKindFilter('bailian/decision-model', 'decision')).toBe(true)
    expect(modelMatchesKindFilter('google/gemini-decision-2', 'decision')).toBe(true)
    expect(modelMatchesKindFilter('gpt-4o', 'decision')).toBe(false)
    expect(modelMatchesKindFilter('bailian/decision-model', 'chat')).toBe(false)
    expect(modelMatchesKindFilter('bailian/decision-model', 'all')).toBe(true)
    expect(modelMatchesKindFilter('gpt-4o', 'chat')).toBe(true)
    expect(modelMatchesKindFilter('text-embedding-3-small', 'decision')).toBe(false)
  })

  it('Provider 存储的模型类别：只接受 decision/embedding/rerank，非法配置按空表处理', () => {
    const extra = JSON.stringify({
      magpieAdmin: {
        modelKinds: {
          'office/custom-jev': 'decision',
          'office/embed-custom': 'embedding',
          'office/bad': 'chat',
        },
      },
    })
    expect(normalizeStoredModelKind(' DECISION ')).toBe('decision')
    expect(normalizeStoredModelKind('chat')).toBeNull()
    expect(modelKindsFromExtraConfig(extra)).toEqual({
      'office/custom-jev': 'decision',
      'office/embed-custom': 'embedding',
    })
    expect(storedModelKindOf('office/custom-jev', extra)).toBe('decision')
    expect(storedModelKindOf('office/unknown', extra)).toBeNull()
    expect(modelKindsFromExtraConfig('not-json')).toEqual({})
    expect(modelKindsFromExtraConfig(null)).toEqual({})
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
