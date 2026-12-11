// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect } from 'vitest'
import {
  toUserFriendlyMessage,
  toFriendlyOr,
  GENERIC_FAILURE_TEXT,
  GENERIC_FAILURE_TEXT_EN,
} from '../error-messages'

/**
 * 2026-12-11 第 37 轮：非中文偏好用户的错误文案出口。
 * 回归背景：英文偏好用户的 Toast/错误横幅此前一律中文（toUserFriendlyMessage 无语言维度）。
 */
describe('toUserFriendlyMessage locale 参数', () => {
  it('缺省 locale 保持原有中文行为', () => {
    expect(toUserFriendlyMessage({ status: 401 })).toBe('登录已过期,请重新登录')
    expect(toUserFriendlyMessage('加载失败')).toBe('加载失败')
    expect(toUserFriendlyMessage('')).toBe(GENERIC_FAILURE_TEXT)
  })

  it('中文 locale 等同缺省', () => {
    expect(toUserFriendlyMessage({ status: 403 }, 'zh-CN')).toBe('没有权限执行此操作')
    expect(toUserFriendlyMessage({ status: 403 }, 'zh-TW')).toBe('没有权限执行此操作')
  })

  it('非中文 locale 走英文出口', () => {
    expect(toUserFriendlyMessage({ status: 401 }, 'en')).toBe('Session expired, please sign in again')
    expect(toUserFriendlyMessage({ errorCode: 'RATE_LIMITED' }, 'en')).toBe(
      'Too many requests, please try again later',
    )
    expect(toUserFriendlyMessage({ status: 500 }, 'ja')).toBe('Server error, please try again later')
  })

  it('非中文 locale 不把中文 message 透给用户', () => {
    expect(toUserFriendlyMessage('加载失败', 'en')).toBe(GENERIC_FAILURE_TEXT_EN)
    expect(toUserFriendlyMessage('', 'en')).toBe(GENERIC_FAILURE_TEXT_EN)
  })

  it('非中文 locale 的英文裸错误回落通用英文兜底', () => {
    expect(toUserFriendlyMessage('fetch failed: network error', 'en')).toBe(GENERIC_FAILURE_TEXT_EN)
  })

  it('toFriendlyOr 透传 locale', () => {
    expect(toFriendlyOr({ status: 404 }, 'fallback', 'en')).toBe('Resource not found')
    expect(toFriendlyOr(null, 'fallback', 'en')).toBe('fallback')
    expect(toFriendlyOr(null, '本页文案')).toBe('本页文案')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
