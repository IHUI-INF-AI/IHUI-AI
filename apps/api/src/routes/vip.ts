// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'
import { isDevelopmentRuntime } from '../config/index.js'
import { z } from 'zod'
import { sql } from 'drizzle-orm'
import { env } from 'node:process'
import { db } from '../db/index.js'
import { authenticate } from '../plugins/auth.js'
import { success, error } from '../utils/response.js'
import {
  listVipLevels,
  findVipLevel,
  createVipLevel,
  deleteVipLevel,
  getMyVip,
  purchaseVip,
  listUserVips,
  cancelUserVip,
  updateVipLevel,
  VIP_MAX_QUANTITY,
} from '../db/vip-queries.js'
import {
  createOrder,
  findOrderByNo,
  hasPaidOrderForProduct,
  updateOrderStatus,
} from '../db/payment-queries.js'
import {
  ACTIVE_MONETIZATION_PRODUCTS,
  MONETIZATION_PRODUCTS,
  resolveRenewalReminder,
  resolveFunnelStage,
  applyDiscountCents,
  generateReferralCode,
  resolvePurchaseDiscountBps,
} from '@ihui/shared'
import {
  bindReferralByCode,
  ensureReferralCode,
  getSettleableView,
  listReferralCommissions,
  summarizeReferralCommissions,
} from '../db/referral-queries.js'
import { getFunnelDaily, getFunnelSummary, recordFunnelEvent } from '../db/funnel-queries.js'
import {
  createEnterpriseLead,
  listEnterpriseLeads,
  updateEnterpriseLeadStatus,
} from '../db/enterprise-lead-queries.js'
import {
  activateOrderSubscription,
  completeOrder,
  placeSeatGuardedVipOrder,
  VipSeatFullError,
} from '../services/order-service.js'
import { grantVipIncludedPoints } from '../services/vip-points-service.js'
import { sendEnterpriseLeadMail } from '../services/enterprise-lead-mailer.js'
import { findMonetizationProduct } from '@ihui/shared'
import {
  isWechatPayConfigured,
  jsapiPrepay,
  nativePrepay,
  h5Prepay,
  appPrepay,
  buildJsapiSign,
  queryOrder,
  type AppPaySignData,
} from '../services/wechat-pay.js'
import { listUserBindings } from '../db/oauth-queries.js'
import {
  isAlipayConfigured,
  buildSignedUrl,
  queryOrder as queryAlipayOrder,
} from '../services/alipay.js'

// =============================================================================
// system_configs JSON 存储辅助（用于无独立表的资源 CRUD，按 category 区分）
// =============================================================================

