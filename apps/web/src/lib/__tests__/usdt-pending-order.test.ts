// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  findResumableUsdtOrder,
  formatCountdown,
  usdtOrderRemainingSeconds,
} from '../usdt-pending-order'

const NOW = new Date('2026-12-30T10:00:00.000Z').getTime()
const FUTURE = new Date(NOW + 10 * 60 * 1000).toISOString()
const PAST = new Date(NOW - 10 * 60 * 1000).toISOString()

describe('刷新/重进页面恢复待支付 USDT 订单', () => {
  it('未过期的待支付订单会被恢复展示', () => {
    const hit = findResumableUsdtOrder(
      [
        { orderId: 'a', status: 'confirmed', expiresAt: FUTURE },
        { orderId: 'b', status: 'pending', expiresAt: FUTURE },
      ],
      NOW,
    )
    expect(hit?.orderId).toBe('b')
  })

  it('已过期 pending 不恢复，避免把过期付款码重新摆回页面', () => {
    expect(findResumableUsdtOrder([{ orderId: 'c', status: 'pending', expiresAt: PAST }], NOW)).toBeNull()
  })

  it('已到账/已过期订单都不恢复；空列表返回 null', () => {
    expect(findResumableUsdtOrder([{ orderId: 'd', status: 'confirmed', expiresAt: FUTURE }], NOW)).toBeNull()
    expect(findResumableUsdtOrder([{ orderId: 'e', status: 'expired', expiresAt: PAST }], NOW)).toBeNull()
    expect(findResumableUsdtOrder([], NOW)).toBeNull()
  })
})

describe('USDT 订单剩余有效期倒计时', () => {
  it('剩余秒数向下取整，过期或非法时间归 0', () => {
    const expires = new Date(NOW + 90_500).toISOString()
    expect(usdtOrderRemainingSeconds(expires, NOW)).toBe(90)
    expect(usdtOrderRemainingSeconds(PAST, NOW)).toBe(0)
    expect(usdtOrderRemainingSeconds('not-a-date', NOW)).toBe(0)
  })

  it('倒计时显示为 mm:ss，负数不吃亏显示', () => {
    expect(formatCountdown(90)).toBe('01:30')
    expect(formatCountdown(0)).toBe('00:00')
    expect(formatCountdown(-5)).toBe('00:00')
    expect(formatCountdown(3599)).toBe('59:59')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
