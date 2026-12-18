// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi } from 'vitest'

import {
  buildTpassAuthorizeUrl,
  preferredOAuthClients,
  probeTpassSso,
  recoverEtaxSessionViaSso,
  type RecoveryHttpGet,
  type RecoveryHttpResponse,
} from '../tax-session-recovery.js'
import type { TaxCredentials } from '../tax-session-vault.js'

function makeCreds(): TaxCredentials {
  return {
    loginName: '',
    password: '',
    nsrsbh: '',
    cookies: [
      {
        name: 'token',
        value: 'sso-token-value',
        domain: 'tpass.jilin.chinatax.gov.cn',
        path: '/',
      },
      {
        name: 'tpass_weadc9f99bf545dabaf46dwc6b249fp5',
        value: 'old-etax-jwt',
        domain: 'chinatax.gov.cn',
        path: '/',
      },
      {
        name: 'token',
        value: 'parent-domain-old-token',
        domain: 'chinatax.gov.cn',
        path: '/',
      },
    ],
    localStorage: {
      xwcj_tpass_token: 'tpass_weadc9f99bf545dabaf46dwc6b249fp5',
    },
  }
}

const ok = (over: Partial<RecoveryHttpResponse>): RecoveryHttpResponse => ({
  status: 302,
  location: '',
  setCookies: [],
  ...over,
})

