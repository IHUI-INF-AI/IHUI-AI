// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 跨端模型来源档聚合契约(2026-12-03 立)。
 * 同一份 /chat/models 目录在 Web / RN / 小程序三端必须得到同一行数、同一发送值。
 */
import { describe, expect, it } from 'vitest'
import {
  groupChatModelsByScope,
  hasPersonalPoolModels,
  poolScopeForModelId,
  type LlmModel,
} from '../src/endpoints/llm.js'

function model(overrides: Partial<LlmModel> & Pick<LlmModel, 'id'>): LlmModel {
  return {
    name: overrides.id,
    provider: 'deepseek',
    context_length: 32768,
    input_price: 0,
    ...overrides,
  }
}

const aggregate: LlmModel = model({
  id: 'deepseek/deepseek-v4-flash',
  name: 'DeepSeek V4',
  channel: 'platform',
  provider: 'deepseek',
  model_key: '|deepseek-v4-flash',
  bare_model: 'deepseek-v4-flash',
  routes: [
    {
      id: 'deepseek/deepseek-v4-flash',
      channel: 'platform',
      provider: 'deepseek',
      bare_model: 'deepseek-v4-flash',
    },
    {
      id: 'workbuddy/deepseek/deepseek-v4-flash',
      channel: 'pool',
      provider: 'workbuddy',
      pool_scope: 'ops',
      bare_model: 'deepseek/deepseek-v4-flash',
      account_count: 2,
    },
  ],
  route_count: 2,
  account_count: 2,
})

const personalOnly: LlmModel = model({
  id: 'trae/gpt-5.4',
  name: 'GPT-5.4',
  channel: 'pool',
  pool_scope: 'personal',
  provider: 'trae',
  model_key: '|gpt-5.4',
  bare_model: 'gpt-5.4',
  account_count: 1,
})

describe('groupChatModelsByScope', () => {
  it('平台+运营池:同名模型一行,首选平台句柄', () => {
    const rows = groupChatModelsByScope([aggregate], 'ops')
    expect(rows).toHaveLength(1)
    expect(rows[0]?.id).toBe('deepseek/deepseek-v4-flash')
    expect(rows[0]?.channel).toBe('platform')
    expect(rows[0]?.route_count).toBe(2)
  })

  it('我的号池:个人独有模型可见,平台/运营池行不可见', () => {
    expect(groupChatModelsByScope([aggregate], 'personal')).toHaveLength(0)
    const rows = groupChatModelsByScope([aggregate, personalOnly], 'personal')
    expect(rows.map((m) => m.id)).toEqual(['trae/gpt-5.4'])
    expect(rows[0]?.channel).toBe('pool')
    expect(rows[0]?.pool_scope).toBe('personal')
  })

  it('管理员全量视图:个人档也返回平台+个人+运营池全部模型,平台优先且保留真实通道', () => {
    const opsOnly = model({
      id: 'workbuddy/ops-only',
      name: 'Ops Only',
      channel: 'pool',
      pool_scope: 'ops',
      provider: 'workbuddy',
      model_key: '|ops-only',
      bare_model: 'ops-only',
    })
    const rows = groupChatModelsByScope([aggregate, personalOnly, opsOnly], 'personal', true)
    expect(rows.map((m) => m.id)).toEqual([
      'deepseek/deepseek-v4-flash',
      'trae/gpt-5.4',
      'workbuddy/ops-only',
    ])
    expect(rows[0]?.channel).toBe('platform')
    expect(rows[1]?.channel).toBe('pool')
    expect(rows[1]?.pool_scope).toBe('personal')
    expect(rows[2]?.channel).toBe('pool')
    expect(rows[2]?.pool_scope).toBe('ops')
  })

  it('同档多端口且上游名一致 ⇒ 发送裸名,交给服务端跨端口选号', () => {
    const a = model({
      id: 'trae/gpt-5.4',
      name: 'GPT-5.4',
      channel: 'pool',
      pool_scope: 'personal',
      provider: 'trae',
      model_key: '|gpt-5.4',
      bare_model: 'gpt-5.4',
      account_count: 1,
    })
    const b = model({
      id: 'workbuddy/gpt-5.4',
      name: 'GPT-5.4',
      channel: 'pool',
      pool_scope: 'personal',
      provider: 'workbuddy',
      model_key: '|gpt-5.4',
      bare_model: 'gpt-5.4',
      account_count: 1,
    })
    const rows = groupChatModelsByScope([a, b], 'personal')
    expect(rows).toHaveLength(1)
    expect(rows[0]?.id).toBe('gpt-5.4')
    expect(rows[0]?.account_count).toBe(2)
    expect(rows[0]?.route_count).toBe(2)
  })

  it('平台腿额度耗尽 ⇒ 运营池腿顶上', () => {
    const dead = {
      ...aggregate,
      health_reason: 'quota',
      health_error: '平台额度已尽',
    }
    const rows = groupChatModelsByScope([dead], 'ops')
    expect(rows[0]?.channel).toBe('pool')
    expect(rows[0]?.pool_scope).toBe('ops')
    expect(rows[0]?.id).toBe('workbuddy/deepseek/deepseek-v4-flash')
  })
})

describe('来源档工具', () => {
  it('hasPersonalPoolModels 识别行内个人通道', () => {
    expect(hasPersonalPoolModels([aggregate])).toBe(false)
    expect(hasPersonalPoolModels([aggregate, personalOnly])).toBe(true)
  })

  it('poolScopeForModelId 按真实句柄反推档位', () => {
    expect(poolScopeForModelId([aggregate, personalOnly], 'deepseek/deepseek-v4-flash')).toBe('ops')
    expect(poolScopeForModelId([aggregate, personalOnly], 'trae/gpt-5.4')).toBe('personal')
    expect(poolScopeForModelId([aggregate, personalOnly], 'unknown/model')).toBe('ops')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
