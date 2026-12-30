// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * USDT 加密货币支付网关路由(2026-08-01 立)。
 *
 * 端点清单:
 * 1. POST   /payment/usdt/create         — 用户创建充值订单(Bearer JWT 鉴权)
 * 2. GET    /payment/usdt/orders         — 用户查询自己的订单(分页)
 * 3. GET    /payment/usdt/order/:id      — 查询订单详情
 * 4. POST   /payment/usdt/callback/:network — 区块链 webhook 回调(无鉴权,验签 )
 * 5. GET    /admin/payment/usdt/orders   — 管理员查询所有订单(requireAdmin)
 * 6. GET    /admin/payment/usdt/config   — 管理员查看配置
 * 7. PATCH  /admin/payment/usdt/config   — 管理员修改配置
 * 8. GET    /payment/usdt/public-config  — 公开:各网络收款方式可用性(G-944 fail-closed,只回布尔)
 * 9. GET    /payment/usdt/public-addresses — 公开:平台各网络收款地址(仅合法地址,不回显坏值)
 *
 * 复用 payment-usdt-service.ts + system_configs 表(category='usdt_payment')。
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import {
  ARBITRUM_CONTRACT_ADDRESSES,
  AVALANCHE_CONTRACT_ADDRESSES,
  BASE_CONTRACT_ADDRESSES,
  BSC_CONTRACT_ADDRESSES,
  OPTIMISM_CONTRACT_ADDRESSES,
  USDC_CONTRACT_ADDRESSES,
  USDT_CONTRACT_ADDRESSES,
  XLAYER_CONTRACT_ADDRESSES,
} from '@ihui/shared/constants/payment'
import { success, error, emptyToUndefined } from '../utils/response.js'
import { requireAuth, requireAdmin } from '../plugins/require-permission.js'
import { secretsEqual } from '../plugins/internal-service-token.js'
import {
  createUsdtPayment,
  listUserUsdtPayments,
  getUsdtPaymentDetail,
  listAllUsdtPayments,
  getUsdtPaymentConfig,
  setUsdtPaymentConfig,
  confirmUsdtPaymentWithOnChainCheck,
  isTronAddress,
  isErc20Address,
  isErc20ChainQueryConfigured,
  isErc20UsdcChainQueryConfigured,
  isPolygonChainQueryConfigured,
  isXLayerChainQueryConfigured,
  isBscChainQueryConfigured,
  isBaseChainQueryConfigured,
  isArbitrumChainQueryConfigured,
  isOptimismChainQueryConfigured,
  isAvalancheChainQueryConfigured,
  isUsdtTxHashFormat,
  probeUsdtChainHealth,
} from '../services/payment-usdt-service.js'

// =============================================================================
// Zod 校验 schema
// =============================================================================

const createBodySchema = z.object({
  /** 充值金额(分,1 元 = 100 分) */
  amountCents: z.number().int().min(1, '充值金额必须大于 0'),
  /** 链网络 */
  network: z.enum(['TRC20', 'ERC20', 'ERC20_USDC', 'POLYGON_USDC', 'XLAYER_USDT', 'XLAYER_USDC', 'BSC_USDT', 'BSC_USDC', 'BASE_USDC', 'ARBITRUM_USDC', 'OPTIMISM_USDC', 'AVALANCHE_USDC']),
})

const ordersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

const orderIdParamSchema = z.object({
  id: z.string().min(1, '订单 ID 不能为空'),
})

const callbackParamSchema = z.object({
  network: z.enum(['TRC20', 'ERC20', 'ERC20_USDC', 'POLYGON_USDC', 'XLAYER_USDT', 'XLAYER_USDC', 'BSC_USDT', 'BSC_USDC', 'BASE_USDC', 'ARBITRUM_USDC', 'OPTIMISM_USDC', 'AVALANCHE_USDC']),
})

const callbackBodySchema = z.object({
  orderId: z.string().min(1),
  txHash: z.string().min(1),
  // P0 资金安全修复(2026-09-06):amountPaid 已不作为入账依据(仅提示),
  // 服务端以链上取证金额为准,故改为可选,兼容旧客户端回调。
  amountPaid: z.number().positive().optional(),
})

const submitTxBodySchema = z.object({
  txHash: z.string().trim().min(10, '请输入交易哈希').max(100, '交易哈希过长'),
})

const adminOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  userId: z.transform(emptyToUndefined).pipe(z.uuid().optional()),
  status: z.transform(emptyToUndefined).pipe(z.string().optional()),
  network: z.transform(emptyToUndefined).pipe(z.string().optional()),
})

const configPatchSchema = z
  .object({
    /** USDT 兑 USD 汇率(> 0) */
    rate: z.number().positive().optional(),
    /** 支持的网络列表；空数组 = 关闭全部 USDT 链上渠道（渠道总开关） */
    supportedNetworks: z.array(z.string()).optional(),
  })
  .refine((d) => d.rate !== undefined || d.supportedNetworks !== undefined, {
    message: '至少填写一个配置项(rate / supportedNetworks)',
  })

// =============================================================================
// 路由定义
// =============================================================================

/** 后台配置响应统一附带链上确认节点就绪状态（GET 与 PATCH 同形，避免切换开关后提示丢失）。 */
function withChainQueryReady<T extends object>(config: T) {
  return {
    ...config,
    chainQueryReady: {
      trc20: true,
      erc20: isErc20ChainQueryConfigured(),
      erc20Usdc: isErc20UsdcChainQueryConfigured(),
      polygonUsdc: isPolygonChainQueryConfigured(),
      xlayer: isXLayerChainQueryConfigured(),
      bsc: isBscChainQueryConfigured(),
      base: isBaseChainQueryConfigured(),
      arbitrum: isArbitrumChainQueryConfigured(),
      optimism: isOptimismChainQueryConfigured(),
      avalanche: isAvalancheChainQueryConfigured(),
    },
  }
}

