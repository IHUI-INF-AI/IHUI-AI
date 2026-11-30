// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 写页令牌客户端的“永久保活”行为：
 *  - 到期前 2 分钟先换新（用前判断），不会等到最后一次点击才发现过期；
 *  - 真撞上 401/令牌失效 → 清缓存、重签、原请求重放一次；
 *  - 表结构阻断（409）与只读（403）绝不重试，否则等于靠重签绕过护栏。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiMock = vi.hoisted(() => vi.fn())

vi.mock('@/lib/api', () => ({ apiOrThrow: apiMock }))

import {
  clearSpecTokens,
  getSpecToken,
  invalidateSpecToken,
  isSpecTokenFailure,
  peekSpecToken,
  retainSpecToken,
  specWriteApiOrThrow,
  SPEC_TOKEN_HEADER,
} from '../spec-token'
import { resetAllSpecTokens } from '../spec-token-reset'

const SPEC_ID = 'gen.e2e_gen_widget'
const TABLE = 'e2e_gen_widget'

function grant(ticket: string, ttlMs = 60 * 60 * 1000, sha = 'a'.repeat(64)) {
  return {
    ticket,
    specId: SPEC_ID,
    rootTable: TABLE,
    specSha: sha,
    expiresAt: Date.now() + ttlMs,
    ttlSeconds: Math.floor(ttlMs / 1000),
  }
}

function failure(
  status: number,
  errorCode?: string,
): Error & { status: number; errorCode?: string } {
  const err = new Error(`status ${status}`) as Error & { status: number; errorCode?: string }
  err.status = status
  if (errorCode) err.errorCode = errorCode
  return err
}

beforeEach(() => {
  apiMock.mockReset()
  clearSpecTokens()
})

