// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createServer } from 'node:http'

import { WebSocketServer } from 'ws'
import { describe, expect, it, vi } from 'vitest'

import {
  buildTpassAuthorizeUrl,
  completeCallbackViaDesktopWebView,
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

  it('授权码被重定向到非电子税务局主机时绝不回调', async () => {
    const get: RecoveryHttpGet = vi.fn(async () =>
      ok({
        status: 302,
        location: 'https://evil.example/steal?code=c1&state=test',
      }),
    )
    const res = await recoverEtaxSessionViaSso(makeCreds(), { get, state: 'test' })
    expect(res.recovered).toBe(false)
    expect(res.ssoAlive).toBe(true)
    expect(res.reason).toContain('未回到电子税务局')
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('回调被 412 拦截时交由桌面端内置浏览器同源回调换发新票', async () => {
    let n = 0
    const get: RecoveryHttpGet = vi.fn(async () => {
      n += 1
      if (n === 1) {
        return ok({
          status: 302,
          location:
            'https://etax.jilin.chinatax.gov.cn:8443/mhzx/api/mh/tpass/code?code=c2&state=test',
        })
      }
      return ok({ status: 412, body: '<html>waf</html>' })
    })
    const completeViaDesktopBrowser = vi.fn(async () => ({
      setCookies: [
        'tpass_weadc9f99bf545dabaf46dwc6b249fp5=browser-new-jwt; Path=/; Domain=.chinatax.gov.cn; HttpOnly; Secure',
      ],
    }))
    const res = await recoverEtaxSessionViaSso(makeCreds(), {
      get,
      state: 'test',
      completeViaDesktopBrowser,
    })
    expect(res.recovered).toBe(true)
    expect(res.updatedCreds?.cookies?.find((c) => c.name.startsWith('tpass_'))?.value).toBe(
      'browser-new-jwt',
    )
    expect(res.reason).toContain('桌面端内置浏览器')
    expect(res.reason).toContain('mhzx')
    expect(completeViaDesktopBrowser).toHaveBeenCalledWith(
      'https://etax.jilin.chinatax.gov.cn:8443/mhzx/api/mh/tpass/code?code=c2&state=test',
      expect.any(Object),
    )
  })

  it('桌面端内置浏览器回调必须校验税局登录令牌并排除 SSO 主票', async () => {
    let localStorageToken = 'tpass_weadc9f99bf545dabaf46dwc6b249fp5'
    let fetchCount = 0
    const httpServer = createServer((req, res) => {
      if (req.url === '/json' || req.url === '/json/list') {
        const currentPort = (httpServer.address() as { port: number }).port
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(
          JSON.stringify([
            {
              id: 'etax-1',
              type: 'page',
              url: 'https://etax.jilin.chinatax.gov.cn:8443/mhzx/index',
              title: '电子税务局',
              webSocketDebuggerUrl: `ws://127.0.0.1:${currentPort}/devtools/page/etax-1`,
            },
          ]),
        )
        return
      }
      res.writeHead(404)
      res.end()
    })
    const wss = new WebSocketServer({ server: httpServer })
    wss.on('connection', (client) => {
      let getAllCount = 0
      client.on('message', (raw) => {
        const msg = JSON.parse(raw.toString()) as {
          id: number
          method: string
          params?: { expression?: string }
        }
        if (msg.method === 'Runtime.evaluate') {
          const expression = String(msg.params?.expression ?? '')
          let value: string
          if (expression.includes('xwcj_tpass_token')) {
            value = localStorageToken
          } else {
            fetchCount += 1
            value = JSON.stringify({
              status: 200,
              url: 'https://etax.jilin.chinatax.gov.cn:8443/mhzx/index',
            })
          }
          client.send(
            JSON.stringify({ id: msg.id, result: { result: { type: 'string', value } } }),
          )
          return
        }
        if (msg.method === 'Network.getAllCookies') {
          getAllCount += 1
          const cookies =
            getAllCount === 1
              ? [
                  {
                    name: 'tpass_weadc9f99bf545dabaf46dwc6b249fp5',
                    value: 'old-jwt',
                    domain: '.chinatax.gov.cn',
                    path: '/',
                    secure: true,
                    httpOnly: true,
                  },
                  {
                    name: 'token',
                    value: 'sso-old',
                    domain: '.chinatax.gov.cn',
                    path: '/',
                  },
                ]
              : [
                  {
                    name: 'tpass_weadc9f99bf545dabaf46dwc6b249fp5',
                    value: 'browser-new-jwt',
                    domain: '.chinatax.gov.cn',
                    path: '/',
                    secure: true,
                    httpOnly: true,
                  },
                  {
                    name: 'token',
                    value: 'sso-new-should-not-leak',
                    domain: '.chinatax.gov.cn',
                    path: '/',
                  },
                ]
          client.send(JSON.stringify({ id: msg.id, result: { cookies } }))
          return
        }
        client.send(JSON.stringify({ id: msg.id, result: {} }))
      })
    })
    await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve))
    const port = (httpServer.address() as { port: number }).port
    const previousPort = process.env.TAX_DESKTOP_CDP_PORT
    process.env.TAX_DESKTOP_CDP_PORT = String(port)
    try {
      const callbackUrl =
        'https://etax.jilin.chinatax.gov.cn:8443/mhzx/api/mh/tpass/code?code=fresh&state=t'
      const first = await completeCallbackViaDesktopWebView(callbackUrl, makeCreds())
      expect(first?.setCookies.join('\n')).toContain(
        'tpass_weadc9f99bf545dabaf46dwc6b249fp5=browser-new-jwt',
      )
      expect(first?.setCookies.join('\n')).not.toContain('sso-new-should-not-leak')
      expect(fetchCount).toBe(1)

      localStorageToken = ''
      const denied = await completeCallbackViaDesktopWebView(callbackUrl, makeCreds())
      expect(denied).toBeNull()
      expect(fetchCount).toBe(1)

      const foreign = await completeCallbackViaDesktopWebView(
        'https://evil.example/code?code=x',
        makeCreds(),
      )
      expect(foreign).toBeNull()
      expect(fetchCount).toBe(1)
    } finally {
      if (previousPort === undefined) delete process.env.TAX_DESKTOP_CDP_PORT
      else process.env.TAX_DESKTOP_CDP_PORT = previousPort
      for (const client of wss.clients) client.terminate()
      await new Promise<void>((resolve) => wss.close(() => resolve()))
      await new Promise<void>((resolve) => httpServer.close(() => resolve()))
    }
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

  it('授权响应轮换统一认证 SSO 主票时，换发业务会话一并收回新主票', async () => {
    let calls = 0
    const get: RecoveryHttpGet = vi.fn(async () => {
      calls += 1
      if (calls === 1) {
        return ok({
          status: 302,
          location:
            'https://etax.jilin.chinatax.gov.cn:8443/mhzx/api/mh/tpass/code?code=fresh-code&state=test',
          setCookies: [
            'token=rotated-sso-token; Path=/; Domain=tpass.jilin.chinatax.gov.cn; HttpOnly; Secure',
          ],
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
    const tpassToken = res.updatedCreds?.cookies?.find(
      (c) => c.name === 'token' && c.domain === 'tpass.jilin.chinatax.gov.cn',
    )
    expect(tpassToken?.value).toBe('rotated-sso-token')
  })

  it('SSO 探针：带 code 的电子税务局回调判为存活，登录页跳转判为已失效', async () => {
    const aliveGet: RecoveryHttpGet = vi.fn(async () =>
      ok({
        status: 302,
        location:
          'https://etax.jilin.chinatax.gov.cn:8443/mhzx/api/mh/tpass/code?code=ok&state=s',
        setCookies: [
          'token=probe-rotated-token; Path=/; Domain=tpass.jilin.chinatax.gov.cn; HttpOnly; Secure',
        ],
      }),
    )
    const alive = await probeTpassSso(makeCreds(), { get: aliveGet, state: 's' })
    expect(alive.alive).toBe(true)
    expect(alive.setCookies).toHaveLength(1)
    expect(alive.setCookies[0]).toContain('token=probe-rotated-token')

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
