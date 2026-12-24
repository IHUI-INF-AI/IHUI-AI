// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi } from 'vitest'

import {
  describeDesktopOpenFailure,
  ensureTaxPageLoggedIn,
  isVaultReauthRequired,
  openTaxPortalTarget,
  seedVaultSessionIntoTaxPage,
  selectVaultLocalStorage,
  selectVaultTaxCookies,
  TAX_HOME_URL,
  vaultSessionAvailability,
  type TaxBootstrapCookie,
} from '../src/services/official-channel/tax-session-bootstrap.js'
import type { ProbeResult, TaxCredentials } from '../src/services/tax-session-vault.js'

function creds(overrides: Partial<TaxCredentials> = {}): TaxCredentials {
  return {
    loginName: 'test-login',
    password: 'test-password',
    nsrsbh: '91000000000000000X',
    cookies: [
      {
        name: 'xwcj_tpass_token',
        value: 'vault-token',
        domain: 'etax.jilin.chinatax.gov.cn',
        path: '/',
        httpOnly: true,
        secure: true,
      },
    ],
    localStorage: { xwcj_tpass_token: 'vault-token' },
    ...overrides,
  }
}

class FakeTaxSession {
  url = TAX_HOME_URL
  loggedIn = false
  requireCookieName = ''
  cookies = new Map<string, TaxBootstrapCookie>()
  localStorage = new Map<string, string>()
  navigations: string[] = []
  setCookieCalls: string[] = []
  evaluateCalls: string[] = []
  ready = true

  async evaluate<T = unknown>(expression: string): Promise<T> {
    this.evaluateCalls.push(expression)
    if (expression.includes('document.readyState')) {
      return { state: this.ready ? 'complete' : 'loading', url: this.url } as T
    }
    if (expression.includes('localStorage.setItem')) {
      const match = /const data=(\[.*?\]|\{.*?\}); let n=0/s.exec(expression)
      const data = match ? (JSON.parse(match[1] ?? '{}') as Record<string, string>) : {}
      for (const [key, value] of Object.entries(data)) this.localStorage.set(key, value)
      return Object.keys(data).length as T
    }
    return {
      url: this.url,
      title: this.loggedIn ? '吉林省电子税务局' : '用户登录',
      text: this.loggedIn ? '我要办税 退出登录 业务办理' : '用户登录 扫码登录 统一身份认证',
    } as T
  }

  async setCookie(cookie: TaxBootstrapCookie): Promise<boolean> {
    this.setCookieCalls.push(cookie.name)
    this.cookies.set(cookie.name, cookie)
    return true
  }

  async send<T = unknown>(method: string, params?: Record<string, unknown>): Promise<T> {
    if (method === 'Page.navigate' && typeof params?.url === 'string') {
      this.url = params.url
      this.navigations.push(params.url)
      const hasRequired = !this.requireCookieName || this.cookies.has(this.requireCookieName)
      this.loggedIn = hasRequired && this.localStorage.has('xwcj_tpass_token')
    }
    return {} as T
  }
}

describe('selectVaultTaxCookies', () => {
  it('只保留税局域 Cookie 且规范化字段', () => {
    const picked = selectVaultTaxCookies({
      cookies: [
        { name: 'a', value: '1', domain: '.chinatax.gov.cn', path: '/', secure: false },
        { name: 'b', value: '2', domain: 'etax.jilin.chinatax.gov.cn' },
        { name: 'bad', value: '3', domain: 'evil.example.com' },
        { name: 'empty-domain', value: '4' },
        { name: '', value: '5', domain: 'chinatax.gov.cn' },
        { name: 'empty-value', value: '', domain: 'chinatax.gov.cn' },
      ],
    })
    expect(picked.map((c) => c.name)).toEqual(['a', 'b'])
    expect(picked[0]).toMatchObject({
      domain: '.chinatax.gov.cn',
      path: '/',
      httpOnly: false,
      secure: false,
    })
    expect(picked[1]).toMatchObject({ domain: 'etax.jilin.chinatax.gov.cn', path: '/', secure: true })
  })
})

describe('selectVaultLocalStorage', () => {
  it('过滤空值与保活标记并截断超长值', () => {
    const picked = selectVaultLocalStorage({
      localStorage: {
        xwcj_tpass_token: 'token',
        ihui_tax_keepalive: 'ignore',
        long: 'x'.repeat(30_000),
      },
    })
    expect(picked.xwcj_tpass_token).toBe('token')
    expect(picked.ihui_tax_keepalive).toBeUndefined()
    expect(picked.long?.length).toBe(20_000)
  })
})