function parseJSONValue(s: unknown): Record<string, unknown> {
  if (typeof s !== 'string') return {}
  try {
    const v = JSON.parse(s)
    return typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

function rowToConfig(r: Record<string, unknown>): Record<string, unknown> {
  return {
    ...parseJSONValue(r.value),
    id: r.id,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }
}

async function configList(
  category: string,
  page: number,
  pageSize: number,
): Promise<{ list: Record<string, unknown>[]; total: number; page: number; pageSize: number }> {
  const offset = (page - 1) * pageSize
  const rows = await db.execute(
    sql`SELECT id, value, created_at, updated_at FROM "system_configs" WHERE "category" = ${category} ORDER BY "created_at" DESC LIMIT ${pageSize} OFFSET ${offset}`,
  )
  const countRows = await db.execute(
    sql`SELECT count(*)::int AS count FROM "system_configs" WHERE "category" = ${category}`,
  )
  const total = (countRows[0] as { count?: number } | undefined)?.count ?? 0
  return {
    list: (rows as Record<string, unknown>[]).map(rowToConfig),
    total,
    page,
    pageSize,
  }
}

// =============================================================================
// VIP 预下单共享逻辑(/vip/order、/vip/order/:orderNo/payinfo 复用)
// =============================================================================

type VipPayInfo = {
  mock: boolean
  method: 'jsapi' | 'native' | 'h5' | 'alipay' | 'balance' | 'android'
  timeStamp?: string
  nonceStr?: string
  package?: string
  signType?: string
  paySign?: string
  codeUrl?: string
  h5Url?: string
  payUrl?: string
  /** APP(Android/iOS) 微信支付:RN 端 react-native-wechat-lib 直接可用的签名参数 */
  prepayData?: AppPaySignData
  error?: string
}

async function createVipPrepay(
  order: { orderNo: string; amount: number },
  paymentMethod: string,
  openId?: string,
  clientIp?: string,
): Promise<VipPayInfo> {
  // 2026-12-08 修复(RN 付款不开通):APP 微信支付必须走本路由的 /vip/order,
  // 订单带 productId ⇒ 支付回调 activateOrderSubscription 才会开通会员 + 发点。
  // 旧路径(/payments/wechat/android/create)是客户端自报金额、订单无 productId,付款不开通。
  if (paymentMethod === 'wechat_android') {
    if (!isWechatPayConfigured()) return { mock: true, method: 'android' }
    try {
      const prepayData = await appPrepay({
        outTradeNo: order.orderNo,
        amount: order.amount,
        description: 'VIP 会员购买',
        notifyUrl: env.WX_PAY_NOTIFY_URL ?? '',
      })
      return { mock: false, method: 'android', prepayData }
    } catch (e) {
      console.error('[vip-payinfo] android prepay failed:', e instanceof Error ? e.message : e)
      return { mock: true, method: 'android', error: '预下单失败' }
    }
  }

  // 2026-09-18 修复:支付宝走独立的支付宝预下单,不再静默降级为微信
  if (paymentMethod === 'alipay') {
    if (!isAlipayConfigured()) return { mock: true, method: 'alipay' }
    const bizContent: Record<string, unknown> = {
      out_trade_no: order.orderNo,
      total_amount: (order.amount / 100).toFixed(2),
      subject: 'VIP 会员购买',
      product_code: 'FAST_INSTANT_TRADE_PAY',
    }
    // 2026-12-09 P0:notify_url 是公共参数,放 biz_content 会触发网关 invalid-signature(实测)
    const payUrl = buildSignedUrl(
      bizContent,
      'alipay.trade.page.pay',
      env.ALIPAY_NOTIFY_URL ? { notify_url: env.ALIPAY_NOTIFY_URL } : undefined,
    )
    return { mock: false, method: 'alipay', payUrl }
  }

  const method: 'jsapi' | 'native' | 'h5' =
    paymentMethod === 'wechat_native' ? 'native' : paymentMethod === 'wechat_h5' ? 'h5' : 'jsapi'

  if (!isWechatPayConfigured()) {
    return { mock: true, method }
  }

  const description = 'VIP 会员购买'
  const notify = env.WX_PAY_NOTIFY_URL ?? ''

  try {
    if (method === 'jsapi') {
      const prepayId = await jsapiPrepay({
        outTradeNo: order.orderNo,
        amount: order.amount,
        description,
        openId: openId ?? '',
        notifyUrl: notify,
      })
      const sign = buildJsapiSign(prepayId)
      return {
        mock: false,
        method: 'jsapi',
        timeStamp: sign.timestamp,
        nonceStr: sign.nonceStr,
        package: sign.package,
        signType: sign.signType,
        paySign: sign.paySign,
      }
    }
    if (method === 'native') {
      const codeUrl = await nativePrepay({
        outTradeNo: order.orderNo,
        amount: order.amount,
        description,
        notifyUrl: notify,
      })
      return { mock: false, method: 'native', codeUrl }
    }
    const h5Url = await h5Prepay({
      outTradeNo: order.orderNo,
      amount: order.amount,
      description,
      notifyUrl: notify,
      payerClientIp: clientIp ?? '127.0.0.1',
    })
    return { mock: false, method: 'h5', h5Url }
  } catch (e) {
    console.error('[vip-payinfo] prepay failed:', e instanceof Error ? e.message : e)
    return { mock: true, method, error: '预下单失败' }
  }
}

async function resolveOpenId(userId: string, bodyOpenId?: string): Promise<string> {
  if (bodyOpenId) return bodyOpenId
  const bindings = await listUserBindings(userId)
  const wechatBinding = bindings.find((b) => b.platform === 'wechat')
  return wechatBinding?.openId ?? ''
}

const ADMIN_ROLE_ID = 1

const idParam = z.object({ id: z.string() })
const funnelTrackBody = z.object({
  stage: z.string().min(1).max(16),
  productId: z.string().max(64).optional(),
  channel: z.string().max(32).optional(),
  orderNo: z.string().max(64).optional(),
  amountCents: z.number().int().min(0).optional(),
})
const funnelSummaryQuery = z.object({
  days: z.coerce.number().int().min(1).max(90).optional().default(7),
})
const funnelDailyQuery = z.object({
  stage: z.string().min(1).max(16),
  days: z.coerce.number().int().min(1).max(90).optional().default(7),
})
const enterpriseLeadBody = z.object({
  companyName: z.string().min(2).max(120),
  contactName: z.string().min(1).max(60),
  contactWay: z.string().min(3).max(120),
  seats: z.number().int().min(1).max(100000).optional(),
  needs: z.string().max(2000).optional(),
  source: z.string().max(32).optional(),
})
const enterpriseLeadsQuery = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
})
const purchaseBody = z.object({
  vipLevelId: z.string(),
  paymentMethod: z.string().optional().default('wechat'),
})
const createLevelBody = z.object({
  levelName: z.string(),
  levelValue: z.number().optional().default(1),
  price: z.number(),
  durationDays: z.number().optional().default(30),
  benefits: z.array(z.unknown()).max(100).optional().default([]),
})
const updateLevelBody = z.object({
  levelName: z.string().optional(),
  price: z.number().optional(),
  durationDays: z.number().optional(),
  status: z.number().optional(),
})
const listUsersQuery = z.object({
  // P1 修复(2026-08-06): 分页 limit 补上限,防恶意大分页拖垮数据库
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  userId: z.string().optional(),
})