describe('getSpecToken', () => {
  it('首次申领一次，随后命中缓存不再重复请求', async () => {
    apiMock.mockResolvedValue(grant('token-1'))

    expect(await getSpecToken(SPEC_ID)).toBe('token-1')
    expect(await getSpecToken(SPEC_ID)).toBe('token-1')

    expect(apiMock).toHaveBeenCalledTimes(1)
    const [url, options] = apiMock.mock.calls[0] as [string, { method: string; body: string }]
    expect(url).toBe('/api/gen-ui/spec-token')
    expect(options.method).toBe('POST')
    expect(JSON.parse(options.body)).toEqual({ specId: SPEC_ID })
  })

  it('会话结束清收口会清空令牌缓存（换人登录不沿用旧票）', async () => {
    apiMock.mockResolvedValueOnce(grant('token-session-a'))
    expect(await getSpecToken(SPEC_ID)).toBe('token-session-a')

    // 登出/被动失效走的是同一登记出口
    resetAllSpecTokens()
    expect(peekSpecToken(SPEC_ID)).toBeNull()

    apiMock.mockResolvedValueOnce(grant('token-session-b'))
    expect(await getSpecToken(SPEC_ID)).toBe('token-session-b')
    expect(apiMock).toHaveBeenCalledTimes(2)
  })

  it('剩余寿命不足 2 分钟时用前自动换新（不等到过期）', async () => {
    apiMock.mockResolvedValueOnce(grant('token-short', 30_000))
    apiMock.mockResolvedValueOnce(grant('token-fresh', 60 * 60 * 1000))

    expect(await getSpecToken(SPEC_ID)).toBe('token-short')
    expect(await getSpecToken(SPEC_ID)).toBe('token-fresh')
    expect(apiMock).toHaveBeenCalledTimes(2)
  })

  it('并发申领只发一次请求', async () => {
    let release: ((value: unknown) => void) | undefined
    apiMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve
        }),
    )

    const first = getSpecToken(SPEC_ID)
    const second = getSpecToken(SPEC_ID)
    await Promise.resolve()
    release?.(grant('token-once'))

    expect(await first).toBe('token-once')
    expect(await second).toBe('token-once')
    expect(apiMock).toHaveBeenCalledTimes(1)
  })

  it('登出时仍在途的签发结果被丢弃，不会把旧会话票写回缓存', async () => {
    let release: ((value: unknown) => void) | undefined
    apiMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve
        }),
    )

    const pending = getSpecToken(SPEC_ID)
    await Promise.resolve()
    // 模拟登出/会话失效：清收口执行时，签发请求还在路上
    resetAllSpecTokens()
    const assertion = expect(pending).rejects.toThrow('会话已切换')
    release?.(grant('token-from-old-session'))
    await assertion

    expect(peekSpecToken(SPEC_ID)).toBeNull()
    // 新会话可以正常重新领票，且不会被旧响应覆盖
    apiMock.mockResolvedValueOnce(grant('token-new-session'))
    expect(await getSpecToken(SPEC_ID)).toBe('token-new-session')
  })

  it('页面打开期间到点自动续签，无需用户操作（永久保活）', async () => {
    vi.useFakeTimers()
    try {
      apiMock.mockResolvedValueOnce(grant('token-1', 60 * 60 * 1000))
      expect(await getSpecToken(SPEC_ID)).toBe('token-1')
      expect(apiMock).toHaveBeenCalledTimes(1)

      apiMock.mockResolvedValueOnce(grant('token-2', 60 * 60 * 1000))
      // 走到“到期前 2 分钟”那一刻：定时器应自己换新，不需要任何写请求触发
      await vi.advanceTimersByTimeAsync(60 * 60 * 1000 - 120_000)

      expect(apiMock).toHaveBeenCalledTimes(2)
      expect(peekSpecToken(SPEC_ID)?.ticket).toBe('token-2')
    } finally {
      vi.useRealTimers()
    }
  })

  it('本机时钟快于服务器（expiresAt 看着已过）时按 ttlSeconds 计时，不乱刷续签', async () => {
    vi.useFakeTimers()
    try {
      const skewed = grant('token-clock-skew', 12 * 60 * 60 * 1000)
      // 模拟本机时钟比服务器快 13 小时：服务端的绝对到期时间在本机看来已经过去
      skewed.expiresAt = Date.now() - 13 * 60 * 60 * 1000
      apiMock.mockResolvedValueOnce(skewed)

      expect(await getSpecToken(SPEC_ID)).toBe('token-clock-skew')
      // 仍然命中缓存：不能因为本机时间快就每一刻都重签
      expect(await getSpecToken(SPEC_ID)).toBe('token-clock-skew')
      expect(apiMock).toHaveBeenCalledTimes(1)

      apiMock.mockResolvedValueOnce(grant('token-clock-skew-2', 12 * 60 * 60 * 1000))
      // 9 小时内不应触发续签
      await vi.advanceTimersByTimeAsync(9 * 60 * 60 * 1000)
      expect(apiMock).toHaveBeenCalledTimes(1)
      // 到 12h - 2min 的续签点才换新
      await vi.advanceTimersByTimeAsync(3 * 60 * 60 * 1000)
      expect(apiMock).toHaveBeenCalledTimes(2)
      expect(peekSpecToken(SPEC_ID)?.ticket).toBe('token-clock-skew-2')
    } finally {
      vi.useRealTimers()
    }
  })

  it('页面卸载后停掉后台续签，重新挂载后恢复', async () => {
    vi.useFakeTimers()
    try {
      apiMock.mockResolvedValueOnce(grant('token-mounted', 60 * 60 * 1000))
      const release = retainSpecToken(SPEC_ID)
      expect(await getSpecToken(SPEC_ID)).toBe('token-mounted')
      expect(vi.getTimerCount()).toBe(1)

      release()
      expect(vi.getTimerCount()).toBe(0)

      // 回到页面：缓存票仍可用，取用时重新挂上保活定时器
      const releaseAgain = retainSpecToken(SPEC_ID)
      expect(await getSpecToken(SPEC_ID)).toBe('token-mounted')
      expect(vi.getTimerCount()).toBe(1)
      releaseAgain()
    } finally {
      vi.useRealTimers()
    }
  })

  it('清收后旧页面的 release 不会误清新页面的保活定时器', async () => {
    vi.useFakeTimers()
    try {
      apiMock.mockResolvedValueOnce(grant('token-old-mount', 60 * 60 * 1000))
      const releaseOld = retainSpecToken(SPEC_ID)
      expect(await getSpecToken(SPEC_ID)).toBe('token-old-mount')

      // 登出清收：旧挂载的持有记录作废
      clearSpecTokens()

      apiMock.mockResolvedValueOnce(grant('token-new-mount', 60 * 60 * 1000))
      const releaseNew = retainSpecToken(SPEC_ID)
      expect(await getSpecToken(SPEC_ID)).toBe('token-new-mount')
      expect(vi.getTimerCount()).toBe(1)

      // 旧组件卸载的 cleanup 晚到，不能把新页面的定时器清掉
      releaseOld()
      expect(vi.getTimerCount()).toBe(1)

      releaseNew()
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('作废后下次重新申领', async () => {
    apiMock.mockResolvedValueOnce(grant('token-a')).mockResolvedValueOnce(grant('token-b'))
    expect(await getSpecToken(SPEC_ID)).toBe('token-a')
    invalidateSpecToken(SPEC_ID)
    expect(peekSpecToken(SPEC_ID)).toBeNull()
    expect(await getSpecToken(SPEC_ID)).toBe('token-b')
  })
})

describe('specWriteApiOrThrow', () => {
  it('写请求带令牌头，method/body 原样透传', async () => {
    apiMock.mockImplementation((url: string) =>
      url === '/api/gen-ui/spec-token'
        ? Promise.resolve(grant('token-1'))
        : Promise.resolve({ ok: true }),
    )

    await specWriteApiOrThrow(SPEC_ID, `/api/gen-data/${TABLE}`, {
      method: 'POST',
      body: JSON.stringify({ name: 'x' }),
    })

    const writeCall = apiMock.mock.calls[1] as [
      string,
      { method: string; body: string; headers: Record<string, string> },
    ]
    expect(writeCall[0]).toBe(`/api/gen-data/${TABLE}`)
    expect(writeCall[1].method).toBe('POST')
    expect(writeCall[1].body).toBe(JSON.stringify({ name: 'x' }))
    expect(writeCall[1].headers[SPEC_TOKEN_HEADER]).toBe('token-1')
  })

  it('令牌过期 → 重签一次并重放成功', async () => {
    apiMock
      .mockResolvedValueOnce(grant('token-old'))
      .mockRejectedValueOnce(failure(401, 'GEN_SPEC_TOKEN_EXPIRED'))
      .mockResolvedValueOnce(grant('token-new'))
      .mockResolvedValueOnce({ saved: true })

    const result = await specWriteApiOrThrow<{ saved: boolean }>(
      SPEC_ID,
      `/api/gen-data/${TABLE}`,
      {
        method: 'POST',
        body: '{}',
      },
    )

    expect(result).toEqual({ saved: true })
    // 申领 → 写(失败) → 重签 → 写(成功)
    expect(apiMock).toHaveBeenCalledTimes(4)
    const firstWrite = apiMock.mock.calls[1] as [string, { headers: Record<string, string> }]
    const secondWrite = apiMock.mock.calls[3] as [string, { headers: Record<string, string> }]
    expect(firstWrite[1].headers[SPEC_TOKEN_HEADER]).toBe('token-old')
    expect(secondWrite[1].headers[SPEC_TOKEN_HEADER]).toBe('token-new')
  })

  it('令牌过期时页面已重发：重签拿到新 sha 必须锁死，绝不拿新票重放旧表单', async () => {
    apiMock
      .mockResolvedValueOnce(grant('token-old', 60 * 60 * 1000, 'a'.repeat(64)))
      .mockRejectedValueOnce(failure(403, 'GEN_SPEC_TOKEN_EXPIRED'))
      // 重签成功，但绑定的是重新发布后的新内容
      .mockResolvedValueOnce(grant('token-new-version', 60 * 60 * 1000, 'b'.repeat(64)))

    await expect(
      specWriteApiOrThrow(SPEC_ID, `/api/gen-data/${TABLE}`, { method: 'POST', body: '{}' }),
    ).rejects.toMatchObject({ status: 403, errorCode: 'SPEC_PAGE_STALE' })

    // 只有「申领 → 写失败 → 重签」，没有第二次写
    expect(apiMock).toHaveBeenCalledTimes(3)
    expect(peekSpecToken(SPEC_ID)).toBeNull()

    // 刷新前不再申领、不再写
    await expect(
      specWriteApiOrThrow(SPEC_ID, `/api/gen-data/${TABLE}`, { method: 'POST', body: '{}' }),
    ).rejects.toMatchObject({ errorCode: 'SPEC_PAGE_STALE' })
    expect(apiMock).toHaveBeenCalledTimes(3)
  })

  it('定时续签换到新版本也立即锁死，不等一次写失败', async () => {
    vi.useFakeTimers()
    try {
      apiMock
        .mockResolvedValueOnce(grant('token-v1', 60 * 60 * 1000, 'a'.repeat(64)))
        .mockResolvedValueOnce(grant('token-v2', 60 * 60 * 1000, 'b'.repeat(64)))

      await getSpecToken(SPEC_ID)
      await vi.advanceTimersByTimeAsync(60 * 60 * 1000 - 120_000)

      expect(peekSpecToken(SPEC_ID)).toBeNull()
      await expect(
        specWriteApiOrThrow(SPEC_ID, `/api/gen-data/${TABLE}`, { method: 'POST', body: '{}' }),
      ).rejects.toMatchObject({ errorCode: 'SPEC_PAGE_STALE' })
      expect(apiMock).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })

  it('页面已重新发布（STALE）不重放：锁死写入口并提示刷新', async () => {
    apiMock
      .mockResolvedValueOnce(grant('token-stale'))
      .mockRejectedValueOnce(failure(403, 'GEN_SPEC_TOKEN_STALE'))

    await expect(
      specWriteApiOrThrow(SPEC_ID, `/api/gen-data/${TABLE}/1`, { method: 'DELETE' }),
    ).rejects.toMatchObject({ status: 403, errorCode: 'SPEC_PAGE_STALE' })
    // 只发生「申领 → 写(失败)」，没有再签、没有重放
    expect(apiMock).toHaveBeenCalledTimes(2)
    expect(peekSpecToken(SPEC_ID)).toBeNull()

    // 页面没刷新前，后续写请求连票都不再申领（否则等于换票写新版本）
    await expect(
      specWriteApiOrThrow(SPEC_ID, `/api/gen-data/${TABLE}`, { method: 'POST' }),
    ).rejects.toMatchObject({ errorCode: 'SPEC_PAGE_STALE' })
    expect(apiMock).toHaveBeenCalledTimes(2)
  })

  it('清空令牌后（刷新/登出）解除 STALE 锁', async () => {
    apiMock
      .mockResolvedValueOnce(grant('token-stale'))
      .mockRejectedValueOnce(failure(403, 'GEN_SPEC_TOKEN_STALE'))
      .mockResolvedValueOnce(grant('token-after-reload'))
      .mockResolvedValueOnce({ ok: true })

    await expect(
      specWriteApiOrThrow(SPEC_ID, `/api/gen-data/${TABLE}`, { method: 'POST' }),
    ).rejects.toMatchObject({ errorCode: 'SPEC_PAGE_STALE' })

    clearSpecTokens()
    await expect(
      specWriteApiOrThrow(SPEC_ID, `/api/gen-data/${TABLE}`, { method: 'POST' }),
    ).resolves.toEqual({ ok: true })
    expect(apiMock).toHaveBeenCalledTimes(4)
  })

  it('只重试一次：第二次仍失败就抛出，不打转', async () => {
    apiMock
      .mockResolvedValueOnce(grant('token-1'))
      .mockRejectedValueOnce(failure(401, 'GEN_SPEC_TOKEN_EXPIRED'))
      .mockResolvedValueOnce(grant('token-2'))
      .mockRejectedValueOnce(failure(401, 'GEN_SPEC_TOKEN_EXPIRED'))

    await expect(
      specWriteApiOrThrow(SPEC_ID, `/api/gen-data/${TABLE}`, { method: 'POST' }),
    ).rejects.toThrow('status 401')
    expect(apiMock).toHaveBeenCalledTimes(4)
  })

  it('表结构阻断 409 不重试（重签绕不过护栏）', async () => {
    apiMock.mockResolvedValueOnce(grant('token-1')).mockRejectedValueOnce(failure(409))

    await expect(
      specWriteApiOrThrow(SPEC_ID, `/api/gen-data/${TABLE}`, { method: 'POST' }),
    ).rejects.toMatchObject({ status: 409 })
    expect(apiMock).toHaveBeenCalledTimes(2)
  })

  it('令牌签发失败直接抛出，不发写请求', async () => {
    apiMock.mockRejectedValueOnce(failure(404, 'GEN_SPEC_TOKEN_UNAVAILABLE'))

    await expect(
      specWriteApiOrThrow(SPEC_ID, `/api/gen-data/${TABLE}`, { method: 'POST' }),
    ).rejects.toMatchObject({ status: 404 })
    expect(apiMock).toHaveBeenCalledTimes(1)
    expect(peekSpecToken(SPEC_ID)).toBeNull()
  })
})

describe('isSpecTokenFailure', () => {
  it('只认令牌类 errorCode；裸 401 与 409 都不重试', () => {
    expect(isSpecTokenFailure(failure(401))).toBe(false)
    expect(isSpecTokenFailure(failure(403, 'GEN_SPEC_TOKEN_REQUIRED'))).toBe(true)
    expect(isSpecTokenFailure(failure(403, 'GEN_SPEC_TOKEN_INVALID'))).toBe(true)
    expect(isSpecTokenFailure(failure(403, 'GEN_SPEC_TOKEN_EXPIRED'))).toBe(true)
    // 重新发布不是寿命问题：换票重放会拿旧表单写新版本，必须走刷新
    expect(isSpecTokenFailure(failure(403, 'GEN_SPEC_TOKEN_STALE'))).toBe(false)
    expect(isSpecTokenFailure(failure(409))).toBe(false)
    expect(isSpecTokenFailure(failure(409, 'GEN_SPEC_DRIFT_BLOCKED'))).toBe(false)
    expect(isSpecTokenFailure(failure(403, 'READONLY'))).toBe(false)
    expect(isSpecTokenFailure(new Error('boom'))).toBe(false)
    expect(isSpecTokenFailure(null)).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
