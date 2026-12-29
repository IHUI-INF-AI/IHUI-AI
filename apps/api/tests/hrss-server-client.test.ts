// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import crypto from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'

import {
  HRSS_FALLBACK_PUBLIC_KEY,
  applyHrssSetCookies,
  buildHrssEncryptedBody,
  decryptHrssResponse,
  encryptHrssSm2,
  extractHrssCryptoConfig,
  hasHrssSessionCookie,
  isHrssProbeSuccess,
  isHrssUserInfoSuccess,
  renewHrssSessionViaSso,
} from '../src/services/official-channel/hrss-server-client.js'
import type { OfficialSessionPayload } from '../src/services/official-channel/official-session-vault.js'

describe('人社会话服务端直连保活', () => {
  it('只把带人社业务域或统一认证域票据的号池快照认作可接管会话', () => {
    const base: OfficialSessionPayload = {
      version: 1,
      channel: 'hrss',
      accountLabel: '测试账号',
      accountKey: 'test-key',
      capturedAt: '2026-12-24T00:30:00.000Z',
      expiresAt: null,
      cookies: [
        {
          name: 'TERMINAL-JTOKEN-JLRSWT',
          value: 'token',
          domain: 'ggfw.jlsi.jl.gov.cn',
          path: '/',
          secure: true,
          httpOnly: true,
          session: true,
        },
      ],
      storages: [],
    }
    expect(hasHrssSessionCookie(base)).toBe(true)
    expect(hasHrssSessionCookie({ ...base, channel: 'medical' })).toBe(false)
    expect(
      hasHrssSessionCookie({
        ...base,
        cookies: [{ ...base.cookies[0]!, domain: 'example.com' }],
      }),
    ).toBe(false)
    expect(hasHrssSessionCookie({ ...base, cookies: [] })).toBe(false)
  })

  it('识别官方 getH5Url.do 认证通过响应，不把 0 当成功', () => {
    expect(isHrssProbeSuccess({ code: '1', resultData: { code: '1', resultMsg: '认证通过' } })).toBe(true)
    expect(isHrssProbeSuccess({ code: '0', resultData: { code: '0' } })).toBe(false)
    expect(isHrssProbeSuccess({ serviceSuccess: 'false', resultData: { code: '1' } })).toBe(false)
    expect(isHrssProbeSuccess({ code: '-1', msg: '数据解密失败' })).toBe(false)
  })

  it('用户信息接口没有返回数据时判定为登录态失效，不把通道认证通过当已登录', () => {
    expect(isHrssUserInfoSuccess({ code: '1', resultData: { data: { currentUser: { name: '测试' } } } })).toBe(true)
    expect(isHrssUserInfoSuccess({ code: '1', resultData: { data: 'encrypted' } })).toBe(true)
    expect(isHrssUserInfoSuccess({ code: '1', resultData: { data: null } })).toBe(false)
    expect(isHrssUserInfoSuccess({ code: '-1', message: '数据解密失败' })).toBe(false)
    expect(isHrssUserInfoSuccess({ serviceSuccess: 'false', code: '1', resultData: { data: {} } })).toBe(false)
  })

  it('解析官网当前加密配置，保留公钥和渠道号', () => {
    const parsed = extractHrssCryptoConfig(
      'terminalConfig:{channelCode:"jlrswt",channelType:"1"},cryptedConfig:{reqDataLevel:"3",publicKey:"ABC\\nDEF"}',
    )
    expect(parsed).toEqual({ publicKey: 'ABCDEF', channelCode: 'jlrswt', channelType: '1' })
    expect(extractHrssCryptoConfig('cryptedConfig:{}')).toBeNull()
  })

  it('解密官方返回的 SM4 加密业务数据，未加密响应保持原样', () => {
    const key = Buffer.from('abcdefghijklmnop', 'utf8')
    const cipher = crypto.createCipheriv('sm4-cbc', key, key)
    const data = Buffer.concat([cipher.update(JSON.stringify({ name: '测试' }), 'utf8'), cipher.final()]).toString('base64')
    const decrypted = decryptHrssResponse({
      code: '1',
      resultData: { isEncrypt: '1', rvKey: 'abcdefghijklmnop-tail', data },
    })
    expect((decrypted.resultData as { data: unknown }).data).toEqual({ name: '测试' })
    const plain = { code: '1', resultData: { data: { name: '已明文' } } }
    expect(decryptHrssResponse(plain)).toBe(plain)
  })

  it('按官方前端协议生成签名、SM4 字段密文和 C1C2C3 的 SM2 随机密钥密文', () => {
    const body = buildHrssEncryptedBody(
      {
        handleItemCode: '',
        handleItemName: '',
        channelId: '',
        contentId: '',
        path: 'personalServices',
        modelid: '',
        preAaz002: '',
      },
      { publicKey: HRSS_FALLBACK_PUBLIC_KEY, channelCode: 'jlrswt' },
    )
    expect(Object.keys(body)).toEqual(
      expect.arrayContaining(['path', 'signText', 'sign', 'signTime', 'ivKey']),
    )
    expect(body.path).not.toBe('personalServices')
    expect(body.sign).not.toContain('personalServices')
    expect(Buffer.from(String(body.ivKey), 'base64')[0]).toBe(4)
    expect(Buffer.from(String(body.ivKey), 'base64').length).toBe(113)
  })

  it('SM2 密文使用官方要求的未压缩点前缀和固定长度', () => {
    const cipher = encryptHrssSm2('abcdefghijklmnop', HRSS_FALLBACK_PUBLIC_KEY)
    expect(cipher.length).toBe(113)
    expect(cipher[0]).toBe(4)
  })

  it('把官方 Set-Cookie 写回号池快照并保留其它票据', () => {
    const payload: OfficialSessionPayload = {
      version: 1,
      channel: 'hrss',
      accountLabel: '测试账号',
      accountKey: 'test-key',
      capturedAt: '2026-12-22T02:43:30.409Z',
      expiresAt: null,
      cookies: [
        {
          name: 'JSESSIONID',
          value: 'old',
          domain: 'ggfw.jlsi.jl.gov.cn',
          path: '/',
          secure: true,
          httpOnly: true,
          session: true,
        },
        {
          name: 'TERMINAL-JTOKEN-JLRSWT',
          value: 'token',
          domain: 'ggfw.jlsi.jl.gov.cn',
          path: '/',
          secure: true,
          httpOnly: true,
          session: true,
        },
      ],
      storages: [],
    }
    const updated = applyHrssSetCookies(payload, [
      'JSESSIONID=new-value; Path=/; HttpOnly; Secure; SameSite=Lax',
      'ROTATED=rotated-value; Path=/; Max-Age=3600; HttpOnly',
    ])
    expect(updated.cookies.find((cookie) => cookie.name === 'JSESSIONID')?.value).toBe('new-value')
    expect(updated.cookies.find((cookie) => cookie.name === 'TERMINAL-JTOKEN-JLRSWT')?.value).toBe('token')
    expect(updated.cookies.find((cookie) => cookie.name === 'ROTATED')?.value).toBe('rotated-value')
    expect(updated.lastRefreshedAt).toBeTruthy()
  })

  it('按 Set-Cookie 的 Domain 归属统一认证域与人社域，不把两个域的票据混写', () => {
    const payload: OfficialSessionPayload = {
      version: 1,
      channel: 'hrss',
      accountLabel: '测试账号',
      accountKey: 'test-key',
      capturedAt: '2026-12-22T02:43:30.409Z',
      expiresAt: null,
      cookies: [
        {
          name: 'JSESSIONID',
          value: 'hrss-session',
          domain: 'ggfw.jlsi.jl.gov.cn',
          path: '/',
          secure: true,
          httpOnly: true,
          session: true,
        },
      ],
      storages: [],
    }
    const updated = applyHrssSetCookies(
      payload,
      [
        'xyack=unified; Domain=.jl.gov.cn; Path=/; HttpOnly',
        'JSESSIONID=unified-session; Path=/; HttpOnly',
        'TERMINAL-JTOKEN-JLRSWT=fresh; Domain=ggfw.jlsi.jl.gov.cn; Path=/; HttpOnly',
      ],
      'user.jl.gov.cn',
    )
    expect(updated.cookies.find((cookie) => cookie.name === 'xyack')?.domain).toBe('jl.gov.cn')
    expect(updated.cookies.find((cookie) => cookie.name === 'TERMINAL-JTOKEN-JLRSWT')?.domain).toBe(
      'ggfw.jlsi.jl.gov.cn',
    )
    expect(
      updated.cookies.find((cookie) => cookie.name === 'JSESSIONID' && cookie.domain === 'ggfw.jlsi.jl.gov.cn')
        ?.value,
    ).toBe('hrss-session')
    expect(
      updated.cookies.find((cookie) => cookie.name === 'JSESSIONID' && cookie.domain === 'user.jl.gov.cn')?.value,
    ).toBe('unified-session')
  })

  it('统一认证仍有效时沿官方 loginByJsb 跳转链静默换发新业务票', async () => {
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL) => {
        const url = String(input)
        calls.push(url)
        if (calls.length === 1) {
          return new Response(null, {
            status: 302,
            headers: {
              location: 'https://user.jl.gov.cn/checklogin?appId=test',
              'set-cookie': 'xyack=alive; Domain=.jl.gov.cn; Path=/; HttpOnly',
            },
          })
        }
        if (calls.length === 2) {
          return new Response(null, {
            status: 302,
            headers: {
              location: 'https://ggfw.jlsi.jl.gov.cn/#/auth',
              'set-cookie': 'TERMINAL-JTOKEN-JLRSWT=new-token; Domain=ggfw.jlsi.jl.gov.cn; Path=/; HttpOnly',
            },
          })
        }
        return new Response('<html>ok</html>', { status: 200 })
      }),
    )
    try {
      const payload: OfficialSessionPayload = {
        version: 1,
        channel: 'hrss',
        accountLabel: '测试账号',
        accountKey: 'test-key',
        capturedAt: '2026-12-22T02:43:30.409Z',
        expiresAt: null,
        cookies: [
          {
            name: 'TERMINAL-JTOKEN-JLRSWT',
            value: '',
            domain: 'ggfw.jlsi.jl.gov.cn',
            path: '/',
            secure: true,
            httpOnly: true,
            session: true,
          },
          {
            name: 'xyack',
            value: 'old',
            domain: 'user.jl.gov.cn',
            path: '/',
            secure: true,
            httpOnly: true,
            session: true,
          },
        ],
        storages: [],
      }
      const result = await renewHrssSessionViaSso(payload)
      expect(result.renewed).toBe(true)
      expect(result.payload.cookies.find((cookie) => cookie.name === 'TERMINAL-JTOKEN-JLRSWT')?.value).toBe(
        'new-token',
      )
      expect(result.payload.lastSsoRenewAt).toBeTruthy()
      expect(calls[0]).toContain('/api/login/loginByJsb.do')
      expect(calls[1]).toContain('user.jl.gov.cn/checklogin')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('统一认证也过期时只返回未续签，不伪造已续期', async () => {
    let hop = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        hop += 1
        if (hop === 1) {
          return new Response(null, {
            status: 302,
            headers: { location: 'https://user.jl.gov.cn/v1/apigw/none/user/authentication/checklogin' },
          })
        }
        if (hop === 2) {
          return new Response(null, {
            status: 302,
            headers: { location: 'https://ggfw.jlsi.jl.gov.cn/api/login/loginByJsb.do' },
          })
        }
        if (hop === 3) {
          return new Response(null, {
            status: 302,
            headers: { location: 'https://user.jl.gov.cn/login' },
          })
        }
        return new Response('<html>请登录</html>', { status: 200 })
      }),
    )
    try {
      const payload: OfficialSessionPayload = {
        version: 1,
        channel: 'hrss',
        accountLabel: '测试账号',
        accountKey: 'test-key',
        capturedAt: '2026-12-22T02:43:30.409Z',
        expiresAt: null,
        cookies: [
          {
            name: 'TERMINAL-JTOKEN-JLRSWT',
            value: '',
            domain: 'ggfw.jlsi.jl.gov.cn',
            path: '/',
            secure: true,
            httpOnly: true,
            session: true,
          },
          {
            name: 'xyack',
            value: 'expired',
            domain: 'user.jl.gov.cn',
            path: '/',
            secure: true,
            httpOnly: true,
            session: true,
          },
        ],
        storages: [],
      }
      const result = await renewHrssSessionViaSso(payload)
      expect(result.renewed).toBe(false)
      expect(result.detail).toContain('需要重新登录')
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
