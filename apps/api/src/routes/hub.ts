// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 个人中枢路由(2026-11-30 立,个人智能体批次 0/1a)。
//
// 路由前缀由主控注册为 /api/hub(文件内写相对路径):
//   - GET  /inbox       只读库里的工作项,按四档分组返回(不写库)
//   - POST /inbox/sync  读 super-agent 面板 → 幂等投影进 work_items → 返回分组
//   - POST /turn        统一入口:一句人话 → 组装触发 → 引擎接单 → 立刻投影并回卡片
//
// 为什么读与同步分成两个端点:GET 不该有副作用(缓存、重试、并发都按幂等读处理);
// 投影是一次写,放 POST 才能被显式调用、被门禁重复调用来验幂等。
//
// turn 的去向分流(批次 1b):
//   self    自己做    → 引擎按 explicit 接单派工
//   record  只记一笔  → 不建票,落一行已归档的笔记工作项
//   defer   先压着    → 不建票,落一行待办的笔记工作项(留在 idle 档)
//   cloud   交给云机  → 识别但拒绝(批次 2 才有云机),绝不偷偷本地跑
// 分档只走规则表(见 services/hub-intent.ts),零模型、每条命中都带命中词,能被基准集校准。
//
// 鉴权面(AGENTS §5):整棵子树 preHandler 强制登录;归属只来自令牌主体,
// 请求体里没有 ownerUserId 这个键位,别人的行既读不到也写不动。

import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { authenticate } from '../plugins/auth.js'
import { error, success } from '../utils/response.js'
import { buildResponseSchema } from '../utils/api-schemas.js'
import { dispatchStartedWork, superAgentHost } from '../services/super-agent-pump-service.js'
import { groupInbox } from '../services/work-item-projector.js'
import {
  listOwnerWorkItems,
  createNoteWorkItem,
  markWorkItemRead,
  syncOwnerWorkItems,
} from '../services/work-item-inbox-service.js'
import {
  HUB_TURN_CHANNELS,
  HUB_TURN_CLIENT_ID_MAX,
  HUB_TURN_TEXT_MAX,
  InvalidHubTurn,
  buildHubTrigger,
} from '../services/hub-turn.js'
import { classifyHubIntent } from '../services/hub-intent.js'

const turnSchema = z.object({
  text: z.string().min(1).max(HUB_TURN_TEXT_MAX),
  channel: z.enum(HUB_TURN_CHANNELS).optional(),
  clientTurnId: z.string().min(1).max(HUB_TURN_CLIENT_ID_MAX).optional(),
  threadId: z.string().min(1).max(200).optional(),
})

/** 入口拒绝文案:只说"这句话哪里不合规",不回内部实现。 */
const TURN_REFUSALS: Record<InvalidHubTurn['reason'], string> = {
  empty_text: '这句话是空的,先写点要办的事',
  text_too_long: `一句话最长 ${HUB_TURN_TEXT_MAX} 字,超出的请拆成两件事再说`,
  client_id_too_long: '轮次号过长,换一个短一点的',
}

