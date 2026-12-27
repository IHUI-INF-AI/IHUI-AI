// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AuthContext 认证流程测试
 *
 * 覆盖:
 * - token 获取:initApi 后 token 状态同步
 * - login:账号密码登录成功/失败
 * - logout:调用 API logout + 清除 token + 清空 user
 *
 * 2026-12-11 产品定案(李总):App 不提供网页授权登录,loginBySso 与 SSO deep-link
 * 整条链路已从 AuthContext 摘除(原 4 条 loginBySso 用例与 2 条 deep-link 用例同批删除)。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { type ReactNode } from 'react'
import { resetAsyncStorageMock } from './__mocks__/async-storage'

const { apiMocks, tokenMocks } = vi.hoisted(() => ({
  apiMocks: {
    loginByAccount: vi.fn(),
    logout: vi.fn(),
  },
  tokenMocks: {
    initApi: vi.fn(async () => {}),
    setToken: vi.fn(async () => {}),
    setRefreshToken: vi.fn(async () => {}),
    getToken: vi.fn(() => null as unknown),
    getRefreshToken: vi.fn(() => null as unknown),
    clearToken: vi.fn(async () => {}),
  },
}))

vi.mock('@ihui/api-client', () => ({
  loginByAccount: apiMocks.loginByAccount,
  logout: apiMocks.logout,
}))

vi.mock('../src/lib/token', () => ({
  ...tokenMocks,
  tokenStore: {
    getToken: () => tokenMocks.getToken() as string | null,
    getRefreshToken: () => tokenMocks.getRefreshToken() as string | null,
    setToken: tokenMocks.setToken,
    setRefreshToken: tokenMocks.setRefreshToken,
    clearAll: tokenMocks.clearToken,
  },
}))

import { AuthProvider, useAuth } from '../src/context/AuthContext'
import { rnAuthStore } from '../src/stores/auth-store'

const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>

function renderAuth() {
  return renderHook(() => useAuth(), { wrapper })
}

const mockUser = { id: 'u-1', nickname: 'tester', avatar: '', roleId: 0, status: 1 }
const mockLoginResult = {
  success: true,
  data: {
    accessToken: 'at-001',
    refreshToken: 'rt-001',
    expiresIn: 7200,
    refreshExpiresIn: 2592000,
    user: mockUser,
  },
} as const

describe('AuthContext 认证流程', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetAsyncStorageMock()
    tokenMocks.getToken.mockReturnValue(null)
    tokenMocks.getRefreshToken.mockReturnValue(null)
    // 重置 auth store 状态,防止前序测试的 user 状态泄漏到当前测试
    rnAuthStore.setState({
      token: null,
      refreshToken: null,
      expiresIn: null,
      isAuthenticated: false,
      user: null,
      ready: false,
    })
  })

  it('initApi 后 ready=true,token 从 getToken 读取', async () => {
    tokenMocks.getToken.mockReturnValue('cached-tk')
    const { result } = renderAuth()

    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(tokenMocks.initApi).toHaveBeenCalledTimes(1)
    expect(result.current.token).toBe('cached-tk')
  })

  it('initApi 后无 token 时 token=null', async () => {
    tokenMocks.getToken.mockReturnValue(null)
    const { result } = renderAuth()

    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(result.current.token).toBeNull()
  })

  it('login 成功:写入 token + refreshToken,设置 user', async () => {
    apiMocks.loginByAccount.mockResolvedValue(mockLoginResult)
    const { result } = renderAuth()

    await waitFor(() => expect(result.current.ready).toBe(true))

    let loginResult: { success: boolean } | undefined
    await act(async () => {
      loginResult = await result.current.login('alice', 'pass123')
    })

    expect(loginResult).toEqual({ success: true })
    expect(tokenMocks.setToken).toHaveBeenCalledWith('at-001')
    expect(tokenMocks.setRefreshToken).toHaveBeenCalledWith('rt-001')
    expect(result.current.token).toBe('at-001')
    expect(result.current.user).toEqual(mockUser)
  })

  it('login 失败:返回 error,不写入 token', async () => {
    apiMocks.loginByAccount.mockResolvedValue({ success: false, error: '密码错误' })
    const { result } = renderAuth()

    await waitFor(() => expect(result.current.ready).toBe(true))

    let loginResult: { success: boolean; error?: string } | undefined
    await act(async () => {
      loginResult = await result.current.login('alice', 'wrong')
    })

    expect(loginResult).toEqual({ success: false, error: '密码错误' })
    expect(tokenMocks.setToken).not.toHaveBeenCalled()
    expect(result.current.user).toBeNull()
  })

  it('logout:调用 API logout + clearToken + 清空 user', async () => {
    apiMocks.loginByAccount.mockResolvedValue(mockLoginResult)
    tokenMocks.getRefreshToken.mockReturnValue('rt-001')
    apiMocks.logout.mockResolvedValue(undefined)
    const { result } = renderAuth()

    await waitFor(() => expect(result.current.ready).toBe(true))

    await act(async () => {
      await result.current.login('alice', 'pass123')
    })
    expect(result.current.token).toBe('at-001')

    await act(async () => {
      await result.current.logout()
    })

    expect(apiMocks.logout).toHaveBeenCalledWith('rt-001')
    expect(tokenMocks.clearToken).toHaveBeenCalledTimes(1)
    expect(result.current.token).toBeNull()
    expect(result.current.user).toBeNull()
  })

  it('logout 无 refreshToken 时不调用 API logout', async () => {
    tokenMocks.getRefreshToken.mockReturnValue(null)
    const { result } = renderAuth()

    await waitFor(() => expect(result.current.ready).toBe(true))

    await act(async () => {
      await result.current.logout()
    })

    expect(apiMocks.logout).not.toHaveBeenCalled()
    expect(tokenMocks.clearToken).toHaveBeenCalled()
  })

  it('2026-12-11 定案回归:useAuth() 不再透出 loginBySso(App 无网页授权登录能力)', async () => {
    const { result } = renderAuth()

    await waitFor(() => expect(result.current.ready).toBe(true))
    expect('loginBySso' in (result.current as object)).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
