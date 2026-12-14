// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it, vi } from 'vitest'

/**
 * 轮询登录守卫的口径锁（2026-12-15）。
 *
 * 背景：守卫曾要求 `isAuthenticated && token` 同时成立，但访问凭证住在 httpOnly
 * cookie 里，store 的 `token` 刷新后就是 null —— 实测登录用户被判「未登录」，
 * 全员体检/待确认角标/总管脉动全部静默不发请求（网络面板里连一条都没有）。
 * 这条测试钉住「只认 isAuthenticated」，谁敢把 token 条件加回来就红。
 */
const hoisted = vi.hoisted(() => ({
  state: { isAuthenticated: true, token: null as string | null },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: {
    getState: () => hoisted.state,
    subscribe: () => () => {},
  },
}))

import { isPollingLoggedIn } from '../auth-poll-guard'

describe('isPollingLoggedIn', () => {
  it('token 不在 store 里（存 httpOnly cookie）时也放行', () => {
    hoisted.state = { isAuthenticated: true, token: null }
    expect(isPollingLoggedIn()).toBe(true)
  })

  it('没有 isAuthenticated 就是未登录，不发轮询', () => {
    hoisted.state = { isAuthenticated: false, token: null }
    expect(isPollingLoggedIn()).toBe(false)
  })
})