export const hubRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      const message = (e as Error).message || '操作失败,请稍后重试'
      return reply.status(statusCode).send(error(statusCode, message))
    }
  })

  // GET /inbox - 只读收件箱。库里没有行就是空分组,不回 404:
  // "今天没事"和"还没同步过"对用户是同一件事,端上据 counts.total 自行区分文案。
  server.get(
    '/inbox',
    {
      schema: {
        summary: '读取个人中枢收件箱(只读)',
        tags: ['hub'],
        response: buildResponseSchema(401),
      },
    },
    async (request, reply) => {
      const rows = await listOwnerWorkItems(request.userId!)
      return reply.send(success(groupInbox(rows)))
    },
  )

  // POST /inbox/sync - 读面板并投影。幂等:同一批工单重复调用只更新派生列,
  // 不新增行、不重置已读、不漂移建单时间。
  server.post(
    '/inbox/sync',
    {
      schema: {
        summary: '把 super-agent 工单投影进工作项收件箱(幂等)',
        tags: ['hub'],
        response: buildResponseSchema(401),
      },
    },
    async (request, reply) => {
      const ownerUserId = request.userId!
      const panel = superAgentHost.panel(ownerUserId)
      const { rows, skippedForeign } = await syncOwnerWorkItems(ownerUserId, panel.tickets)
      if (skippedForeign > 0) {
        // 不把别人的票号回显给调用方,只记服务端日志。
        request.log.warn(
          { skippedForeign, ownerUserId },
          '[hub] 投影跳过归属不符的工单:同一 ticket_id 已属于其他主体',
        )
      }
      return reply.send(success(groupInbox(rows)))
    },
  )

  // POST /turn - 统一入口。一句话进来:建票、派单、投影、回卡片,一步到底。
  //
  // 幂等由 clientTurnId 兜:同一个 id 重发,引擎回 duplicate,不建第二张票,
  // 收件箱也不会多出一行(投影的冲突键就是 ticket_id)。
  server.post(
    '/turn',
    {
      schema: {
        summary: '个人中枢统一入口:一句话交成一件工作项',
        tags: ['hub'],
        response: buildResponseSchema(400, 401),
      },
    },
    async (request, reply) => {
      const ownerUserId = request.userId!
      const parsed = turnSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }

      const built = (() => {
        try {
          return { ok: true as const, trigger: buildHubTrigger(parsed.data, { ownerUserId }) }
        } catch (e) {
          if (e instanceof InvalidHubTurn) return { ok: false as const, reason: e.reason }
          throw e
        }
      })()
      if (!built.ok) {
        return reply.status(400).send(error(400, TURN_REFUSALS[built.reason]))
      }

      const trigger = built.trigger
      const channel = parsed.data.channel ?? 'web'
      const intent = classifyHubIntent(trigger.text)

      // 云机还没接上:识别出来,但绝不"偷偷本地跑"。偷偷跑等于让人以为活干在云上,
      // 实际占了本机槽位,是比报错更坏的体验。
      if (intent.destination === 'cloud') {
        return reply
          .status(409)
          .send(
            error(
              409,
              '云工作机还没接上(批次 2)。这句话没派单:要现在就跑,去掉云机相关字样;要留着回头办,加一句"先压着"。',
            ),
          )
      }

      // 记一笔 / 先压着:不建引擎票,落一行笔记工作项,马上能在收件箱里看见。
      if (intent.destination === 'record' || intent.destination === 'defer') {
        const note = await createNoteWorkItem({
          ownerUserId,
          // 幂等键就是入口那句的轮次号:同一轮重发只落一行。
          noteKey: trigger.id.slice(`hub:${ownerUserId}:`.length),
          text: trigger.text,
          channel,
          kind: intent.destination,
        })
        const rows = await listOwnerWorkItems(ownerUserId)
        return reply.send(
          success({
            disposition: intent.destination === 'record' ? 'noted' : 'deferred',
            reason: intent.reason,
            destination: intent.destination,
            matched: intent.matched,
            ticketId: null,
            item: note,
            counts: groupInbox(rows).counts,
            dispatched: [],
          }),
        )
      }

      const result = superAgentHost.receive(trigger, ownerUserId)
      // 只有真接单才拉工人;duplicate / paused / filtered / recorded 都不该占槽。
      const dispatched = result.disposition === 'accepted' ? await dispatchStartedWork() : []

      const { rows, skippedForeign } = await syncOwnerWorkItems(
        ownerUserId,
        superAgentHost.panel(ownerUserId).tickets,
      )
      if (skippedForeign > 0) {
        request.log.warn({ skippedForeign, ownerUserId }, '[hub] 入口投影跳过归属不符的工单')
      }

      const item = result.ticketId
        ? (rows.find((row) => row.ticketId === result.ticketId) ?? null)
        : null

      return reply.send(
        success({
          disposition: result.disposition,
          reason: intent.reason,
          destination: intent.destination,
          matched: intent.matched,
          ticketId: result.ticketId ?? null,
          item,
          counts: groupInbox(rows).counts,
          dispatched,
        }),
      )
    },
  )

  // POST /items/:id/read - 标记已读。
  //
  // 只动 unread:读数是对"人看过了"记账,不是把这件事判结束。
  // 归属条件写在 SQL 里(id + 主体同时命中),别人的行更新不到,统一回 404 不泄露归属。
  server.post(
    '/items/:id/read',
    {
      schema: {
        summary: '把一条工作项标为已读',
        tags: ['hub'],
        response: buildResponseSchema(400, 401, 404),
      },
    },
    async (request, reply) => {
      const ownerUserId = request.userId!
      const params = z.object({ id: z.string().uuid() }).safeParse(request.params)
      if (!params.success) {
        return reply.status(400).send(error(400, '参数错误'))
      }

      const item = await markWorkItemRead(ownerUserId, params.data.id)
      if (!item) {
        return reply.status(404).send(error(404, '工作项不存在'))
      }

      const rows = await listOwnerWorkItems(ownerUserId)
      return reply.send(success({ item, counts: groupInbox(rows).counts }))
    },
  )
}
