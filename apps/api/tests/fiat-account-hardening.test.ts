// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  computeRechargeRefundable,
  planPrincipalAllocation,
} from '../src/services/fiat-account-math.js'

const read = (rel: string) =>
  readFileSync(fileURLToPath(new URL(`../../../${rel}`, import.meta.url)), 'utf8')

describe('真钱账户加固 · 迁移与接口', () => {
  it('包含收益/赠金入账、提现凭证、充值单本金占用与商城履约迁移', () => {
    const schema = read('packages/database/src/schema/fiat-account.ts')
    expect(schema).toContain('fiat_order_principal_usages')
    expect(schema).toContain('receiptVoucherUrl')
    expect(schema).toContain('completedBy')
    const sql = read('packages/database/drizzle/20261219200000_fiat_account_hardening.sql')
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS "fiat_order_principal_usages"')
    expect(sql).toContain('receipt_voucher_url')
    const mallSchema = read('packages/database/src/schema/points-mall.ts')
    expect(mallSchema).toContain('fulfillmentNote')
    expect(mallSchema).toContain("default('pending')")
    const journal = read('packages/database/drizzle/meta/_journal.json')
    expect(journal).toContain('20261219200000_fiat_account_hardening')
    expect(journal).toContain('20261219201000_points_mall_order_fulfillment')
  })

  it('真钱路由暴露运营台、调账、账单导出与回单凭证接口', () => {
    const routes = read('apps/api/src/routes/fiat-account.ts')
    for (const path of [
      '/transactions/export',
      '/overview',
      '/accounts',
      '/recharge-orders',
      '/transactions',
      '/adjust',
    ]) {
      expect(routes).toContain(`'${path}'`)
    }
    expect(routes).toContain('receiptVoucherUrl')
    const svc = read('apps/api/src/services/fiat-account-service.ts')
    expect(svc).toContain('creditFiatProfit')
    expect(svc).toContain("bucket === 'gift'")
    expect(svc).toContain('giftDeltaCents')
    expect(svc).toContain('adminAdjustFiatAccount')
    expect(svc).toContain('allocateExchangePrincipal')
    const commission = read('apps/api/src/db/commission-queries.ts')
    expect(commission).toContain('creditFiatProfit')
    expect(commission).toContain('commission:${flow.id}')
  })

  it('商城兑换订单有履约、取消退回入口与我的兑换记录', () => {
    const admin = read('apps/api/src/routes/admin/console-modules.ts')
    expect(admin).toContain("'/points/mall/orders'")
    expect(admin).toContain("'/points/mall/orders/:id/fulfill'")
    expect(admin).toContain("'/points/mall/orders/:id/cancel'")
    expect(admin).toContain("'mall-refund'")
    const user = read('apps/api/src/routes/points-mall-user.ts')
    expect(user).toContain("'/mall/redeem/orders'")
  })
})

describe('真钱账户纯计算', () => {
  it('可退金额扣除已兑换本金，且不为负', () => {
    expect(computeRechargeRefundable(10000, 2000, 3000)).toBe(5000)
    expect(computeRechargeRefundable(10000, 8000, 5000)).toBe(0)
    expect(computeRechargeRefundable(10000, 0, 0)).toBe(10000)
  })

  it('兑换本金按最早充值单 FIFO 分摊，并跳过已退/已占用部分', () => {
    const orders = [
      { orderNo: 'A', amountCents: 10000 },
      { orderNo: 'B', amountCents: 20000 },
      { orderNo: 'C', amountCents: 30000 },
    ]
    const withdrawn = new Map([['A', 6000]])
    const usage = new Map([['B', 5000]])
    const rows = planPrincipalAllocation(orders, withdrawn, usage, 25000)
    expect(rows).toEqual([
      { orderNo: 'A', amountCents: 4000 },
      { orderNo: 'B', amountCents: 15000 },
      { orderNo: 'C', amountCents: 6000 },
    ])
    expect(rows.reduce((sum, r) => sum + r.amountCents, 0)).toBe(25000)
  })

  it('本金不足以覆盖全部分摊时按可用余额封顶', () => {
    const rows = planPrincipalAllocation(
      [{ orderNo: 'A', amountCents: 10000 }],
      new Map(),
      new Map(),
      999999,
    )
    expect(rows).toEqual([{ orderNo: 'A', amountCents: 10000 }])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
