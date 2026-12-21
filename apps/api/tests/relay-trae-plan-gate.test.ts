// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi } from 'vitest'
import { traeAdapter } from '../src/services/upstream-adapters/trae-adapter.js'
import { extractTraePlanId } from '../src/services/upstream-adapters/trae-protocol.js'
import { normalizeTraeChatModelConfigs } from '../src/services/upstream-adapters/trae-upstream-catalog.js'
import type {
  AdapterAccountContext,
  NormalizedChatRequest,
} from '../src/services/relay-upstream-adapters.js'

const RAW_CATALOG = {
  function_configs: [
    {
      function: 'chat_v3',
      config_info_list: [
        {
          config_name: 'glm-5.4',
          config_switch: true,
          display_config: JSON.stringify({ display_name: 'GLM-5.4', fee_model_level: 4 }),
          display_contact_config: JSON.stringify({
            access: { enable: true, data: { identity_list: [5, 1, 2, 3, 100] } },
            consumption_rate: { enable: false },
          }),
          extra_config: JSON.stringify({ native_function_call: true }),
        },
        {
          config_name: 'DeepSeek-V4-Pro-Official',
          config_switch: true,
          display_config: JSON.stringify({ display_name: 'DeepSeek-V4-Pro' }),
          display_contact_config: JSON.stringify({
            access: { data: { identity_list: [0, 5, 1, 2, 3, 100] } },
            consumption_rate: { enable: false },
          }),
          extra_config: JSON.stringify({ native_function_call: true }),
        },
      ],
    },
  ],
}

const FREE_USAGE = {
  usage_summary: { consumed_amount: 10, total_amount: 1600 },
  user_entitlement_pack_list: [
    { is_hide: false, status: 1, product_type: 0, entitlement_base_info: { product_type: 0 } },
    { is_hide: false, status: 1, product_type: 2, entitlement_base_info: { product_type: 2 } },
  ],
}

function makeCtx(uid: string, token: string): AdapterAccountContext {
  return {
    row: { uid } as unknown as AdapterAccountContext['row'],
    credentials: { token, refreshToken: 'rt', cookies: [], secrets: {} },
  }
}

function makeFetchStub(): {
  fetchImpl: typeof fetch
  calls: string[]
} {
  const calls: string[] = []
  const fetchImpl = (async (input: string | URL | Request) => {
    const url = String(input)
    calls.push(url)
    if (url.includes('batch_get_detail_param')) {
      return new Response(JSON.stringify(RAW_CATALOG), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }
    if (url.includes('web_user_ent_usage')) {
      return new Response(JSON.stringify(FREE_USAGE), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }
    if (url.endsWith('/chat_sessions')) {
      return new Response('upstream down', { status: 500 })
    }
    throw new Error(`unexpected fetch ${url}`)
  }) as typeof fetch
  return { fetchImpl, calls }
}

describe('Trae 账号套餐门禁', () => {
  it('extractTraePlanId 从权益包识别套餐并忽略加油包', () => {
    expect(extractTraePlanId(FREE_USAGE)).toBe(0)
    expect(
      extractTraePlanId({
        user_entitlement_pack_list: [
          { is_hide: false, status: 1, entitlement_base_info: { product_type: 0 } },
          { is_hide: false, status: 1, entitlement_base_info: { product_type: 8 } },
        ],
      }),
    ).toBe(5)
    expect(extractTraePlanId({ user_entitlement_pack_list: [] })).toBeNull()
  })

  it('normalizeTraeChatModelConfigs 保留 allowed_plan_ids', () => {
    const configs = normalizeTraeChatModelConfigs(RAW_CATALOG)
    const glm = configs.find((c) => c.name === 'glm-5.4')
    const ds = configs.find((c) => c.name === 'DeepSeek-V4-Pro-Official')
    expect(glm?.allowed_plan_ids).toEqual([5, 1, 2, 3, 100])
    expect(ds?.allowed_plan_ids).toEqual([0, 5, 1, 2, 3, 100])
  })

  it('Free 账号请求需要 Lite/Pro 的模型时在创建会话前快速拒绝', async () => {
    const { fetchImpl, calls } = makeFetchStub()
    const req: NormalizedChatRequest = {
      model: 'glm-5.4',
      messages: [{ role: 'user', content: '你好' }],
      stream: false,
    }
    await expect(
      traeAdapter.executeChat!(makeCtx('acc-plan-free-1', 'jwt-plan-free-1'), req, {
        fetchImpl,
      }),
    ).rejects.toMatchObject({ name: 'TraePlanRestrictedError' })
    expect(calls.some((u) => u.endsWith('/chat_sessions'))).toBe(false)
    expect(calls.some((u) => u.includes('web_user_ent_usage'))).toBe(true)
  })

  it('Free 账号请求 Free 可用模型时放行到创建会话', async () => {
    const { fetchImpl, calls } = makeFetchStub()
    const req: NormalizedChatRequest = {
      model: 'DeepSeek-V4-Pro-Official',
      messages: [{ role: 'user', content: '你好' }],
      stream: false,
    }
    await expect(
      traeAdapter.executeChat!(makeCtx('acc-plan-free-2', 'jwt-plan-free-2'), req, {
        fetchImpl,
      }),
    ).rejects.toMatchObject({ name: 'TraeUpstreamError' })
    expect(calls.some((u) => u.endsWith('/chat_sessions'))).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