describe('税局会话统一认证 SSO 自动复活', () => {
  it('授权码回调下发新票时合并换发新业务 Cookie', async () => {
    const calls: Array<{ url: string; headers: Record<string, string> }> = []
    const get: RecoveryHttpGet = vi.fn(async (url, headers) => {
      calls.push({ url, headers })
      if (calls.length === 1) {
        return ok({
          status: 302,
          location:
            'https://etax.jilin.chinatax.gov.cn:8443/mhzx/api/mh/tpass/code?code=fresh-code&state=test',
        })
      }
      return ok({
        status: 302,
        location: 'https://etax.jilin.chinatax.gov.cn:8443/loginb/',
        setCookies: [
          'tpass_weadc9f99bf545dabaf46dwc6b249fp5=new-etax-jwt; Path=/; Domain=.chinatax.gov.cn; HttpOnly; Secure',
        ],
      })
    })

    const res = await recoverEtaxSessionViaSso(makeCreds(), { get, state: 'test' })

    expect(res.recovered).toBe(true)
    expect(res.ssoAlive).toBe(true)
    expect(res.updatedCreds?.cookies?.find((c) => c.name.startsWith('tpass_'))?.value).toBe(
      'new-etax-jwt',
    )
    expect(calls).toHaveLength(2)
    expect(calls[0]?.url).toContain('/api/v1.0/auth/oauth2/login?')
    expect(calls[0]?.url).toContain('response_type=code')
    expect(calls[0]?.headers.Cookie).toContain('token=sso-token-value')
    expect(calls[0]?.headers.Cookie).not.toContain('parent-domain-old-token')
    expect(calls[1]?.url).toContain('code=fresh-code')
  })

  it('按当前业务 Cookie 选择门户 mhzx 客户端，缺失时可回退 szc 客户端', () => {
    expect(preferredOAuthClients(makeCreds())[0]?.key).toBe('mhzx')
    const szcCreds = makeCreds()
    szcCreds.localStorage = { xwcj_tpass_token: 'tpass_g6x9dxdrx94847xr9556584ab65rg5bb' }
    szcCreds.cookies = szcCreds.cookies?.filter(
      (c) => c.name !== 'tpass_weadc9f99bf545dabaf46dwc6b249fp5',
    )
    expect(preferredOAuthClients(szcCreds)[0]?.key).toBe('szc')
  })

  it('SSO 已过期跳回统一认证登录页时不伪造成功，也不打回调', async () => {
    const get: RecoveryHttpGet = vi.fn(async () =>
      ok({
        status: 302,
        location:
          'https://tpass.jilin.chinatax.gov.cn:8443/#/login?redirect_uri=https%3A%2F%2Fetax.jilin.chinatax.gov.cn%3A8443%2Fszc%2F&client_id=abc',
      }),
    )
    const res = await recoverEtaxSessionViaSso(makeCreds(), { get, state: 'test' })
    expect(res.recovered).toBe(false)
    expect(res.ssoAlive).toBe(false)
    expect(res.updatedCreds).toBeNull()
    expect(res.reason).toContain('SSO 会话已过期')
    expect(get).toHaveBeenCalledTimes(2)
  })

  it('回调被 WAF 412 拦截时返回失败而非误判恢复', async () => {
    let n = 0
    const get: RecoveryHttpGet = vi.fn(async () => {
      n += 1
      if (n === 1) {
        return ok({
          status: 302,
          location:
            'https://etax.jilin.chinatax.gov.cn:8443/mhzx/api/mh/tpass/code?code=c1&state=test',
        })
      }
      return ok({ status: 412, body: '<html>waf</html>' })
    })
    const res = await recoverEtaxSessionViaSso(makeCreds(), { get, state: 'test' })
    expect(res.recovered).toBe(false)
    expect(res.ssoAlive).toBe(true)
    expect(res.reason).toContain('HTTP 412')
  })

  it('没有统一认证 SSO Cookie 时不发任何请求', async () => {
    const creds = makeCreds()
    creds.cookies = creds.cookies?.filter((c) => c.name !== 'token')
    const get: RecoveryHttpGet = vi.fn(async () => ok({ status: 500 }))
    const res = await recoverEtaxSessionViaSso(creds, { get })
    expect(res.recovered).toBe(false)
    expect(get).not.toHaveBeenCalled()
  })

  it('授权地址携带门户 mhzx 客户端标识与回调地址', () => {
    const url = buildTpassAuthorizeUrl('abc123')
    expect(url).toContain('https://tpass.jilin.chinatax.gov.cn:8443/api/v1.0/auth/oauth2/login?')
    expect(url).toContain('client_id=weadc9f99bf545dabaf46dwc6b249fp5')
    expect(url).toContain(
      encodeURIComponent('https://etax.jilin.chinatax.gov.cn:8443/mhzx/api/mh/tpass/code'),
    )
    expect(url).toContain('state=abc123')
  })

  it('SSO 探针：带 code 的电子税务局回调判为存活，登录页跳转判为已失效', async () => {
    const aliveGet: RecoveryHttpGet = vi.fn(async () =>
      ok({
        status: 302,
        location:
          'https://etax.jilin.chinatax.gov.cn:8443/mhzx/api/mh/tpass/code?code=ok&state=s',
      }),
    )
    const alive = await probeTpassSso(makeCreds(), { get: aliveGet, state: 's' })
    expect(alive.alive).toBe(true)

    const deadGet: RecoveryHttpGet = vi.fn(async () =>
      ok({ status: 302, location: 'https://tpass.jilin.chinatax.gov.cn:8443/#/login' }),
    )
    const dead = await probeTpassSso(makeCreds(), { get: deadGet, state: 's' })
    expect(dead.alive).toBe(false)
  })

  it('SSO 探针首选客户端被拒后自动换下一个客户端确认', async () => {
    let n = 0
    const get: RecoveryHttpGet = vi.fn(async () => {
      n += 1
      if (n === 1) {
        return ok({ status: 302, location: 'https://tpass.jilin.chinatax.gov.cn:8443/#/login' })
      }
      return ok({
        status: 302,
        location:
          'https://etax.jilin.chinatax.gov.cn:8443/szc/szzh/sjswszzh/tpass/code?code=ok&state=s',
      })
    })
    const alive = await probeTpassSso(makeCreds(), { get, state: 's' })
    expect(alive.alive).toBe(true)
    expect(get).toHaveBeenCalledTimes(2)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
