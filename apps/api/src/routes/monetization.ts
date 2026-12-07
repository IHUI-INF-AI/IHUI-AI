// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'
import {
  ACTIVE_MONETIZATION_PRODUCTS,
  MIN_GROSS_MARGIN_BPS,
  MONETIZATION_PRODUCTS,
  estimateProductCostCents,
  grossMarginBps,
  passesMarginFloor,
  toPublicProduct,
} from '@ihui/shared'
import { authenticate } from '../plugins/auth.js'
import { success } from '../utils/response.js'

const ADMIN_ROLE_ID = 1

/**
 * 盈利模式目录：公开面只给价格/权益/点数，不给成本和毛利。
 * 价格改这里会同时影响 API、运营报表和后续结算，禁止在页面另写一份价目表。
 */
export const monetizationRoutes: FastifyPluginAsync = async (server) => {
  server.get('/monetization/catalog', async () => {
    return success({
      version: '2026-12-07',
      currency: 'CNY',
      pointValueCents: 1,
      products: ACTIVE_MONETIZATION_PRODUCTS.map(toPublicProduct),
    })
  })
}

/** 内部经营看板：只看得到成本与毛利，必须管理员。 */
export const adminMonetizationRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', async (request) => {
    const payload = await authenticate(request)
    if (payload.roleId < ADMIN_ROLE_ID) {
      const err = new Error('需要管理员权限')
      ;(err as Error & { statusCode: number }).statusCode = 403
      throw err
    }
  })

  server.get('/monetization/margin', async () => {
    // 管理端要看全部商品（含暂不上架的内部档），公开面只走 ACTIVE。
    const products = MONETIZATION_PRODUCTS.map((product) => ({
      id: product.id,
      name: product.name,
      kind: product.kind,
      priceCents: product.priceCents,
      pointsIncluded: product.pointsIncluded ?? 0,
      estimatedCostCents: estimateProductCostCents(product),
      grossMarginBps: grossMarginBps(product),
      marginFloorBps: MIN_GROSS_MARGIN_BPS[product.kind],
      passesMarginFloor: passesMarginFloor(product),
    }))
    const paid = products.filter((product) => product.priceCents > 0)
    const weightedRevenue = paid.reduce((sum, product) => sum + product.priceCents, 0)
    const weightedCost = paid.reduce((sum, product) => sum + product.estimatedCostCents, 0)
    return success({
      products,
      summary: {
        paidProductCount: paid.length,
        catalogRevenueCents: weightedRevenue,
        catalogEstimatedCostCents: weightedCost,
        catalogGrossMarginBps:
          weightedRevenue > 0 ? Math.floor(((weightedRevenue - weightedCost) / weightedRevenue) * 10000) : 0,
        failedFloorProductIds: products.filter((product) => !product.passesMarginFloor).map((product) => product.id),
      },
    })
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
