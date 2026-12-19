// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Trae 云端模型目录直连解析单测(2026-12-20 立)。
 * 覆盖:请求体/请求头指纹、错峰倍率时间窗、折扣优先级、活动免费、
 * 跨 function 聚合、内部工具过滤、response 归一给 chat、多账号合并。
 */
import { describe, it, expect, vi } from 'vitest'
import {
  buildTraeCatalogHeaders,
  buildTraeCatalogRequestBody,
  computeTraeConsumptionRate,
  fetchTraeUpstreamCatalog,
  mergeTraeCatalogEntries,
  normalizeTraeChatModelConfigs,
  parseTraeUpstreamCatalog,
  TRAE_UPSTREAM_CATALOG_URL,
  TRAE_UPSTREAM_FUNCTIONS,
} from '../src/services/upstream-adapters/trae-upstream-catalog.js'

const INSIDE_OFF_PEAK = Date.parse('2026-12-20T00:45:00+08:00') // 周日全天错峰
const OUTSIDE_OFF_PEAK = Date.parse('2026-12-21T10:00:00+08:00') // 周一 10:00 不在窗口

function makeConfig(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    config_name: 'Doubao-Seed-2.1-Turbo',
    config_source: 1,
    config_switch: true,
    display_config: {
      display_name: 'Seed-2.1-Turbo',
      fee_model_level: 2,
      multimodal: true,
    },
    display_contact_config: {
      consumption_rate: { enable: true, data: { rate: 0.2 } },
      activity_discount: {
        enable: true,
        data: {
          current: { before_consumption_rate: 0.4, consumption_rate: 0.2 },
        },
      },
    },
    context_window_tokens: { dev: 256000 },
    extra_config: { native_function_call: true, parallel_tool_calling: false },
    reasoning_effort_config: { support_thinking: true, options: ['light', 'high'], default_level: 'high' },
    model_detail_list: [{ max_tokens: 32000 }],
    ...overrides,
  }
}

function makeBatch(configsByFunction: Record<string, Record<string, unknown>[]>) {
  return {
    allow_tenant_user_add_model: false,
    function_configs: Object.entries(configsByFunction).map(([fn, list]) => ({
      function: fn,
      config_info_list: list,
    })),
  }
}

describe('buildTraeCatalogRequestBody / headers', () => {
  it('请求体带上全部 7 个 function 与完整字段(缺字段上游会回 2001)', () => {
    const body = buildTraeCatalogRequestBody()
    expect(body.functions).toEqual([...TRAE_UPSTREAM_FUNCTIONS])
    expect(body.functions).toHaveLength(7)
    expect(body.current_config_info).toEqual({ config_name: '', is_custom_model: false })
    expect(body.show_custom_model).toBe(true)
  })

  it('请求头带 IDE 客户端指纹与账号三令牌', () => {
    const h = buildTraeCatalogHeaders({
      uid: '3506821161296864',
      token: 'jwt-token',
      deviceId: 'dev-1',
      machineId: 'mach-1',
    })
    expect(h.Authorization).toBe('Cloud-IDE-JWT jwt-token')
    expect(h['x-uid']).toBe('3506821161296864')
    expect(h['x-device-id']).toBe('dev-1')
    expect(h['x-machine-id']).toBe('mach-1')
    expect(h['x-app-version']).toBe('3.4.30')
    expect(h['x-app-version-code']).toBe('20261201')
    expect(h['x-ide-version']).toBe('3.4.30')
    expect(h['x-app-id']).toBe('6eefa01c-1036-4c7e-9ca5-d891f63bfcd8')
    expect(h['x-request-id']).toBeTruthy()
  })
})

