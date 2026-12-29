// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, beforeEach, vi } from 'vitest'
import type * as ApiClient from '@ihui/api-client'
import type * as Api from './api'

/**
 * fetchApi 401 懒触发策略契约测试。
 *
 * 锁定行为(2026-07-23 用户要求"刚进页面不弹出,只有需要登录的功能点击后才弹出"):
 * - GET 401 → 不弹窗(页面初始加载 / 查询不打断用户)
 * - POST/PUT/DELETE/PATCH 401 → 弹窗(用户主动操作才弹)
 * - 非 401(200 成功 / 500 等)→ 不弹窗
 *
 * 目的:固定行为契约,防止后续 agent 误改回"全 method 弹窗"。
 */

// vi.mock 工厂会被提升到文件顶部,早于任何 const 声明,因此用 vi.hoisted 创建稳定 spy,
// 供工厂与断言共享同一引用(即便 vi.resetModules 后工厂重跑,引用也不变)。
const mocks = vi.hoisted(() => ({
  fetchApiShared: vi.fn(),
  openLoginDialogOnce: vi.fn(),
  // 2026-10-09:捕获 api.ts setTokenProvider 注册的 provider —— refreshAccessToken
  // 是模块私有回调,只有这一条口能拿到它的引用去直调(分型用例的入口)。
  capturedProvider: null as unknown,
  // 2026-10-20:桌面 vault 收到 rejected 后的清理是 CAS(另一窗口可能已轮转写回新 token),
  // 需要可控的读/写两侧才能真验"值变了就不动",故把 vault 整体替身。
  vaultGet: vi.fn(async (): Promise<string | null> => null),
  vaultSet: vi.fn(async (_token: string | null): Promise<void> => {}),
  recoveryGet: vi.fn(async (): Promise<string | null> => null),
  setToken: vi.fn(),
}))

vi.mock('@/lib/desktop-token-vault', () => ({
  getDesktopRefreshToken: mocks.vaultGet,
  getDesktopRecoveryCredential: mocks.recoveryGet,
  setDesktopRefreshToken: mocks.vaultSet,
  clearDesktopRecoveryCredential: vi.fn(async () => {}),
}))

vi.mock('@ihui/api-client', async () => {
  // 类型注解走文件顶部的 import type(被擦除,不触发 mock);importActual 仍取真实模块,
  // 保证 TransientRefreshError 与 api.ts 抛出的是同一个类对象。
  const actual = await vi.importActual<typeof ApiClient>('@ihui/api-client')
  return {
    fetchApi: mocks.fetchApiShared,
    setTokenProvider: vi.fn((p: unknown) => {
      mocks.capturedProvider = p
    }),
    setBaseUrl: vi.fn(),
    streamChat: vi.fn(),
    setStreamBaseUrl: vi.fn(),
    // 2026-10-12 补:69b7437f73 给 api.ts 加了 setAiServiceBase(桌面端 dev 签到页 404 根治),
    // 模块顶层无条件调用 —— mock 面缺这个导出会让本文件 12 例全数在模块求值期炸掉。
    setAiServiceBase: vi.fn(),
    setDeviceFingerprintProvider: vi.fn(),
    // 2026-09-25 接线:api.ts 无条件注册 401 处理器,mock 面必须补上同名导出,
    // 否则模块求值即抛 "No export is defined on the mock"。
    setUnauthorizedHandler: vi.fn(),
    // 2026-10-09 分型:必须给**真实**类 —— instanceof 断言要与 api.ts 抛出的同一个对象,
    // 替身类会让断言空转。
    TransientRefreshError: actual.TransientRefreshError,
  }
})

vi.mock('@/lib/login-dialog-trigger', () => ({
  openLoginDialogOnce: mocks.openLoginDialogOnce,
  isPublicPath: (p: string) => !p || !p.startsWith('/dashboard'),
}))

vi.mock('@/stores/login-dialog', () => ({
  // zustand store hook: getState() 返回 state,subscribe 是 store 顶层方法(api.ts 第 35 行直接调用)
  useLoginDialogStore: {
    getState: () => ({ open: mocks.openLoginDialogOnce }),
    // 返回 unsubscribe;不主动触发 listener,避免 api.ts 内 `const unsub = subscribe(cb)` 的 TDZ。
    // 防风暴 guard 由 vi.resetModules 逐测试重置,不影响单测试内断言。
    subscribe: vi.fn(() => () => {}),
  },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: { getState: () => ({ token: null, setToken: mocks.setToken }) },
}))

