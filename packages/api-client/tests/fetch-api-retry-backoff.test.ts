// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * fetchApi 瞬态失败退避重试(2026-12-17 RN 网络稳定性加固)。
 *
 * 契约:
 *  1. 幂等方法(GET/HEAD/OPTIONS)遇网络异常 / 网关型 502·503·504 ⇒ 400ms → 1200ms 退避重试,
 *     最多 3 次尝试(首发 + 2 次重试);
 *  2. 非幂等写(POST 等)网络异常仍只重试 1 次(400ms 退避),网关型 5xx 不重试;
 *  3. 4xx 业务失败不重试;
 *  4. 退避期间用户取消 ⇒ 返回"请求已取消",不再发下一跳;
 *  5. 超时仍是终态(由 fetch-timeout.test.ts 钉住,本文件不重复)。
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchApi, setTokenProvider } from '../src/client.js'
import { setTransport, type Transport } from '../src/transport.js'

function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    text: async () => JSON.stringify(body),
    json: async () => body,
  }
}

describe('fetchApi 瞬态失败退避重试', () => {
  afterEach(() => {
    setTransport(undefined as unknown as Transport)
    setTokenProvider({ getToken: () => null })
    vi.useRealTimers()
  })

  it('GET 网络异常:400ms → 1200ms 退避,第 3 次成功并拿到结果', async () => {
    vi.useFakeTimers()
    let calls = 0
    setTransport((async () => {
      calls++
      if (calls < 3) throw new Error('network down')
      return jsonResponse(200, { code: 0, message: 'ok', data: { id: 'ok' } })
    }) as unknown as Transport)

    const promise = fetchApi<{ id: string }>('/things')
    await vi.advanceTimersByTimeAsync(0)
    expect(calls).toBe(1)

    await vi.advanceTimersByTimeAsync(399)
    expect(calls).toBe(1) // 未到 400ms,不立刻重打
    await vi.advanceTimersByTimeAsync(1)
    expect(calls).toBe(2)

    await vi.advanceTimersByTimeAsync(1199)
    expect(calls).toBe(2)
    await vi.advanceTimersByTimeAsync(1)
    const r = await promise

    expect(calls).toBe(3)
    expect(r).toEqual({ success: true, data: { id: 'ok' }, status: 200 })
  })

  it('GET 三次网络异常 ⇒ 共 3 次尝试后返回最后一次错误', async () => {
    vi.useFakeTimers()
    let calls = 0
    setTransport((async () => {
      calls++
      throw new Error('still down')
    }) as unknown as Transport)

    const promise = fetchApi('/things')
    await vi.advanceTimersByTimeAsync(2_000)
    const r = await promise

    expect(calls).toBe(3)
    expect(r).toEqual({ success: false, error: 'still down' })
  })

  it('GET 遇 503 ⇒ 按退避重试并恢复', async () => {
    vi.useFakeTimers()
    let calls = 0
    setTransport((async () => {
      calls++
      if (calls === 1) return jsonResponse(503, { code: 503, message: '网关暂不可用' })
      return jsonResponse(200, { code: 0, message: 'ok', data: 'recovered' })
    }) as unknown as Transport)

    const promise = fetchApi<string>('/things')
    await vi.advanceTimersByTimeAsync(400)
    const r = await promise

    expect(calls).toBe(2)
    expect(r).toMatchObject({ success: true, data: 'recovered' })
  })

  it('GET 遇 404 业务失败 ⇒ 不重试', async () => {
    vi.useFakeTimers()
    let calls = 0
    setTransport((async () => {
      calls++
      return jsonResponse(404, { code: 404, message: '没有这条记录' })
    }) as unknown as Transport)

    const r = await fetchApi('/things')
    expect(calls).toBe(1)
    expect(r.success).toBe(false)
    expect(r.status).toBe(404)
  })

  it('POST 网络异常 ⇒ 仍只重试 1 次(共 2 次尝试)', async () => {
    vi.useFakeTimers()
    let calls = 0
    setTransport((async () => {
      calls++
      throw new Error('boom')
    }) as unknown as Transport)

    const promise = fetchApi('/things', { method: 'POST' })
    await vi.advanceTimersByTimeAsync(2_000)
    const r = await promise

    expect(calls).toBe(2)
    expect(r.success).toBe(false)
  })

  it('POST 遇 503 ⇒ 不重试(避免非幂等写被重复提交)', async () => {
    vi.useFakeTimers()
    let calls = 0
    setTransport((async () => {
      calls++
      return jsonResponse(503, { code: 503, message: '网关暂不可用' })
    }) as unknown as Transport)

    const r = await fetchApi('/things', { method: 'POST' })
    expect(calls).toBe(1)
    expect(r.success).toBe(false)
    expect(r.status).toBe(503)
  })

  it('退避期间用户取消 ⇒ 立即返回"请求已取消",不再发下一跳', async () => {
    vi.useFakeTimers()
    let calls = 0
    setTransport((async () => {
      calls++
      throw new Error('network down')
    }) as unknown as Transport)
    const controller = new AbortController()

    const promise = fetchApi('/things', { signal: controller.signal })
    await vi.advanceTimersByTimeAsync(0)
    expect(calls).toBe(1)
    controller.abort()
    await vi.advanceTimersByTimeAsync(400)
    const r = await promise

    expect(calls).toBe(1)
    expect(r).toEqual({ success: false, error: '请求已取消' })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