describe('computeTraeConsumptionRate', () => {
  it('普通活动价取当前真实倍率并保留原价', () => {
    const r = computeTraeConsumptionRate(
      {
        consumption_rate: { enable: true, data: { rate: 0.2 } },
        activity_discount: { enable: true, data: { current: { before_consumption_rate: 0.4 } } },
      },
      INSIDE_OFF_PEAK,
    )
    expect(r.rate).toBe(0.2)
    expect(r.rateWas).toBe(0.4)
    expect(r.activityFree).toBe(false)
  })

  it('consumption_rate.enable=false 时不吃残留 rate', () => {
    const r = computeTraeConsumptionRate(
      { consumption_rate: { enable: false, data: { rate: 9.9 } } },
      INSIDE_OFF_PEAK,
    )
    expect(r.rate).toBeNull()
  })

  it('会员折扣覆盖原消费倍率', () => {
    const r = computeTraeConsumptionRate(
      {
        consumption_rate: { enable: true, data: { rate: 0.78 } },
        discount: { enable: true, data: { consumption_rate: 0.58, original_consumption_rate: 0.78 } },
      },
      INSIDE_OFF_PEAK,
    )
    expect(r.rate).toBe(0.58)
    expect(r.rateWas).toBe(0.78)
  })

  it('错峰窗口内/外动态取价(按 Asia/Shanghai 与 weekdays 判定)', () => {
    const cfg = {
      consumption_rate: { enable: true, data: { rate: 0.12 } },
      activity_discount: {
        enable: true,
        subKey: 'off_peak_member_discount_18_9',
        data: {
          current: { before_consumption_rate: 0.12, consumption_rate: 0.06 },
          off_peak: {
            before_consumption_rate: 0.12,
            after_consumption_rate: 0.06,
            time_windows: [
              { weekdays: [1, 2, 3, 4, 5], start_minute: 0, end_minute: 540 },
              { weekdays: [1, 2, 3, 4, 5], start_minute: 720, end_minute: 840 },
              { weekdays: [1, 2, 3, 4, 5], start_minute: 1080, end_minute: 1440 },
              { weekdays: [6, 7], start_minute: 0, end_minute: 1440 },
            ],
            time_zone: 'Asia/Shanghai',
          },
        },
      },
    }
    expect(computeTraeConsumptionRate(cfg, INSIDE_OFF_PEAK).rate).toBe(0.06)
    expect(computeTraeConsumptionRate(cfg, INSIDE_OFF_PEAK).offPeakActive).toBe(true)
    expect(computeTraeConsumptionRate(cfg, OUTSIDE_OFF_PEAK).rate).toBe(0.12)
    expect(computeTraeConsumptionRate(cfg, OUTSIDE_OFF_PEAK).offPeakActive).toBe(false)
  })

  it('活动免费(当前倍率 0 且活动开启)被识别', () => {
    const r = computeTraeConsumptionRate(
      {
        consumption_rate: { enable: true, data: { rate: 0 } },
        activity_discount: { enable: true, subKey: 'activity_free_1', data: { current: {} } },
      },
      INSIDE_OFF_PEAK,
    )
    expect(r.rate).toBe(0)
    expect(r.activityFree).toBe(true)
    expect(r.activityFreeIds).toEqual(['activity_free_1'])
  })
})

describe('parseTraeUpstreamCatalog', () => {
  it('解析完整字段:倍率/展示名/上下文/输出/工具/多模态/推理配置', () => {
    const raw = makeBatch({ chat_v3: [makeConfig()] })
    const { entries, functions } = parseTraeUpstreamCatalog(raw, INSIDE_OFF_PEAK)
    expect(functions).toEqual(['chat_v3'])
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({
      name: 'Doubao-Seed-2.1-Turbo',
      displayName: 'Seed-2.1-Turbo',
      consumptionRate: 0.2,
      contextWindow: 256000,
      maxOutputTokens: 32000,
      supportsToolCall: true,
      multimodal: true,
      feeModelLevel: 2,
    })
    const configs = normalizeTraeChatModelConfigs(raw)
    expect(configs[0]).toMatchObject({
      name: 'Doubao-Seed-2.1-Turbo',
      config_name: 'Doubao-Seed-2.1-Turbo',
      display_name: 'Seed-2.1-Turbo',
      is_preset: true,
      multimodal: true,
    })
    expect(configs[0]?.reasoning_effort_config).toEqual({
      support_thinking: true,
      options: ['light', 'high'],
      default_level: 'high',
    })
  })

  it('上下文窗口优先取 max,没有 max 用 dev', () => {
    const raw = makeBatch({
      chat_v3: [
        makeConfig({
          config_name: 'glm-5.3-flash',
          context_window_tokens: { dev: 116000, max: 1000000 },
        }),
        makeConfig({
          config_name: 'Kuka-T',
          display_config: { display_name: 'Coze-2.2-Turbo', fee_model_level: 2, multimodal: true },
          display_contact_config: { consumption_rate: { enable: true, data: { rate: 0.22 } } },
          context_window_tokens: { dev: 131072 },
        }),
      ],
    })
    const { entries } = parseTraeUpstreamCatalog(raw, INSIDE_OFF_PEAK)
    expect(entries.find((e) => e.name === 'glm-5.3-flash')?.contextWindow).toBe(1000000)
    const kuka = entries.find((e) => e.name === 'Kuka-T')
    expect(kuka?.contextWindow).toBe(131072)
    expect(kuka?.consumptionRate).toBe(0.22)
    expect(kuka?.activityFree).toBe(false)
  })

  it('同模型跨 function 聚合:倍率保守取最大,窗口取最大,能力取并集', () => {
    const raw = makeBatch({
      chat_v3: [
        makeConfig({
          display_contact_config: { consumption_rate: { enable: true, data: { rate: 0.2 } } },
          context_window_tokens: { dev: 128000 },
          extra_config: { native_function_call: false },
          display_config: { display_name: 'Seed', multimodal: false },
        }),
      ],
      solo_agent: [
        makeConfig({
          display_config: { display_name: 'Seed-2.1-Turbo', multimodal: true },
          display_contact_config: { consumption_rate: { enable: true, data: { rate: 0.4 } } },
          context_window_tokens: { max: 256000, dev: 128000 },
          extra_config: { native_function_call: true },
        }),
      ],
    })
    const { entries } = parseTraeUpstreamCatalog(raw, INSIDE_OFF_PEAK)
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({
      name: 'Doubao-Seed-2.1-Turbo',
      consumptionRate: 0.4,
      minConsumptionRate: 0.2,
      maxConsumptionRate: 0.4,
      contextWindow: 256000,
      supportsToolCall: true,
      multimodal: true,
    })
  })

  it('过滤内部工具/占位配置与 config_switch=false', () => {
    const raw = makeBatch({
      chat_v3: [
        makeConfig({ config_name: 'custom_model_kimi' }),
        makeConfig({ config_name: 'search_agent_qwen_fast' }),
        makeConfig({ config_name: 'refactor_helper' }),
        makeConfig({ config_name: 'closed-model', config_switch: false }),
        makeConfig({ config_name: 'real-model', display_contact_config: { consumption_rate: { enable: true, data: { rate: 0.06 } } } }),
      ],
    })
    const { entries } = parseTraeUpstreamCatalog(raw, INSIDE_OFF_PEAK)
    expect(entries.map((e) => e.name)).toEqual(['real-model'])
  })
})

