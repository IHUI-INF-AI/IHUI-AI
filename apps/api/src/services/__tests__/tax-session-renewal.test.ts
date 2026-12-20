// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 税局会话服务端续期契约（2026-12-18 立）。
 *
 * 钉死三件事：
 *   1. 税局 Set-Cookie 轮换/延长的新票必须合并回号池（含父域同名票去重、删除票、过期时间）；
 *   2. 每轮保活必须先调已登录业务接口（initView），再谈 HTML 兜底，否则网关状态变化时
 *      可能整轮都不触发税局侧滑动续期；
 *   3. 业务接口拿到 Set-Cookie 后要写回加密凭据，不能只在内存里用一次。
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  extendTaxCookieExpiry,
  mergeSetCookieHeaders,
  mergeSnapshotCookies,
  reconcileSnapshotCookies,
  type TaxCookie,
} from '../tax-session-renewal.js'

const ROOT = resolve(__dirname, '../../../../..')

describe('税局会话续期 Set-Cookie 合并', () => {
  const base: TaxCookie[] = [
    {
      name: 'tpass_abc',
      value: 'old-token',
      domain: 'chinatax.gov.cn',
      path: '/',
      httpOnly: true,
      secure: true,
      expires: 1800156533,
    },
    {
      name: 'JSESSIONID',
      value: 'etax-session',
      domain: 'etax.jilin.chinatax.gov.cn',
      path: '/',
      httpOnly: true,
      secure: true,
    },
    {
      name: 'token',
      value: 'tpass-sso-token',
      domain: 'tpass.jilin.chinatax.gov.cn',
      path: '/',
      httpOnly: true,
      secure: true,
    },
  ]

  it('父域登录票被 host-only Set-Cookie 重发时原地换值，不叠加第二枚同名 Cookie', () => {
    const res = mergeSetCookieHeaders(
      base,
      ['tpass_abc=new-token; Path=/; Max-Age=2592000; HttpOnly; Secure'],
      {
        host: 'etax.jilin.chinatax.gov.cn',
        nowSec: 1_800_000_000,
      },
    )
    expect(res.changed).toBe(true)
    const tokens = res.cookies.filter((c) => c.name === 'tpass_abc')
    expect(tokens).toHaveLength(1)
    expect(tokens[0]).toMatchObject({
      name: 'tpass_abc',
      value: 'new-token',
      domain: 'chinatax.gov.cn',
      path: '/',
      httpOnly: true,
      secure: true,
      expires: 1_802_592_000,
    })
    // 其它票原样保留
    expect(res.cookies.find((c) => c.name === 'JSESSIONID')?.value).toBe('etax-session')
    expect(res.cookies.find((c) => c.name === 'token')?.value).toBe('tpass-sso-token')
  })

  it('同值同属性视为未变化，避免每轮探活无意义重写加密快照', () => {
    const res = mergeSetCookieHeaders(
      base,
      ['JSESSIONID=etax-session; Path=/; HttpOnly; Secure'],
      {
        host: 'etax.jilin.chinatax.gov.cn',
        nowSec: 1_800_000_000,
      },
    )
    expect(res.changed).toBe(false)
    expect(res.cookies).toEqual(base)
  })

  it('父域 Domain 新票覆盖原 host-only 同名票，保留单一新值', () => {
    const res = mergeSetCookieHeaders(
      base,
      ['JSESSIONID=rotated-domain-session; Domain=.chinatax.gov.cn; Path=/; Max-Age=3600; HttpOnly; Secure'],
      { host: 'etax.jilin.chinatax.gov.cn', nowSec: 1_800_000_000 },
    )
    expect(res.changed).toBe(true)
    const sessions = res.cookies.filter((c) => c.name === 'JSESSIONID')
    expect(sessions).toHaveLength(1)
    expect(sessions[0]).toMatchObject({
      value: 'rotated-domain-session',
      domain: 'chinatax.gov.cn',
      expires: 1_800_003_600,
    })
  })

  it('Max-Age 优先于 Expires，并支持带引号的值与显式 Domain', () => {
    const res = mergeSetCookieHeaders(
      base,
      [
        'new_ticket="quoted-value"; Domain=.chinatax.gov.cn; Path=/; Expires=Mon, 15 Dec 2036 04:45:56 GMT; Max-Age=600; Secure; HttpOnly',
      ],
      { host: 'etax.jilin.chinatax.gov.cn', nowSec: 1_800_000_000 },
    )
    expect(res.changed).toBe(true)
    const added = res.cookies.find((c) => c.name === 'new_ticket')
    expect(added).toMatchObject({
      name: 'new_ticket',
      value: 'quoted-value',
      domain: 'chinatax.gov.cn',
      path: '/',
      secure: true,
      httpOnly: true,
      expires: 1_800_000_600,
    })
  })

  it('Max-Age<=0 删除当次响应域下同名旧票，不误删其它域 SSO 票', () => {
    const res = mergeSetCookieHeaders(
      base,
      ['tpass_abc=; Path=/; Max-Age=0'],
      { host: 'etax.jilin.chinatax.gov.cn', nowSec: 1_800_000_000 },
    )
    expect(res.changed).toBe(true)
    expect(res.cookies.some((c) => c.name === 'tpass_abc')).toBe(false)
    // tpass 域的 token 与 etax 的 JSESSIONID 不受影响
    expect(res.cookies.find((c) => c.name === 'token')?.value).toBe('tpass-sso-token')
    expect(res.cookies.find((c) => c.name === 'JSESSIONID')?.value).toBe('etax-session')
  })

  it('桌面端旧快照业务票未变时不覆盖服务端轮换后的统一认证主票', () => {
    const existing = mergeSetCookieHeaders(base, ['token=server-rotated-sso; Path=/; Domain=tpass.jilin.chinatax.gov.cn; Secure; HttpOnly'], {
      host: 'tpass.jilin.chinatax.gov.cn',
    }).cookies
    const incoming = base.map((c) => ({ ...c, value: c.name === 'token' ? 'browser-old-sso' : c.value }))
    const reconciled = reconcileSnapshotCookies(existing, 'tpass_abc', incoming)
    expect(reconciled.preservedExistingSso).toBe(true)
    expect(
      reconciled.cookies.find(
        (c) => c.name === 'token' && c.domain === 'tpass.jilin.chinatax.gov.cn',
      )?.value,
    ).toBe('server-rotated-sso')
    expect(reconciled.cookies.find((c) => c.name === 'tpass_abc')?.value).toBe('old-token')
  })

  it('真正重新登录换发新业务票时接受桌面端新的统一认证主票', () => {
    const incoming = base.map((c) => {
      if (c.name === 'tpass_abc') return { ...c, value: 'fresh-login-business-token' }
      if (c.name === 'token') return { ...c, value: 'fresh-login-sso-token' }
      return c
    })
    const reconciled = reconcileSnapshotCookies(base, 'tpass_abc', incoming)
    expect(reconciled.preservedExistingSso).toBe(false)
    expect(reconciled.cookies.find((c) => c.name === 'tpass_abc')?.value).toBe(
      'fresh-login-business-token',
    )
    expect(reconciled.cookies.find((c) => c.name === 'token')?.value).toBe('fresh-login-sso-token')
  })

  it('桌面端快照漏带统一认证主票时保留号池现有主票', () => {
    const incoming = base.filter((c) => c.name !== 'token')
    const reconciled = reconcileSnapshotCookies(base, 'tpass_abc', incoming)
    expect(reconciled.preservedExistingSso).toBe(true)
    expect(reconciled.cookies.some((c) => c.name === 'token' && c.value === 'tpass-sso-token')).toBe(
      true,
    )
  })
})

