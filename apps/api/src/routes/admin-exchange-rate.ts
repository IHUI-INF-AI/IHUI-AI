// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { dbRead } from '../db/index.js'
import { requireAdmin } from '../plugins/require-permission.js'
import { success, error, emptyToUndefined } from '../utils/response.js'
import { zhsExchangeRate } from '@ihui/database'
import {
  findExchangeRates,
  findRate,
  createExchangeRate,
  updateExchangeRate,
  deleteExchangeRate,
} from '../db/exchange-rate-queries.js'
// 实时汇率快照(2026-11-14 立):展示层换算唯一出口,与静态库表 CRUD 并存
import { getFxQuote, getFxSnapshot } from '../services/fx-rate-service.js'

const idParamSchema = z.object({ id: z.coerce.number().int().positive() })

const listQuerySchema = z.object({
  page: z.transform((v) => emptyToUndefined(v)).pipe(z.coerce.number().min(1).default(1)),
  pageSize: z
    .transform((v) => emptyToUndefined(v))
    .pipe(z.coerce.number().min(1).max(100).default(20)),
  status: z
    .transform((v) => emptyToUndefined(v))
    .pipe(z.coerce.number().int().min(0).max(1).optional()),
})

const createSchema = z.object({
  fromCurrency: z.string().min(1).max(20),
  toCurrency: z.string().min(1).max(20),
  rate: z.number().positive(),
  status: z.number().int().min(0).max(1).optional(),
})

const updateSchema = z.object({
  fromCurrency: z.string().min(1).max(20).optional(),
  toCurrency: z.string().min(1).max(20).optional(),
  rate: z.number().positive().optional(),
  status: z.number().int().min(0).max(1).optional(),
})

const rateQuerySchema = z.object({
  from: z.string().min(1).max(20),
  to: z.string().min(1).max(20),
})

/** 公共路由：查询汇率（不需要管理员权限） */
export const exchangeRatePublicRoutes: FastifyPluginAsync = async (server) => {
  // GET /exchange-rates/live — 实时汇率快照(USD/CNY/USDT)
  // 供前端「美元 / 人民币 / USDT 一键切换」按即时汇率换算;上游全挂时返回兜底值并标 stale。
  server.get('/exchange-rates/live', async (_request, reply) => {
    return reply.send(success(await getFxSnapshot()))
  })

  // GET /exchange-rates/rate?from=USD&to=CNY — 查询两个货币之间的汇率
  // 2026-12-12:优先走实时快照(CNY/USD/USDT),静态表只给其他币种兜底。
  server.get('/exchange-rates/rate', async (request, reply) => {
    const parsed = rateQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const quote = await getFxQuote(parsed.data.from, parsed.data.to)
    if (quote) {
      return reply.send(
        success({
          fromCurrency: quote.base,
          toCurrency: quote.quote,
          rate: quote.rate,
          inverse: quote.inverse,
          source: quote.source,
          asOf: quote.asOf,
          stale: quote.stale,
          kind: quote.kind,
          disclaimer: '参考汇率，非交易报价',
        }),
      )
    }
    const item = await findRate(parsed.data.from, parsed.data.to)
    if (!item) return reply.status(404).send(error(404, '未找到该货币对的汇率'))
    return reply.send(
      success({
        ...item,
        inverse: item.rate > 0 ? Math.round((1 / item.rate) * 1e6) / 1e6 : null,
        source: 'db:zhs_exchange_rate',
        asOf: null,
        stale: true,
        kind: 'reference',
        disclaimer: '参考汇率，非交易报价',
      }),
    )
  })

  // GET /exchange-rates/convert?from=USD&to=CNY&amount=100 — 汇率换算
  server.get('/exchange-rates/convert', async (request, reply) => {
    const parsed = z
      .object({
        from: z.string().min(1).max(20),
        to: z.string().min(1).max(20),
        amount: z.coerce.number().positive().max(1e12),
      })
      .safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const quote = await getFxQuote(parsed.data.from, parsed.data.to)
    if (quote) {
      return reply.send(
        success({
          from: quote.base,
          to: quote.quote,
          rate: quote.rate,
          inverse: quote.inverse,
          amount: parsed.data.amount,
          converted: Math.round(parsed.data.amount * quote.rate * 1e6) / 1e6,
          source: quote.source,
          asOf: quote.asOf,
          stale: quote.stale,
          kind: quote.kind,
          disclaimer: '参考汇率，非交易报价',
        }),
      )
    }
    const item = await findRate(parsed.data.from, parsed.data.to)
    if (!item) return reply.status(404).send(error(404, '未找到该货币对的汇率'))
    const converted = parsed.data.amount * item.rate
    return reply.send(
      success({
        from: parsed.data.from,
        to: parsed.data.to,
        rate: item.rate,
        inverse: item.rate > 0 ? Math.round((1 / item.rate) * 1e6) / 1e6 : null,
        amount: parsed.data.amount,
        converted: Math.round(converted * 1e6) / 1e6,
        source: 'db:zhs_exchange_rate',
        asOf: null,
        stale: true,
        kind: 'reference',
        disclaimer: '参考汇率，非交易报价',
      }),
    )
  })
}

/** 管理路由：CRUD */
export const adminExchangeRateRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  // GET /exchange-rates — 列表
  server.get('/exchange-rates', async (request, reply) => {
    const parsed = listQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const result = await findExchangeRates(parsed.data)
    return reply.send(success(result))
  })

  // GET /exchange-rates/:id — 详情
  server.get('/exchange-rates/:id', async (request, reply) => {
    const parsedParams = idParamSchema.safeParse(request.params)
    if (!parsedParams.success) {
      return reply.status(400).send(error(400, parsedParams.error.issues[0]?.message ?? '参数错误'))
    }
    const [row] = await dbRead
      .select()
      .from(zhsExchangeRate)
      .where(eq(zhsExchangeRate.id, parsedParams.data.id))
      .limit(1)
    if (!row) return reply.status(404).send(error(404, '汇率记录不存在'))
    return reply.send(success(row))
  })

  // POST /exchange-rates — 创建
  server.post('/exchange-rates', async (request, reply) => {
    const parsed = createSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const item = await createExchangeRate(parsed.data)
    return reply.status(201).send(success(item))
  })

  // PUT /exchange-rates/:id — 更新
  server.put('/exchange-rates/:id', async (request, reply) => {
    const parsedParams = idParamSchema.safeParse(request.params)
    if (!parsedParams.success) {
      return reply.status(400).send(error(400, parsedParams.error.issues[0]?.message ?? '参数错误'))
    }
    const parsed = updateSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const item = await updateExchangeRate(parsedParams.data.id, parsed.data)
    if (!item) return reply.status(404).send(error(404, '汇率记录不存在'))
    return reply.send(success(item))
  })

  // DELETE /exchange-rates/:id — 删除
  server.delete('/exchange-rates/:id', async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const ok = await deleteExchangeRate(parsed.data.id)
    if (!ok) return reply.status(404).send(error(404, '汇率记录不存在'))
    return reply.send(success({ deleted: true }))
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
