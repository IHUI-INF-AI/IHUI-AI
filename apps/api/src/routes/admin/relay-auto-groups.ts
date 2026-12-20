// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { success, error } from '../../utils/response.js'
import { requireAdmin } from '../../plugins/require-permission.js'
import {
  hideAutoGroup,
  listAutoGroupsOverview,
  restoreAutoGroup,
} from '../../services/relay-auto-group-prefs.js'

const slugSchema = z.object({ slug: z.string().min(1).max(200) })

/**
 * auto/<model> 同名自动组 隐藏 / 恢复（2026-12-21，对标 Magpie auto group hide/restore）。
 * GET  /api/admin/relay/auto-groups          — 可用与已隐藏自动组
 * POST /api/admin/relay/auto-groups/hide     — { slug } 隐藏
 * POST /api/admin/relay/auto-groups/restore  — { slug } 恢复
 */
const adminRelayAutoGroupsRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  server.get('/relay/auto-groups', async (_request, reply) => {
    return reply.send(success(await listAutoGroupsOverview()))
  })

  server.post('/relay/auto-groups/hide', async (request, reply) => {
    const parsed = slugSchema.safeParse(request.body)
    if (!parsed.success) return reply.status(400).send(error(400, '请填写要隐藏的模型名'))
    try {
      const slug = await hideAutoGroup(parsed.data.slug)
      return reply.send(success({ slug, hidden: true }))
    } catch (e) {
      if (e instanceof Error && e.message === 'INVALID_AUTO_GROUP_SLUG') {
        return reply
          .status(400)
          .send(error(400, '模型名不合法（只允许字母/数字/点/下划线/冒号/斜杠/连字符）'))
      }
      request.log.error(e)
      return reply.status(500).send(error(500, '隐藏自动组失败'))
    }
  })

  server.post('/relay/auto-groups/restore', async (request, reply) => {
    const parsed = slugSchema.safeParse(request.body)
    if (!parsed.success) return reply.status(400).send(error(400, '请填写要恢复的模型名'))
    try {
      const restored = await restoreAutoGroup(parsed.data.slug)
      return reply.send(success({ slug: parsed.data.slug, restored }))
    } catch (e) {
      if (e instanceof Error && e.message === 'INVALID_AUTO_GROUP_SLUG') {
        return reply.status(400).send(error(400, '模型名不合法'))
      }
      request.log.error(e)
      return reply.status(500).send(error(500, '恢复自动组失败'))
    }
  })
}

export default adminRelayAutoGroupsRoutes
