// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 号池「网页一键重登」注册表契约测试(2026-10-27 立;2026-10-29 O69 扩 workbuddy;
 * 2026-11-12 F-060 拆 workbuddy 链;2026-12-22 第 241 批 F-060 收口恢复 workbuddy)。
 *
 * 钉五件事:
 * - 四平台登记齐全:有链的(trae/workbuddy)带真实登录页/桥接与非空 providerCode;
 *   没链的(qoder/codearts)必须带「断链缘由 + 当下真出路」话术且 kind=none。
 * - probe 归一(trae/workbuddy):no_window/no_cookie/not_logged_in 都是「还没登完」;
 *   ok 才出货,且只带账号身份字段 —— **凭据留在 Rust**(F-060),JS 侧拿不到 token/cookie。
 * - 导入改由 Rust `magpieBrowserLoginImport` / `checkinWorkbuddyWebImport` 直读
 *   cookie jar 直投,前端不再拼导入载荷。
 * - 豆包网页加号 payload(2026-11-17):name/phone=用户页内填的全号(上游只回掩码,
 *   一致性由 Rust probe 校验),token 按 sessionid 族回落,uid 绝不在前端造
 *   (服务端 mapDoubaoImport 单源派生),keepAliveForever 显式置真。
 */
import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/tauri-bridge', () => ({
  TRAE_WEB_LOGIN_URL: 'https://www.trae.cn/login',
  WB_WEB_LOGIN_URL: 'https://www.workbuddy.cn/login/',
  DOUBAO_WEB_LOGIN_URL: 'https://www.doubao.com/login',
  checkinTraeWebLoginProbe: vi.fn(async () => ({ status: 'no_cookie' })),
  checkinWorkbuddyWebLoginProbe: vi.fn(async () => ({ status: 'no_cookie' })),
  magpieBrowserLoginImport: vi.fn(async () => ({ status: 'no_window' })),
  doubaoWebLoginAutofill: vi.fn(async () => true),
  doubaoWebLoginProbe: vi.fn(async () => ({ status: 'no_cookie' })),
}))

import {
  RELAY_WEB_LOGIN,
  RELAY_WEB_LOGIN_PROVIDERS,
  doubaoProbeToImportAccount,
  normalizeTraeProbe,
  normalizeWorkbuddyProbe,
} from '@/lib/relay-web-login'
import { signInBrowserCapabilityOf } from '../app/(main)/admin/relay/insights/components/relay-signin-types'

describe('Magpie 登录面板内置浏览器能力(第 240 批;第 241 批 F-060 收口)', () => {
  it('trae/workbuddy 复用注册表探针(桌面 Rust 命令已实装),其余无能力', async () => {
    const trae = signInBrowserCapabilityOf('trae')
    expect(trae?.loginUrl).toBe('https://www.trae.cn/login')
    expect(typeof trae?.probe).toBe('function')
    expect(trae?.tabTitle.length).toBeGreaterThan(0)

    const wb = signInBrowserCapabilityOf('workbuddy')
    expect(wb?.loginUrl).toBe('https://www.workbuddy.cn/login/')
    expect(typeof wb?.probe).toBe('function')
    // mock 的探针当前返回 no_cookie ⇒ 归一为等待态,不冒认已登录
    expect(await wb?.probe()).toEqual({ status: 'waiting' })

    expect(signInBrowserCapabilityOf('qoder')).toBeNull()
    expect(signInBrowserCapabilityOf('codearts')).toBeNull()
  })

  it('trae 探针 ok 只回账号身份(无 token/cookie),凭据不出 Rust', async () => {
    const cap = signInBrowserCapabilityOf('trae')
    if (!cap) throw new Error('trae 应有内置浏览器能力')
    expect(await cap.probe()).toEqual({ status: 'waiting' })
    const ok = normalizeTraeProbe({
      status: 'ok',
      uid: 'u-240',
      nickname: '李总',
    })
    if (ok.status !== 'ok') throw new Error('应为 ok')
    expect(ok.account).toEqual({
      providerCode: 'trae',
      uid: 'u-240',
      name: '李总',
    })
    expect(ok.account).not.toHaveProperty('token')
    expect(ok.account).not.toHaveProperty('webCookie')
  })
})

