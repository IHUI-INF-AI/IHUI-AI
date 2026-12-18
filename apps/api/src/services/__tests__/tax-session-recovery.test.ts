// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it, vi } from 'vitest'

import {
  buildTpassAuthorizeUrl,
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
    ],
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
            'https://etax.jilin.chinatax.gov.cn:8443/szc/szzh/sjswszzh/tpass/code?code=fresh-code&state=test',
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
    expect(calls[1]?.url).toContain('code=fresh-code')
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
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('回调被 WAF 412 拦截时返回失败而非误判恢复', async () => {
    let n = 0
    const get: RecoveryHttpGet = vi.fn(async () => {
      n += 1
      if (n === 1) {
        return ok({
          status: 302,
          location:
            'https://etax.jilin.chinatax.gov.cn:8443/szc/szzh/sjswszzh/tpass/code?code=c1&state=test',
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
    creds.cookies = creds.cookies?.filter((c) => c.domain !== 'tpass.jilin.chinatax.gov.cn')
    const get: RecoveryHttpGet = vi.fn(async () => ok({ status: 500 }))
    const res = await recoverEtaxSessionViaSso(creds, { get })
    expect(res.recovered).toBe(false)
    expect(get).not.toHaveBeenCalled()
  })

  it('授权地址携带电子税务局客户端标识与回调地址', () => {
    const url = buildTpassAuthorizeUrl('abc123')
    expect(url).toContain('https://tpass.jilin.chinatax.gov.cn:8443/api/v1.0/auth/oauth2/login?')
    expect(url).toContain('client_id=g6x9dxdrx94847xr9556584ab65rg5bb')
    expect(url).toContain(
      encodeURIComponent('https://etax.jilin.chinatax.gov.cn:8443/szc/szzh/sjswszzh/tpass/code'),
    )
    expect(url).toContain('state=abc123')
  })

  it('SSO 探针：带 code 的电子税务局回调判为存活，登录页跳转判为已失效', async () => {
    const aliveGet: RecoveryHttpGet = vi.fn(async () =>
      ok({
        status: 302,
        location:
          'https://etax.jilin.chinatax.gov.cn:8443/szc/szzh/sjswszzh/tpass/code?code=ok&state=s',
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
})