describe('号池快照并集合并（薄快照不得丢票）', () => {
  const poolCookies: TaxCookie[] = [
    { name: 'token', value: 'sso-master', domain: 'tpass.jilin.chinatax.gov.cn', path: '/', expires: 1900000000 },
    { name: 'tpass_abc', value: 'business-ticket', domain: 'chinatax.gov.cn', path: '/', expires: 1900000000 },
    { name: 'JSESSIONID', value: 'etax-session', domain: 'etax.jilin.chinatax.gov.cn', path: '/', expires: 1900000000 },
    { name: 'uePThbGlcxt8O', value: 'waf-once', domain: 'etax.jilin.chinatax.gov.cn', path: '/', expires: 1900000000 },
  ]

  it('薄快照只带一枚票时，号池其余未过期票全部保留', () => {
    const merged = mergeSnapshotCookies(poolCookies, [
      { name: 'token', value: 'sso-master', domain: 'tpass.jilin.chinatax.gov.cn', path: '/' },
    ])
    expect(merged.map((c) => c.name).sort()).toEqual(
      ['JSESSIONID', 'token', 'tpass_abc', 'uePThbGlcxt8O'].sort(),
    )
    expect(merged.find((c) => c.name === 'tpass_abc')?.value).toBe('business-ticket')
  })

  it('同名同域同路径以本次上报值为准，不出现重复票', () => {
    const merged = mergeSnapshotCookies(poolCookies, [
      { name: 'tpass_abc', value: 'rotated-ticket', domain: 'chinatax.gov.cn', path: '/' },
      { name: 'JSESSIONID', value: 'new-etax-session', domain: 'etax.jilin.chinatax.gov.cn', path: '/' },
    ])
    expect(merged.filter((c) => c.name === 'tpass_abc')).toHaveLength(1)
    expect(merged.find((c) => c.name === 'tpass_abc')?.value).toBe('rotated-ticket')
    expect(merged.find((c) => c.name === 'JSESSIONID')?.value).toBe('new-etax-session')
  })

  it('号池里已过期的旧票不再补回浏览器', () => {
    const merged = mergeSnapshotCookies(poolCookies, [
      { name: 'token', value: 'sso-master', domain: 'tpass.jilin.chinatax.gov.cn', path: '/' },
    ], 1900000001)
    expect(merged.map((c) => c.name)).toEqual(['token'])
  })

  it('号池为空时原样接收本次快照（首次建档）', () => {
    const incoming = [{ name: 'token', value: 'x', domain: 'tpass.jilin.chinatax.gov.cn', path: '/' }]
    expect(mergeSnapshotCookies([], incoming)).toHaveLength(1)
  })
})