describe('RELAY_WEB_LOGIN 注册表', () => {
  it('四平台登记齐全,键集与平台枚举一致', () => {
    expect(Object.keys(RELAY_WEB_LOGIN).sort()).toEqual([...RELAY_WEB_LOGIN_PROVIDERS].sort())
    expect(RELAY_WEB_LOGIN_PROVIDERS).toEqual(['trae', 'workbuddy', 'qoder', 'codearts'])
  })

  it('trae 有链:带真实登录页与桥接探针,providerCode 取自登记条目', () => {
    const cap = RELAY_WEB_LOGIN.trae
    expect(cap.kind).toBe('ipc-trae')
    if (cap.kind !== 'ipc-trae') return
    expect(cap.providerCode).toBe('trae')
    expect(cap.loginUrl).toBe('https://www.trae.cn/login')
    expect(typeof cap.probe).toBe('function')
    expect(cap.tabTitle.length).toBeGreaterThan(0)
  })

  it('workbuddy 恢复 ipc-workbuddy(第 241 批 F-060 收口):探针只回账号,入库由 Rust 直投', () => {
    const cap = RELAY_WEB_LOGIN.workbuddy
    expect(cap.kind).toBe('ipc-workbuddy')
    if (cap.kind !== 'ipc-workbuddy') return
    expect(cap.providerCode).toBe('workbuddy')
    expect(cap.loginUrl).toBe('https://www.workbuddy.cn/login/')
    expect(typeof cap.probe).toBe('function')
    expect(cap.tabTitle.length).toBeGreaterThan(0)
  })

  it('qoder/codearts 仍 kind=none 且出路话术点名可跑通的命令/入口(半截实现不得悄悄升档)', () => {
    for (const p of ['qoder', 'codearts'] as const) {
      const cap = RELAY_WEB_LOGIN[p]
      expect(cap.kind).toBe('none')
      if (cap.kind !== 'none') return
      expect(cap.reason).toContain('未判定')
      expect(cap.reason.length).toBeGreaterThan(40)
    }
    expect((RELAY_WEB_LOGIN.qoder as { reason?: string }).reason).toContain('--file')
    expect((RELAY_WEB_LOGIN.codearts as { reason?: string }).reason).toContain('华为云')
  })
})

describe('normalizeTraeProbe 归一', () => {
  it('ok → 只带账号身份字段,展示名缺省回落 uid,无任何凭据字段', () => {
    const r = normalizeTraeProbe({ status: 'ok', uid: 'u-9', nickname: '' })
    expect(r.status).toBe('ok')
    if (r.status !== 'ok') return
    expect(r.account).toEqual({
      providerCode: 'trae',
      uid: 'u-9',
      name: 'u-9',
    })
    expect(r.account).not.toHaveProperty('token')
    expect(r.account).not.toHaveProperty('expiresAt')
    expect(r.account).not.toHaveProperty('webCookie')
  })

  it('ok 带 nickname → 展示名取 nickname', () => {
    const r = normalizeTraeProbe({
      status: 'ok',
      uid: 'u-9',
      nickname: '13800000000',
    })
    if (r.status !== 'ok') throw new Error('应为 ok')
    expect(r.account.name).toBe('13800000000')
  })

  it('no_window → waiting 带 windowGone;其余未完态 → waiting;error → 带原话的 error', () => {
    expect(normalizeTraeProbe({ status: 'no_window' })).toEqual({
      status: 'waiting',
      windowGone: true,
    })
    expect(normalizeTraeProbe({ status: 'no_cookie' })).toEqual({ status: 'waiting' })
    expect(normalizeTraeProbe({ status: 'not_logged_in', message: 'Cookie 已过期' })).toEqual({
      status: 'waiting',
    })
    expect(normalizeTraeProbe({ status: 'error', message: '网络异常' })).toEqual({
      status: 'error',
      message: '网络异常',
    })
  })
})

