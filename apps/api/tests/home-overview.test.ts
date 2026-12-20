// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  countDeveloperApiOperationsFromRoutes,
  isDeveloperApiPath,
  resetHomeOverviewCacheForTest,
} from '../src/services/home-overview.js'
import { aggregateRelayChannelStatus } from '../src/services/relay-channel-status.js'

describe('首页实时概览统计', () => {
  it('只把 /v1 与 /v1beta 开发者路径计入对外 API', () => {
    expect(isDeveloperApiPath('/v1')).toBe(true)
    expect(isDeveloperApiPath('/v1/chat/completions')).toBe(true)
    expect(isDeveloperApiPath('/v1beta/models')).toBe(true)
    expect(isDeveloperApiPath('/api/v1/ai/apply-diff')).toBe(false)
    expect(isDeveloperApiPath('/api/admin/relay/models')).toBe(false)
    expect(isDeveloperApiPath('/v2/foo')).toBe(false)
  })

  it('按真实注册路由表统计，排除自动 HEAD、内部 /api/v1 与 WebSocket 端点', () => {
    const routesTree = [
      '├── /v1/chat/completions (POST)',
      '├── /v1/models (GET, HEAD)',
      '├── /v1/audio/speakers (GET, HEAD, POST)',
      '├── /v1beta/models (GET, HEAD)',
      '├── /v1/realtime (GET, HEAD)',
      '├── /v1/ai/capabilities/ws/stream (GET, HEAD)',
      '├── /api/v1/ai/apply-diff (POST)',
      '├── /api/admin/relay/models (GET, POST)',
      '└── /v2/foo (GET)',
    ].join('\n')
    expect(countDeveloperApiOperationsFromRoutes(routesTree)).toBe(5)
  })

  it('同一方法+路径重复登记只算一次，缺路由树返回 0', () => {
    const routesTree = ['├── /v1/models (GET, HEAD)', '└── /v1/models (GET, HEAD)'].join('\n')
    expect(countDeveloperApiOperationsFromRoutes(routesTree)).toBe(1)
    expect(countDeveloperApiOperationsFromRoutes(undefined)).toBe(0)
    expect(countDeveloperApiOperationsFromRoutes('')).toBe(0)
  })

  it('渠道健康聚合：正常、降级、不可用、维护四态', () => {
    expect(aggregateRelayChannelStatus([])).toBe('maintenance')
    expect(aggregateRelayChannelStatus([{ isEnabled: false, healthStatus: 'healthy' }])).toBe(
      'maintenance',
    )
    expect(aggregateRelayChannelStatus([{ isEnabled: true, healthStatus: null }])).toBe(
      'maintenance',
    )
    expect(aggregateRelayChannelStatus([{ isEnabled: true, healthStatus: 'healthy' }])).toBe(
      'operational',
    )
    expect(
      aggregateRelayChannelStatus([
        { isEnabled: true, healthStatus: 'healthy' },
        { isEnabled: true, healthStatus: 'degraded' },
      ]),
    ).toBe('degraded')
    expect(aggregateRelayChannelStatus([{ isEnabled: true, healthStatus: 'degraded' }])).toBe(
      'degraded',
    )
    expect(aggregateRelayChannelStatus([{ isEnabled: true, healthStatus: 'down' }])).toBe('down')
  })

  it('测试缓存重置可重复调用', () => {
    expect(() => resetHomeOverviewCacheForTest()).not.toThrow()
  })
})