describe('探活成功即顺延号池票有效期（杜绝 30 天悬崖）', () => {
  const now = 1_800_000_000

  it('会话票（expires<=0）顺延到 now+30 天', () => {
    const { cookies, changed } = extendTaxCookieExpiry(
      [{ name: 'JSESSIONID', value: 'x', domain: 'etax.jilin.chinatax.gov.cn', path: '/' }],
      now,
    )
    expect(changed).toBe(1)
    expect(cookies[0]?.expires).toBe(now + 30 * 86400)
  })

  it('7 天内到期的票顺延，剩余更久的票不动', () => {
    const near = now + 3 * 86400
    const far = now + 20 * 86400
    const { cookies, changed } = extendTaxCookieExpiry(
      [
        { name: 'tpass_abc', value: 'biz', domain: 'chinatax.gov.cn', path: '/', expires: near },
        { name: 'sensorsdata', value: 's', domain: 'chinatax.gov.cn', path: '/', expires: far },
      ],
      now,
    )
    expect(changed).toBe(1)
    expect(cookies.find((c) => c.name === 'tpass_abc')?.expires).toBe(now + 30 * 86400)
    expect(cookies.find((c) => c.name === 'sensorsdata')?.expires).toBe(far)
  })

  it('服务端刚续到 30 天的票再次探活不产生写入（幂等）', () => {
    const { cookies } = extendTaxCookieExpiry(
      [{ name: 'tpass_abc', value: 'biz', domain: 'chinatax.gov.cn', path: '/' }],
      now,
    )
    const second = extendTaxCookieExpiry(cookies, now + 60)
    expect(second.changed).toBe(0)
    expect(second.cookies[0]?.expires).toBe(cookies[0]?.expires)
  })
})

describe('税局会话服务端续期源码契约', () => {
  it('保活探针每轮先调已登录业务接口，并合并 Set-Cookie 回加密号池', () => {
    const vault = readFileSync(resolve(ROOT, 'apps/api/src/services/tax-session-vault.ts'), 'utf8')
    const bizIdx = vault.indexOf('let biz = await fetchEtaxTaxProfilesRaw(cookies)')
    const htmlIdx = vault.indexOf("const res = await httpsGet(TAX_HOME_URL")
    expect(bizIdx).toBeGreaterThan(-1)
    expect(htmlIdx).toBeGreaterThan(bizIdx)
    expect(vault).toContain('mergeSetCookieHeaders(cookies, biz.setCookies')
    expect(vault).toContain('credentialsEnc: mergedCredsEnc')
    expect(vault).toContain('服务端保活续期')
    // 桌面端推送的 expires 字段不能被路由 schema 或号池映射剥掉
    const routes = readFileSync(resolve(ROOT, 'apps/api/src/routes/tax-session.ts'), 'utf8')
    expect(routes).toContain('expires: z.number().positive().optional()')
    expect(vault).toContain('c.expires > 0')
  })

  it('税局 HTTP 层必须把 Set-Cookie 原样上报给续期合并逻辑', () => {
    const pull = readFileSync(
      resolve(ROOT, 'apps/api/src/services/fin-accounting/etax-pull.ts'),
      'utf8',
    )
    expect(pull).toContain('setCookies: string[]')
    expect(pull).toContain("res.headers['set-cookie']")
    expect(pull).toContain('setCookies: res.setCookies')
  })
})