describe('normalizeWorkbuddyProbe 归一(第 241 批 F-060 收口)', () => {
  it('ok 带 accounts → 取首个账号身份,不带 cookie/token', () => {
    const r = normalizeWorkbuddyProbe({
      status: 'ok',
      accounts: [
        { uid: 'wb-1', nickname: '李总' },
        { uid: 'wb-2', nickname: '二号' },
      ],
    })
    if (r.status !== 'ok') throw new Error('应为 ok')
    expect(r.account).toEqual({
      providerCode: 'workbuddy',
      uid: 'wb-1',
      name: '李总',
    })
    expect(r.account).not.toHaveProperty('token')
    expect(r.account).not.toHaveProperty('webCookie')
  })

  it('ok 无昵称 → 回落 uid;ok 但 accounts 空 → 仍算等待', () => {
    const r = normalizeWorkbuddyProbe({
      status: 'ok',
      accounts: [{ uid: 'wb-9', nickname: '' }],
    })
    if (r.status !== 'ok') throw new Error('应为 ok')
    expect(r.account.name).toBe('wb-9')
    expect(normalizeWorkbuddyProbe({ status: 'ok', accounts: [] })).toEqual({
      status: 'waiting',
    })
  })

  it('no_window 带 windowGone;no_cookie/not_logged_in 等待;error 原话', () => {
    expect(normalizeWorkbuddyProbe({ status: 'no_window' })).toEqual({
      status: 'waiting',
      windowGone: true,
    })
    expect(normalizeWorkbuddyProbe({ status: 'no_cookie' })).toEqual({
      status: 'waiting',
    })
    expect(normalizeWorkbuddyProbe({ status: 'not_logged_in', message: '未登录' })).toEqual({
      status: 'waiting',
    })
    expect(normalizeWorkbuddyProbe({ status: 'error', message: '网络异常' })).toEqual({
      status: 'error',
      message: '网络异常',
    })
  })
})

describe('doubaoProbeToImportAccount 豆包网页加号 payload(2026-11-17)', () => {
  const cookies = [
    { name: 'sessionid', value: 'sid-1', domain: '.doubao.com' },
    { name: 'uid_tt', value: 'uid-9', domain: '.doubao.com' },
    { name: 'ttwid', value: 'tw-1', domain: '.bytedance.com' },
    { name: 'msToken', value: 'ms-1', domain: '.bytedance.com' },
  ]

  it('name/phone=用户填的全号(只填这一次),token 取 sessionid 族第一枚非空', () => {
    const p = doubaoProbeToImportAccount('15754320340', cookies)
    expect(p['name']).toBe('15754320340')
    expect(p['phone']).toBe('15754320340')
    expect(p['token']).toBe('sid-1')
    expect(p['enabled']).toBe(true)
  })

  it('keepAliveForever=true 显式带上(豆包不可续期,永久保活=只告警不摘除)', () => {
    expect(doubaoProbeToImportAccount('13800000000', cookies)['keepAliveForever']).toBe(true)
  })

  it('cookies 整包投影 {source,key,name,host,value}(uid 由服务端从 uid_tt 派生,前端不造第二份判据)', () => {
    const p = doubaoProbeToImportAccount('15754320340', cookies)
    expect(p).not.toHaveProperty('uid')
    expect(p['cookies']).toEqual([
      { source: 'cookies', key: 'sessionid', name: 'sessionid', host: '.doubao.com', value: 'sid-1' },
      { source: 'cookies', key: 'uid_tt', name: 'uid_tt', host: '.doubao.com', value: 'uid-9' },
      { source: 'cookies', key: 'ttwid', name: 'ttwid', host: '.bytedance.com', value: 'tw-1' },
      { source: 'cookies', key: 'msToken', name: 'msToken', host: '.bytedance.com', value: 'ms-1' },
    ])
  })

  it('sessionid 族缺一枚时按 sessionid→sessionid_ss→sid_tt 回落;全缺 ⇒ token 空串(由服务端校验拒,不编造)', () => {
    const p = doubaoProbeToImportAccount('15754320340', [
      { name: 'sessionid_ss', value: 'ss-2', domain: '.doubao.com' },
      { name: 'uid_tt', value: 'u', domain: '.doubao.com' },
    ])
    expect(p['token']).toBe('ss-2')
    expect(doubaoProbeToImportAccount('15754320340', [])['token']).toBe('')
  })

  it('domain 缺失落空串(不伪造域);不含 refreshToken/expiresAt(会话 Cookie 形态无此声明)', () => {
    const p = doubaoProbeToImportAccount('15754320340', [{ name: 'sessionid', value: 's' }])
    expect((p['cookies'] as Array<Record<string, unknown>>)[0]?.['host']).toBe('')
    expect(p).not.toHaveProperty('refreshToken')
    expect(p).not.toHaveProperty('expiresAt')
  })
})