// 固定 currentPath,验证 open('login', currentPath) 参数传递
const TEST_PATH = '/dashboard?tab=1'

describe('fetchApi 401 懒触发策略', () => {
  let fetchApi: typeof Api.fetchApi

  beforeEach(async () => {
    vi.clearAllMocks()
    window.history.replaceState({}, '', TEST_PATH)
    if (!fetchApi) {
      vi.resetModules()
      const mod = await import('./api')
      fetchApi = mod.fetchApi
    }
    mocks.fetchApiShared.mockResolvedValue({ success: true, data: null, status: 200 })
  }, 30000)

  it('GET 请求 401 → 不调用 open(懒触发:页面初始加载不打断)', async () => {
    mocks.fetchApiShared.mockResolvedValue({ success: false, status: 401, error: 'Unauthorized' })

    await fetchApi('/api/me', { method: 'GET' })

    expect(mocks.openLoginDialogOnce).not.toHaveBeenCalled()
  })

  it('POST 请求 401 → 调用 open("login", currentPath)', async () => {
    mocks.fetchApiShared.mockResolvedValue({ success: false, status: 401, error: 'Unauthorized' })

    await fetchApi('/api/install', { method: 'POST' })

    expect(mocks.openLoginDialogOnce).toHaveBeenCalledTimes(1)
    expect(mocks.openLoginDialogOnce).toHaveBeenCalledWith(TEST_PATH)
  })

  it('PUT 请求 401 → 调用 open', async () => {
    mocks.fetchApiShared.mockResolvedValue({ success: false, status: 401, error: 'Unauthorized' })

    await fetchApi('/api/profile', { method: 'PUT' })

    expect(mocks.openLoginDialogOnce).toHaveBeenCalledTimes(1)
    expect(mocks.openLoginDialogOnce).toHaveBeenCalledWith(TEST_PATH)
  })

  it('DELETE 请求 401 → 调用 open', async () => {
    mocks.fetchApiShared.mockResolvedValue({ success: false, status: 401, error: 'Unauthorized' })

    await fetchApi('/api/item/1', { method: 'DELETE' })

    expect(mocks.openLoginDialogOnce).toHaveBeenCalledTimes(1)
    expect(mocks.openLoginDialogOnce).toHaveBeenCalledWith(TEST_PATH)
  })

  it('PATCH 请求 401 → 调用 open', async () => {
    mocks.fetchApiShared.mockResolvedValue({ success: false, status: 401, error: 'Unauthorized' })

    await fetchApi('/api/item/1', { method: 'PATCH' })

    expect(mocks.openLoginDialogOnce).toHaveBeenCalledTimes(1)
    expect(mocks.openLoginDialogOnce).toHaveBeenCalledWith(TEST_PATH)
  })

  it('POST 请求 200 成功 → 不调用 open', async () => {
    mocks.fetchApiShared.mockResolvedValue({ success: true, data: { ok: 1 }, status: 200 })

    const r = await fetchApi('/api/install', { method: 'POST' })

    expect(mocks.openLoginDialogOnce).not.toHaveBeenCalled()
    expect(r.success).toBe(true)
  })

  it('POST 请求 500 → 不调用 open(非 401 不弹)', async () => {
    mocks.fetchApiShared.mockResolvedValue({ success: false, status: 500, error: 'Server Error' })

    await fetchApi('/api/install', { method: 'POST' })

    expect(mocks.openLoginDialogOnce).not.toHaveBeenCalled()
  })

  it('未传 method(默认 GET)401 → 不调用 open', async () => {
    mocks.fetchApiShared.mockResolvedValue({ success: false, status: 401, error: 'Unauthorized' })

    await fetchApi('/api/me')

    expect(mocks.openLoginDialogOnce).not.toHaveBeenCalled()
  })

  it('小写 method "post" 401 → 调用 open(api.ts 内 toUpperCase 归一化)', async () => {
    mocks.fetchApiShared.mockResolvedValue({ success: false, status: 401, error: 'Unauthorized' })

    await fetchApi('/api/install', { method: 'post' })

    expect(mocks.openLoginDialogOnce).toHaveBeenCalledTimes(1)
    expect(mocks.openLoginDialogOnce).toHaveBeenCalledWith(TEST_PATH)
  })

  it('POST 后台静默接口 /api/llm/fim/edit-intent 401 → 不调用 open（公开页不被预测式编辑弹窗）', async () => {
    window.history.replaceState({}, '', '/news?utm_source=verify')
    mocks.fetchApiShared.mockResolvedValue({ success: false, status: 401, error: 'Unauthorized' })

    await fetchApi('/api/llm/fim/edit-intent', { method: 'POST' })

    expect(mocks.openLoginDialogOnce).not.toHaveBeenCalled()
  })

  it('POST 用户操作 /api/comments 401 在公开资讯页 → 仍调用 open（保留评论登录引导）', async () => {
    window.history.replaceState({}, '', '/news?utm_source=verify')
    mocks.fetchApiShared.mockResolvedValue({ success: false, status: 401, error: 'Unauthorized' })

    await fetchApi('/api/comments', { method: 'POST' })

    expect(mocks.openLoginDialogOnce).toHaveBeenCalledTimes(1)
    expect(mocks.openLoginDialogOnce).toHaveBeenCalledWith('/news?utm_source=verify')
  })
})

