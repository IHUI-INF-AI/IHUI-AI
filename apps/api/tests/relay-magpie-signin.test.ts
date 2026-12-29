// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'

const spies = vi.hoisted(() => ({
  importAccounts: vi.fn(),
}))

vi.mock('../src/services/relay-account-pool-service.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return { ...actual, importAccounts: spies.importAccounts }
})

import { RELAY_WEB_LOGIN_URLS } from '@ihui/shared'
import { MagpieAdminError } from '../src/services/relay-magpie-admin-auth.js'
import {
  cancelMagpieSignIn,
  expireMagpieSignInSessionForTests,
  getMagpieSignInStatus,
  listMagpieSignInSessions,
  resetMagpieSignInSessionsForTests,
  startMagpieSignIn,
  submitMagpieSignInCallback,
} from '../src/services/relay-magpie-signin.js'

function expectMagpieError(err: unknown, statusCode: number, code: string): void {
  expect(err).toBeInstanceOf(MagpieAdminError)
  const e = err as MagpieAdminError
  expect(e.statusCode).toBe(statusCode)
  expect(e.code).toBe(code)
}

function batch(
  overrides: Partial<{
    total: number
    imported: number
    updated: number
    skipped: number
    failed: number
    items: Array<{
      index: number
      name: string
      uid: string | null
      status: 'imported' | 'updated' | 'skipped' | 'failed'
      reason: string | null
      nameSource: string
      nameFallback: string
      nameFallbackReason: string | null
    }>
  }> = {},
) {
  return {
    providerCode: 'trae' as const,
    total: 1,
    imported: 1,
    updated: 0,
    skipped: 0,
    failed: 0,
    items: [],
    ...overrides,
  }
}

