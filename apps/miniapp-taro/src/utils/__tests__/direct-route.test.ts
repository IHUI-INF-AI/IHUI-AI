// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序端直连/代理自动决策单测(2026-12-18)。
 *
 * 钉住:启动探活 → 直连优先;探测失败/直连请求失败 → 本次回退原 www + 60s 冷却;
 * 自有域名改写、非自有域名(localhost/测试域)不动;WS 地址改写只动 wss 自有域名。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  calls: [] as Record<string, unknown>[],
  impl: null as ((opts: Record<string, unknown>) => unknown) | null,
  env: 'WEAPP',
}))

vi.mock('@tarojs/taro', () => {
  const Taro = {
    ENV_TYPE: { WEB: 'WEB', WEAPP: 'WEAPP' },
    getEnv: () => mocks.env,
    request: (opts: Record<string, unknown>) => {
      mocks.calls.push(opts)
      if (!mocks.impl) throw new Error('Taro.request 替身未安装')
      return mocks.impl(opts)
    },
  }
  return { default: Taro }
})

import {
  FAST_DIRECT_ORIGIN,
  getDirectRouteStateForTest,
  isDirectRouteEligibleBase,
  markDirectAvailable,
  resetDirectRouteStateForTest,
  rewriteUrlToDirect,
  rewriteWsUrlToDirect,
  shouldUseDirect,
  taroRequestDirectAware,
  warmUpDirectReachability,
} from '../direct-route'
import { createTaroTransport } from '../api-client-transport'
import { BASE_URL } from '../api-config'

function callAt(n: number): Record<string, unknown> {
  const call = mocks.calls[n]
  if (!call) throw new Error(`第 ${n} 次请求不存在(实际 ${mocks.calls.length} 次)`)
  return call
}

beforeEach(() => {
  mocks.calls.length = 0
  mocks.impl = null
  mocks.env = 'WEAPP'
  resetDirectRouteStateForTest()
})

describe('direct-route — 基址与 URL 改写', () => {
  it('只把自有 https 生产域名视为可直连基址', () => {
    expect(isDirectRouteEligibleBase('https://www.aizhs.top/api')).toBe(true)
    expect(isDirectRouteEligibleBase('https://api.aizhs.top/api')).toBe(true)
    expect(isDirectRouteEligibleBase('https://aizhs.top/ai-service')).toBe(true)
    expect(isDirectRouteEligibleBase('http://localhost:8802/api')).toBe(false)
    expect(isDirectRouteEligibleBase('https://api.example.com/api')).toBe(false)
    expect(isDirectRouteEligibleBase('https://www.aizhs.top:8443/api')).toBe(false)
  })

  it('自有域名 URL 改写到 IPv6 直连入口并保留路径/查询串', () => {
    expect(rewriteUrlToDirect('https://www.aizhs.top/api/chat/messages?limit=20')).toBe(
      `${FAST_DIRECT_ORIGIN}/api/chat/messages?limit=20`,
    )
    expect(rewriteUrlToDirect('https://aizhs.top/ai-service/stt')).toBe(
      `${FAST_DIRECT_ORIGIN}/ai-service/stt`,
    )
    expect(rewriteUrlToDirect('https://api.aizhs.top/api/health')).toBe(
      `${FAST_DIRECT_ORIGIN}/api/health`,
    )
  })

  it('非自有域名与已直连地址原样不动', () => {
    expect(rewriteUrlToDirect('http://localhost:8802/api/x')).toBe('http://localhost:8802/api/x')
    expect(rewriteUrlToDirect('https://api.example.com/api/x')).toBe('https://api.example.com/api/x')
    expect(rewriteUrlToDirect(`${FAST_DIRECT_ORIGIN}/api/x`)).toBe(`${FAST_DIRECT_ORIGIN}/api/x`)
  })

  it('WS 只改 wss 自有域名,ws/本地/测试域原样', () => {
    expect(rewriteWsUrlToDirect('wss://www.aizhs.top/ws/notifications?token=t')).toBe(
      'wss://fast.aizhs.top:8443/ws/notifications?token=t',
    )
    expect(rewriteWsUrlToDirect('ws://localhost:8802/ws/x')).toBe('ws://localhost:8802/ws/x')
    expect(rewriteWsUrlToDirect('wss://api.example.com/ws/x')).toBe('wss://api.example.com/ws/x')
  })
})

