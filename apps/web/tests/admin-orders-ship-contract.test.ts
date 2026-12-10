// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

const root = path.resolve(__dirname, '..')
const ordersTab = fs.readFileSync(
  path.join(root, 'app/(main)/admin/orders/OrdersTab.tsx'),
  'utf8',
)

/**
 * 立因(2026-12-11): /admin/shop/payments 页面调用的 GET /api/admin/shop/payments
 * 在仓库内没有实现(生产实测 404),其唯一有效动作「发货」的后端却写 eduOrders,
 * 与 /admin/orders 同一张表。故删除该重复页,把发货并回订单管理。
 * 这组契约钉死「只有一套订单界面 + 发货仍可用」。
 */
describe('后台订单发货并归契约', () => {
  it('独立支付订单页已删除，不再维护第二套订单界面', () => {
    expect(fs.existsSync(path.join(root, 'app/(main)/admin/shop/payments/page.tsx'))).toBe(false)
  })

  it('订单管理页保留真实发货动作，且只对待发货订单展示', () => {
    expect(ordersTab).toContain('/api/admin/shop/payments/${id}/ship')
    expect(ordersTab).toContain("o.status === 'paid'")
    expect(ordersTab).toContain("!o.remark?.startsWith('已发货')")
  })
})
