// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { requireAuth } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import {
  PaperTradingError,
  getPaperAccountState,
  markPaperSchedulerStarted,
  markPaperSchedulerTick,
  openPaperAccount,
  resetPaperAccount,
  runDuePaperAccounts,
  runPaperTradingCycle,
  setPaperAutoEnabled,
} from '../services/paper-trading-service.js'
import { fetchPaperLiveMarket } from '../services/paper-trading-market.js'

const settingsSchema = z.object({
  autoEnabled: z.boolean(),
})

function fail(request: FastifyRequest, reply: FastifyReply, e: unknown, label: string) {
  if (e instanceof PaperTradingError) {
    return reply.status(e.statusCode).send(error(e.statusCode, e.message, e.code))
  }
  request.log.error({ err: e }, label)
  return reply.status(500).send(error(500, '服务暂时不可用，请稍后重试'))
}

export const paperTradingRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAuth)

  server.get('/account', async (request, reply) => {
    try {
      return reply.send(success(await getPaperAccountState(request.userId!)))
    } catch (e) {
      return fail(request, reply, e, 'paper trading state failed')
    }
  })

  server.get('/market', async (request, reply) => {
    try {
      return reply.send(success(await fetchPaperLiveMarket()))
    } catch (e) {
      return fail(request, reply, e, 'paper trading live market failed')
    }
  })

  server.post('/open', async (request, reply) => {
    try {
      return reply.status(201).send(success(await openPaperAccount(request.userId!)))
    } catch (e) {
      return fail(request, reply, e, 'paper trading open failed')
    }
  })

  server.post(
    '/run',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      try {
        const result = await runPaperTradingCycle(request.userId!, { force: true, auto: false })
        return reply.send(success(result))
      } catch (e) {
        return fail(request, reply, e, 'paper trading run failed')
      }
    },
  )

  server.patch('/settings', async (request, reply) => {
    const parsed = settingsSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const account = await setPaperAutoEnabled(request.userId!, parsed.data.autoEnabled)
      return reply.send(success({ account }))
    } catch (e) {
      return fail(request, reply, e, 'paper trading settings failed')
    }
  })

  server.post(
    '/reset',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      try {
        return reply.send(success(await resetPaperAccount(request.userId!)))
      } catch (e) {
        return fail(request, reply, e, 'paper trading reset failed')
      }
    },
  )

  // 自动托管：后台每 60 秒扫描开启托管且到点的模拟盘账户，持久化到数据库；
  // 关闭页面、重启服务或重新部署后都会自动恢复，只有用户手动关闭才停止。
  let timer: ReturnType<typeof setInterval> | null = null
  let ticking = false
  server.addHook('onReady', async () => {
    if (process.env.NODE_ENV === 'test' || process.env.PAPER_TRADING_SCHEDULER === 'off') return
    markPaperSchedulerStarted()
    const tick = async () => {
      if (ticking) return
      ticking = true
      const startedAt = Date.now()
      let total = 0
      try {
        for (let batch = 0; batch < 10; batch += 1) {
          const ran = await runDuePaperAccounts(50)
          total += ran
          if (ran < 50) break
        }
        if (total > 0) server.log.info({ ran: total }, '[paper-trading] auto cycle completed')
      } catch (e) {
        server.log.warn({ err: e }, '[paper-trading] auto cycle failed')
      } finally {
        markPaperSchedulerTick(total, Date.now() - startedAt)
        ticking = false
      }
    }
    void tick()
    timer = setInterval(() => {
      void tick()
    }, 60_000)
    timer.unref?.()
    server.log.info('[paper-trading] auto custodian scheduler started')
  })
  server.addHook('onClose', async () => {
    if (timer) clearInterval(timer)
    timer = null
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
