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
import { getFxQuote, getFxSnapshot, getFxRefreshError } from '../services/fx-rate-service.js'
import { getFxHistory } from '../services/fx-history-service.js'
import { listFxCurrencies } from '../services/fx-currencies.js'

const idParamSchema = z.object({ id: z.coerce.number().int().positive() })

/** 币种代码归一：去空白、转大写、只允许 3~10 位字母数字（USDT 4 位，ISO 法币 3 位） */
const currencyCodeSchema = z
  .string()
  .min(1)
  .max(10)
  .transform((v) => v.trim().toUpperCase())
  .refine((v) => /^[A-Z0-9]{3,10}$/.test(v), '币种代码不合法')

function setFxCache(reply: { header: (name: string, value: string) => unknown }, seconds: number): void {
  reply.header(
    'Cache-Control',
    `public, max-age=${seconds}, s-maxage=${seconds}, stale-while-revalidate=300`,
  )
}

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
  fromCurrency: currencyCodeSchema,
  toCurrency: currencyCodeSchema,
  rate: z.number().positive().max(1e6),
  status: z.number().int().min(0).max(1).optional(),
})

const updateSchema = z.object({
  fromCurrency: currencyCodeSchema.optional(),
  toCurrency: currencyCodeSchema.optional(),
  rate: z.number().positive().max(1e6).optional(),
  status: z.number().int().min(0).max(1).optional(),
})

const rateQuerySchema = z.object({
  from: currencyCodeSchema,
  to: currencyCodeSchema,
})

const historyQuerySchema = z.object({
  from: currencyCodeSchema,
  to: currencyCodeSchema,
  days: z.coerce.number().int().min(7).max(365).default(30),
})

function round6(v: number): number {
  return Math.round(v * 1e6) / 1e6
}

/**
 * 静态表兜底：先查正向，再查反向。
 *
 * 背景：后台只录了 `CNY→USD` 时，用户查 `USD→CNY` 原先会 404；反向命中后取倒数，
 * 保证同一份配置两个方向都能用。只用于展示兜底，不用于交易。
 */
async function findRateWithInverse(
  from: string,
  to: string,
): Promise<{ rate: number; inverse: number | null; source: string } | null> {
  const direct = await findRate(from, to)
  if (direct) {
    const rate = Number(direct.rate)
    return { rate, inverse: rate > 0 ? round6(1 / rate) : null, source: 'db:zhs_exchange_rate' }
  }
  const reverse = await findRate(to, from)
  if (reverse) {
    const reverseRate = Number(reverse.rate)
    if (reverseRate > 0) {
      return {
        rate: round6(1 / reverseRate),
        inverse: reverseRate,
        source: 'db:zhs_exchange_rate:inverse',
      }
    }
  }
  return null
}

/** 公共路由：查询汇率（不需要管理员权限） */
export const exchangeRatePublicRoutes: FastifyPluginAsync = async (server) => {
  // GET /exchange-rates/live — 实时汇率快照(26 法币 + USDT)
  // 供前端「美元 / 人民币 / USDT 一键切换」按即时汇率换算;上游全挂时返回兜底值并标 stale。
  server.get('/exchange-rates/live', async (_request, reply) => {
    setFxCache(reply, 60)
    return reply.send(success(await getFxSnapshot()))
  })

  // GET /exchange-rates/currencies — 参考币种元数据(中文名/符号/小数位)
  // 只服务展示;真实兑换仍需持牌通道。
  server.get('/exchange-rates/currencies', async (_request, reply) => {
    setFxCache(reply, 3600)
    return reply.send(success({ list: listFxCurrencies() }))
  })

  // GET /exchange-rates/status — 运维/前端诊断:当前快照是否降级、哪个源、多久前生效
  server.get('/exchange-rates/status', async (_request, reply) => {
    setFxCache(reply, 60)
    const snap = await getFxSnapshot()
    return reply.send(
      success({
        effectiveAt: snap.effectiveAt,
        fetchedAt: snap.fetchedAt,
        ageSeconds: snap.ageSeconds,
        marketStatus: snap.marketStatus,
        stale: snap.stale,
        staleReasons: snap.staleReasons,
        sourceDivergencePercent: snap.sourceDivergencePercent,
        sources: snap.sources,
        refreshing: snap.refreshing,
        lastRefreshError: getFxRefreshError(),
      }),
    )
  })

  // GET /exchange-rates/history?from=USD&to=CNY&days=30 — 日线参考汇率
  // 2026-12-12：只做展示走势；没有 ECB 历史覆盖的币种返回 404，页面提示暂无。
  server.get('/exchange-rates/history', async (request, reply) => {
    setFxCache(reply, 3600)
    const parsed = historyQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const data = await getFxHistory(parsed.data.from, parsed.data.to, parsed.data.days)
    if (!data) {
      return reply.status(404).send(error(404, '该币种对暂无历史参考'))
    }
    return reply.send(success(data))
  })
  // GET /exchange-rates/rate?from=USD&to=CNY — 查询两个货币之间的汇率
  // 2026-12-12:优先走实时快照(26 法币 + USDT),静态表只给其他币种兜底。
  server.get('/exchange-rates/rate', async (request, reply) => {
    setFxCache(reply, 60)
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
          effectiveAt: quote.effectiveAt,
          asOf: quote.asOf,
          ageSeconds: quote.ageSeconds,
          marketStatus: quote.marketStatus,
          stale: quote.stale,
          staleReasons: quote.staleReasons,
          kind: quote.kind,
          disclaimer: '参考汇率，非交易报价',
        }),
      )
    }
    const fallback = await findRateWithInverse(parsed.data.from, parsed.data.to)
    if (!fallback) return reply.status(404).send(error(404, '未找到该货币对的汇率'))
    return reply.send(
      success({
        fromCurrency: parsed.data.from,
        toCurrency: parsed.data.to,
        rate: fallback.rate,
        inverse: fallback.inverse,
        source: fallback.source,
        effectiveAt: null,
        asOf: null,
        ageSeconds: null,
        marketStatus: 'unknown',
        stale: true,
        staleReasons: ['source_fallback'],
        kind: 'reference',
        disclaimer: '参考汇率，非交易报价',
      }),
    )
  })

  // GET /exchange-rates/convert?from=USD&to=CNY&amount=100 — 汇率换算
  server.get('/exchange-rates/convert', async (request, reply) => {
    setFxCache(reply, 30)
    const parsed = z
      .object({
        from: currencyCodeSchema,
        to: currencyCodeSchema,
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
          effectiveAt: quote.effectiveAt,
          asOf: quote.asOf,
          ageSeconds: quote.ageSeconds,
          marketStatus: quote.marketStatus,
          stale: quote.stale,
          staleReasons: quote.staleReasons,
          kind: quote.kind,
          disclaimer: '参考汇率，非交易报价',
        }),
      )
    }
    const fallback = await findRateWithInverse(parsed.data.from, parsed.data.to)
    if (!fallback) return reply.status(404).send(error(404, '未找到该货币对的汇率'))
    return reply.send(
      success({
        from: parsed.data.from,
        to: parsed.data.to,
        rate: fallback.rate,
        inverse: fallback.inverse,
        amount: parsed.data.amount,
        converted: Math.round(parsed.data.amount * fallback.rate * 1e6) / 1e6,
        source: fallback.source,
        effectiveAt: null,
        asOf: null,
        ageSeconds: null,
        marketStatus: 'unknown',
        stale: true,
        staleReasons: ['source_fallback'],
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