/**
 * catalog 中已明确下架的档位（按价格 + 周期识别）。
 * 生产 vip_levels 可能存在未同步下架的残留行（status=1），若不拦住，售卖页会把它
 * 当在售档展示、下单接口也能成交 —— 2026-12-11 实测创始会员 3 年 / 操盘手年付 /
 * 专业版月付三档即为此种残留。判据只认 catalog（货架单源），价格与周期同时相等才判下架。
 */
function isRetiredCatalogOffer(level: { price: number; durationDays: number }): boolean {
  return MONETIZATION_PRODUCTS.some(
    (product) =>
      product.status === 'retired' &&
      product.priceCents === level.price &&
      product.durationDays === level.durationDays,
  )
}

export const vipRoutes: FastifyPluginAsync = async (server) => {
  // 公开：VIP 等级列表
  server.get('/vip/levels', async (_request, reply) => {
    const levels = await listVipLevels(true)
    // 货架单源兜底：catalog 已标 retired 的档位即使 DB 残留 status=1 也不再对外露出，
    // 否则售卖页会同时出现互相踩踏的价格锚点（月付 ¥199 vs 年付月均 ¥141.58 等）。
    const items = levels
      .filter((level) => !isRetiredCatalogOffer(level))
      .map((level) => {
        const match = ACTIVE_MONETIZATION_PRODUCTS.find(
          (product) =>
            product.priceCents === level.price && product.durationDays === level.durationDays,
        )
        return {
          ...level,
          firstPurchaseDiscountBps: match?.firstPurchaseDiscountBps,
          renewalDiscountBps: match?.renewalDiscountBps,
        }
      })
    return reply.send(success({ items }))
  })

  server.get('/vip/products', async (_request, reply) => {
    const levels = await listVipLevels(true)
    return reply.send(success({ products: levels }))
  })

  // GET /vip-compare - VIP 等级权益对比(G-962 批7 补后端;VipCompareRow[],RN VipCompareScreen 消费)
  // 注:data 为数组直传,不挂 response schema。
  server.get('/vip-compare', async (_request, reply) => {
    const levels = await listVipLevels(true)
    const colByValue: Record<number, 'basic' | 'premium' | 'enterprise'> = {
      1: 'basic',
      2: 'premium',
      3: 'enterprise',
    }
    const colSets: Record<'basic' | 'premium' | 'enterprise', Set<string>> = {
      basic: new Set(),
      premium: new Set(),
      enterprise: new Set(),
    }
    const featureOrder: string[] = []
    for (const level of levels) {
      const col = colByValue[level.levelValue]
      if (!col) continue
      const benefits = Array.isArray(level.benefits) ? (level.benefits as unknown[]) : []
      for (const b of benefits) {
        let name: string | null = null
        if (typeof b === 'string') name = b
        else if (b && typeof b === 'object' && typeof (b as { name?: unknown }).name === 'string')
          name = (b as { name: string }).name
        if (!name) continue
        colSets[col].add(name)
        if (!featureOrder.includes(name)) featureOrder.push(name)
      }
    }
    const rows = featureOrder.map((f) => ({
      feature: f,
      basic: colSets.basic.has(f) ? '✓' : '—',
      premium: colSets.premium.has(f) ? '✓' : '—',
      enterprise: colSets.enterprise.has(f) ? '✓' : '—',
    }))
    return reply.send(success(rows))
  })

  // 我的 VIP
  server.get('/vip/my', async (request, reply) => {
    await authenticate(request)
    const result = await getMyVip(request.userId!)
    const vip = result ? { ...result.userVip, levelName: result.levelName } : null
    return reply.send(success({ vip }))
  })

  // 购买 VIP
  server.post('/vip/purchase', async (request, reply) => {
    await authenticate(request)
    const { vipLevelId, paymentMethod } = purchaseBody.parse(request.body)
    const level = await findVipLevel(vipLevelId)
    if (!level || level.status !== 1 || isRetiredCatalogOffer(level))
      return reply.status(404).send(error(404, 'VIP 等级不存在'))
    // 创建订单
    let order: Awaited<ReturnType<typeof placeSeatGuardedVipOrder>>
    try {
      order = await placeSeatGuardedVipOrder(
        {
          userId: request.userId!,
          amount: level.price,
          orderType: 2,
          productId: level.id,
          payType: paymentMethod,
        },
        request.userId ?? null,
        { priceCents: level.price, durationDays: level.durationDays },
      )
    } catch (e) {
      if (e instanceof VipSeatFullError) return reply.status(409).send(error(409, e.message))
      throw e
    }
    // 开发环境直接激活方便测试，生产环境应等支付回调后激活。
    // 2026-09-18 收紧:须显式设置 PAYMENT_DEV_AUTO_ACTIVATE=1,防止环境标识误配导致未付款直发 VIP
    // 档位判定走 config 出口;PAYMENT_DEV_AUTO_ACTIVATE 第二把钥匙保留(防环境标识误配直发 VIP)
    if (isDevelopmentRuntime && process.env.PAYMENT_DEV_AUTO_ACTIVATE === '1') {
      const activated = await purchaseVip({
        userId: request.userId!,
        vipLevelId: level.id,
        orderId: order.id,
      })
      if (activated) {
        await grantVipIncludedPoints({
          userId: request.userId!,
          vipLevelId: level.id,
          orderId: order.id,
          orderNo: order.orderNo,
        })
      }
    }
    return reply.send(
      success({
        orderId: order.id,
        orderNo: order.orderNo,
        amount: level.price,
        vipLevelId: level.id,
      }),
    )
  })

  // ==========================================================================
  // VIP 扩展端点（3 个）
  // ==========================================================================

  // GET /vip/faqs — FAQ 列表（从 system_configs category='vip_faq' 查询）
  server.get('/vip/faqs', async (_request, reply) => {
    try {
      const result = await configList('vip_faq', 1, 100)
      return reply.send(success(result))
    } catch (e) {
      _request.log.error(e)
      return reply.status(500).send(error(500, '查询 VIP FAQ 失败'))
    }
  })

  // POST /vip/order — 创建 VIP 订单 + 对接微信支付预下单
  // 支付方式白名单:未知值直接 400,避免任意字符串落到 orders.pay_type 后
  // 被支付回调/对账按未知通道处理(静默丢履约)。
  const VIP_PAY_METHODS = [
    'wechat',
    'wechat_jsapi',
    'wechat_native',
    'wechat_h5',
    'wechat_android',
    'alipay',
    'balance',
  ] as const
  const vipOrderBody = z.object({
    vipLevelId: z.string().min(1),
    paymentMethod: z.enum(VIP_PAY_METHODS).optional().default('wechat'),
    // F-148:quantity 决定实付金额,必须有服务端上限,不能只靠前端;0/负数由 min(1) 拒绝。
    quantity: z.number().int().min(1).max(VIP_MAX_QUANTITY).optional().default(1),
    openId: z.string().optional(),
    // 推广码：可选，下单时建立分销绑定（已绑定过的买家保持原归属）
    referralCode: z.string().max(16).optional(),
  })
  server.post('/vip/order', async (request, reply) => {
    await authenticate(request)
    const parsed = vipOrderBody.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { vipLevelId, paymentMethod, quantity, openId, referralCode } = parsed.data
    const level = await findVipLevel(vipLevelId)
    if (!level || level.status !== 1 || isRetiredCatalogOffer(level)) {
      return reply.status(404).send(error(404, 'VIP 等级不存在'))
    }
    const history = await listUserVips(1, 100, request.userId!)
    const hasPriorPurchase = history.items.some(
      (v) => (v as { vipLevelId?: string }).vipLevelId === level.id,
    )
    const catalogMatch = ACTIVE_MONETIZATION_PRODUCTS.find(
      (p) => p.priceCents === level.price && p.durationDays === level.durationDays,
    )
    // 首月体验档每人限一次：买过同档位就不再按体验价卖（否则会被人用“续费 85 折”反复薅体验价）。
    if (catalogMatch?.id === 'creator_trial_monthly' && hasPriorPurchase) {
      return reply.status(409).send(error(409, '体验价每人限一次，请购买创作者版正式档'))
    }
    const discountBps = catalogMatch
      ? resolvePurchaseDiscountBps({
          kind: catalogMatch.kind,
          firstPurchaseDiscountBps: catalogMatch.firstPurchaseDiscountBps,
          renewalDiscountBps: catalogMatch.renewalDiscountBps,
          hasPriorPurchase,
          isRenewal: hasPriorPurchase,
        })
      : 0
    const payableCents = applyDiscountCents(level.price, discountBps)
    // 推广码归因：下单时建立绑定；码非法/自绑/已绑他人一律静默跳过，不阻断下单
    if (referralCode) {
      await bindReferralByCode({ code: referralCode, buyerUserId: request.userId! }).catch(
        () => false,
      )
    }
    let order: Awaited<ReturnType<typeof placeSeatGuardedVipOrder>>
    try {
      order = await placeSeatGuardedVipOrder(
        {
          userId: request.userId!,
          amount: payableCents * quantity,
          orderType: 2,
          productId: level.id,
          payType: paymentMethod,
          // F-148:quantity 必须落库 —— 支付回调按 orders.quantity 履约(延长对应期数)。
          quantity,
        },
        request.userId ?? null,
        { priceCents: level.price, durationDays: level.durationDays },
      )
    } catch (e) {
      if (e instanceof VipSeatFullError) return reply.status(409).send(error(409, e.message))
      throw e
    }
    // 转化漏斗：订单已落库即记一条 order（此时用户已确认购买，剩下的是支付成败）
    void recordFunnelEvent({
      userId: request.userId ?? null,
      stage: 'order',
      productId: level.id,
      orderNo: order.orderNo,
      amountCents: payableCents * quantity,
    }).catch(() => null)
    // 余额支付不经过微信/支付宝预下单：订单已在 orders 表，客户端拿 orderNo 调
    // POST /api/pay/balance 由同一事务扣款并发货（activateOrderSubscription 覆盖 VIP）。
    if (paymentMethod === 'balance') {
      return reply.send(
        success({
          orderId: order.id,
          orderNo: order.orderNo,
          amount: payableCents * quantity,
          vipLevelId: level.id,
          quantity,
          payInfo: { mock: false, method: 'balance' },
        }),
      )
    }
    const resolvedOpenId = await resolveOpenId(request.userId!, openId)
    const payInfo = await createVipPrepay(order, paymentMethod, resolvedOpenId, request.ip)
    return reply.send(
      success({
        orderId: order.id,
        orderNo: order.orderNo,
        amount: payableCents * quantity,
        vipLevelId: level.id,
        quantity,
        payInfo,
      }),
    )
  })

  // POST /vip/credits/order — 算力包（点数）独立购买，不改变会员档位
  const creditOrderBody = z.object({
    productId: z.string().min(1).default('credits_1000'),
    paymentMethod: z
      .enum(['wechat_native', 'wechat_jsapi', 'wechat_h5', 'alipay'])
      .optional()
      .default('wechat_native'),
    openId: z.string().optional(),
  })
  server.post('/vip/credits/order', async (request, reply) => {
    await authenticate(request)
    const parsed = creditOrderBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { productId, paymentMethod, openId } = parsed.data
    const product = findMonetizationProduct(productId)
    if (
      !product ||
      product.kind !== 'credits' ||
      product.status !== 'active' ||
      product.purchaseMode !== 'self_serve' ||
      product.priceCents <= 0
    ) {
      return reply.status(404).send(error(404, '算力包不存在或未上架'))
    }
    const hasPrior = await hasPaidOrderForProduct(request.userId!, product.id)
    const discountBps = resolvePurchaseDiscountBps({
      kind: product.kind,
      firstPurchaseDiscountBps: product.firstPurchaseDiscountBps,
      renewalDiscountBps: product.renewalDiscountBps,
      hasPriorPurchase: hasPrior,
      isRenewal: false,
    })
    const payableCents = applyDiscountCents(product.priceCents, discountBps)
    const order = await createOrder(
      {
        userId: request.userId!,
        amount: payableCents,
        // 10 = 算力包/点数购买（1 会员 2 token 3 活动 4 身份 5 开发者 6 API 订阅 9 学费）
        orderType: 10,
        productId: product.id,
        payType: paymentMethod,
      },
      request.userId ?? null,
    )
    // 余额支付不在算力包开放：/api/pay/balance 的发货链只认会员/订阅，
    // 放进来会出现“钱扣了、点数没发”的半截态。算力包只走微信/支付宝。
    const resolvedOpenId = await resolveOpenId(request.userId!, openId)
    const payInfo = await createVipPrepay(order, paymentMethod, resolvedOpenId, request.ip)
    return reply.send(
      success({
        orderId: order.id,
        orderNo: order.orderNo,
        amount: payableCents,
        productId: product.id,
        payInfo,
      }),
    )
  })

  // GET /vip/order/:orderNo/payinfo — 获取支付参数(prepay_id 2h 有效,过期重新预下单)
  const orderNoParam = z.object({ orderNo: z.string().min(1) })
  server.get('/vip/order/:orderNo/payinfo', async (request, reply) => {
    await authenticate(request)
    const parsed = orderNoParam.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { orderNo } = parsed.data
    const order = await findOrderByNo(orderNo)
    if (!order) {
      return reply.status(404).send(error(404, '订单不存在'))
    }
    if (order.userId && order.userId !== request.userId) {
      return reply.status(403).send(error(403, '无权查看此订单'))
    }
    if (order.status === 'paid') {
      return reply.send(success({ status: 'paid' }))
    }
    if (order.status !== 'pending') {
      return reply.send(success({ status: order.status }))
    }

    // 2026-07-27 主动查单(不依赖回调):本地开发环境回调到不了,轮询时主动调微信查单 API
    // 如果微信返回 trade_state=SUCCESS,更新本地订单状态 + 发卡,返回 paid
    if (isWechatPayConfigured() && order.paymentMethod?.startsWith('wechat')) {
      try {
        const wxResult = await queryOrder(order.orderNo)
        const tradeState = wxResult.trade_state as string | undefined
        if (tradeState === 'SUCCESS') {
          // F-147:只有本次真正完成 pending→paid 的请求才发卡,并发查单不会双双进入发卡链路。
          const paidOrder = await updateOrderStatus(order.orderNo, 'paid', 'pending', null)
          // 发卡(如果还没发过;同一订单由 order_id 唯一约束兜底)
          if (paidOrder && order.orderType === 2 && order.productId) {
            try {
              // 订阅激活统一走同一出口：发卡 + 配额 + 赠点；重复查单由 order_id 唯一约束和
              // vip-points-service 的订单级 advisory lock 双重幂等。
              await activateOrderSubscription(paidOrder)
            } catch {
              // 已发过卡会唯一约束冲突，忽略；真正的发点失败由支付回调/对账重试
            }
          }
          if (paidOrder && order.orderType === 10) {
            try {
              // 算力包：completeOrder 内部走 awardPointsAndEmitOutbox，幂等发点。
              await completeOrder(order.orderNo)
            } catch {
              // 已发过点/回调会重试，不阻塞本次查单结果
            }
          }
          return reply.send(success({ status: 'paid' }))
        }
      } catch {
        // 查单失败(订单未支付/网络问题),继续返回 pending + payInfo
      }
    }

    // 2026-09-18 补齐:支付宝订单同样主动查单(alipay.trade.query),不依赖回调
    if (isAlipayConfigured() && order.paymentMethod?.startsWith('alipay')) {
      try {
        const aliResult = await queryAlipayOrder(order.orderNo)
        const tradeStatus = aliResult.trade_status as string | undefined
        if (tradeStatus === 'TRADE_SUCCESS' || tradeStatus === 'TRADE_FINISHED') {
          // F-147:同上,只有真正完成状态迁移的请求才发卡。
          const paidOrder = await updateOrderStatus(order.orderNo, 'paid', 'pending', null)
          if (paidOrder && order.orderType === 2 && order.productId) {
            try {
              // 订阅激活统一走同一出口：发卡 + 配额 + 赠点；重复查单由 order_id 唯一约束和
              // vip-points-service 的订单级 advisory lock 双重幂等。
              await activateOrderSubscription(paidOrder)
            } catch {
              // 已发过卡会唯一约束冲突，忽略；真正的发点失败由支付回调/对账重试
            }
          }
          if (paidOrder && order.orderType === 10) {
            try {
              // 算力包：completeOrder 内部走 awardPointsAndEmitOutbox，幂等发点。
              await completeOrder(order.orderNo)
            } catch {
              // 已发过点/回调会重试，不阻塞本次查单结果
            }
          }
          return reply.send(success({ status: 'paid' }))
        }
      } catch {
        // 查单失败(订单未支付/网络问题),继续返回 pending + payInfo
      }
    }

    const paymentMethod = order.paymentMethod ?? 'wechat'
    const resolvedOpenId = await resolveOpenId(request.userId!, undefined)
    const payInfo = await createVipPrepay(order, paymentMethod, resolvedOpenId, request.ip)
    return reply.send(success({ status: 'pending', payInfo }))
  })

  // GET /vip/testimonials — 用户评价列表（从 system_configs category='vip_testimonial' 查询）
  server.get('/vip/testimonials', async (_request, reply) => {
    try {
      const result = await configList('vip_testimonial', 1, 100)
      return reply.send(success(result))
    } catch (e) {
      _request.log.error(e)
      return reply.status(500).send(error(500, '查询 VIP 用户评价失败'))
    }
  })

  // 漏斗采集(2026-12-09 修):此前误挂 adminVipRoutes(prefix=/api/admin)⇒ 实际 URL 是
  // /api/admin/vip/funnel/track,前端 /api/vip/funnel/track 被 CSRF 闸拦成 403,
  // 生产 funnel_events 长期 0 行。用户面端点必须挂在本插件(prefix=/api)。
  // 曝光允许匿名上报(看得见才有得算),其余层若无登录则记为空用户。
  server.post('/vip/funnel/track', async (request, reply) => {
    const body = funnelTrackBody.parse(request.body)
    try {
      await authenticate(request)
    } catch {
      // 未登录不阻断:匿名曝光本身就是要统计的量,登录后才有 userId
    }
    const stage = await recordFunnelEvent({
      userId: request.userId ?? null,
      stage: body.stage,
      productId: body.productId ?? null,
      channel: body.channel ?? null,
      orderNo: body.orderNo ?? null,
      amountCents: body.amountCents ?? null,
    })
    // 认不出的层名不入库(归错层会让漏斗说谎),但要明确告诉调用方被拒了
    if (!stage) {
      return reply.code(400).send(error(400, '无法识别的漏斗层名'))
    }
    return reply.send(success({ accepted: true, stage }))
  })

  // 企业版询价(2026-12-09 修):同上一族,此前误挂 admin 前缀 ⇒ 匿名留资被 403,线索全丢。
  // 企业客户未必有账号,允许匿名留资;有登录态就顺带记上 userId。
  server.post('/vip/enterprise/lead', async (request, reply) => {
    const body = enterpriseLeadBody.parse(request.body)
    try {
      await authenticate(request)
    } catch {
      // 匿名留资是常态,不阻断
    }
    const lead = await createEnterpriseLead({
      companyName: body.companyName,
      contactName: body.contactName,
      contactWay: body.contactWay,
      seats: body.seats ?? null,
      needs: body.needs ?? null,
      source: body.source ?? 'web',
      userId: request.userId ?? null,
    })
    // 2026-12-09:线索落库后主动给销售邮箱播报一封。此前发送器存在但从未接线,
    // 等于"线索进了库没人知道"。fire-and-forget:发信失败绝不吞掉留资回执。
    void sendEnterpriseLeadMail({
      id: lead.id,
      companyName: body.companyName,
      contactName: body.contactName,
      contactWay: body.contactWay,
      seats: body.seats ?? null,
      needs: body.needs ?? null,
      source: body.source ?? 'web',
    }).catch(() => {})
    // 不留全量联系方式的副本给回执,只回一句"已收到"和编号,避免回执本身成为泄露面
    return reply.send(success({ received: true, id: lead.id }))
  })

  // 分销推广码与佣金台账(推广人视角;2026-12-09 修:此前误挂 admin 前缀,前端 /api/vip/referral/me 打不开)
  server.get('/vip/referral/me', async (request, reply) => {
    await authenticate(request)
    const userId = request.userId!
    const code = generateReferralCode(userId)
    // 首次访问即登记自己的推广码,之后别人拿这枚码下单才能反查到本人
    await ensureReferralCode(code, userId)
    const [commissions, summary] = await Promise.all([
      listReferralCommissions(userId, 50),
      summarizeReferralCommissions(userId),
    ])
    return reply.send(success({ code, summary, commissions }))
  })

  // 可结算视图:等待期与门槛由共享层判定,本端点只取数与标注
  server.get('/vip/referral/settleable', async (request, reply) => {
    await authenticate(request)
    const view = await getSettleableView(request.userId!)
    return reply.send(success(view))
  })

  // 续费提醒:只返回仍有效的卡,是否该提醒与折扣全部来自共享层同一套口径
  server.get('/vip/renewal-reminder', async (request, reply) => {
    await authenticate(request)
    const userId = request.userId!
    const [levels, { items }] = await Promise.all([
      listVipLevels(true),
      listUserVips(1, 20, userId),
    ])
    const reminders = items
      .filter((row) => row.status === 1)
      .map((row) => {
        const level = row.vipLevelId ? levels.find((item) => item.id === row.vipLevelId) : undefined
        const product = level
          ? ACTIVE_MONETIZATION_PRODUCTS.find(
              (item) => item.priceCents === level.price && item.durationDays === level.durationDays,
            )
          : undefined
        return {
          userVipId: row.id,
          vipLevelId: row.vipLevelId,
          levelName: level?.levelName ?? null,
          endTime: row.endTime,
          ...resolveRenewalReminder({
            expiresAt: row.endTime,
            renewalDiscountBps: product?.renewalDiscountBps ?? 0,
          }),
        }
      })
    return reply.send(success({ reminders }))
  })
}

