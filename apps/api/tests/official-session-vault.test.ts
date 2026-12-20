// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => {
  process.env.CREDENTIALS_ENCRYPTION_KEY ??= 'unit-test-credentials-encryption-key-0123456789ab'
  process.env.NODE_ENV = 'test'
  return { dir: '' }
})

import type { CdpSession } from '../src/services/official-channel/cdp-client.js'
import {
  extractOfficialAccountLabel,
  listOfficialSessions,
  restoreLatestOfficialSession,
  saveOfficialSessionFromTarget,
} from '../src/services/official-channel/official-session-vault.js'

function fakeSession(cookies: unknown[], storage: unknown, calls: string[] = []) {
  const appliedCookies: unknown[] = []
  const session = {
    getAllCookies: async () => cookies,
    evaluate: async (expression: string) => {
      if (expression.includes('location.origin')) {
        if (expression.includes('stored')) return 2
        return storage
      }
      return null
    },
    send: async (method: string) => {
      calls.push(method)
      return {}
    },
    setCookie: async (cookie: unknown) => {
      appliedCookies.push(cookie)
      return true
    },
  }
  return { session: session as unknown as CdpSession, appliedCookies }
}

describe('官方网厅登录会话自动保存', () => {
  beforeEach(async () => {
    h.dir = await mkdtemp(join(tmpdir(), 'ihui-official-session-'))
    process.env.IHUI_OFFICIAL_SESSION_DIR = h.dir
  })

  afterEach(async () => {
    delete process.env.IHUI_OFFICIAL_SESSION_DIR
    if (h.dir) await rm(h.dir, { recursive: true, force: true })
  })

  it('从登录页自动识别账号名并只保存官方域名 Cookie', async () => {
    const { session } = fakeSession(
      [
        {
          name: 'hrss_session',
          value: 'secret-value',
          domain: '.jlsi.jl.gov.cn',
          path: '/',
          secure: true,
          httpOnly: true,
        },
        {
          name: 'sso_token',
          value: 'sso-value',
          domain: 'user.jl.gov.cn',
          path: '/',
          secure: true,
          httpOnly: true,
        },
        {
          name: 'unrelated',
          value: 'x',
          domain: 'example.com',
          path: '/',
          secure: true,
        },
      ],
      {
        origin: 'https://ggfw.jlsi.jl.gov.cn',
        localStorage: { token: 'page-token' },
        sessionStorage: { tab: '1' },
      },
    )
    const saved = await saveOfficialSessionFromTarget('hrss', session, {
      url: 'https://ggfw.jlsi.jl.gov.cn/#/personalServices',
      text: '经办人：李春川 用户中心 参保信息查询',
    })
    expect(saved?.accountLabel).toBe('李春川')
    expect(saved?.channel).toBe('hrss')
    expect(saved?.cookieCount).toBe(2)
    expect(saved?.storageOriginCount).toBe(1)

    const files = (await readdir(h.dir)).filter((name) => name.endsWith('.json'))
    expect(files).toHaveLength(1)
    const raw = await readFile(join(h.dir, files[0]!), 'utf8')
    expect(raw).not.toContain('secret-value')
    expect(raw).not.toContain('page-token')
    expect(raw).not.toContain('李春川')
  })

  it('多个账号自动进入号池，按最新登录时间自动恢复并注入 Cookie 与本地存储', async () => {
    const first = fakeSession(
      [{ name: 'med_a', value: 'a', domain: '.ybj.jl.gov.cn', path: '/', secure: true }],
      {
        origin: 'https://wt.hs.ybj.jl.gov.cn:18443',
        localStorage: { token: 'a' },
        sessionStorage: {},
      },
    )
    await new Promise((resolve) => setTimeout(resolve, 5))
    const second = fakeSession(
      [{ name: 'med_b', value: 'b', domain: '.ybj.jl.gov.cn', path: '/', secure: true }],
      {
        origin: 'https://wt.hs.ybj.jl.gov.cn:18443',
        localStorage: { token: 'b' },
        sessionStorage: {},
      },
    )
    await saveOfficialSessionFromTarget('medical', first.session, { accountLabel: '李春川' })
    await saveOfficialSessionFromTarget('medical', second.session, { accountLabel: '王五' })

    const list = await listOfficialSessions('medical')
    expect(list.map((item) => item.accountLabel).sort()).toEqual(['李春川', '王五'])
    expect(list.find((item) => item.accountLabel === '王五')?.cookieCount).toBe(1)

    const calls: string[] = []
    const target = fakeSession([], null, calls)
    const restored = await restoreLatestOfficialSession('medical', target.session)
    expect(restored?.accountLabel).toBe('王五')
    expect(target.appliedCookies).toHaveLength(1)
    expect(calls).toContain('Page.navigate')
  })

  it('短票据先到期不会把整池登录会话提前判过期', async () => {
    const nowSec = Math.floor(Date.now() / 1000)
    const longExpires = nowSec + 5 * 24 * 3600
    const { session } = fakeSession(
      [
        {
          name: 'short_ticket',
          value: 'short',
          domain: '.ybj.jl.gov.cn',
          path: '/',
          secure: true,
          expires: nowSec + 600,
        },
        {
          name: 'long_login',
          value: 'long',
          domain: '.ybj.jl.gov.cn',
          path: '/',
          secure: true,
          expires: longExpires,
        },
      ],
      null,
    )
    const saved = await saveOfficialSessionFromTarget('medical', session, {
      accountLabel: '李春川',
    })
    expect(saved?.expired).toBe(false)
    expect(saved?.expiresAt).toBe(new Date(longExpires * 1000).toISOString())
    const list = await listOfficialSessions('medical')
    expect(list[0]?.expired).toBe(false)
    expect(list[0]?.cookieCount).toBe(2)
  })

  it('账号名识别只认页面明确标注的经办人/姓名，不胡猜', () => {
    expect(extractOfficialAccountLabel('经办人：李春川 您好')).toBe('李春川')
    expect(extractOfficialAccountLabel('参保人姓名: 王五')).toBe('王五')
    expect(extractOfficialAccountLabel('您好！ 李春川 登录类型：个人用户')).toBe('李春川')
    expect(
      extractOfficialAccountLabel('医疗保障个人网厅 退出 李春川 返回服务大厅 首页 李春川，早上好！'),
    ).toBe('李春川')
    expect(extractOfficialAccountLabel('欢迎使用吉林省社会保险公共服务平台')).toBe('')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
