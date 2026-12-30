// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'

const { findUserPreferences, upsertUserPreference } = vi.hoisted(() => ({
  findUserPreferences: vi.fn(),
  upsertUserPreference: vi.fn(),
}))

vi.mock('../src/db/user-preferences-queries.js', () => ({
  findUserPreferences,
  upsertUserPreference,
}))

const { resolveLoginRemember, readLoginPreferences } =
  await import('../src/services/login-remember.js')

describe('登录偏好解析 resolveLoginRemember', () => {
  beforeEach(() => {
    findUserPreferences.mockReset()
    upsertUserPreference.mockReset()
    upsertUserPreference.mockResolvedValue(undefined)
  })

  it('未保存过自动登录偏好时默认发 30 天凭证（扫码/验证码/老客户端不降级成会话态）', async () => {
    findUserPreferences.mockResolvedValue({ list: [] })
    await expect(resolveLoginRemember('u1')).resolves.toBe(true)
  })

  it('用户显式关闭后，后续未带 autoLogin 的登录按偏好返回 false（浏览器会话凭证）', async () => {
    findUserPreferences.mockResolvedValue({ list: [{ key: 'autoLogin', value: '0' }] })
    await expect(resolveLoginRemember('u1')).resolves.toBe(false)
  })

  it('用户显式开启后，后续未带 autoLogin 的登录按偏好返回 true', async () => {
    findUserPreferences.mockResolvedValue({ list: [{ key: 'autoLogin', value: '1' }] })
    await expect(resolveLoginRemember('u1')).resolves.toBe(true)
  })

  it('调用方显式传入时落库并以本次选择为准', async () => {
    await expect(resolveLoginRemember('u1', false)).resolves.toBe(false)
    expect(upsertUserPreference).toHaveBeenCalledWith('u1', 'security', 'autoLogin', '0')
    upsertUserPreference.mockClear()
    await expect(resolveLoginRemember('u1', true)).resolves.toBe(true)
    expect(upsertUserPreference).toHaveBeenCalledWith('u1', 'security', 'autoLogin', '1')
  })

  it('读偏好异常时按保持登录兜底，不阻断登录', async () => {
    findUserPreferences.mockRejectedValue(new Error('db down'))
    await expect(resolveLoginRemember('u1')).resolves.toBe(true)
  })

  it('设置页读取与签发默认一致：未保存过时 autoLogin 返回 true，仅显式存 0 才为 false', async () => {
    findUserPreferences.mockResolvedValue({ list: [] })
    await expect(readLoginPreferences('u1')).resolves.toEqual({ autoLogin: true, autoRenew: true })
    findUserPreferences.mockResolvedValue({ list: [{ key: 'autoLogin', value: '0' }] })
    await expect(readLoginPreferences('u1')).resolves.toEqual({ autoLogin: false, autoRenew: true })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
