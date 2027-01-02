// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi } from 'vitest'

const { stealthFetchMock } = vi.hoisted(() => ({ stealthFetchMock: vi.fn() }))
vi.mock('../store-session-stealth-probe.js', () => ({
  fetchWithChromeFingerprint: stealthFetchMock,
}))

import { STORE_PLATFORMS, storePlatformOf } from '@ihui/shared/constants/store-platforms'
import {
  buildStoreCookieHeader,
  classifyApkpureProbeBody,
  classifyStoreProbeResponse,
  normalizeStoreSnapshot,
  probeStoreSnapshot,
  renewStoreSnapshotTokens,
  resolveStoreKeepaliveTarget,
  type StoreSessionSnapshot,
} from '../store-session-vault.js'

const alipay = storePlatformOf('alipay-open')!
const vivo = storePlatformOf('vivo-store')!
const huawei = storePlatformOf('huawei-agc')!
const oppo = storePlatformOf('oppo-store')!
const honor = storePlatformOf('honor-store')!
const yyb = storePlatformOf('yyb-store')!
const kuaishou = storePlatformOf('kuaishou-open')!
const apple = storePlatformOf('app-store-connect')!
const samsung = storePlatformOf('samsung')!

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
          'set-cookie': 'session=new-token; Path=/; Domain=.vivo.com.cn; Max-Age=3600',
        },
      })
    }) as typeof fetch
    const snapshot: StoreSessionSnapshot = {
      cookies: [{ name: 'session', value: 'old-token', domain: '.vivo.com.cn', path: '/' }],
    }
    const result = await probeStoreSnapshot(vivo, snapshot, {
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
      'https://developer.honor.com/portal/auth/csrf?withSite=true',
    )
    expect(resolveStoreKeepaliveTarget(yyb, { cookies: [] })?.url).toBe(
      'https://app.open.qq.com/api/xy/runtime/env/prod/manage/datasource/collection/request/open/home/current_user_info/request',
    )
    expect(resolveStoreKeepaliveTarget(huawei, { cookies: [] })?.url).toBe(
      'https://agc-drcn.developer.huawei.com/agc/edge/sfs/service-management/v1/user/queryMyFavorite',
    )
  })

  it('快手开放平台打开发者登录态接口，匿名/失效业务码不能误判健康', () => {
    expect(resolveStoreKeepaliveTarget(kuaishou, { cookies: [] })?.url).toBe(
      'https://open.kuaishou.com/rest/portal/developer/getStatus',
    )
    const probe = (bodySample: string) =>
      classifyStoreProbeResponse({
        platform: kuaishou,
        requestUrl: 'https://open.kuaishou.com/rest/portal/developer/getStatus',
        status: 200,
        contentType: 'application/json; charset=utf-8',
        bodySample,
      })
    expect(probe('{"result":-1,"msg":null,"data":null}')).toBe('expired')
    expect(probe('{"result": 109, "loginUrl": "https://passport.kuaishou.com"}')).toBe('expired')
    expect(probe('{"result":1,"data":{"status":"D_REVIEW"}}')).toBe('alive')
    expect(
      classifyStoreProbeResponse({
        platform: kuaishou,
        requestUrl: 'https://open.kuaishou.com/rest/portal/developer/getStatus',
        status: 200,
        contentType: 'text/html; charset=utf-8',
        bodySample: '<html><body>快手开放平台</body></html>',
      }),
    ).toBe('expired')
  })

  it('快手开放平台先走 SSO/STS 刷新凭据，再用 localTicket 换新 accountToken', async () => {
    const calls: string[] = []
    let accountTokenCookie = ''
    let stsQuery = ''
    const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input)
      calls.push(url)
      if (url.startsWith('https://id.kuaishou.com/pass/kuaishou/login/passToken')) {
        return new Response(null, {
          status: 302,
          headers: {
            location: 'https://open.kuaishou.com/rest/infra/sts?followUrl=ok&setRootDomain=true',
            'set-cookie': 'passToken=id-fresh; Path=/; Domain=id.kuaishou.com; Max-Age=3600',
          },
        })
      }
      if (url.startsWith('https://open.kuaishou.com/rest/infra/sts?')) {
        return new Response(JSON.stringify({ result: 1, sid: 'kuaishou.mp.developer' }), {
          status: 200,
          headers: {
            'content-type': 'application/json',
            'set-cookie':
              'kuaishou.mp.developer_st=fresh-st; Path=/; Domain=.kuaishou.com; Max-Age=3600',
          },
        })
      }
      if (url === 'https://open.kuaishou.com/account/account_token') {
        accountTokenCookie = String(
          (init?.headers as Record<string, string> | undefined)?.Cookie ?? '',
        )
        return new Response(JSON.stringify({ result: 1, data: { localTicket: 'ticket a/b' } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      stsQuery = url
      return new Response(JSON.stringify({ result: 1, data: {} }), {
        status: 200,
        headers: {
          'content-type': 'application/json',
          'set-cookie': 'accountToken=fresh-token; Path=/; Domain=.kuaishou.com; Max-Age=3600',
        },
      })
    }) as typeof fetch
    const result = await renewStoreSnapshotTokens(
      kuaishou,
      {
        cookies: [
          {
            name: 'account_global_token',
            value: 'global',
            domain: 'open.kuaishou.com',
            hostOnly: true,
            path: '/',
          },
          { name: 'accountToken', value: 'old', domain: '.kuaishou.com', path: '/' },
        ],
      },
      { fetchImpl, nowSec: 1_000, timeoutMs: 1_000 },
    )
    expect(calls).toHaveLength(4)
    expect(calls[0]).toContain('id.kuaishou.com/pass/kuaishou/login/passToken')
    expect(calls[1]).toContain('open.kuaishou.com/rest/infra/sts')
    expect(accountTokenCookie).toContain('account_global_token=global')
    expect(accountTokenCookie).toContain('kuaishou.mp.developer_st=fresh-st')
    expect(stsQuery).toContain('/rest/portal/account/sts?ticket=ticket%20a%2Fb')
    expect(result.ok).toBe(true)
    expect(result.changed).toBe(true)
    expect(result.cookies.find((c) => c.name === 'accountToken')?.value).toBe('fresh-token')
  })

  it('快手续期用父域重发 account_id 时不再保留错误的 hostOnly 标记，下一次探活仍会带上', async () => {
    const fetchImpl = (async (input: string | URL | Request) => {
      const url = String(input)
      if (url.startsWith('https://id.kuaishou.com/pass/kuaishou/login/passToken')) {
        return new Response(null, {
          status: 302,
          headers: {
            location: 'https://open.kuaishou.com/rest/infra/sts?followUrl=ok&setRootDomain=true',
          },
        })
      }
      if (url.startsWith('https://open.kuaishou.com/rest/infra/sts?')) {
        return new Response(JSON.stringify({ result: 1, sid: 'kuaishou.mp.developer' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      if (url === 'https://open.kuaishou.com/account/account_token') {
        return new Response(JSON.stringify({ result: 1, data: { localTicket: 'ticket-2' } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response(JSON.stringify({ result: 1, data: {} }), {
        status: 200,
        headers: {
          'content-type': 'application/json',
          'set-cookie': 'account_id=fresh-id; Path=/; Domain=kuaishou.com; Max-Age=3600',
        },
      })
    }) as typeof fetch
    const result = await renewStoreSnapshotTokens(
      kuaishou,
      {
        cookies: [
          { name: 'account_global_token', value: 'global', domain: '.kuaishou.com', path: '/' },
          { name: 'userId', value: 'u1', domain: '.kuaishou.com', path: '/' },
          {
            name: 'account_id',
            value: 'old-id',
            domain: 'open.kuaishou.com',
            hostOnly: true,
            path: '/',
          },
        ],
      },
      { fetchImpl, nowSec: 1_000, timeoutMs: 1_000 },
    )
    expect(result.ok).toBe(true)
    const ids = result.cookies.filter((c) => c.name === 'account_id')
    expect(ids).toHaveLength(1)
    expect(ids[0]).toMatchObject({ value: 'fresh-id', domain: 'kuaishou.com', hostOnly: false })
    const nextHeader = buildStoreCookieHeader(result.cookies, 'open.kuaishou.com', '/', 1_000)
    expect(nextHeader).toContain('account_id=fresh-id')
  })

  it('快手开放平台 global token 失效时续期明确报失败', async () => {
    let n = 0
    const fetchImpl = (async (input: string | URL | Request) => {
      const url = String(input)
      n += 1
      if (url.startsWith('https://id.kuaishou.com/pass/kuaishou/login/passToken')) {
        return new Response(null, {
          status: 302,
          headers: {
            location: 'https://open.kuaishou.com/rest/infra/sts?followUrl=ok',
            'set-cookie': 'passToken=id-fresh; Path=/; Domain=id.kuaishou.com; Max-Age=3600',
          },
        })
      }
      if (url.startsWith('https://open.kuaishou.com/rest/infra/sts?')) {
        return new Response(JSON.stringify({ result: 1 }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response(
        JSON.stringify({ result: 100200585, error_msg: 'ACCOUNT_INVALID_GLOBAL_TOKEN' }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )
    }) as typeof fetch
    const result = await renewStoreSnapshotTokens(
      kuaishou,
      {
        cookies: [
          {
            name: 'account_global_token',
            value: 'bad',
            domain: 'open.kuaishou.com',
            hostOnly: true,
            path: '/',
          },
        ],
      },
      { fetchImpl, nowSec: 1_000, timeoutMs: 1_000 },
    )
    expect(n).toBe(3)
    expect(result.ok).toBe(false)
    expect(result.detail).toContain('100200585')
  })

  it('快手 SSO 失败但 account_global_token 有效时回退换票，并保留失败响应要清理的 Cookie', async () => {
    const calls: string[] = []
    let accountTokenCookie = ''
    const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input)
      calls.push(url)
      if (url.startsWith('https://id.kuaishou.com/pass/kuaishou/login/passToken')) {
        return new Response(null, {
          status: 302,
          headers: {
            location: 'https://id.kuaishou.com/pc/account/passToken/result?successful=false',
            'set-cookie': 'userId=; Path=/; Domain=.kuaishou.com; Max-Age=0',
          },
        })
      }
      if (url === 'https://open.kuaishou.com/account/account_token') {
        accountTokenCookie = String(
          (init?.headers as Record<string, string> | undefined)?.Cookie ?? '',
        )
        return new Response(
          JSON.stringify({ result: 1, data: { localTicket: 'fallback-ticket' } }),
          {
            status: 200,
            headers: { 'content-type': 'application/json' },
          },
        )
      }
      return new Response(JSON.stringify({ result: 1 }), {
        status: 200,
        headers: {
          'content-type': 'application/json',
          'set-cookie': 'account_local_token=fresh-local; Path=/; Secure; HttpOnly; SameSite=None',
        },
      })
    }) as typeof fetch
    const result = await renewStoreSnapshotTokens(
      kuaishou,
      {
        cookies: [
          {
            name: 'account_global_token',
            value: 'global',
            domain: '.kuaishou.com',
            path: '/',
          },
          { name: 'userId', value: '1001', domain: '.kuaishou.com', path: '/' },
          { name: 'kuaishou.mp.developer_st', value: 'st', domain: '.kuaishou.com', path: '/' },
        ],
      },
      { fetchImpl, nowSec: 1_000, timeoutMs: 1_000 },
    )
    expect(calls).toHaveLength(3)
    expect(calls[1]).toBe('https://open.kuaishou.com/account/account_token')
    expect(accountTokenCookie).toContain('account_global_token=global')
    expect(accountTokenCookie).toContain('userId=1001')
    expect(result.ok).toBe(true)
    expect(result.detail).toContain('sso 未刷新')
    expect(result.cookies.find((c) => c.name === 'userId')?.value).toBe('1001')
    expect(result.cookies.find((c) => c.name === 'account_local_token')?.value).toBe('fresh-local')
  })

  it('华为 AGC 探针自动带上团队 ID 与 Cookie 里的 CSRF 校验头', async () => {
    let seen: Record<string, string> = {}
    const fetchImpl = (async (_url: string | URL | Request, init?: RequestInit) => {
      seen = (init?.headers ?? {}) as Record<string, string>
      return new Response('{"ret":{"code":0,"msg":"OK"},"favorites":[]}', {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }) as typeof fetch
    const snapshot: StoreSessionSnapshot = {
      cookies: [
        {
          name: 'csrfToken',
          value: 'csrf-123',
          domain: '.developer.huawei.com',
          path: '/',
        },
      ],
      sessionStorage: { 'x-teamID-AGC': '30086000664519769' },
    }
    const target = resolveStoreKeepaliveTarget(huawei, snapshot)
    expect(target?.headers['x-hd-csrf']).toBe('csrf-123')
    expect(target?.headers.agcTeamId).toBe('30086000664519769')
    const result = await probeStoreSnapshot(huawei, snapshot, {
      fetchImpl,
      nowSec: 1_000,
      timeoutMs: 1_000,
    })
    expect(seen['x-hd-csrf']).toBe('csrf-123')
    expect(seen.agcTeamId).toBe('30086000664519769')
    expect(result.state).toBe('alive')
  })

  it('Cookie 值含非 Latin-1 损坏字符时跳过坏项，不能让保活请求抛 ByteString 错误', async () => {
    let seenCookie = ''
    const fetchImpl = (async (_url: string | URL | Request, init?: RequestInit) => {
      seenCookie = String((init?.headers as Record<string, string>)?.Cookie ?? '')
      return new Response('{"ret":0,"data":{"name":"ok"}}', {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }) as typeof fetch
    const result = await probeStoreSnapshot(
      yyb,
      {
        cookies: [
          { name: 'good', value: 'v', domain: '.app.open.qq.com', path: '/' },
          { name: 'broken', value: 'bad\uFFFDvalue', domain: '.app.open.qq.com', path: '/' },
        ],
      },
      { fetchImpl, nowSec: 1_000, timeoutMs: 1_000 },
    )
    expect(seenCookie).toContain('good=v')
    expect(seenCookie).not.toContain('broken')
    expect(result.state).toBe('alive')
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
    expect(probe(honor, '{"code":"BE000403","msg":"用户未登录"}')).toBe('expired')
    expect(probe(honor, '{"code":"200","msg":"success","data":{"csrfToken":"t"}}')).toBe('alive')
    expect(probe(yyb, '{"error":"forbidden","code":500}')).toBe('expired')
    expect(
      probe(yyb, '{"message":"type:business, code:-7, msg:request auth fail","code":-7}'),
    ).toBe('expired')
    expect(
      probe(yyb, '{"ret":0,"msg":"","data":{"name":"吉林省爱智汇人工智能科技有限公司"}}'),
    ).toBe('alive')
    expect(
      probe(
        huawei,
        '<!DOCTYPE html><html><head><title>HUAWEI Developer</title></head></html>',
        'text/html;charset=UTF-8',
      ),
    ).toBe('expired')
    expect(probe(huawei, '{"ret":{"code":0,"msg":"OK"},"favorites":[]}')).toBe('alive')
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

describe('华为令牌服务端刷新', () => {
  const snap: StoreSessionSnapshot = {
    cookies: [
      { name: 'csrfToken', value: 'csrf-abc', domain: '.developer.huawei.com' },
      { name: 'authInfo', value: 'old-token', domain: '.developer.huawei.com' },
    ],
  }

  it('刷新成功时收下新 Cookie 并标记变化', async () => {
    let called = ''
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      called = String(url)
      expect((init?.headers as Record<string, string>)['x-hd-csrf']).toBe('csrf-abc')
      expect(String((init?.headers as Record<string, string>)['x-hd-date'])).toMatch(
        /^\d{8}T\d{6}Z$/,
      )
      return new Response(
        JSON.stringify({
          returnCode: '0',
          expireTime: '20261229T093200Z',
          cookieExpireTime: '20270128T071747Z',
        }),
        {
          status: 200,
          headers: {
            'content-type': 'application/json',
            'set-cookie': 'authInfo=new-token; Domain=.developer.huawei.com; Path=/; Secure',
          },
        },
      )
    }) as typeof fetch
    const r = await renewStoreSnapshotTokens(huawei, snap, {
      fetchImpl,
      nowSec: 1_000,
      timeoutMs: 1_000,
    })
    expect(called).toContain('refreshAccessToken')
    expect(r.ok).toBe(true)
    expect(r.changed).toBe(true)
    expect(r.cookies.find((c) => c.name === 'authInfo')?.value).toBe('new-token')
  })

  it('没有 csrf 时不发请求，直接报缺令牌', async () => {
    const r = await renewStoreSnapshotTokens(huawei, { cookies: [] }, { nowSec: 1_000 })
    expect(r.ok).toBe(false)
    expect(r.detail).toContain('csrf')
  })

  it('未实现云端续期的平台不额外刷新', async () => {
    const r = await renewStoreSnapshotTokens(
      vivo,
      { cookies: [{ name: 'a', value: '1' }] },
      { nowSec: 1_000 },
    )
    expect(r).toMatchObject({ ok: true, changed: false })
  })

  it('sessionExpired=1 且清空 authInfo 时不算刷新成功，必须保留原快照', async () => {
    const fetchImpl = (async () =>
      new Response(
        JSON.stringify({
          returnCode: '0',
          description: 'success',
          sessionExpired: 1,
        }),
        {
          status: 200,
          headers: {
            'content-type': 'application/json',
            'set-cookie': 'authInfo=; Max-Age=0; Domain=.developer.huawei.com; Path=/',
          },
        },
      )) as typeof fetch
    const r = await renewStoreSnapshotTokens(huawei, snap, {
      fetchImpl,
      nowSec: 1_000,
      timeoutMs: 1_000,
    })
    expect(r.ok).toBe(false)
    expect(r.changed).toBe(false)
    expect(r.cookies.find((c) => c.name === 'authInfo')?.value).toBe('old-token')
    expect(r.detail).toContain('sessionExpired=1')
  })
})

describe('OPPO / 荣耀云端续期', () => {
  it('OPPO account/basic code=0 判成功并合并轮换的 OPPOSID', async () => {
    let called = ''
    let method = ''
    let referer = ''
    let body = ''
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      called = String(url)
      method = String(init?.method ?? '')
      body = String(init?.body ?? '')
      const headers = (init?.headers ?? {}) as Record<string, string>
      referer = headers.Referer ?? ''
      expect(headers.Cookie).toContain('OPPOSID=old-sid')
      return new Response(
        JSON.stringify({ code: 0, message: '请求成功', data: { info: { company_name: '智汇AI社区', dev_id: 1267328360 } } }),
        {
          status: 200,
          headers: {
            'content-type': 'application/json',
            'set-cookie': 'OPPOSID=new-sid; Domain=.oppomobile.com; Path=/; Max-Age=3600',
          },
        },
      )
    }) as typeof fetch
    const r = await renewStoreSnapshotTokens(
      oppo,
      { cookies: [{ name: 'OPPOSID', value: 'old-sid', domain: '.oppomobile.com', path: '/' }] },
      { fetchImpl, nowSec: 1_000, timeoutMs: 1_000 },
    )
    expect(called).toContain('open.oppomobile.com/account/index/basic')
    expect(method).toBe('POST')
    expect(body).toBe('{}')
    expect(referer).toBe('https://open.oppomobile.com/new/ecological/app')
    expect(r.ok).toBe(true)
    expect(r.changed).toBe(true)
    expect(r.detail).toContain('智汇AI社区')
    expect(r.cookies.find((c) => c.name === 'OPPOSID')?.value).toBe('new-sid')
  })

  it('OPPO code=300005 未登录判失败且不覆盖原 Cookie', async () => {
    const fetchImpl = (async () =>
      new Response(
        JSON.stringify({ code: 300005, message: '未登录', data: null }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )) as typeof fetch
    const r = await renewStoreSnapshotTokens(
      oppo,
      { cookies: [{ name: 'OPPOSID', value: 'old-sid', domain: '.oppomobile.com' }] },
      { fetchImpl, nowSec: 1_000, timeoutMs: 1_000 },
    )
    expect(r.ok).toBe(false)
    expect(r.changed).toBe(false)
    expect(r.cookies.find((c) => c.name === 'OPPOSID')?.value).toBe('old-sid')
    expect(r.detail).toContain('300005')
  })

  it('支付宝账号接口 stat=ok 判 alive 并合并轮换的 JSESSIONID', async () => {
    let called = ''
    let referer = ''
    let cookieHeader = ''
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      called = String(url)
      const headers = (init?.headers ?? {}) as Record<string, string>
      referer = headers.Referer ?? ''
      cookieHeader = headers.Cookie ?? ''
      return new Response(
        JSON.stringify({ stat: 'ok', data: { oid: '2088212716196315', name: '测试' } }),
        {
          status: 200,
          headers: {
            'content-type': 'application/json',
            'set-cookie': 'JSESSIONID=new-js; Path=/; Secure; HttpOnly',
          },
        },
      )
    }) as typeof fetch
    const r = await probeStoreSnapshot(
      alipay,
      { cookies: [{ name: 'JSESSIONID', value: 'old-js', domain: 'developerportal.alipay.com', path: '/' }] },
      { fetchImpl, nowSec: 1_000, timeoutMs: 1_000 },
    )
    expect(called).toBe('https://developerportal.alipay.com/account/getOpenAccount.json')
    expect(referer).toBe('https://open.alipay.com/develop/manage')
    expect(cookieHeader).toContain('JSESSIONID=old-js')
    expect(r.state).toBe('alive')
    expect(r.cookiesChanged).toBe(true)
    expect(r.cookies.find((c) => c.name === 'JSESSIONID')?.value).toBe('new-js')
  })

  it('支付宝账号接口 stat=fail 判 expired，续期同步失败', async () => {
    const fetchImpl = (async () =>
      new Response(JSON.stringify({ stat: 'fail', msg: '未登录' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch
    const snap = {
      cookies: [{ name: 'JSESSIONID', value: 'old', domain: 'developerportal.alipay.com', path: '/' }],
    }
    const probe = await probeStoreSnapshot(alipay, snap, { fetchImpl, nowSec: 1_000, timeoutMs: 1_000 })
    expect(probe.state).toBe('expired')
    const renew = await renewStoreSnapshotTokens(alipay, snap, {
      fetchImpl,
      nowSec: 1_000,
      timeoutMs: 1_000,
    })
    expect(renew.ok).toBe(false)
    expect(renew.cookies.find((c) => c.name === 'JSESSIONID')?.value).toBe('old')
  })

  it('支付宝账号接口 HTTP 200 但 stat=deny 判 expired，不能当健康', async () => {
    const fetchImpl = (async () =>
      new Response(
        JSON.stringify({
          stat: 'deny',
          target: 'https://auth.alipay.com?goto=https%3A%2F%2Fdeveloperportal.alipay.com',
        }),
        { status: 200, headers: { 'content-type': 'application/json;charset=utf-8' } },
      )) as typeof fetch
    const r = await probeStoreSnapshot(
      alipay,
      { cookies: [{ name: 'ALIPAYJSESSIONID', value: 'old', domain: '.alipay.com', path: '/' }] },
      { fetchImpl, nowSec: 1_000, timeoutMs: 1_000 },
    )
    expect(r.state).toBe('expired')
    expect(r.message).toContain('stat=deny')
  })

  it('支付宝续期除账号接口外还调用两个菜单心跳并合并轮换 JSESSIONID', async () => {
    const calls: string[] = []
    const fetchImpl = (async (url: string | URL | Request) => {
      const href = String(url)
      calls.push(href)
      if (href.includes('developerportal.alipay.com/account/getOpenAccount.json')) {
        return new Response(JSON.stringify({ stat: 'ok', data: { oid: 'oid-1' } }), {
          status: 200,
          headers: {
            'content-type': 'application/json',
            'set-cookie': 'JSESSIONID=acc; Path=/; Domain=developerportal.alipay.com; Secure; HttpOnly',
          },
        })
      }
      if (href.includes('openhome.alipay.com/queryMenuTree.json')) {
        return new Response(JSON.stringify({ stat: 'ok', data: { menuTree: {} } }), {
          status: 200,
          headers: {
            'content-type': 'application/json',
            'set-cookie': 'JSESSIONID=home-new; Path=/; Domain=openhome.alipay.com; Secure; HttpOnly',
          },
        })
      }
      return new Response(JSON.stringify({ stat: 'ok', data: { menuTree: {} } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }) as typeof fetch
    const r = await renewStoreSnapshotTokens(
      alipay,
      {
        cookies: [
          { name: 'ctoken', value: 'ct-token', domain: '.alipay.com', path: '/' },
          { name: 'JSESSIONID', value: 'home-old', domain: 'openhome.alipay.com', path: '/' },
        ],
      },
      { fetchImpl, nowSec: 1_000, timeoutMs: 1_000 },
    )
    expect(r.ok).toBe(true)
    expect(r.detail).toContain('menu=ok')
    expect(r.changed).toBe(true)
    expect(calls.some((u) => u.startsWith('https://openhome.alipay.com/queryMenuTree.json'))).toBe(true)
    expect(calls.some((u) => u.startsWith('https://open.alipay.com/queryMenuTree.json'))).toBe(true)
    expect(calls.filter((u) => u.includes('queryMenuTree')).every((u) => u.includes('ctoken=ct-token'))).toBe(
      true,
    )
    expect(
      r.cookies.find((c) => c.name === 'JSESSIONID' && c.domain === 'openhome.alipay.com')?.value,
    ).toBe('home-new')
  })

  it('应用宝 current_user_info ret=0 且带 userId 判续期成功并合并轮换 Cookie', async () => {
    let called = ''
    let referer = ''
    let cookieHeader = ''
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      called = String(url)
      referer = String((init?.headers as Record<string, string>)?.Referer ?? '')
      cookieHeader = String((init?.headers as Record<string, string>)?.Cookie ?? '')
      return new Response(JSON.stringify({ ret: 0, msg: '', data: { userId: '1001', name: '测试' } }), {
        status: 200,
        headers: {
          'content-type': 'application/json',
          'set-cookie': 'sid=new-yyb; Domain=.open.qq.com; Path=/; Max-Age=3600',
        },
      })
    }) as typeof fetch
    const r = await renewStoreSnapshotTokens(
      yyb,
      {
        cookies: [
          { name: 'sid', value: 'old-yyb', domain: '.open.qq.com', path: '/' },
          {
            name: 'ovb_open_access_token',
            value: 'expired-token',
            domain: '.open.qq.com',
            path: '/',
            expires: 1,
          },
        ],
      },
      { fetchImpl, nowSec: 1_000, timeoutMs: 1_000 },
    )
    expect(called).toContain('current_user_info')
    expect(referer).toBe('https://app.open.qq.com/p/home')
    // 应用宝服务端仍认已过期的 ovb_open_access_token，续期请求必须像探活一样原样全带
    expect(cookieHeader).toContain('ovb_open_access_token=expired-token')
    expect(r.ok).toBe(true)
    expect(r.changed).toBe(true)
    expect(r.cookies.find((c) => c.name === 'sid')?.value).toBe('new-yyb')
  })

  it('应用宝 ret 非 0 判失败且不覆盖原 Cookie', async () => {
    const fetchImpl = (async () =>
      new Response(JSON.stringify({ ret: 10011, msg: '未登录' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch
    const r = await renewStoreSnapshotTokens(
      yyb,
      { cookies: [{ name: 'sid', value: 'old-yyb', domain: '.open.qq.com' }] },
      { fetchImpl, nowSec: 1_000, timeoutMs: 1_000 },
    )
    expect(r.ok).toBe(false)
    expect(r.changed).toBe(false)
    expect(r.cookies.find((c) => c.name === 'sid')?.value).toBe('old-yyb')
  })

  it('荣耀 auth/csrf 返回 200 且带 csrfToken 判刷新成功', async () => {
    let called = ''
    const fetchImpl = (async (url: string | URL | Request) => {
      called = String(url)
      return new Response(
        JSON.stringify({ code: 200, data: { csrfToken: 'honor-csrf-token-123' } }),
        {
          status: 200,
          headers: {
            'content-type': 'application/json',
            'set-cookie': 'authInfo=new-honor; Domain=.developer.honor.com; Path=/; Max-Age=3600',
          },
        },
      )
    }) as typeof fetch
    const r = await renewStoreSnapshotTokens(
      honor,
      {
        cookies: [
          { name: 'authInfo', value: 'old-honor', domain: '.developer.honor.com', path: '/' },
        ],
      },
      { fetchImpl, nowSec: 1_000, timeoutMs: 1_000 },
    )
    expect(called).toContain('developer.honor.com/portal/auth/csrf')
    expect(r.ok).toBe(true)
    expect(r.changed).toBe(true)
    expect(r.cookies.find((c) => c.name === 'authInfo')?.value).toBe('new-honor')
  })

  it('荣耀 csrf 接口未返回 200 业务码时判失败', async () => {
    const fetchImpl = (async () =>
      new Response(JSON.stringify({ code: 401, msg: '未登录' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch
    const r = await renewStoreSnapshotTokens(
      honor,
      { cookies: [{ name: 'authInfo', value: 'old-honor', domain: '.developer.honor.com' }] },
      { fetchImpl, nowSec: 1_000, timeoutMs: 1_000 },
    )
    expect(r.ok).toBe(false)
    expect(r.changed).toBe(false)
    expect(r.cookies.find((c) => c.name === 'authInfo')?.value).toBe('old-honor')
  })

  it('苹果会话接口 200 且带用户/provider 时判刷新成功并合并新 dqsid', async () => {
    let called = ''
    let referer = ''
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      called = String(url)
      referer = new Headers(init?.headers).get('referer') ?? ''
      return new Response(
        JSON.stringify({
          user: { emailAddress: 'apple@example.com' },
          provider: { providerId: 1, name: 'Example Corp' },
        }),
        {
          status: 200,
          headers: {
            'content-type': 'application/json',
            'set-cookie':
              'dqsid=apple-new; Domain=.appstoreconnect.apple.com; Path=/; Max-Age=1800; Secure',
          },
        },
      )
    }) as typeof fetch
    const r = await renewStoreSnapshotTokens(
      apple,
      {
        cookies: [
          {
            name: 'dqsid',
            value: 'apple-old',
            domain: '.appstoreconnect.apple.com',
            path: '/',
            expires: 500,
          },
          { name: 'myacinfo', value: 'acct', domain: '.apple.com', path: '/' },
        ],
      },
      { fetchImpl, nowSec: 1_000, timeoutMs: 1_000 },
    )
    expect(called).toBe('https://appstoreconnect.apple.com/olympus/v1/session')
    expect(referer).toContain('appstoreconnect.apple.com/apps')
    expect(r.ok).toBe(true)
    expect(r.changed).toBe(true)
    expect(r.cookies.find((c) => c.name === 'dqsid')?.value).toBe('apple-new')
  })

  it('苹果账号会话失效（登录跳转或无用户 JSON）时不把旧快照判成已刷新', async () => {
    const redirectFetch = (async () =>
      new Response('', {
        status: 302,
        headers: { location: 'https://idmsa.apple.com/appleauth/auth/signin' },
      })) as typeof fetch
    const r1 = await renewStoreSnapshotTokens(
      apple,
      { cookies: [{ name: 'myacinfo', value: 'old', domain: '.apple.com' }] },
      { fetchImpl: redirectFetch, nowSec: 1_000, timeoutMs: 1_000 },
    )
    expect(r1.ok).toBe(false)
    expect(r1.changed).toBe(false)

    const loginShellFetch = (async () =>
      new Response(JSON.stringify({ user: null }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch
    const r2 = await renewStoreSnapshotTokens(
      apple,
      { cookies: [{ name: 'myacinfo', value: 'old', domain: '.apple.com' }] },
      { fetchImpl: loginShellFetch, nowSec: 1_000, timeoutMs: 1_000 },
    )
    expect(r2.ok).toBe(false)
    expect(r2.changed).toBe(false)
  })

  it('三星续期按后台首页→官方会话延长→应用数量→最新公告顺序心跳并合并轮换 Cookie', async () => {
    const called: string[] = []
    const sessionCalls: Array<{ method: string; body: string; contentType: string }> = []
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url)
      called.push(new URL(u).pathname)
      if (u.includes('/main/sellerMain.as')) {
        return new Response('<script src="/js/seller.js"></script><a href="/main/getApplicationCount.as">', {
          status: 200,
          headers: {
            'content-type': 'text/html; charset=utf-8',
            'set-cookie': 'SLRJSESSIONID=sam-new; Domain=.samsungapps.com; Path=/; Secure',
          },
        })
      }
      if (u.includes('/member/updateSellerSession.as')) {
        const headers = new Headers(init?.headers)
        sessionCalls.push({
          method: String(init?.method || 'GET'),
          body: String(init?.body ?? ''),
          contentType: headers.get('content-type') || '',
        })
        return new Response(JSON.stringify({ result: 'success' }), {
          status: 200,
          headers: { 'content-type': 'application/json;charset=utf-8' },
        })
      }
      if (u.includes('/main/getApplicationCount.as')) {
        return new Response(JSON.stringify({ sale: 1, total: 2, rejected: 0, registration: 1, validation: 0 }), {
          status: 200,
          headers: { 'content-type': 'application/json;charset=utf-8' },
        })
      }
      return new Response(JSON.stringify([{ id: 'notice-1', title: '公告' }]), {
        status: 200,
        headers: { 'content-type': 'application/json;charset=utf-8' },
      })
    }) as typeof fetch
    const r = await renewStoreSnapshotTokens(
      samsung,
      {
        cookies: [
          { name: 'SLRJSESSIONID', value: 'sam-old', domain: '.samsungapps.com', path: '/' },
        ],
      },
      { fetchImpl, nowSec: 1_000, timeoutMs: 1_000 },
    )
    expect(called).toEqual([
      '/main/sellerMain.as',
      '/member/updateSellerSession.as',
      '/main/getApplicationCount.as',
      '/main/getLatestNoticeList.as',
    ])
    expect(sessionCalls).toEqual([
      {
        method: 'POST',
        body: 'ssdummy=',
        contentType: 'application/x-www-form-urlencoded; charset=UTF-8',
      },
    ])
    expect(r.ok).toBe(true)
    expect(r.changed).toBe(true)
    expect(r.cookies.find((c) => c.name === 'SLRJSESSIONID')?.value).toBe('sam-new')
    expect(r.detail).toContain('session=success')
    expect(r.detail).toContain('dashboard=ok')
  })

  it('三星后台首页落回登录页或应用数量返回登录 HTML 时判刷新失败且不改旧 Cookie', async () => {
    const loginPageFetch = (async () =>
      new Response('<html><body>请登录</body></html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      })) as typeof fetch
    const r1 = await renewStoreSnapshotTokens(
      samsung,
      { cookies: [{ name: 'SLRJSESSIONID', value: 'sam-old', domain: '.samsungapps.com' }] },
      { fetchImpl: loginPageFetch, nowSec: 1_000, timeoutMs: 1_000 },
    )
    expect(r1.ok).toBe(false)
    expect(r1.changed).toBe(false)
    expect(r1.cookies.find((c) => c.name === 'SLRJSESSIONID')?.value).toBe('sam-old')

    const htmlCountFetch = (async (url: string | URL | Request) => {
      if (String(url).includes('/main/sellerMain.as')) {
        return new Response('<script src="/main/getApplicationCount.as"></script>', {
          status: 200,
          headers: { 'content-type': 'text/html' },
        })
      }
      if (String(url).includes('/member/updateSellerSession.as')) {
        return new Response(JSON.stringify({ result: 'success' }), {
          status: 200,
          headers: { 'content-type': 'application/json;charset=utf-8' },
        })
      }
      return new Response('<html>账号登录</html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      })
    }) as typeof fetch
    const r2 = await renewStoreSnapshotTokens(
      samsung,
      { cookies: [{ name: 'SLRJSESSIONID', value: 'sam-old', domain: '.samsungapps.com' }] },
      { fetchImpl: htmlCountFetch, nowSec: 1_000, timeoutMs: 1_000 },
    )
    expect(r2.ok).toBe(false)
    expect(r2.changed).toBe(false)
  })

  it('三星官方会话延长返回 end 或非预期结果时判刷新失败', async () => {
    for (const resultValue of ['end', 'warn', 'unexpected']) {
      const fetchImpl = (async (url: string | URL | Request) => {
        const u = String(url)
        if (u.includes('/main/sellerMain.as')) {
          return new Response('<script src="/main/getApplicationCount.as"></script>', {
            status: 200,
            headers: { 'content-type': 'text/html' },
          })
        }
        if (u.includes('/member/updateSellerSession.as')) {
          return new Response(JSON.stringify({ result: resultValue }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          })
        }
        throw new Error(`unexpected request: ${u}`)
      }) as typeof fetch
      const r = await renewStoreSnapshotTokens(
        samsung,
        { cookies: [{ name: 'SLRJSESSIONID', value: 'sam-old', domain: '.samsungapps.com' }] },
        { fetchImpl, nowSec: 1_000, timeoutMs: 1_000 },
      )
      expect(r.ok).toBe(false)
      expect(r.changed).toBe(false)
      expect(r.detail).toContain('会话续期未通过')
      expect(r.cookies.find((c) => c.name === 'SLRJSESSIONID')?.value).toBe('sam-old')
    }
  })
})

describe('APKPure 人机墙后就地取到的业务响应判定', () => {
  it('is_user_login=true 判 alive、false 判 expired', () => {
    const alive = JSON.stringify({
      commands: { statusCode: 'SUCCESS' },
      payload: { userInfoResponse: { is_user_login: true, is_developer: true } },
    })
    const expired = JSON.stringify({
      commands: { statusCode: 'SUCCESS' },
      payload: { userInfoResponse: { is_user_login: false } },
    })
    expect(classifyApkpureProbeBody(200, alive)).toBe('alive')
    expect(classifyApkpureProbeBody(200, expired)).toBe('expired')
  })

  it('挑战页、非 JSON、缺用户字段都判 transient，不能误报掉线也不能误报健康', () => {
    expect(classifyApkpureProbeBody(403, '<title>Just a moment...</title>challenge-platform')).toBe(
      'transient',
    )
    expect(classifyApkpureProbeBody(200, '<html>hello</html>')).toBe('transient')
    expect(classifyApkpureProbeBody(200, JSON.stringify({ payload: {} }))).toBe('transient')
    expect(classifyApkpureProbeBody(503, '')).toBe('transient')
  })

  it('未登录 401/403 且不是挑战页时判 expired', () => {
    expect(classifyApkpureProbeBody(401, '{"error":"unauthorized"}')).toBe('expired')
  })

  it('指纹探活把响应 Set-Cookie 里 _usi 的滑动续期并回快照', async () => {
    const apkpure = storePlatformOf('apkpure')!
    stealthFetchMock.mockResolvedValueOnce({
      status: 200,
      body: JSON.stringify({
        commands: { statusCode: 'SUCCESS' },
        payload: { userInfoResponse: { is_user_login: true, is_developer: true } },
      }),
      headers: {},
      setCookies: [
        '_usi=abc123; Domain=apkpure.com; Path=/; Expires=Wed, 06 Jan 2027 00:00:00 GMT; HttpOnly',
      ],
    })
    const snapshot: StoreSessionSnapshot = {
      cookies: [
        {
          name: '_usi',
          value: 'abc123',
          domain: '.apkpure.com',
          path: '/',
          expires: 1_799_000_000,
        },
        {
          name: '_apk_sid',
          value: 'sid',
          domain: '.apkpure.com',
          path: '/',
          expires: 1_829_655_261,
        },
      ],
    }
    const result = await probeStoreSnapshot(apkpure, snapshot, { nowSec: 1_799_150_000 })
    expect(result.state).toBe('alive')
    expect(result.cookiesChanged).toBe(true)
    expect(result.cookies.find((c) => c.name === '_usi')?.expires).toBe(1_799_193_600)
    expect(result.cookies.find((c) => c.name === '_apk_sid')?.value).toBe('sid')
  })
})