describe('direct-route — 启动探活与 60s 冷却', () => {
  it('探活成功:标记直连可用,后续 shouldUseDirect 为真', async () => {
    mocks.impl = () => Promise.resolve({ statusCode: 200, data: { status: 'ok' } })
    await expect(warmUpDirectReachability(BASE_URL)).resolves.toBe(true)
    expect(callAt(0).url).toBe(`${FAST_DIRECT_ORIGIN}/api/health`)
    expect(callAt(0).timeout).toBe(2000)
    expect(getDirectRouteStateForTest().directConfirmed).toBe(true)
    expect(shouldUseDirect(BASE_URL)).toBe(true)
  })

  it('探活失败:进入 60s 冷却,期间 shouldUseDirect=false 且不再发探测', async () => {
    mocks.impl = () => Promise.reject(new Error('request:fail timeout'))
    await expect(warmUpDirectReachability(BASE_URL)).resolves.toBe(false)
    expect(getDirectRouteStateForTest().directConfirmed).toBe(false)
    expect(shouldUseDirect(BASE_URL, Date.now(), true)).toBe(false)
    expect(mocks.calls).toHaveLength(1)
  })

  it('冷却过期后请求可重新触发探测,但本次仍先走代理', async () => {
    resetDirectRouteStateForTest()
    mocks.impl = () => Promise.resolve({ statusCode: 200 })
    // 先把冷却设为过去时刻,模拟 60s 到期
    const mod = await import('../direct-route')
    mod.markDirectUnavailable(Date.now() - 61_000)
    expect(shouldUseDirect(BASE_URL, Date.now(), true)).toBe(false)
    await Promise.resolve()
    await Promise.resolve()
    expect(mocks.calls.length).toBeGreaterThanOrEqual(1)
    expect(callAt(0).url).toBe(`${FAST_DIRECT_ORIGIN}/api/health`)
  })

  it('H5 运行时不走直连改写', async () => {
    mocks.env = 'WEB'
    mocks.impl = () => Promise.resolve({ statusCode: 200 })
    await expect(warmUpDirectReachability(BASE_URL)).resolves.toBe(false)
    expect(shouldUseDirect(BASE_URL)).toBe(false)
    expect(mocks.calls).toHaveLength(0)
  })
})

describe('direct-route — 请求直连失败自动回退代理', () => {
  it('已确认直连且直连请求成功:URL 走 fast 入口', async () => {
    markDirectAvailable()
    mocks.impl = () => Promise.resolve({ statusCode: 200, data: { ok: true } })
    const res = await taroRequestDirectAware(
      { url: 'https://www.aizhs.top/api/chat/messages', method: 'GET', timeout: 10000 },
      BASE_URL,
    )
    expect(res.statusCode).toBe(200)
    expect(mocks.calls).toHaveLength(1)
    expect(callAt(0).url).toBe(`${FAST_DIRECT_ORIGIN}/api/chat/messages`)
    expect(callAt(0).timeout).toBe(5000)
  })

  it('直连请求失败:同一请求自动回退原 www 地址,并把直连置为不可用', async () => {
    markDirectAvailable()
    mocks.impl = (opts) => {
      if (String(opts.url).startsWith(FAST_DIRECT_ORIGIN)) {
        return Promise.reject(new Error('request:fail timeout'))
      }
      return Promise.resolve({ statusCode: 200, data: { ok: true } })
    }
    const res = await taroRequestDirectAware(
      { url: 'https://www.aizhs.top/api/chat/messages', method: 'GET', timeout: 10000 },
      BASE_URL,
    )
    expect(res.statusCode).toBe(200)
    expect(mocks.calls).toHaveLength(2)
    expect(callAt(0).url).toBe(`${FAST_DIRECT_ORIGIN}/api/chat/messages`)
    expect(callAt(1).url).toBe('https://www.aizhs.top/api/chat/messages')
    expect(getDirectRouteStateForTest().directConfirmed).toBe(false)
    expect(shouldUseDirect(BASE_URL)).toBe(false)
  })

  it('createTaroTransport:直连腿 callback fail 后自动用代理腿重试成功', async () => {
    markDirectAvailable()
    mocks.impl = (opts) => {
      if (String(opts.url).startsWith(FAST_DIRECT_ORIGIN)) {
        const fail = opts.fail as ((err: { errMsg: string }) => void) | undefined
        fail?.({ errMsg: 'request:fail connect timeout' })
        return { abort: () => {} }
      }
      const success = opts.success as
        | ((res: { statusCode: number; data: unknown; header: Record<string, string> }) => void)
        | undefined
      success?.({ statusCode: 200, data: { ok: true }, header: { 'content-type': 'application/json' } })
      return { abort: () => {} }
    }
    const transport = createTaroTransport()
    const res = await transport('https://www.aizhs.top/api/users/me', {
      method: 'GET',
      headers: {},
    })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(mocks.calls).toHaveLength(2)
    expect(callAt(0).url).toBe(`${FAST_DIRECT_ORIGIN}/api/users/me`)
    expect(callAt(1).url).toBe('https://www.aizhs.top/api/users/me')
  })
})