describe('fetchTraeUpstreamCatalog', () => {
  it('POST 云端目录接口并解析;响应非 2xx 如实抛错不回落客户端', async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe(TRAE_UPSTREAM_CATALOG_URL)
      expect(init?.method).toBe('POST')
      const headers = init?.headers as Record<string, string>
      expect(headers.Authorization).toBe('Cloud-IDE-JWT jwt-token')
      expect(headers['x-uid']).toBe('u-1')
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>
      expect(body.functions).toEqual([...TRAE_UPSTREAM_FUNCTIONS])
      return new Response(JSON.stringify(makeBatch({ chat_v3: [makeConfig()] })), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    })
    const r = await fetchTraeUpstreamCatalog(
      { uid: 'u-1', token: 'jwt-token', deviceId: 'd-1', machineId: 'm-1' },
      { fetchImpl: fetchImpl as unknown as typeof fetch, now: INSIDE_OFF_PEAK },
    )
    expect(r.entries).toHaveLength(1)
    expect(r.entries[0]?.consumptionRate).toBe(0.2)
    expect(r.configs).toHaveLength(1)

    const failFetch = vi.fn(async () => new Response('unauthorized', { status: 401 }))
    await expect(
      fetchTraeUpstreamCatalog(
        { uid: 'u-1', token: 'bad' },
        { fetchImpl: failFetch as unknown as typeof fetch },
      ),
    ).rejects.toThrow(/HTTP 401/)
  })
})

describe('mergeTraeCatalogEntries', () => {
  it('多账号合并:倍率保守取最大,免费资格/能力取并集', () => {
    const base = parseTraeUpstreamCatalog(
      makeBatch({
        chat_v3: [
          makeConfig({
            display_contact_config: { consumption_rate: { enable: true, data: { rate: 0.2 } } },
            context_window_tokens: { dev: 256000 },
          }),
        ],
      }),
      INSIDE_OFF_PEAK,
    ).entries
    const other = parseTraeUpstreamCatalog(
      makeBatch({
        solo_agent: [
          makeConfig({
            display_contact_config: { consumption_rate: { enable: true, data: { rate: 0.4 } } },
            context_window_tokens: { max: 1000000 },
            display_config: { display_name: 'Seed-2.1-Turbo-Long', multimodal: true, fee_model_level: 3 },
          }),
        ],
      }),
      INSIDE_OFF_PEAK,
    ).entries
    const merged = mergeTraeCatalogEntries([base, other])
    expect(merged).toHaveLength(1)
    expect(merged[0]).toMatchObject({
      consumptionRate: 0.4,
      minConsumptionRate: 0.2,
      contextWindow: 1000000,
      displayName: 'Seed-2.1-Turbo-Long',
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
