import { describe, expect, it } from 'vitest'

import { STORE_PLATFORMS, storePlatformOf } from '@ihui/shared/constants/store-platforms'
import {
  buildStoreCookieHeader,
  classifyStoreProbeResponse,
  normalizeStoreSnapshot,
  probeStoreSnapshot,
  resolveStoreKeepaliveTarget,
  type StoreSessionSnapshot,
} from '../store-session-vault.js'

const alipay = storePlatformOf('alipay-open')!
const huawei = storePlatformOf('huawei-agc')!
const oppo = storePlatformOf('oppo-store')!
const honor = storePlatformOf('honor-store')!
const yyb = storePlatformOf('yyb-store')!

describe('store-session-vault 纯逻辑', () => {
  it('Cookie 头按域/路径/过期过滤并优先更具体路径', () => {
    const header = buildStoreCookieHeader(
      [
        { name: 'a', value: '1', domain: '.alipay.com', path: '/' },
        { name: 'b', value: '2', domain: '.alipay.com', path: '/develop' },
        { name: 'old', value: 'x', domain: '.alipay.com', expires: 100 },
        { name: 'other', value: '3', domain: '.example.com' },
        { name: 'host', value: '4', domain: 'open.alipay.com', hostOnly: true },
      ],
      'open.alipay.com',
      '/develop/manage',
      200,
    )
    expect(header).toBe('b=2; a=1; host=4')
  })

  it('优先用平台内实测记录的安全 GET 心跳，否则回落登记入口', () => {
    const base: StoreSessionSnapshot = { cookies: [] }
    const fallback = resolveStoreKeepaliveTarget(alipay, base)
    expect(fallback?.url).toBe('https://open.alipay.com/develop/manage')
    expect(fallback?.method).toBe('GET')

    const recorded = resolveStoreKeepaliveTarget(alipay, {
      cookies: [],
      keepaliveRequest: {
        method: 'GET',
        url: 'https://open.alipay.com/api/session/ping',
        headers: {
          'x-csrf-token': 't1',
          Cookie: 'should-drop',
          Host: 'evil.example.com',
          'sec-fetch-site': 'same-origin',
        },
      },
    })
    expect(recorded?.url).toBe('https://open.alipay.com/api/session/ping')
    expect(recorded?.headers['x-csrf-token']).toBe('t1')
    expect(recorded?.headers.Cookie).toBeUndefined()
    expect(recorded?.headers.Host).toBeUndefined()
    expect(recorded?.headers['sec-fetch-site']).toBeUndefined()

    // 跨站/非白名单主机与非 GET 心跳一律不采用，回落平台登记入口
    const rejected = resolveStoreKeepaliveTarget(alipay, {
      cookies: [],
      keepaliveRequest: { method: 'POST', url: 'https://evil.example.com/x' },
    })
    expect(rejected?.url).toBe('https://open.alipay.com/develop/manage')
  })

  it('响应分类区分存活、掉线与临时失败', () => {
    const mk = (over: Partial<Parameters<typeof classifyStoreProbeResponse>[0]>) =>
      classifyStoreProbeResponse({
        platform: alipay,
        requestUrl: 'https://open.alipay.com/develop/manage',
        status: 200,
        ...over,
      })
    expect(mk({ status: 200 })).toBe('alive')
    expect(mk({ status: 401 })).toBe('expired')
    expect(mk({ status: 403 })).toBe('expired')
    expect(mk({ status: 302, location: 'https://auth.alipay.com/login/index.htm' })).toBe('expired')
    expect(mk({ status: 302, location: 'https://open.alipay.com/console' })).toBe('alive')
    expect(mk({ status: 502 })).toBe('transient')
    expect(
      mk({
        status: 200,
        contentType: 'text/html; charset=utf-8',
        bodySample: '<div>扫码登录</div>',
      }),
    ).toBe('expired')
  })

  it('纯 HTTP 探活携带 Cookie 并合并 Set-Cookie 续期', async () => {
    let seenCookie = ''
    const fetchImpl = (async (_url: string | URL | Request, init?: RequestInit) => {
      seenCookie = String((init?.headers as Record<string, string> | undefined)?.Cookie ?? '')
      return new Response('{"ok":true}', {
        status: 200,
        headers: {
          'content-type': 'application/json',
          'set-cookie': 'session=new-token; Path=/; Domain=.alipay.com; Max-Age=3600',
        },
      })
    }) as typeof fetch
    const snapshot: StoreSessionSnapshot = {
      cookies: [{ name: 'session', value: 'old-token', domain: '.alipay.com', path: '/' }],
    }
    const result = await probeStoreSnapshot(alipay, snapshot, {
      fetchImpl,
      nowSec: 1_000,
      timeoutMs: 1_000,
    })
    expect(seenCookie).toContain('session=old-token')
    expect(result.state).toBe('alive')
    expect(result.cookiesChanged).toBe(true)
    expect(result.cookies.find((c) => c.name === 'session')?.value).toBe('new-token')
    expect(result.cookies.find((c) => c.name === 'session')?.expires).toBe(4_600)
  })

  it('19 个应用上架平台都登记了可用的云端保活入口', () => {
    expect(STORE_PLATFORMS).toHaveLength(19)
    for (const platform of STORE_PLATFORMS) {
      const target = resolveStoreKeepaliveTarget(platform, { cookies: [] })
      expect(target, platform.providerCode).not.toBeNull()
      expect(target?.url.startsWith('https://'), platform.providerCode).toBe(true)
    }
  })

  it('关键商店保活入口直连会返回登录失效业务码的接口，而不是 SPA 首页', () => {
    expect(resolveStoreKeepaliveTarget(oppo, { cookies: [] })?.url).toBe(
      'https://open.oppomobile.com/user/index/check-login.json',
    )
    expect(resolveStoreKeepaliveTarget(honor, { cookies: [] })?.url).toBe(
      'https://developer.honor.com/portal/app/getAppList',
    )
    expect(resolveStoreKeepaliveTarget(yyb, { cookies: [] })?.url).toBe(
      'https://app.open.qq.com/api/org/user/staffs',
    )
  })

  it('HTTP 200 但业务码已掉线时必须判 expired，不能误报 healthy', () => {
    const probe = (
      platform: typeof alipay,
      bodySample: string,
      contentType = 'application/json; charset=utf-8',
    ) =>
      classifyStoreProbeResponse({
        platform,
        requestUrl: resolveStoreKeepaliveTarget(platform, { cookies: [] })!.url,
        status: 200,
        contentType,
        bodySample,
      })
    expect(probe(oppo, '{"errno":800029,"data":{"message":"抱歉，您的登录已经超过有效期"}}')).toBe(
      'expired',
    )
    expect(probe(oppo, '{"errno":0,"data":{"nickName":"ok"}}')).toBe('alive')
    expect(probe(honor, '{"code":"BE000401","msg":"无权限"}')).toBe('expired')
    expect(probe(honor, '{"code":"200","data":[]}')).toBe('alive')
    expect(probe(yyb, '{"error":"forbidden","code":500}')).toBe('expired')
    expect(probe(yyb, '{"code":0,"data":[]}')).toBe('alive')
    expect(
      probe(
        huawei,
        '<!DOCTYPE html><html><head><title>HUAWEI Developer</title></head></html>',
        'text/html;charset=UTF-8',
      ),
    ).toBe('expired')
    expect(probe(huawei, '{"code":0,"data":{"credentials":[]}}')).toBe('alive')
  })

  it('上传快照规范化兼容旧 Cookie 数组且拒绝空快照', () => {
    expect(normalizeStoreSnapshot([])).toBeNull()
    const normalized = normalizeStoreSnapshot([
      { name: 'sid', value: 'v', domain: '.huawei.com', expires: 9999 },
      { name: '', value: 'bad' },
    ])
    expect(normalized?.cookies).toHaveLength(1)
    expect(normalized?.version).toBe(1)
    expect(huawei.providerCode).toBe('huawei-agc')
  })
})
