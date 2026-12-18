// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 · 变现路径的上架草案（2026-12-17 立）。
 *
 * 路径（index.ts 用 prefix:'/api/master' 注册 → 最终 /api/master/monetize-draft）：
 *  - POST /monetize-draft 把老板的产物清单 + 在编/上架数字交给模型，要一份可直接复制上架的草案。
 *  - GET  /monetize-metrics 读回老板手工记的上架后真实数据（曝光/咨询/成交/收入）。
 *  - PUT  /monetize-metrics 覆盖保存同一份真实数据（清洗判据在 @ihui/shared/master 单一真相源）。
 *
 * 设计：
 *  - 复用 subagents-extended-routes 的 callAiService / safeParseLlmJson（同一份 LLM 调用与
 *    解析实现，不另抄一份超时/围栏剥离逻辑）。
 *  - 模型没回来 / 超时 / stub / 返回脏 JSON 一律返回 200 + `{ draft: null }`，由前端提示
 *    「没生成出来，再试一次」，不拿半成品冒充草案。
 *  - 只生成文案与定价建议，不落库、不上架、不收款 —— 对外动作仍由老板在页面上确认。
 *  - 鉴权复用 plugins/auth 的 authenticate（同 subagents-extended 模式）。
 */

import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'

import { authenticate } from '../plugins/auth.js'
import { success, error } from '../utils/response.js'
import { MONETIZE_DRAFT_SYSTEM_PROMPT, normalizeListingDraft } from '../utils/monetize-draft.js'
import { callAiService, safeParseLlmJson } from './subagents-extended-routes.js'
import {
  findUserPreferences,
  upsertUserPreference,
  USER_PREFERENCE_GROUPS,
} from '../db/user-preferences-queries.js'
import {
  LISTING_METRICS_MAX,
  normalizeListingMetrics,
  type ListingMetricsStore,
} from '@ihui/shared/master/listing-metrics'

const METRICS_GROUP = USER_PREFERENCE_GROUPS.masterMonetizeMetrics
const METRICS_KEY = 'store'

/** 请求体只收面板现读到的真实数字与产物名，拒绝多余的猜测字段。 */
const monetizeDraftSchema = z.object({
  artifacts: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        kind: z.string().trim().max(24).optional(),
      }),
    )
    .max(10)
    .optional(),
  /** 老板在产物清单里点名主推的那一份；不给就由模型自己挑。 */
  focusName: z.string().trim().min(1).max(120).optional(),
  staffTotal: z.number().int().min(0).max(100000).optional(),
  published: z.number().int().min(0).max(100000).optional(),
  pending: z.number().int().min(0).max(100000).optional(),
})

export const masterMonetizeRoutes: FastifyPluginAsync = async (server) => {
  const requireAuth = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      const message = (e as Error).message || '操作失败,请稍后重试'
      return reply.status(statusCode).send(error(statusCode, message))
    }
  }

  server.post('/monetize-draft', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return

    const parsed = monetizeDraftSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    const llmText = await callAiService(
      MONETIZE_DRAFT_SYSTEM_PROMPT,
      JSON.stringify(parsed.data),
      20_000,
    )
    const draft = llmText ? normalizeListingDraft(safeParseLlmJson<unknown>(llmText)) : null
    return reply.send(success({ draft }))
  })

  /** 读回老板手工记的上架后真实数据；没记过就返回空 store（不伪造条目）。 */
  server.get('/monetize-metrics', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return

    const { list } = await findUserPreferences(request.userId, METRICS_GROUP)
    const raw = list.find((item) => item.key === METRICS_KEY)?.value ?? null
    const store: ListingMetricsStore = normalizeListingMetrics(raw)
    return reply.send(success({ store }))
  })

  /**
   * 覆盖保存真实数据（整份 store 提交，清洗/去重/限长都在 shared 的 normalizeListingMetrics）。
   * 只存老板亲手填的数字；不做估算、不替老板对外动作。
   */
  server.put('/monetize-metrics', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return

    const parsed = z.object({ store: z.unknown() }).safeParse(request.body ?? {})
    if (!parsed.success || parsed.data.store === undefined) {
      return reply.status(400).send(error(400, '缺少要保存的上架数据'))
    }
    try {
      if (JSON.stringify(parsed.data.store ?? null).length > 60_000) {
        return reply
          .status(400)
          .send(error(400, `上架数据太多：最多保留 ${LISTING_METRICS_MAX} 条在售记录`))
      }
    } catch {
      return reply.status(400).send(error(400, '上架数据格式不对'))
    }
    const store = normalizeListingMetrics(parsed.data.store)
    await upsertUserPreference(request.userId, METRICS_GROUP, METRICS_KEY, JSON.stringify(store))
    return reply.send(success({ store }))
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
