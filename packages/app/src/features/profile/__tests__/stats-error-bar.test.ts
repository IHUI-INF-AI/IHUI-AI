// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「统计失败常驻提示条」的判据锁。
 *
 * 立因(2026-12-15 真机取证):「我的」页六格统计长期只剩一排 `--` —— 登录态过期后
 * `/api/statistics/user-center` 401 被会话层隔离,共享屏的错误提示走 4 秒即消的
 * ErrorToast,4 秒后屏上没有任何可点的恢复入口。
 *
 * 本用例只钉 `shouldShowStatsErrorBar` 这一份判据(渲染与测试共用,不抄第二遍),
 * 不测样式与文案 —— 那两样是宿主给值的展示层。
 */
import { describe, expect, it } from 'vitest'

import { shouldShowStatsErrorBar } from '../ProfileScreen'

const noop = () => {}

describe('shouldShowStatsErrorBar —— 统计失败提示条唯一判据', () => {
  it('三个条件齐备才渲染：宿主接了动作 + 从没拿到统计 + 有错误文案', () => {
    expect(shouldShowStatsErrorBar({ onRetryStats: noop, stats: null, error: '登录已过期' })).toBe(
      true,
    )
  })

  it('宿主不传 onRetryStats（web 端形态）一律不渲染 —— 既有行为零影响', () => {
    expect(shouldShowStatsErrorBar({ stats: null, error: '登录已过期' })).toBe(false)
    expect(shouldShowStatsErrorBar({ onRetryStats: undefined, stats: null, error: 'x' })).toBe(false)
  })

  it('stats 有值（哪怕每项都是 0）说明拿到过数据，刷新失败也不换成错误条', () => {
    const zeroStats = {
      courseCount: 0,
      favoriteCount: 0,
      followingCount: 0,
      fansCount: 0,
      points: 0,
    }
    expect(shouldShowStatsErrorBar({ onRetryStats: noop, stats: zeroStats, error: '刷新失败' })).toBe(
      false,
    )
  })

  it('没有错误文案不渲染 —— `--` 本身是 stats===null 的正常表现，不是一条错误', () => {
    expect(shouldShowStatsErrorBar({ onRetryStats: noop, stats: null, error: '' })).toBe(false)
    expect(shouldShowStatsErrorBar({ onRetryStats: noop, stats: null })).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
