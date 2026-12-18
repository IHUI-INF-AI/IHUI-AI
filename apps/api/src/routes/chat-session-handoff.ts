// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 跨设备会话接力（2026-12-05 立）
 *
 * 用户在一台设备上聊到一半，换另一台设备继续同一会话：
 *   POST /api/chat/session/handoff/create  { conversationId }
 *     → { token, expiresAt, deepLink, miniappPath }
 *   POST /api/chat/session/handoff/redeem  { token }
 *     → { conversationId, title, lastMessageAt }
 *
 * 设计取舍：
 *  - 不建表：token 自带会话/用户/过期，HMAC-SHA256 签名（见 services/chat-handoff-token）。
 *  - 不信任 token 里的会话归属：redeem 时按 userId 再查一次库，防"会话转手"后旧 token 继续可用。
 *  - token 不写日志；返回体里的 deepLink 由客户端决定是否展示/复制。
 */

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { checkAuth } from '../plugins/auth.js'
import { success, error } from '../utils/response.js'
import { config } from '../config/index.js'
import { findConversationById } from '../db/chat-queries.js'
import { issueChatHandoffToken, verifyChatHandoffToken } from '../services/chat-handoff-token.js'

const createSchema = z.object({
  conversationId: z.string().min(1).max(100),
})

const redeemSchema = z.object({
  token: z.string().min(1).max(2048),
})

export const chatSessionHandoffRoutes: FastifyPluginAsync = async (server) => {
  server.post('/session/handoff/create', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = createSchema.safeParse(request.body)
    if (!parsed.success) return reply.code(400).send(error(400, '参数不合法'))
    const conversation = await findConversationById(parsed.data.conversationId)
    if (!conversation || conversation.userId !== request.userId) {
      return reply.code(404).send(error(404, '会话不存在'))
    }
    const { token, expiresAt } = issueChatHandoffToken(
      { conversationId: conversation.id, userId: request.userId! },
      config.JWT_SECRET,
    )
    // Web 接收腿(2026-12-05):同一条 token 也能在桌面浏览器兑换。
    // PUBLIC_BASE_URL 未配置时返回 null,端侧回落到 ihui:// 深链,不拼半截域名。
    const publicBase = config.PUBLIC_BASE_URL.replace(/\/+$/, '')
    return success({
      token,
      expiresAt,
      deepLink: `ihui://chat/handoff?token=${encodeURIComponent(token)}`,
      webLink: publicBase ? `${publicBase}/chat?handoff=${encodeURIComponent(token)}` : null,
      // 小程序聊天页在 pkg-ai 分包,与 RN 的 Chat 屏同源(SharedChatScreen)
      miniappPath: `/pkg-ai/ai/chat?handoff=${encodeURIComponent(token)}`,
    })
  })

  server.post('/session/handoff/redeem', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = redeemSchema.safeParse(request.body)
    if (!parsed.success) return reply.code(400).send(error(400, '参数不合法'))
    const verified = verifyChatHandoffToken(parsed.data.token, config.JWT_SECRET)
    if (!verified.ok) {
      return reply.code(400).send(error(400, '接力凭证无效或已过期'))
    }
    if (verified.claims.u !== request.userId) {
      return reply.code(403).send(error(403, '接力凭证不属于当前账号'))
    }
    const conversation = await findConversationById(verified.claims.c)
    if (!conversation || conversation.userId !== request.userId) {
      return reply.code(404).send(error(404, '会话不存在'))
    }
    return success({
      conversationId: conversation.id,
      title: conversation.title ?? null,
      lastMessageAt: conversation.lastMessageAt ?? null,
    })
  })
}
