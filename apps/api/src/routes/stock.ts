// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { errorMessage } from '@ihui/shared/utils/error-messages'
import type { FastifyInstance, FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { success, error } from '../utils/response.js'
import { checkAuth } from '../plugins/auth.js'
import {
  executeStockAnalysis,
  getTokenBalance,
  getStockHistory,
} from '../services/stock-service.js'
import {
  GlobalStockDataError,
  getGlobalStockOverview,
  listGlobalStocks,
  searchGlobalStocks,
  type GlobalStockMarketKey,
  type GlobalStockSort,
} from '../services/global-stock-service.js'

const marketKeys = ['cn', 'hk', 'us', 'jp', 'kr', 'tw', 'uk', 'de', 'otc'] as const
const marketSorts = [
  'change',
  'price',
  'volume',
  'amount',
  'turnover',
  'amplitude',
  'marketCap',
] as const

const marketListSchema = z.object({
  market: z.enum(marketKeys),
  sort: z.enum(marketSorts).optional(),
  order: z.enum(['asc', 'desc']).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
})

const marketSearchSchema = z.object({
  q: z.string().trim().min(1).max(40),
  limit: z.coerce.number().int().min(1).max(20).default(12),
})

function marketFailure(reply: import('fastify').FastifyReply, err: unknown) {
  const msg = errorMessage(err)
  const statusCode = err instanceof GlobalStockDataError ? 503 : 500
  return reply.status(statusCode).send(error(statusCode, msg))
}

const analysisSchema = z.object({
  symbol: z.string().min(1).max(20),
  question: z.string().min(1).max(2000),
  conversationId: z.string().optional(),
})

const historySchema = z.object({
  symbol: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

const stockRoutes: FastifyPluginAsync = async (server: FastifyInstance) => {
  // AI 积分余额查询
  server.get('/token-balance', async (req, reply) => {
    if (!(await checkAuth(req, reply))) return
    const result = await getTokenBalance(server.tokenBalance, req.userId)
    return reply.send(success(result))
  })

  // Stock 分析（POST）
  server.post('/analyse', async (req, reply) => {
    if (!(await checkAuth(req, reply))) return
    const body = analysisSchema.parse(req.body)
    try {
      const result = await executeStockAnalysis(
        { ...body, userId: req.userId },
        server.tokenBalance,
      )
      return reply.status(201).send(success(result))
    } catch (err) {
      const msg = errorMessage(err)
      const statusCode = /智汇值不足|积分不足|扣费失败/.test(msg) ? 402 : 400
      return reply.status(statusCode).send(error(statusCode, msg))
    }
  })

  // 历史记录查询
  server.get('/history', async (req, reply) => {
    if (!(await checkAuth(req, reply))) return
    const query = historySchema.parse(req.query)
    const result = await getStockHistory(
      query.symbol ?? null,
      query.page,
      query.pageSize,
      req.userId,
    )
    return reply.send(success(result))
  })

  // 全球真实股票行情总览（公开免费行情，无需登录）
  server.get('/market/overview', async (_req, reply) => {
    try {
      return reply.send(success(await getGlobalStockOverview()))
    } catch (err) {
      return marketFailure(reply, err)
    }
  })

  // 全球真实股票榜单（按市场、涨跌幅/成交额等排序）
  server.get('/market/list', async (req, reply) => {
    const query = marketListSchema.parse(req.query)
    try {
      const result = await listGlobalStocks({
        market: query.market as GlobalStockMarketKey,
        sort: query.sort as GlobalStockSort | undefined,
        order: query.order,
        page: query.page,
        pageSize: query.pageSize,
      })
      return reply.send(success(result))
    } catch (err) {
      return marketFailure(reply, err)
    }
  })

  // 全球真实股票搜索（输入代码或名称，返回对应市场实时报价）
  server.get('/market/search', async (req, reply) => {
    const query = marketSearchSchema.parse(req.query)
    try {
      return reply.send(success(await searchGlobalStocks(query.q, query.limit)))
    } catch (err) {
      return marketFailure(reply, err)
    }
  })

  // Stock WebSocket 端点（流式分析）
  // 注：WS 流式实现已注册在 plugins/ws-ai.ts 中，端点为 /ws/stock/stream
  //     客户端发送 { symbol, question }，服务端流式推送分析结果
}

export default stockRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