const paymentUsdtRoutes: FastifyPluginAsync = async (server) => {
  const txHashHttpError = (statusCode: number, message: string) =>
    Object.assign(new Error(message), { statusCode })

  /** 用户提交哈希与管理端人工核对共用同一条链上取证链路（不信任客户端金额）。 */
  async function verifyUsdtOrderTx(orderId: string, txHash: string, userId?: string) {
    const record = await getUsdtPaymentDetail(orderId, userId)
    if (!record) throw txHashHttpError(404, '订单不存在')
    if (record.status !== 'pending' && record.status !== 'expired') {
      if (record.status === 'confirmed') {
        return { orderId: record.orderId, status: 'confirmed', txHash: record.txHash }
      }
      throw txHashHttpError(400, '订单当前状态不支持提交交易哈希')
    }
    if (!isUsdtTxHashFormat(record.network, txHash)) {
      const hint =
        record.network === 'TRC20'
          ? 'TRON 交易哈希应为 64 位十六进制字符（不含 0x 前缀）'
          : 'EVM 交易哈希应为 0x 开头的 66 位十六进制字符'
      throw txHashHttpError(400, `交易哈希格式不正确：${hint}`)
    }
    return confirmUsdtPaymentWithOnChainCheck(record.orderId, txHash)
  }

  // ===== 1. POST /payment/usdt/create — 用户创建充值订单 =====
  server.post(
    '/payment/usdt/create',
    { preHandler: requireAuth, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const userId = request.userId
      if (!userId) return reply.status(401).send(error(401, '未登录'))

      const parsed = createBodySchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }

      try {
        // P0 资金安全修复(2026-09-06):充值下单接入风控引擎
        const risk = server.riskEngine.evaluateRisk({
          userId,
          ip: request.ip,
          deviceFingerprint: (request.headers['x-device-fingerprint'] as string) ?? undefined,
          amount: parsed.data.amountCents,
        })
        if (risk.action === 'DENY') {
          request.log.warn({ userId, hits: risk.hits }, '[usdt] 充值下单被风控拒绝')
          return reply.status(403).send(error(403, '充值请求被风控拦截,请联系客服'))
        }
        if (risk.action === 'REVIEW') {
          request.log.info({ userId, hits: risk.hits }, '[usdt] 充值下单进入人工复核')
        }

        const result = await createUsdtPayment(userId, parsed.data.amountCents, parsed.data.network)
        return reply.status(201).send(success(result))
      } catch (e) {
        const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 500
        return reply.status(statusCode).send(error(statusCode, (e as Error).message))
      }
    },
  )

  // ===== 2. GET /payment/usdt/orders — 用户查询自己的订单 =====
  server.get(
    '/payment/usdt/orders',
    { preHandler: requireAuth, config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const userId = request.userId
      if (!userId) return reply.status(401).send(error(401, '未登录'))

      const parsed = ordersQuerySchema.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }

      try {
        const result = await listUserUsdtPayments(userId, parsed.data.page, parsed.data.pageSize)
        return reply.send(
          success({
            records: result.records,
            total: result.total,
            page: parsed.data.page,
            pageSize: parsed.data.pageSize,
          }),
        )
      } catch (e) {
        request.log.error(e)
        return reply.status(500).send(error(500, '查询订单失败'))
      }
    },
  )

  // ===== 3. GET /payment/usdt/order/:id — 查询订单详情 =====
  server.get(
    '/payment/usdt/order/:id',
    { preHandler: requireAuth, config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const userId = request.userId
      if (!userId) return reply.status(401).send(error(401, '未登录'))

      const parsed = orderIdParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }

      try {
        const record = await getUsdtPaymentDetail(parsed.data.id, userId)
        if (!record) return reply.status(404).send(error(404, '订单不存在'))
        return reply.send(success(record))
      } catch (e) {
        request.log.error(e)
        return reply.status(500).send(error(500, '查询订单详情失败'))
      }
    },
  )

  // ===== 3.1 POST /payment/usdt/order/:id/submit-tx — 用户提交已转交易哈希核对 =====
  // 自动扫描漏单或订单过期后已付款的补救入口：只允许本人订单，服务端仍走
  // verifyUsdtOnChain 校验收款地址/金额/确认数，不信任客户端金额；限流防滥用。
  server.post(
    '/payment/usdt/order/:id/submit-tx',
    { preHandler: requireAuth, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const userId = request.userId
      if (!userId) return reply.status(401).send(error(401, '未登录'))

      const parsedParams = orderIdParamSchema.safeParse(request.params)
      if (!parsedParams.success) {
        return reply.status(400).send(error(400, parsedParams.error.issues[0]?.message ?? '参数错误'))
      }
      const parsedBody = submitTxBodySchema.safeParse(request.body)
      if (!parsedBody.success) {
        return reply.status(400).send(error(400, parsedBody.error.issues[0]?.message ?? '参数错误'))
      }

      try {
        const result = await verifyUsdtOrderTx(
          parsedParams.data.id,
          parsedBody.data.txHash,
          userId,
        )
        return reply.send(success(result))
      } catch (e) {
        const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 500
        request.log.error(e)
        return reply
          .status(statusCode)
          .send(error(statusCode, (e as Error).message || '核对交易哈希失败'))
      }
    },
  )

  // ===== 4. POST /payment/usdt/callback/:network — 区块链 webhook 回调 =====
  // 2026-08-02 P0 安全修复:强制验签(fail-closed),secret 未配置或不匹配 → 拒绝
  // 对接 TronGrid/Etherscan 官方签名方案后替换为标准验签
  const WEBHOOK_SECRET = process.env.USDT_WEBHOOK_SECRET
  if (!WEBHOOK_SECRET) {
    server.log.error('USDT_WEBHOOK_SECRET 未设置,webhook 回调将拒绝所有请求(生产环境必须配置)')
  }
  server.post(
    '/payment/usdt/callback/:network',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (request, reply) => {
      // 强制验签(fail-closed):secret 未配置或提供的 secret 不匹配 → 拒绝
      const providedSecret = request.headers['x-webhook-secret'] as string | undefined
      // 2026-11-01 安全强化:改用仓内单源的 `secretsEqual`(定长散列 + timingSafeEqual)。
      // 原先是 `providedSecret !== WEBHOOK_SECRET` 的字符串比较:比较长度可变、短路可见,
      // 对一枚长期凭据做逐字节时序探测是教科书型时序面(此处已有 60/min 限流 + 链上复核,
      // 所以不构成"可完成"的攻击,但判据该按最严的那条写)。不另造第二份实现(§0.6)。
      if (!WEBHOOK_SECRET || !providedSecret || !secretsEqual(providedSecret, WEBHOOK_SECRET)) {
        request.log.warn(
          {
            hasConfig: !!WEBHOOK_SECRET,
            hasProvided: !!providedSecret,
          },
          '[usdt-webhook] unauthorized callback attempt',
        )
        return reply.status(401).send(error(401, 'Webhook 签名校验失败'))
      }

      const parsedParams = callbackParamSchema.safeParse(request.params)
      if (!parsedParams.success) {
        return reply.status(400).send(error(400, '不支持的网络'))
      }

      const parsedBody = callbackBodySchema.safeParse(request.body)
      if (!parsedBody.success) {
        return reply.status(400).send(error(400, parsedBody.error.issues[0]?.message ?? '参数错误'))
      }

      try {
        // P0 资金安全修复(2026-09-06):回调不再信任客户端回传金额,
        // 一律走服务端链上取证(verifyUsdtOnChain)校验地址/金额/确认数后才入账。
        // amountPaid 仅作提示记录,不作为入账依据。
        const result = await confirmUsdtPaymentWithOnChainCheck(
          parsedBody.data.orderId,
          parsedBody.data.txHash,
        )
        request.log.info(
          {
            network: parsedParams.data.network,
            orderId: parsedBody.data.orderId,
            result,
          },
          'USDT 支付回调确认(链上取证)',
        )
        // 取证未通过/确认数不足 → 202,由轮询 worker 复查确认(不阻塞也不误入账)
        if (result.status === 'pending' && result.pendingReason) {
          request.log.info(
            { orderId: parsedBody.data.orderId, reason: result.pendingReason },
            'USDT 回调等待链上确认',
          )
          return reply.status(202).send(success(result))
        }
        return reply.send(success(result))
      } catch (e) {
        const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 500
        request.log.error(e)
        return reply.status(statusCode).send(error(statusCode, (e as Error).message))
      }
    },
  )

  // ===== 5. GET /admin/payment/usdt/orders — 管理员查询所有订单 =====
  server.get(
    '/admin/payment/usdt/orders',
    { preHandler: requireAdmin, config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = adminOrdersQuerySchema.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }

      try {
        const result = await listAllUsdtPayments({
          userId: parsed.data.userId,
          status: parsed.data.status,
          network: parsed.data.network,
          page: parsed.data.page,
          pageSize: parsed.data.pageSize,
        })
        return reply.send(
          success({
            records: result.records,
            total: result.total,
            page: parsed.data.page,
            pageSize: parsed.data.pageSize,
          }),
        )
      } catch (e) {
        request.log.error(e)
        return reply.status(500).send(error(500, '查询订单失败'))
      }
    },
  )

  // ===== 5.1 POST /admin/payment/usdt/orders/:id/verify-tx — 管理员人工核对链上哈希 =====
  // 客服收到用户交易哈希后无需改库：与用户提交入口共用同一条链上取证入账逻辑。
  server.post(
    '/admin/payment/usdt/orders/:id/verify-tx',
    { preHandler: requireAdmin, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsedParams = orderIdParamSchema.safeParse(request.params)
      if (!parsedParams.success) {
        return reply.status(400).send(error(400, parsedParams.error.issues[0]?.message ?? '参数错误'))
      }
      const parsedBody = submitTxBodySchema.safeParse(request.body)
      if (!parsedBody.success) {
        return reply.status(400).send(error(400, parsedBody.error.issues[0]?.message ?? '参数错误'))
      }
      try {
        const result = await verifyUsdtOrderTx(parsedParams.data.id, parsedBody.data.txHash)
        return reply.send(success(result))
      } catch (e) {
        const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 500
        request.log.error(e)
        return reply
          .status(statusCode)
          .send(error(statusCode, (e as Error).message || '核对交易哈希失败'))
      }
    },
  )

  // ===== 5.2 GET /admin/payment/usdt/chain-health — 管理员探测各 EVM 节点连通性 =====
  server.get(
    '/admin/payment/usdt/chain-health',
    { preHandler: requireAdmin, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      try {
        const chains = await probeUsdtChainHealth()
        return reply.send(success({ chains }))
      } catch (e) {
        request.log.error(e)
        return reply.status(500).send(error(500, '节点连通性检测失败'))
      }
    },
  )

  // ===== 6. GET /admin/payment/usdt/config — 管理员查看配置 =====
  server.get(
    '/admin/payment/usdt/config',
    { preHandler: requireAdmin, config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (_request, reply) => {
      try {
        const config = await getUsdtPaymentConfig()
        return reply.send(success(withChainQueryReady(config)))
      } catch (e) {
        _request.log.error(e)
        return reply.status(500).send(error(500, '查询配置失败'))
      }
    },
  )

  // ===== 7. PATCH /admin/payment/usdt/config — 管理员修改配置 =====
  server.patch(
    '/admin/payment/usdt/config',
    { preHandler: requireAdmin, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = configPatchSchema.safeParse(request.body ?? {})
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }

      const userId = request.userId
      if (!userId) return reply.status(401).send(error(401, '未登录'))

      try {
        const config = await setUsdtPaymentConfig(parsed.data, userId)
        return reply.send(success(withChainQueryReady(config)))
      } catch (e) {
        request.log.error(e)
        return reply.status(500).send(error(500, '修改配置失败'))
      }
    },
  )

  // ===== 8. GET /payment/usdt/public-config — 公开:各网络收款方式是否可用(G-944 fail-closed) =====
  // 只回布尔可用性,不回显地址(env 未配置或形态非法 ⇒ available=false,
  // 前端据此隐藏该收款方式;与 createUsdtPayment 的「未配置 500 拒单」同一取向)。
  server.get(
    '/payment/usdt/public-config',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (_request, reply) => {
      try {
        const config = await getUsdtPaymentConfig()
        const enabled = (network: string) => config.supportedNetworks.includes(network)
        return reply.send(
          success({
            networks: {
              TRC20: {
                available:
                  enabled('TRC20') && !!config.trc20Address && isTronAddress(config.trc20Address),
              },
              ERC20: {
                available:
                  enabled('ERC20') && !!config.erc20Address && isErc20Address(config.erc20Address),
              },
              ERC20_USDC: {
                available:
                  enabled('ERC20_USDC') &&
                  !!config.erc20UsdcAddress &&
                  isErc20Address(config.erc20UsdcAddress) &&
                  isErc20UsdcChainQueryConfigured(),
              },
              POLYGON_USDC: {
                available:
                  enabled('POLYGON_USDC') &&
                  !!config.polygonUsdcAddress &&
                  isErc20Address(config.polygonUsdcAddress) &&
                  isPolygonChainQueryConfigured(),
              },
              XLAYER_USDT: {
                available:
                  enabled('XLAYER_USDT') &&
                  !!config.xlayerUsdtAddress &&
                  isErc20Address(config.xlayerUsdtAddress) &&
                  isXLayerChainQueryConfigured(),
              },
              XLAYER_USDC: {
                available:
                  enabled('XLAYER_USDC') &&
                  !!config.xlayerUsdcAddress &&
                  isErc20Address(config.xlayerUsdcAddress) &&
                  isXLayerChainQueryConfigured(),
              },
              BSC_USDT: {
                available:
                  enabled('BSC_USDT') &&
                  !!config.bscUsdtAddress &&
                  isErc20Address(config.bscUsdtAddress) &&
                  isBscChainQueryConfigured(),
              },
              BSC_USDC: {
                available:
                  enabled('BSC_USDC') &&
                  !!config.bscUsdcAddress &&
                  isErc20Address(config.bscUsdcAddress) &&
                  isBscChainQueryConfigured(),
              },
              BASE_USDC: {
                available:
                  enabled('BASE_USDC') &&
                  !!config.baseUsdcAddress &&
                  isErc20Address(config.baseUsdcAddress) &&
                  isBaseChainQueryConfigured(),
              },
              ARBITRUM_USDC: {
                available:
                  enabled('ARBITRUM_USDC') &&
                  !!config.arbitrumUsdcAddress &&
                  isErc20Address(config.arbitrumUsdcAddress) &&
                  isArbitrumChainQueryConfigured(),
              },
              OPTIMISM_USDC: {
                available:
                  enabled('OPTIMISM_USDC') &&
                  !!config.optimismUsdcAddress &&
                  isErc20Address(config.optimismUsdcAddress) &&
                  isOptimismChainQueryConfigured(),
              },
              AVALANCHE_USDC: {
                available:
                  enabled('AVALANCHE_USDC') &&
                  !!config.avalancheUsdcAddress &&
                  isErc20Address(config.avalancheUsdcAddress) &&
                  isAvalancheChainQueryConfigured(),
              },
            },
          }),
        )
      } catch (e) {
        _request.log.error(e)
        return reply.status(500).send(error(500, '查询配置失败'))
      }
    },
  )

  // ===== 9. GET /payment/usdt/public-addresses — 公开:平台各网络收款地址 =====
  // 收款地址本身是公开信息(赞助页也已公示);只回合法地址,env 缺失或形态非法一律 null,
  // 绝不把脏值回显出去(与 public-config 的「坏值不回显」同一取向)。
  server.get(
    '/payment/usdt/public-addresses',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (_request, reply) => {
      try {
        const config = await getUsdtPaymentConfig()
        const trcAddress =
          config.trc20Address && isTronAddress(config.trc20Address) ? config.trc20Address : null
        const ercAddress =
          config.erc20Address && isErc20Address(config.erc20Address) ? config.erc20Address : null
        const erc20UsdcAddress =
          config.erc20UsdcAddress && isErc20Address(config.erc20UsdcAddress)
            ? config.erc20UsdcAddress
            : null
        const polygonUsdcAddress =
          config.polygonUsdcAddress && isErc20Address(config.polygonUsdcAddress)
            ? config.polygonUsdcAddress
            : null
        const xlayerUsdtAddress =
          config.xlayerUsdtAddress && isErc20Address(config.xlayerUsdtAddress)
            ? config.xlayerUsdtAddress
            : null
        const xlayerUsdcAddress =
          config.xlayerUsdcAddress && isErc20Address(config.xlayerUsdcAddress)
            ? config.xlayerUsdcAddress
            : null
        const bscUsdtAddress =
          config.bscUsdtAddress && isErc20Address(config.bscUsdtAddress)
            ? config.bscUsdtAddress
            : null
        const bscUsdcAddress =
          config.bscUsdcAddress && isErc20Address(config.bscUsdcAddress)
            ? config.bscUsdcAddress
            : null
        const baseUsdcAddress =
          config.baseUsdcAddress && isErc20Address(config.baseUsdcAddress)
            ? config.baseUsdcAddress
            : null
        const arbitrumUsdcAddress =
          config.arbitrumUsdcAddress && isErc20Address(config.arbitrumUsdcAddress)
            ? config.arbitrumUsdcAddress
            : null
        const optimismUsdcAddress =
          config.optimismUsdcAddress && isErc20Address(config.optimismUsdcAddress)
            ? config.optimismUsdcAddress
            : null
        const avalancheUsdcAddress =
          config.avalancheUsdcAddress && isErc20Address(config.avalancheUsdcAddress)
            ? config.avalancheUsdcAddress
            : null
        return reply.send(
          success({
            networks: {
              TRC20: {
                address: trcAddress,
                contract: USDT_CONTRACT_ADDRESSES.TRC20,
                explorer: 'https://tronscan.org/#/address/',
              },
              ERC20: {
                address: ercAddress,
                contract: USDT_CONTRACT_ADDRESSES.ERC20,
                explorer: 'https://etherscan.io/address/',
              },
              ERC20_USDC: {
                address: erc20UsdcAddress,
                contract: USDC_CONTRACT_ADDRESSES.ERC20,
                explorer: 'https://etherscan.io/address/',
              },
              POLYGON_USDC: {
                address: polygonUsdcAddress,
                contract: USDC_CONTRACT_ADDRESSES.POLYGON,
                explorer: 'https://polygonscan.com/address/',
              },
              XLAYER_USDT: {
                address: xlayerUsdtAddress,
                contract: XLAYER_CONTRACT_ADDRESSES.USDT0,
                explorer: 'https://www.oklink.com/x-layer/address/',
              },
              XLAYER_USDC: {
                address: xlayerUsdcAddress,
                contract: XLAYER_CONTRACT_ADDRESSES.USDC,
                explorer: 'https://www.oklink.com/x-layer/address/',
              },
              BSC_USDT: {
                address: bscUsdtAddress,
                contract: BSC_CONTRACT_ADDRESSES.USDT,
                explorer: 'https://bscscan.com/address/',
              },
              BSC_USDC: {
                address: bscUsdcAddress,
                contract: BSC_CONTRACT_ADDRESSES.USDC,
                explorer: 'https://bscscan.com/address/',
              },
              BASE_USDC: {
                address: baseUsdcAddress,
                contract: BASE_CONTRACT_ADDRESSES.USDC,
                explorer: 'https://basescan.org/address/',
              },
              ARBITRUM_USDC: {
                address: arbitrumUsdcAddress,
                contract: ARBITRUM_CONTRACT_ADDRESSES.USDC,
                explorer: 'https://arbiscan.io/address/',
              },
              OPTIMISM_USDC: {
                address: optimismUsdcAddress,
                contract: OPTIMISM_CONTRACT_ADDRESSES.USDC,
                explorer: 'https://optimistic.etherscan.io/address/',
              },
              AVALANCHE_USDC: {
                address: avalancheUsdcAddress,
                contract: AVALANCHE_CONTRACT_ADDRESSES.USDC,
                explorer: 'https://snowtrace.io/address/',
              },
            },
          }),
        )
      } catch (e) {
        _request.log.error(e)
        return reply.status(500).send(error(500, '查询收款地址失败'))
      }
    },
  )
}

export default paymentUsdtRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