describe('ensureTaxPageLoggedIn', () => {
  it('已登录时直接放行，不读取号池也不导航', async () => {
    const session = new FakeTaxSession()
    session.loggedIn = true
    const readVault = vi.fn(async () => ({ row: { sessionState: 'healthy' }, creds: creds() }))
    const result = await ensureTaxPageLoggedIn(
      session,
      { url: TAX_HOME_URL, title: '吉林省电子税务局', text: '我要办税 退出登录 业务办理' },
      { readVault, sleep: async () => {} },
    )
    expect(result.loginState).toBe(true)
    expect(result.restored).toBe(false)
    expect(result.seedCount).toBe(0)
    expect(readVault).not.toHaveBeenCalled()
    expect(session.navigations).toHaveLength(0)
  })

  it('登录页时从管理员号池补种 Cookie 与 localStorage 并恢复登录', async () => {
    const session = new FakeTaxSession()
    const readVault = vi.fn(async () => ({ row: { sessionState: 'healthy' }, creds: creds() }))
    const result = await ensureTaxPageLoggedIn(
      session,
      { url: TAX_HOME_URL, title: '用户登录', text: '用户登录 扫码登录' },
      { readVault, sleep: async () => {} },
    )
    expect(result).toMatchObject({
      loginState: true,
      restored: true,
      vaultFound: true,
      vaultState: 'healthy',
      seedCount: 1,
    })
    expect(session.setCookieCalls).toContain('xwcj_tpass_token')
    expect(session.localStorage.get('xwcj_tpass_token')).toBe('vault-token')
    expect(session.navigations).toEqual([TAX_HOME_URL, TAX_HOME_URL])
    expect(readVault).toHaveBeenCalledWith('admin')
  })

  it('号池没有可用票据时返回未恢复并保留未登录态', async () => {
    const session = new FakeTaxSession()
    const readVault = vi.fn(async () => ({
      row: { sessionState: 'reauth_required' },
      creds: creds({ cookies: [{ name: 'other', value: '1', domain: 'example.com' }] }),
    }))
    const result = await ensureTaxPageLoggedIn(
      session,
      { url: TAX_HOME_URL, title: '用户登录', text: '用户登录 扫码登录' },
      { readVault, sleep: async () => {} },
    )
    expect(result).toMatchObject({
      loginState: false,
      restored: false,
      vaultFound: false,
      vaultState: 'reauth_required',
    })
    expect(session.navigations).toHaveLength(0)
    expect(session.setCookieCalls).toHaveLength(0)
  })

  it('首次补种仍停登录页时探活刷新号池后再补种一次', async () => {
    const session = new FakeTaxSession()
    session.requireCookieName = 'fresh_ticket'
    const stale = creds()
    const fresh = creds({
      cookies: [
        { name: 'xwcj_tpass_token', value: 'vault-token', domain: 'etax.jilin.chinatax.gov.cn' },
        { name: 'fresh_ticket', value: 'fresh', domain: 'etax.jilin.chinatax.gov.cn' },
      ],
    })
    const readVault = vi
      .fn()
      .mockResolvedValueOnce({ row: { sessionState: 'healthy' }, creds: stale })
      .mockResolvedValueOnce({ row: { sessionState: 'healthy' }, creds: fresh })
    const probeVault = vi.fn(
      async (): Promise<ProbeResult> => ({ ok: true, state: 'healthy', reason: 'ok' }),
    )
    const result = await ensureTaxPageLoggedIn(
      session,
      { url: TAX_HOME_URL, title: '用户登录', text: '用户登录 扫码登录' },
      { readVault, probeVault, sleep: async () => {} },
    )
    expect(result.loginState).toBe(true)
    expect(result.seedCount).toBe(2)
    expect(probeVault).toHaveBeenCalledTimes(1)
    expect(readVault).toHaveBeenCalledTimes(2)
    expect(session.navigations.length).toBeGreaterThanOrEqual(3)
  })

  it('探活失败时返回号池失效状态与原因', async () => {
    const session = new FakeTaxSession()
    session.requireCookieName = 'never_present'
    const readVault = vi.fn(async () => ({ row: { sessionState: 'healthy' }, creds: creds() }))
    const probeVault = vi.fn(
      async (): Promise<ProbeResult> => ({
        ok: false,
        state: 'reauth_required',
        reason: '税局返回登录页',
      }),
    )
    const result = await ensureTaxPageLoggedIn(
      session,
      { url: TAX_HOME_URL, title: '用户登录', text: '用户登录 扫码登录' },
      { readVault, probeVault, sleep: async () => {} },
    )
    expect(result.loginState).toBe(false)
    expect(result.vaultFound).toBe(true)
    expect(result.vaultState).toBe('reauth_required')
    expect(result.vaultReason).toBe('税局返回登录页')
    expect(result.seedCount).toBe(1)
  })
})

describe('seedVaultSessionIntoTaxPage', () => {
  it('依次写 Cookie、打开税局首页、写 localStorage 并再次打开', async () => {
    const session = new FakeTaxSession()
    const result = await seedVaultSessionIntoTaxPage(session, creds(), { sleep: async () => {} })
    expect(result.cookiesAttempted).toBe(1)
    expect(result.cookiesSet).toBe(1)
    expect(result.localStorageSet).toBe(1)
    expect(result.navigations).toBe(2)
    expect(result.finalInfo.url).toBe(TAX_HOME_URL)
  })
})

