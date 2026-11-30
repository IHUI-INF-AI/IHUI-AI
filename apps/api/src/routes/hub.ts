// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 个人中枢路由(2026-11-30 立,个人智能体批次 0)。
//
// 路由前缀由主控注册为 /api/hub(文件内写相对路径):
//   - GET  /inbox       只读库里的工作项,按四档分组返回(不写库)
//   - POST /inbox/sync  读 super-agent 面板 → 幂等投影进 work_items → 返回分组
//
// 为什么读与同步分成两个端点:GET 不该有副作用(缓存、重试、并发都按幂等读处理);
// 投影是一次写,放 POST 才能被显式调用、被门禁重复调用来验幂等。
//
// 鉴权面(AGENTS §5):整棵子树 preHandler 强制登录;归属只来自令牌主体,
// 请求体里没有 ownerUserId 这个键位,别人的行既读不到也写不动。

import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { authenticate } from '../plugins/auth.js'
import { error, success } from '../utils/response.js'
import { buildResponseSchema } from '../utils/api-schemas.js'
import { superAgentHost } from '../services/super-agent-pump-service.js'
import { groupInbox } from '../services/work-item-projector.js'
import { listOwnerWorkItems, syncOwnerWorkItems } from '../services/work-item-inbox-service.js'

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
}
