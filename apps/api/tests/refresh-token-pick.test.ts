// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /auth/refresh 令牌来源裁决回归锁(2026-12-29)。
 *
 * 病灶:旧实现 body 优先,旧窗口/旧 vault 的陈旧 body 副本会把 Cookie 里最新令牌顶掉,
 * 触发重放并吊销整族 → 更新/刷新后掉登录。回归锁:Cookie 在场一律用 Cookie。
 */
import { describe, it, expect } from 'vitest'
import { pickRefreshTokenSource } from '../src/utils/refresh-token-pick.js'

describe('pickRefreshTokenSource(Cookie 优先,陈旧 body 忽略)', () => {
  it('Cookie 与 body 同时在(陈旧 body 副本)⇒ 取 Cookie,标记 fromCookie', () => {
    expect(pickRefreshTokenSource('cookie-new', 'body-stale')).toEqual({
      token: 'cookie-new',
      fromCookie: true,
    })
  })

  it('只有 Cookie(浏览器/桌面同源窗口常态)⇒ 取 Cookie', () => {
    expect(pickRefreshTokenSource('cookie-only', undefined)).toEqual({
      token: 'cookie-only',
      fromCookie: true,
    })
  })

  it('只有 body(跨源壳/原生客户端/脚本)⇒ 回退 body,不标 fromCookie', () => {
    expect(pickRefreshTokenSource(undefined, 'body-only')).toEqual({
      token: 'body-only',
      fromCookie: false,
    })
  })

  it('两者皆空 ⇒ token 为空且不标 fromCookie(由路由回 400)', () => {
    expect(pickRefreshTokenSource(undefined, undefined)).toEqual({
      token: undefined,
      fromCookie: false,
    })
    expect(pickRefreshTokenSource('', '')).toEqual({ token: undefined, fromCookie: false })
  })

  it('Cookie 已死(cookieUsable=false)且 body 有效 ⇒ 回退 body 恢复凭据', () => {
    expect(pickRefreshTokenSource('cookie-dead', 'recovery-live', false)).toEqual({
      token: 'recovery-live',
      fromCookie: false,
    })
  })

  it('Cookie 已死但没有 body 可回退 ⇒ 仍交 Cookie 走正常校验/清死 Cookie 路径', () => {
    expect(pickRefreshTokenSource('cookie-dead', undefined, false)).toEqual({
      token: 'cookie-dead',
      fromCookie: true,
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