describe('vaultSessionAvailability', () => {
  it('区分号池有票据与读取异常', async () => {
    await expect(
      vaultSessionAvailability({
        readVault: async () => ({ row: { sessionState: 'healthy' }, creds: creds() }),
      }),
    ).resolves.toEqual({ hasSession: true, state: 'healthy' })
    await expect(
      vaultSessionAvailability({
        readVault: async () => {
          throw new Error('db down')
        },
      }),
    ).resolves.toEqual({ hasSession: false, state: null })
  })

  it('只有号池有票据且状态为必须重新登录时才快速判定失效', () => {
    expect(isVaultReauthRequired({ hasSession: true, state: 'reauth_required' })).toBe(true)
    expect(isVaultReauthRequired({ hasSession: true, state: 'healthy' })).toBe(false)
    expect(isVaultReauthRequired({ hasSession: false, state: 'reauth_required' })).toBe(false)
  })
})

describe('桌面端自动打开税局页面', () => {
  it('已有税局页面时不派发导航', async () => {
    const openPage = vi.fn(async () => ({ success: true }))
    const findTarget = vi.fn(async () => ({ url: TAX_HOME_URL }))
    const result = await openTaxPortalTarget({
      userId: 'user-1',
      initialTarget: { url: TAX_HOME_URL },
      findTarget,
      openPage,
    })
    expect(result).toEqual({
      target: { url: TAX_HOME_URL },
      opened: false,
      attempted: false,
      failureReason: null,
    })
    expect(openPage).not.toHaveBeenCalled()
    expect(findTarget).not.toHaveBeenCalled()
  })

  it('缺少用户身份时不派发导航', async () => {
    const openPage = vi.fn(async () => ({ success: true }))
    const result = await openTaxPortalTarget({
      initialTarget: null,
      findTarget: async () => null,
      openPage,
    })
    expect(result).toEqual({
      target: null,
      opened: false,
      attempted: false,
      failureReason: null,
    })
    expect(openPage).not.toHaveBeenCalled()
  })

  it('无页面时派发 navigate 并轮询等待税局目标出现', async () => {
    const openPage = vi.fn(async (uid: string) => {
      expect(uid).toBe('user-1')
      return { success: true }
    })
    const findTarget = vi
      .fn<() => Promise<{ url: string } | null>>()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ url: TAX_HOME_URL })
    const sleep = vi.fn(async () => {})
    const result = await openTaxPortalTarget({
      userId: 'user-1',
      initialTarget: null,
      findTarget,
      openPage,
      sleep,
      pollAttempts: 4,
      pollIntervalMs: 50,
    })
    expect(result).toEqual({
      target: { url: TAX_HOME_URL },
      opened: true,
      attempted: true,
      failureReason: null,
    })
    expect(openPage).toHaveBeenCalledTimes(1)
    expect(findTarget).toHaveBeenCalledTimes(2)
    expect(sleep).toHaveBeenCalledTimes(1)
  })

  it('桌面端未连接时返回业务中文原因且不再轮询', async () => {
    const openPage = vi.fn(async () => ({
      success: false,
      errorCode: 'TARGET_NOT_CONNECTED',
      error: '桌面端内置浏览器未连接',
    }))
    const findTarget = vi.fn(async () => null)
    const result = await openTaxPortalTarget({
      userId: 'user-1',
      initialTarget: null,
      findTarget,
      openPage,
      sleep: async () => {},
    })
    expect(result).toMatchObject({
      target: null,
      opened: false,
      attempted: true,
      failureReason: '桌面端内置浏览器未连接',
    })
    expect(findTarget).not.toHaveBeenCalled()
    expect(describeDesktopOpenFailure('UNSUPPORTED_ACTION')).toBe('桌面端版本过旧，不支持自动导航')
    expect(describeDesktopOpenFailure('SOMETHING_ELSE')).toBe('自动打开税局页面失败')
  })

  it('派发成功但始终未出现税局页面时返回明确原因', async () => {
    const findTarget = vi.fn(async () => null)
    const sleep = vi.fn(async () => {})
    const result = await openTaxPortalTarget({
      userId: 'user-1',
      initialTarget: null,
      findTarget,
      openPage: async () => ({ success: true }),
      sleep,
      pollAttempts: 3,
      pollIntervalMs: 50,
    })
    expect(result).toMatchObject({
      target: null,
      opened: true,
      attempted: true,
      failureReason: '已发送打开指令但未发现电子税务局页面',
    })
    expect(findTarget).toHaveBeenCalledTimes(3)
    expect(sleep).toHaveBeenCalledTimes(2)
  })

  it('派发抛错时返回失败原因而不向上抛出', async () => {
    const result = await openTaxPortalTarget({
      userId: 'user-1',
      initialTarget: null,
      findTarget: async () => null,
      openPage: async () => {
        throw new Error('wsclosed')
      },
    })
    expect(result).toMatchObject({
      target: null,
      opened: false,
      attempted: true,
      failureReason: '自动打开税局页面失败',
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