describe('Magpie 登录会话（内置浏览器 + 号池）', () => {
  beforeEach(() => {
    resetMagpieSignInSessionsForTests()
    spies.importAccounts.mockReset()
  })

  it('创建会话只接受号池已登记 provider，返回状态与登录页且不含凭据', async () => {
    const view = await startMagpieSignIn({ agent: 'Trae' }, 'user-1')
    expect(view.id).toMatch(/^signin_[0-9a-f]{24}$/)
    expect(view.agent).toBe('trae')
    expect(view.status).toBe('pending')
    expect(view.url).toBe(RELAY_WEB_LOGIN_URLS.trae)
    expect(JSON.stringify(view)).not.toMatch(/token|cookie|password/i)

    await expect(startMagpieSignIn({}, 'user-1')).rejects.toSatisfy((err: unknown) => {
      expectMagpieError(err, 400, 'agent_required')
      return true
    })
    await expect(startMagpieSignIn({ agent: 'claude' }, 'user-1')).rejects.toSatisfy(
      (err: unknown) => {
        expectMagpieError(err, 400, 'signin_not_supported')
        return true
      },
    )
  })

  it('会话按调用者隔离，状态查询与列表可见', async () => {
    const view = await startMagpieSignIn({ agent: 'trae' }, 'user-1')
    const got = await getMagpieSignInStatus(view.id, 'user-1')
    expect(got.status).toBe('pending')
    await expect(getMagpieSignInStatus(view.id, 'user-2')).rejects.toSatisfy((err: unknown) => {
      expectMagpieError(err, 404, 'signin_not_found')
      return true
    })
    await expect(getMagpieSignInStatus('signin_missing', 'user-1')).rejects.toSatisfy(
      (err: unknown) => {
        expectMagpieError(err, 404, 'signin_not_found')
        return true
      },
    )
    expect(listMagpieSignInSessions('user-1').map((s) => s.id)).toEqual([view.id])
    expect(listMagpieSignInSessions('user-2')).toEqual([])
  })

  it('回调把账号写入运营号池并保留旧 refreshToken，视图不回显 token', async () => {
    spies.importAccounts.mockResolvedValueOnce(batch())
    const view = await startMagpieSignIn({ agent: 'trae' }, 'user-1')
    const account = { name: '李总', uid: 'u-1', token: 'secret-token-value' }
    const done = await submitMagpieSignInCallback(view.id, { account }, 'user-1')
    expect(spies.importAccounts).toHaveBeenCalledWith('trae', [account], null, {
      preserveMissingRefresh: true,
    })
    expect(done.status).toBe('succeeded')
    expect(done.result).toEqual({
      providerCode: 'trae',
      total: 1,
      imported: 1,
      updated: 0,
      skipped: 0,
      failed: 0,
    })
    expect(JSON.stringify(done)).not.toContain('secret-token-value')
    await expect(submitMagpieSignInCallback(view.id, { account }, 'user-1')).rejects.toSatisfy(
      (err: unknown) => {
        expectMagpieError(err, 409, 'signin_not_pending')
        return true
      },
    )
  })

  it('部分成功标记 succeeded 并保留失败计数；全部失败返回 400 且会话 failed', async () => {
    const view = await startMagpieSignIn({ agent: 'workbuddy' }, 'user-1')
    spies.importAccounts.mockResolvedValueOnce(
      batch({ total: 2, imported: 1, failed: 1, items: [] }),
    )
    const partial = await submitMagpieSignInCallback(
      view.id,
      { accounts: [{ token: 'a' }, { token: 'b' }] },
      'user-1',
    )
    expect(partial.status).toBe('succeeded')
    expect(partial.result?.imported).toBe(1)
    expect(partial.result?.failed).toBe(1)

    const rejectedView = await startMagpieSignIn({ agent: 'workbuddy' }, 'user-1')
    const reason = '缺少 token'
    spies.importAccounts.mockResolvedValueOnce(
      batch({
        failed: 1,
        imported: 0,
        total: 1,
        items: [
          {
            index: 0,
            name: 'x',
            uid: null,
            status: 'failed',
            reason,
            nameSource: 'fallback',
            nameFallback: 'none',
            nameFallbackReason: null,
          },
        ],
      }),
    )
    await expect(
      submitMagpieSignInCallback(rejectedView.id, { account: {} }, 'user-1'),
    ).rejects.toSatisfy((err: unknown) => {
      expectMagpieError(err, 400, 'signin_account_rejected')
      return true
    })
    const status = await getMagpieSignInStatus(rejectedView.id, 'user-1')
    expect(status.status).toBe('failed')
    expect(status.error).toBe(reason)
    expect(status.errorCode).toBe('signin_account_rejected')
  })

  it('回调载荷缺失/非法/超量均明确拒绝；导入抛错标记 failed', async () => {
    const view = await startMagpieSignIn({ agent: 'trae' }, 'user-1')
    await expect(submitMagpieSignInCallback(view.id, {}, 'user-1')).rejects.toSatisfy(
      (err: unknown) => {
        expectMagpieError(err, 400, 'signin_account_required')
        return true
      },
    )
    await expect(
      submitMagpieSignInCallback(
        view.id,
        { accounts: Array.from({ length: 21 }, () => ({})) },
        'user-1',
      ),
    ).rejects.toSatisfy((err: unknown) => {
      expectMagpieError(err, 400, 'signin_accounts_limit')
      return true
    })
    await expect(
      submitMagpieSignInCallback(view.id, { account: 'bad' }, 'user-1'),
    ).rejects.toSatisfy((err: unknown) => {
      expectMagpieError(err, 400, 'signin_account_required')
      return true
    })

    const brokenView = await startMagpieSignIn({ agent: 'trae' }, 'user-1')
    spies.importAccounts.mockRejectedValueOnce(new Error('db down'))
    await expect(
      submitMagpieSignInCallback(brokenView.id, { account: { token: 'x' } }, 'user-1'),
    ).rejects.toSatisfy((err: unknown) => {
      expectMagpieError(err, 500, 'signin_import_failed')
      return true
    })
    const broken = await getMagpieSignInStatus(brokenView.id, 'user-1')
    expect(broken.status).toBe('failed')
    expect(broken.error).toBe('写入账号池失败')
  })

  it('取消幂等且按调用者隔离；过期会话查询与管理都明确拒收', async () => {
    const view = await startMagpieSignIn({ agent: 'trae' }, 'user-1')
    cancelMagpieSignIn(view.id, 'user-2')
    expect((await getMagpieSignInStatus(view.id, 'user-1')).status).toBe('pending')
    cancelMagpieSignIn(view.id, 'user-1')
    const cancelled = await getMagpieSignInStatus(view.id, 'user-1')
    expect(cancelled.status).toBe('cancelled')
    expect(cancelled.errorCode).toBe('signin_cancelled')
    expect(() => cancelMagpieSignIn('signin_missing', 'user-1')).not.toThrow()

    const expiring = await startMagpieSignIn({ agent: 'trae' }, 'user-1')
    expireMagpieSignInSessionForTests(expiring.id)
    const expired = await getMagpieSignInStatus(expiring.id, 'user-1')
    expect(expired.status).toBe('expired')
    expect(expired.errorCode).toBe('signin_expired')
    await expect(
      submitMagpieSignInCallback(expiring.id, { account: { token: 'x' } }, 'user-1'),
    ).rejects.toSatisfy((err: unknown) => {
      expectMagpieError(err, 410, 'signin_expired')
      return true
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
