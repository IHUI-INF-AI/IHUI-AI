// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie 登录会话管理接口（Web 管理端，2026-12-21 第 172 批）。
 *
 * 桌面端内置浏览器探针捕获登录态后，把账号载荷回调到本组接口；
 * 服务统一走账号池 `importAccounts` 入库（运营号池 owner_user_id 为空），
 * 响应只含状态与导入计数，绝不回显 token/cookie。
 */
import type { FastifyPluginAsync, FastifyReply } from 'fastify'
import { z } from 'zod'
import { requireAdmin } from '../../plugins/require-permission.js'
import { success, error } from '../../utils/response.js'
import { MagpieAdminError } from '../../services/relay-magpie-admin-auth.js'
import {
  cancelMagpieSignIn,
  getMagpieSignInStatus,
  listMagpieSignInSessions,
  startMagpieSignIn,
  submitMagpieSignInCallback,
} from '../../services/relay-magpie-signin.js'

const startBodySchema = z.object({ agent: z.string().trim().min(1).max(64) }).strict()
const callbackBodySchema = z
  .object({
    account: z.unknown().optional(),
    accounts: z.array(z.unknown()).max(20).optional(),
  })
  .passthrough()

function mapError(reply: FastifyReply, e: unknown): FastifyReply | null {
  if (e instanceof MagpieAdminError) {
    return reply.status(e.statusCode).send(error(e.statusCode, e.message, e.code))
  }
  return null
}

const adminRelayMagpieSignInRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)
  server.addHook('onRequest', async (_request, reply) => {
    reply.header('cache-control', 'no-store')
  })

  server.get('/relay/magpie/signin', async (request, reply) => {
    const sessions = listMagpieSignInSessions(request.userId ?? null, 20)
    return reply.send(success({ sessions }))
  })

  server.post('/relay/magpie/signin', async (request, reply) => {
    const parsed = startBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const session = await startMagpieSignIn(parsed.data, request.userId ?? null)
      return reply.send(success({ session }))
    } catch (e) {
      const mapped = mapError(reply, e)
      if (mapped) return mapped
      request.log.error(e)
      return reply.status(500).send(error(500, '创建登录会话失败'))
    }
  })

  server.get('/relay/magpie/signin/:id', async (request, reply) => {
    const id = String((request.params as { id?: string }).id ?? '').trim()
    try {
      const session = await getMagpieSignInStatus(id, request.userId ?? null)
      return reply.send(success({ session }))
    } catch (e) {
      const mapped = mapError(reply, e)
      if (mapped) return mapped
      request.log.error(e)
      return reply.status(500).send(error(500, '读取登录会话失败'))
    }
  })

  server.post('/relay/magpie/signin/:id/cancel', async (request, reply) => {
    const id = String((request.params as { id?: string }).id ?? '').trim()
    try {
      cancelMagpieSignIn(id, request.userId ?? null)
      return reply.send(
        success({ session: await getMagpieSignInStatus(id, request.userId ?? null) }),
      )
    } catch (e) {
      const mapped = mapError(reply, e)
      if (mapped) return mapped
      request.log.error(e)
      return reply.status(500).send(error(500, '取消登录会话失败'))
    }
  })

  server.post('/relay/magpie/signin/:id/callback', async (request, reply) => {
    const id = String((request.params as { id?: string }).id ?? '').trim()
    const parsed = callbackBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const session = await submitMagpieSignInCallback(
        id,
        parsed.data as Record<string, unknown>,
        request.userId ?? null,
      )
      return reply.send(success({ session }))
    } catch (e) {
      const mapped = mapError(reply, e)
      if (mapped) return mapped
      request.log.error(e)
      return reply.status(500).send(error(500, '提交登录回调失败'))
    }
  })
}

export default adminRelayMagpieSignInRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
