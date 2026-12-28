// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 统一智汇值账本守护锁（2026-12-18）。
 *
 * 口径：积分就是智汇值 —— 全项目只保留一套 zhihui_value_* 账本与 /api/zhihui-value/* 路由。
 * 旧表（user_points / point_transactions / point_holds / user_margins / token_flows /
 * user_token_balance）、旧接口前缀与旧页面目录一律不得回潮。
 */
import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const read = (rel: string) => readFileSync(fileURLToPath(new URL(`../../../${rel}`, import.meta.url)), 'utf8')

describe('统一智汇值账本 · 旧体系零回潮', () => {
  it('schema 只导出统一账本三表与 API 配额台账，不再导出旧钱包/积分表', () => {
    const schemaIndex = read('packages/database/src/schema/index.ts')
    expect(schemaIndex).toContain("export * from './zhihui-value.js'")
    expect(schemaIndex).toContain("export * from './api-quota-grants.js'")
    expect(schemaIndex).not.toContain("from './wallet.js'")
    expect(schemaIndex).not.toContain("from './user-token-balance.js'")
    expect(existsSync(fileURLToPath(new URL('../../../packages/database/src/schema/wallet.ts', import.meta.url)))).toBe(false)
    expect(existsSync(fileURLToPath(new URL('../../../packages/database/src/schema/user-token-balance.ts', import.meta.url)))).toBe(false)
  })

  it('迁移 SQL 建新三表 + api_quota_grants，并在对账后删除六张旧表', () => {
    const sql = read('packages/database/drizzle/20261218200000_zhihui_value_unified_ledger.sql')
    for (const table of ['zhihui_value_accounts', 'zhihui_value_transactions', 'zhihui_value_holds', 'api_quota_grants']) {
      expect(sql).toContain(`CREATE TABLE IF NOT EXISTS "${table}"`)
    }
    for (const legacy of ['point_holds', 'point_transactions', 'user_points', 'token_flows', 'user_margins', 'user_token_balance']) {
      expect(sql).toMatch(new RegExp(`DROP TABLE IF EXISTS ${legacy};`))
    }
    expect(sql).toContain('RAISE EXCEPTION')
  })

  it('后端路由只注册 /api/zhihui-value/* 与 /api/admin/zhihui-value/*', () => {
    const routesIndex = read('apps/api/src/routes/index.ts')
    expect(routesIndex).toContain("from './zhihui-value.js'")
    expect(routesIndex).toMatch(/register\(gamificationRoutes, \{ prefix: '\/api\/zhihui-value' \}\)/)
    expect(routesIndex).toMatch(/register\(zhihuiValueRoutes, \{ prefix: '\/api\/zhihui-value' \}\)/)
    expect(routesIndex).toMatch(/register\(adminZhihuiValueRoutes, \{ prefix: '\/api\/admin\/zhihui-value' \}\)/)
    expect(routesIndex).not.toContain("prefix: '/api/wallet'")
    expect(routesIndex).not.toContain("prefix: '/api/points'")
    expect(routesIndex).not.toContain("prefix: '/api/sign-in'")
    expect(routesIndex).not.toContain("prefix: '/api/credits'")
  })

  it('统一路由提供账户/流水/充值/提现，且不保留旧兑换接口', () => {
    const src = read('apps/api/src/routes/zhihui-value.ts')
    for (const path of ["'/account'", "'/transactions'", "'/recharge'", "'/withdraw'", "'/stats'", "'/flows'", "'/adjust'"]) {
      expect(src).toContain(path)
    }
    expect(src).not.toContain('convert-to-points')
    expect(existsSync(fileURLToPath(new URL('../../../apps/api/src/routes/wallet.ts', import.meta.url)))).toBe(false)
    expect(existsSync(fileURLToPath(new URL('../../../apps/api/src/services/wallet-points-exchange-service.ts', import.meta.url)))).toBe(false)
  })

  it('旧 Web 资产页目录与代币余额页不得回潮', () => {
    for (const rel of [
      'apps/web/src/features/assets/views/token-value/index.tsx',
      'apps/web/src/features/assets/views/credits/index.tsx',
      'apps/web/src/features/assets/views/edu-points/index.tsx',
      'apps/web/src/features/assets/views/wallet/index.tsx',
      'apps/web/app/(main)/distribution/token/page.tsx',
    ]) {
      expect(existsSync(fileURLToPath(new URL(`../../../${rel}`, import.meta.url)))).toBe(false)
    }
  })

  it('智汇值流水来源统一业务中文且 Web 复用客户端单一映射', () => {
    const client = read('packages/api-client/src/endpoints/wallet.ts')
    expect(client).toContain("mall_redeem: '智汇值商城兑换'")
    expect(client).toContain("'mall-refund': '智汇值商城退回'")
    expect(client).toContain("fiat_exchange: '真钱账户兑换'")
    expect(client).not.toContain('积分商城兑换')
    expect(client).not.toContain('点数购买到账')
    expect(client).toContain("credit_purchase: '智汇值购买到账'")
    expect(client).toContain("credit_purchase_revoke: '智汇值退款扣回'")
    expect(client).toContain("'mall-redeem': '智汇值商城兑换'")
    expect(client).toContain("llm_chat: 'AI 对话'")
    expect(client).toContain("stock_analysis: '股票分析'")
    expect(client).toContain("?? '智汇值变动'")
    const webFormat = read('apps/web/src/features/assets/views/zhihui-value/format.ts')
    expect(webFormat).toContain("import { zhihuiValueSourceLabel } from '@ihui/api-client'")
    expect(webFormat).not.toContain('ZHIHUI_SOURCE_LABEL')
  })

  it('智汇值商城订单履约状态文案与后台一致，取消原因回传用户端', () => {
    const admin = read('apps/api/src/routes/admin/console-modules.ts')
    expect(admin).toContain("status: 'completed'")
    const userRoute = read('apps/api/src/routes/points-mall-user.ts')
    expect(userRoute).toContain('cancelReason: pointsMallOrders.cancelReason')
    expect(userRoute).toContain('cancelledAt: pointsMallOrders.cancelledAt')
    const tab = read('apps/web/src/features/assets/views/zhihui-value/tabs/PointsMallTab.tsx')
    expect(tab).toContain("completed: '已完成'")
    expect(tab).toContain('取消原因：{order.cancelReason}')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
