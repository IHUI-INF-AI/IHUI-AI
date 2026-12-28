// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序网络状态单例:端上"怎么探" + 判据转发共享真源的行为锁。
 *
 * 断言四件事:
 * ① 探测打到 `${BASE_URL}/health`,任何 HTTP 码都算应答(健康度不参与连通性判定);
 * ② 单轮应答 ≥ 2500ms ⇒ slow(慢网不是断网);
 * ③ 设备信号 offline ⇒ offline(设备答案优先,不必等 3 轮);
 * ④ 设备在线但请求失败 ⇒ unconfirmed(只报"连不上服务器",绝不冒红);
 * ⑤ 多订阅只跑一份探测;系统网络变化立即重探。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const taro = vi.hoisted(() => ({
  request: vi.fn(),
  getNetworkType: vi.fn(),
  onNetworkStatusChange: vi.fn(),
}))

vi.mock('@tarojs/taro', () => ({ default: taro }))
vi.mock('@/utils/api-config', () => ({ BASE_URL: 'https://api.test/api' }))

const HEALTH_URL = 'https://api.test/api/health'

/** 被测模块的窄接口(禁 import() 类型注解;只声明本文件真正用到的两个出口)。 */
interface NetworkStatusStore {
  subscribeNetworkStatus(listener: () => void): () => void
  getNetworkStatus(): { banner: string; reason: string }
}

async function loadStore(): Promise<NetworkStatusStore> {
  vi.resetModules()
  return import('../src/lib/network-status')
}

describe('小程序网络状态单例', () => {
  beforeEach(() => {
    taro.request.mockReset()
    taro.getNetworkType.mockReset()
    taro.onNetworkStatusChange.mockReset()
    taro.onNetworkStatusChange.mockReturnValue(undefined)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('一次 200 应答 ⇒ 在线,banner 不出', async () => {
    taro.getNetworkType.mockResolvedValue({ networkType: 'wifi' })
    taro.request.mockResolvedValue({ statusCode: 200 })
    const store = await loadStore()

    const unsub = store.subscribeNetworkStatus(() => {})
    await vi.waitFor(() => expect(store.getNetworkStatus().banner).toBe('none'))

    expect(taro.request).toHaveBeenCalledTimes(1)
    expect(taro.request.mock.calls[0]?.[0]).toMatchObject({
      url: HEALTH_URL,
      method: 'GET',
      timeout: 6_000,
    })
    unsub()
  })

  it('单轮应答 ≥ 2500ms ⇒ slow(慢网不是断网)', async () => {
    vi.useFakeTimers()
    taro.getNetworkType.mockResolvedValue({ networkType: 'wifi' })
    taro.request.mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve({ statusCode: 200 }), 3_000)),
    )
    const store = await loadStore()

    const unsub = store.subscribeNetworkStatus(() => {})
    await vi.advanceTimersByTimeAsync(3_000)
    expect(store.getNetworkStatus().banner).toBe('slow')
    unsub()
  })

  it('设备信号报无网 ⇒ offline(无需等满 3 轮)', async () => {
    taro.getNetworkType.mockResolvedValue({ networkType: 'none' })
    taro.request.mockRejectedValue({ errMsg: 'request:fail' })
    const store = await loadStore()

    const unsub = store.subscribeNetworkStatus(() => {})
    await vi.waitFor(() => expect(store.getNetworkStatus().banner).toBe('offline'))
    unsub()
  })

  it('设备在线但目标不可达 ⇒ unconfirmed(只报连不上服务器)', async () => {
    taro.getNetworkType.mockResolvedValue({ networkType: 'wifi' })
    taro.request.mockRejectedValue({ errMsg: 'request:fail' })
    const store = await loadStore()

    const unsub = store.subscribeNetworkStatus(() => {})
    await vi.waitFor(() => {
      const status = store.getNetworkStatus()
      expect(status.banner).toBe('unconfirmed')
      expect(status.reason).toBe('probe-target-unreachable')
    })
    unsub()
  })

  it('多页各挂一个订阅 ⇒ 只有一份探测;系统网络变化立即重探', async () => {
    taro.getNetworkType.mockResolvedValue({ networkType: 'wifi' })
    taro.request.mockResolvedValue({ statusCode: 200 })
    const store = await loadStore()

    const unsubA = store.subscribeNetworkStatus(() => {})
    const unsubB = store.subscribeNetworkStatus(() => {})
    await vi.waitFor(() => expect(taro.request).toHaveBeenCalledTimes(1))

    // 设备监听只绑一次;触发即再探一轮(不等 30s 排期)
    expect(taro.onNetworkStatusChange).toHaveBeenCalledTimes(1)
    const onChange = taro.onNetworkStatusChange.mock.calls[0]?.[0] as (res: {
      isConnected: boolean
      networkType: string
    }) => void
    expect(onChange).toBeTypeOf('function')
    onChange({ isConnected: false, networkType: 'none' })
    await vi.waitFor(() => expect(taro.request).toHaveBeenCalledTimes(2))

    unsubA()
    unsubB()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
