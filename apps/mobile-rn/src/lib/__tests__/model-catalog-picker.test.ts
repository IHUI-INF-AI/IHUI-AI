// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import type { LlmModel } from '@ihui/api-client'
import { pickDefaultRnChatModel } from '../model-catalog-picker'

function model(over: Partial<LlmModel> & { id: string }): LlmModel {
  return {
    name: over.id,
    provider: over.id.split('/')[0] ?? 'platform',
    context_length: 32000,
    input_price: 0,
    category: 'chat',
    model_tier: 'standard',
    health_status: 'healthy',
    ...over,
  } as LlmModel
}

const catalog: LlmModel[] = [
  // 真实目录第一行就是被选择器隐藏的高频限流档，默认值绝不能落到这里
  model({ id: 'pollinations/openai-fast', name: 'OpenAI Fast', channel: 'platform' }),
  model({
    id: 'openrouter/nvidia/nemotron-3.5-lightning:free',
    name: 'Nemotron 3.5 Lightning',
    channel: 'platform',
    model_tier: 'standard',
  }),
  model({
    id: 'person-deepseek-v4-1-flash-261017',
    name: 'DeepSeek V4.1 Flash',
    channel: 'pool',
    pool_scope: 'ops',
  }),
  model({
    id: 'deepseek-v4.1-flash',
    name: 'DeepSeek-V4.1-Flash',
    channel: 'pool',
    pool_scope: 'ops',
    model_tier: 'latest',
  }),
  model({
    id: 'gemini/gemini-3.8-flash-tts',
    name: 'Gemini 3.8 Flash TTS',
    channel: 'platform',
    category: 'tts',
  }),
]

describe('pickDefaultRnChatModel', () => {
  it('服务端默认值带厂商前缀时按共享 sameModelId 命中真实目录行', () => {
    const picked = pickDefaultRnChatModel(catalog, 'ops', [
      undefined,
      'doubao/person-deepseek-v4-1-flash-261017',
    ])
    expect(picked?.id).toBe('person-deepseek-v4-1-flash-261017')
    expect(picked?.channel).toBe('pool')
    expect(picked?.poolScope).toBe('ops')
  })

  it('默认值失效时选可选的最新对话档，绝不回落到被隐藏的 OpenAI Fast 或媒体档', () => {
    const picked = pickDefaultRnChatModel(catalog, 'ops', ['doubao/missing-model'])
    expect(picked?.id).toBe('deepseek-v4.1-flash')
    expect(picked?.id).not.toBe('pollinations/openai-fast')
  })

  it('目录带 known-good 的 default 行时优先选它,不落到会拒答的服务端默认模型', () => {
    const picked = pickDefaultRnChatModel(
      [
        ...catalog,
        model({ id: 'default', name: '自动', channel: 'pool', pool_scope: 'ops' }),
      ],
      'ops',
      ['doubao/person-deepseek-v4-1-flash-261017'],
    )
    expect(picked?.id).toBe('default')
  })

  it('显式路由模型优先于服务端默认值', () => {
    const picked = pickDefaultRnChatModel(catalog, 'ops', [
      'deepseek-v4.1-flash',
      'doubao/person-deepseek-v4-1-flash-261017',
    ])
    expect(picked?.id).toBe('deepseek-v4.1-flash')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
