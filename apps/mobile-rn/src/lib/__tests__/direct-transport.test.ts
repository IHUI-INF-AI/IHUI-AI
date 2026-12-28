// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi } from 'vitest'
import {
  createDirectFetchFallback,
  rewriteUrlToDirect,
  type DirectFetchInit,
} from '../direct-transport'

const PRIMARY = 'https://www.aizhs.top'
const APEX = 'https://aizhs.top'
const DIRECT = 'https://fast.aizhs.top:8443'

const okResponse = () => new Response('{"ok":true}', { status: 200 })

describe('国内 IPv6 直连优先传输', () => {
  it('只改写主基址同前缀的 URL，外链和空配置原样返回 null', () => {
    expect(rewriteUrlToDirect(`${PRIMARY}/api/health`, PRIMARY, DIRECT)).toBe(
      `${DIRECT}/api/health`,
    )
    expect(rewriteUrlToDirect(PRIMARY, PRIMARY, DIRECT)).toBe(DIRECT)
    expect(rewriteUrlToDirect('https://file.aizhs.top/x', PRIMARY, DIRECT)).toBeNull()
    expect(rewriteUrlToDirect(`${PRIMARY}/api/health`, PRIMARY, '')).toBeNull()
  })

  it('同时支持 API 基址与 Web 裸域基址改写到同一国内直连前门', () => {
    expect(rewriteUrlToDirect(`${PRIMARY}/api/health`, [PRIMARY, APEX], DIRECT)).toBe(
      `${DIRECT}/api/health`,
    )
    expect(rewriteUrlToDirect(`${APEX}/api/master/schedule`, [PRIMARY, APEX], DIRECT)).toBe(
      `${DIRECT}/api/master/schedule`,
    )
    expect(rewriteUrlToDirect('https://file.aizhs.top/x', [PRIMARY, APEX], DIRECT)).toBeNull()
  })

  it('直连可用时只请求直连地址一次，不碰隧道域名', async () => {
    const calls: string[] = []
    const fetchMock = vi.fn(async (url: string) => {
      calls.push(url)
      return okResponse()
    })
    const fetcher = createDirectFetchFallback({ primaryBase: PRIMARY, directBase: DIRECT })
    const res = await fetcher(`${PRIMARY}/api/health`, undefined, fetchMock)
    expect(res.status).toBe(200)
    expect(calls).toEqual([`${DIRECT}/api/health`])
  })

  it('直连网络失败时立刻回退原域名，冷却期内不再重复试直连', async () => {
    let now = 1_000
    const calls: string[] = []
    const fetchMock = vi.fn(async (url: string) => {
      calls.push(url)
      if (url.startsWith(DIRECT)) throw new Error('Network request failed')
      return okResponse()
    })
    const fetcher = createDirectFetchFallback({
      primaryBase: PRIMARY,
      directBase: DIRECT,
      now: () => now,
      cooldownMs: 60_000,
    })
    const first = await fetcher(`${PRIMARY}/api/me`, undefined, fetchMock)
    expect(first.status).toBe(200)
    expect(calls).toEqual([`${DIRECT}/api/me`, `${PRIMARY}/api/me`])

    now = 2_000
    calls.length = 0
    await fetcher(`${PRIMARY}/api/me`, undefined, fetchMock)
    expect(calls).toEqual([`${PRIMARY}/api/me`])

    now = 62_000
    calls.length = 0
    await fetcher(`${PRIMARY}/api/me`, undefined, fetchMock)
    expect(calls).toEqual([`${DIRECT}/api/me`, `${PRIMARY}/api/me`])
  })

  it('上层主动取消时直接抛出，不把取消当成直连失败去重放回退请求', async () => {
    const controller = new AbortController()
    const fetchMock = vi.fn(async (url: string) => {
      if (url.startsWith(DIRECT)) {
        controller.abort()
        throw new Error('Aborted')
      }
      return okResponse()
    })
    const fetcher = createDirectFetchFallback({ primaryBase: PRIMARY, directBase: DIRECT })
    await expect(
      fetcher(`${PRIMARY}/api/me`, { signal: controller.signal }, fetchMock),
    ).rejects.toThrow('Aborted')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('直连 5 秒无响应时中止并回退原域名', async () => {
    const calls: string[] = []
    const fetchMock = vi.fn(async (url: string, init?: DirectFetchInit) => {
      calls.push(url)
      if (url.startsWith(DIRECT)) {
        return await new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')))
        })
      }
      return okResponse()
    })
    const fetcher = createDirectFetchFallback({
      primaryBase: PRIMARY,
      directBase: DIRECT,
      timeoutMs: 15,
    })
    const res = await fetcher(`${PRIMARY}/api/health`, undefined, fetchMock)
    expect(res.status).toBe(200)
    expect(calls).toEqual([`${DIRECT}/api/health`, `${PRIMARY}/api/health`])
  })

  it('已确认直连可用后，慢接口超过首次超时不被打断也不触发回退冷却', async () => {
    const calls: string[] = []
    let directCalls = 0
    const fetchMock = vi.fn(async (url: string, init?: DirectFetchInit) => {
      calls.push(url)
      if (url.startsWith(DIRECT) && ++directCalls === 2) {
        await new Promise((resolve) => setTimeout(resolve, 35))
        expect(init?.signal).toBeUndefined()
      }
      return okResponse()
    })
    const fetcher = createDirectFetchFallback({
      primaryBase: PRIMARY,
      directBase: DIRECT,
      timeoutMs: 15,
      cooldownMs: 60_000,
    })
    await fetcher(`${PRIMARY}/api/me`, undefined, fetchMock)
    expect(fetcher.isDirectReachable()).toBe(true)

    const slow = await fetcher(`${PRIMARY}/api/ai/generate`, undefined, fetchMock)
    expect(slow.status).toBe(200)
    expect(fetcher.isDirectReachable()).toBe(true)
    expect(calls).toEqual([`${DIRECT}/api/me`, `${DIRECT}/api/ai/generate`])
  })

  it('直连网关 502 只对读请求回退，写请求不重复提交', async () => {
    const calls: string[] = []
    const fetchMock = vi.fn(async (url: string) => {
      calls.push(url)
      if (url.startsWith(DIRECT)) return new Response('bad gateway', { status: 502 })
      return okResponse()
    })
    const fetcher = createDirectFetchFallback({
      primaryBase: PRIMARY,
      directBase: DIRECT,
      cooldownMs: 60_000,
    })
    const read = await fetcher(`${PRIMARY}/api/feed`, undefined, fetchMock)
    expect(read.status).toBe(200)
    expect(calls).toEqual([`${DIRECT}/api/feed`, `${PRIMARY}/api/feed`])
    expect(fetcher.isDirectReachable()).toBe(false)

    calls.length = 0
    const post = await fetcher(`${PRIMARY}/api/order`, { method: 'POST' }, fetchMock)
    expect(post.status).toBe(200)
    // 冷却期内直接走主站，不重新尝试直连
    expect(calls).toEqual([`${PRIMARY}/api/order`])

    const writerCalls: string[] = []
    const writer = createDirectFetchFallback({ primaryBase: PRIMARY, directBase: DIRECT })
    const writeFetch = vi.fn(async (url: string) => {
      writerCalls.push(url)
      if (url.startsWith(DIRECT)) return new Response('bad gateway', { status: 502 })
      return okResponse()
    })
    const write = await writer(`${PRIMARY}/api/order`, { method: 'POST' }, writeFetch)
    expect(write.status).toBe(502)
    expect(writerCalls).toEqual([`${DIRECT}/api/order`])
    expect(writer.isDirectReachable()).toBe(true)
  })

  it('probe 探活成功标记直连可用，失败进入冷却', async () => {
    let now = 1_000
    const calls: string[] = []
    const okFetch = vi.fn(async (url: string) => {
      calls.push(url)
      return okResponse()
    })
    const fetcher = createDirectFetchFallback({
      primaryBase: PRIMARY,
      directBase: DIRECT,
      now: () => now,
      cooldownMs: 60_000,
    })
    expect(await fetcher.probe(okFetch)).toBe(true)
    expect(fetcher.isDirectReachable()).toBe(true)
    expect(calls).toEqual([`${DIRECT}/api/health`])

    const second = createDirectFetchFallback({
      primaryBase: PRIMARY,
      directBase: DIRECT,
      now: () => now,
      cooldownMs: 60_000,
    })
    const badFetch = vi.fn(async () => {
      throw new Error('Network request failed')
    })
    expect(await second.probe(badFetch)).toBe(false)
    expect(second.isDirectReachable()).toBe(false)
    calls.length = 0
    await second(`${PRIMARY}/api/me`, undefined, okFetch)
    expect(calls).toEqual([`${PRIMARY}/api/me`])
    now += 60_001
    calls.length = 0
    await second(`${PRIMARY}/api/me`, undefined, okFetch)
    expect(calls).toEqual([`${DIRECT}/api/me`])
  })
})