export const adminVipRoutes: FastifyPluginAsync = async (server) => {
  /**
   * 本插件(prefix=/api/admin)只放管理员端点。
   * 2026-12-09 收敛:此前"用户自助端点"也混挂在这里(白名单按 /vip/* 比对,而 request.url
   * 实际是 /api/admin/vip/*,白名单恒不命中),生产上 /api/vip/referral/me、
   * /api/vip/renewal-reminder、/api/vip/funnel/track、/api/vip/enterprise/lead 全部打不通
   * (漏斗 0 行、企业线索全丢)。自助端点已迁回 vipRoutes(prefix=/api),此处白名单清零。
   * 新增端点时必须问一句:它是"给用户自己用"还是"给管理员用"?用户面不得挂到 /api/admin。
   */
  const USER_SELF_SERVE_PATHS: string[] = []

  server.addHook('preHandler', async (request) => {
    const path = request.url.split('?')[0] ?? ''
    if (USER_SELF_SERVE_PATHS.includes(path)) return
    const payload = await authenticate(request)
    if (payload.roleId < ADMIN_ROLE_ID) {
      const err = new Error('需要管理员权限')
      ;(err as Error & { statusCode: number }).statusCode = 403
      throw err
    }
  })

  // VIP 等级管理
  server.post('/vip/levels', async (request, reply) => {
    const { levelName, levelValue, price, durationDays, benefits } = createLevelBody.parse(
      request.body,
    )
    const level = await createVipLevel({
      levelName,
      levelValue,
      price,
      durationDays,
      benefits,
    })
    return reply.send(success(level))
  })

  server.put('/vip/levels/:id', async (request, reply) => {
    const { id } = idParam.parse(request.params)
    const body = updateLevelBody.parse(request.body)
    // updated 由库侧命中集派生(守门 134):无实际变化不写库、不推 updatedAt。
    const result = await updateVipLevel(id, body)
    return reply.send(success({ updated: result.updated }))
  })

  server.delete('/vip/levels/:id', async (request, reply) => {
    const { id } = idParam.parse(request.params)
    // 2026-09-27 布尔删除 ack 清账:deleted 由库侧 RETURNING 命中集派生,不得再回常量 true
    const removed = await deleteVipLevel(id)
    return reply.send(success({ deleted: removed.length > 0 }))
  })

  // 用户 VIP 管理
  server.get('/vip/users', async (request, reply) => {
    const { page, limit, userId } = listUsersQuery.parse(request.query)
    const result = await listUserVips(page, limit, userId)
    return reply.send(success(result))
  })

  server.put('/vip/users/:id/cancel', async (request, reply) => {
    const { id } = idParam.parse(request.params)
    // F-248:cancelled 由库侧命中数派生 —— 目标不存在 / 已非 status=1 时不得再冒充成功
    const hits = await cancelUserVip(id)
    return reply.send(success({ cancelled: hits > 0 }))
  })

  // 企业版询价线索台账（管理员）：企业版卖的是人，销售要看到排在最前的几条
  server.get('/vip/enterprise/leads', async (request, reply) => {
    const { page, limit } = enterpriseLeadsQuery.parse(request.query)
    const result = await listEnterpriseLeads(page, limit)
    return reply.send(success(result))
  })

  server.put('/vip/enterprise/leads/:id/status', async (request, reply) => {
    const { id } = idParam.parse(request.params)
    const status = z.coerce
      .number()
      .int()
      .min(0)
      .max(3)
      .parse((request.body as { status?: unknown } | null)?.status)
    const updated = await updateEnterpriseLeadStatus(id, status)
    return reply.send(success({ updated }))
  })

  // 漏斗汇总：五层事件量、层间转化率、实收合计
  server.get('/vip/funnel/summary', async (request, reply) => {
    await authenticate(request)
    const { days } = funnelSummaryQuery.parse(request.query)
    const to = new Date()
    const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000)
    const summary = await getFunnelSummary({ from, to })
    return reply.send(success(summary))
  })

  // 漏斗单层按天趋势
  server.get('/vip/funnel/daily', async (request, reply) => {
    await authenticate(request)
    const { stage, days } = funnelDailyQuery.parse(request.query)
    const resolved = resolveFunnelStage(stage)
    if (!resolved) {
      return reply.code(400).send(error(400, '无法识别的漏斗层名'))
    }
    const to = new Date()
    const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000)
    const points = await getFunnelDaily({ stage: resolved, from, to })
    return reply.send(success({ stage: resolved, points }))
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