describe('refreshAccessToken 失败分型(2026-10-09 根治「自动登录总被清掉」)', () => {
  /**
   * 判据唯一出口 = classifyRefreshFailureStatus(shared 层):401/403=rejected,
   * 其余含无 status=transient。本组锁定端内接线:
   * - transient → 抛 TransientRefreshError(refreshAccessTokenOnce catch 住进冷却,
   *   且**不得**走到 setDesktopRefreshToken(null) —— 清桌面 vault 正是被根治的病灶);
   * - rejected → 返回 null(既有契约,凭据确实死了才允许清)。
   *
   * 取材:refreshAccessToken 是 setTokenProvider 注册的模块私有回调,经 mocks.capturedProvider
   * 捕获直调;'./api' 与 '@ihui/api-client' 都从同一模块注册表取,TransientRefreshError
   * 与 api.ts 抛出的是同一个类对象(若中途 resetModules 会换代,故本组不 reset)。
   */
  async function loadRefresh() {
    const mod = await import('./api')
    const apiClient = await import('@ihui/api-client')
    const provider = mocks.capturedProvider as {
      refreshAccessToken: () => Promise<string | null>
    } | null
    expect(provider, 'setTokenProvider 未捕获 provider ⇒ 判据失明').toBeTruthy()
    return {
      refresh: provider!.refreshAccessToken,
      getLastRefreshFailure: mod.getLastRefreshFailure,
      TransientRefreshError: apiClient.TransientRefreshError as new () => Error,
    }
  }

  beforeEach(() => {
    vi.clearAllMocks()
    // 实现也要复位:clearAllMocks 只清调用记录,不清 mockResolvedValue ——
    // 上一条用例的 vault 取值会漏进下一条,让 CAS 用例互相串味。
    mocks.vaultGet.mockReset()
    mocks.vaultGet.mockResolvedValue(null)
    mocks.vaultSet.mockReset()
    mocks.vaultSet.mockResolvedValue(undefined)
    mocks.recoveryGet.mockReset()
    mocks.recoveryGet.mockResolvedValue(null)
    mocks.setToken.mockReset()
  })

  it('500 → 抛 TransientRefreshError,落账 transient', async () => {
    mocks.fetchApiShared.mockResolvedValue({ success: false, status: 500, error: 'Server Error' })
    const { refresh, getLastRefreshFailure, TransientRefreshError } = await loadRefresh()

    await expect(refresh()).rejects.toBeInstanceOf(TransientRefreshError)
    expect(getLastRefreshFailure()).toBe('transient')
  })

  it('无 status(网络错误/超时的 {success:false}) → 抛 TransientRefreshError', async () => {
    mocks.fetchApiShared.mockResolvedValue({ success: false, error: 'network down' })
    const { refresh, getLastRefreshFailure, TransientRefreshError } = await loadRefresh()

    await expect(refresh()).rejects.toBeInstanceOf(TransientRefreshError)
    expect(getLastRefreshFailure()).toBe('transient')
  })

  it('401 → 返回 null 不抛,落账 rejected', async () => {
    mocks.fetchApiShared.mockResolvedValue({ success: false, status: 401, error: 'Unauthorized' })
    const { refresh, getLastRefreshFailure } = await loadRefresh()

    await expect(refresh()).resolves.toBeNull()
    expect(getLastRefreshFailure()).toBe('rejected')
  })

  /**
   * CAS(2026-10-20):桌面端多窗口共用 auth.json。rejected 时"清掉本窗口用过的那一份"
   * 才是正确语义 —— 盲清会抹掉另一窗口刚轮转写回的新 token,表现为自动登录时好时坏。
   * 这三例用真 refreshAccessToken(provider 直调)+ 可编程 vault 验行为,不看源码形状。
   */
  it('rejected 且 vault 仍是本窗口那份 → 清掉(单窗口不留死 token)', async () => {
    mocks.fetchApiShared.mockResolvedValue({ success: false, status: 401 })
    // 第一次读=发请求用(本窗口用的 'rt-old');清理前的第二次读仍是它 ⇒ 我的一份,可清。
    mocks.vaultGet.mockResolvedValue('rt-old')
    const { refresh } = await loadRefresh()

    await expect(refresh()).resolves.toBeNull()
    expect(mocks.vaultSet).toHaveBeenCalledTimes(1)
    expect(mocks.vaultSet).toHaveBeenCalledWith(null)
  })

  it('rejected 且 vault 已被另一窗口轮转成新 token → 一动不动', async () => {
    mocks.fetchApiShared.mockResolvedValue({ success: false, status: 401 })
    // 本窗口用的是 'rt-old'(首次读),清理前再读拿到 'rt-new'(别的窗口刚写回)⇒ 不是我的,不动。
    mocks.vaultGet.mockResolvedValueOnce('rt-old').mockResolvedValue('rt-new')
    const { refresh } = await loadRefresh()

    await expect(refresh()).resolves.toBeNull()
    expect(mocks.vaultSet).not.toHaveBeenCalled()
  })

  it('transient → 不碰 vault(凭据没被否定,清了就真的没得刷了)', async () => {
    mocks.fetchApiShared.mockResolvedValue({ success: false, status: 500 })
    mocks.vaultGet.mockResolvedValue('rt-old')
    const { refresh, TransientRefreshError } = await loadRefresh()

    await expect(refresh()).rejects.toBeInstanceOf(TransientRefreshError)
    expect(mocks.vaultSet).not.toHaveBeenCalled()
  })

  it('Cookie 模式 401 后从恢复凭据回退成功 → 接回会话并写回新凭据', async () => {
    mocks.fetchApiShared
      .mockResolvedValueOnce({ success: false, status: 401 })
      .mockResolvedValueOnce({
        success: true,
        status: 200,
        data: { accessToken: 'at-new', refreshToken: 'rt-new' },
      })
    mocks.recoveryGet.mockResolvedValue('rt-recovery')
    const { refresh } = await loadRefresh()

    await expect(refresh()).resolves.toBe('at-new')
    expect(mocks.fetchApiShared).toHaveBeenCalledTimes(2)
    expect(mocks.fetchApiShared.mock.calls[1]?.[1]?.body).toBe(
      JSON.stringify({ refreshToken: 'rt-recovery' }),
    )
    expect(mocks.vaultSet).toHaveBeenCalledWith('rt-new')
    expect(mocks.setToken).toHaveBeenCalledWith('at-new', 'rt-new')
  })

  it('Cookie 与恢复凭据都被 401 拒绝 → 只清掉那份恢复凭据', async () => {
    mocks.fetchApiShared.mockResolvedValue({ success: false, status: 401 })
    mocks.recoveryGet.mockResolvedValue('rt-recovery')
    const { refresh, getLastRefreshFailure } = await loadRefresh()

    await expect(refresh()).resolves.toBeNull()
    expect(getLastRefreshFailure()).toBe('rejected')
    expect(mocks.vaultSet).toHaveBeenCalledWith(null)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
