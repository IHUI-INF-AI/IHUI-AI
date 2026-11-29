// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 会话输入草稿跨端接口(2026-11-27 I-03 收口)。
 *
 * 问题:web / RN / 小程序各自把"输入框未发送文本"存在本端(localStorage / AsyncStorage /
 * Taro storage),换端后不可见,同一会话在另一台设备打开是空的。
 *
 * 方案:零迁移复用 `user_preferences`(group='chat_draft',key=会话 id 或 'new'),
 * 值存一条 JSON。输入态是用户私有且可丢弃的,不需要独立表;按 (user_id, group, key)
 * 唯一约束天然做到同一账号跨端同一份草稿。
 *
 * 约束:
 *  - 只允许已登录用户;未登录时客户端回退本端存储,不把游客输入写进任何账号。
 *  - 正文上限 20,000 字符;超出直接 413,不静默截断(截断会让用户以为草稿完整)。
 *  - 空正文 + 空附件 = 删除该会话草稿,避免把"清空输入"误存成一条空记录。
 *  - 服务端不解析正文,不做敏感词/模型调用;草稿只是待发送文本。
 */

import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { authenticate, checkAuth } from '../plugins/auth.js'
import { success, error } from '../utils/response.js'
import {
  findUserPreferences,
  upsertUserPreference,
  deleteUserPreference,
  USER_PREFERENCE_GROUPS,
} from '../db/user-preferences-queries.js'

const DRAFT_GROUP = USER_PREFERENCE_GROUPS.chatDraft
const DRAFT_MAX_TEXT = 20_000
const DRAFT_NEW_KEY = 'new'
const DRAFT_SOURCES = ['web', 'rn', 'miniapp'] as const

export interface ChatDraftPayload {
  text: string
  attachments?: unknown[]
  updatedAt: string | null
  source: (typeof DRAFT_SOURCES)[number] | null
}

const draftKeySchema = z.object({
  conversationId: z.string().uuid().optional(),
  draftKey: z.string().min(1).max(100).optional(),
})

const draftBodySchema = z.object({
  conversationId: z.string().uuid().optional(),
  draftKey: z.string().min(1).max(100).optional(),
  text: z.string().max(100_000).default(''),
  attachments: z.array(z.unknown()).max(20).optional(),
  source: z.enum(DRAFT_SOURCES).optional(),
})

function resolveDraftKey(input: {
  conversationId?: string
  draftKey?: string
}): string {
  if (input.draftKey) return input.draftKey
  return input.conversationId ?? DRAFT_NEW_KEY
}

function emptyDraft(): ChatDraftPayload {
  return { text: '', updatedAt: null, source: null }
}

function parseDraft(value: string | null | undefined): ChatDraftPayload {
  if (!value) return emptyDraft()
  try {
    const parsed = JSON.parse(value) as Partial<ChatDraftPayload>
    if (typeof parsed.text !== 'string') return emptyDraft()
    return {
      text: parsed.text.slice(0, DRAFT_MAX_TEXT),
      attachments: Array.isArray(parsed.attachments) ? parsed.attachments : undefined,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
      source:
        parsed.source === 'web' || parsed.source === 'rn' || parsed.source === 'miniapp'
          ? parsed.source
          : null,
    }
  } catch {
    return emptyDraft()
  }
}

export const chatDraftRoutes: FastifyPluginAsync = async (server) => {
  // GET / — 读取当前会话草稿
  server.get('/', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const parsed = draftKeySchema.safeParse(request.query)
    if (!parsed.success) return reply.status(400).send(error(400, 'Invalid draft key'))
    const key = resolveDraftKey(parsed.data)
    const { list } = await findUserPreferences(userId, DRAFT_GROUP)
    const row = list.find((item) => item.key === key)
    return reply.send(success({ draft: parseDraft(row?.value) }))
  })

  // PUT / — 保存草稿(text 为空且无附件 => 删除)
  server.put<{ Body: unknown }>(
    '/',
    async (request: FastifyRequest<{ Body: unknown }>, reply) => {
      if (!(await checkAuth(request, reply))) return
      const userId = request.userId!
      const parsed = draftBodySchema.safeParse(request.body)
      if (!parsed.success) return reply.status(400).send(error(400, 'Invalid draft body'))

      const key = resolveDraftKey(parsed.data)
      const text = parsed.data.text
      const attachments = parsed.data.attachments ?? []
      if (text.trim().length === 0 && attachments.length === 0) {
        await deleteUserPreference(userId, DRAFT_GROUP, key)
        return reply.send(success({ draft: emptyDraft() }))
      }
      if (text.length > DRAFT_MAX_TEXT) {
        return reply
          .status(413)
          .send(error(413, `Draft text exceeds ${DRAFT_MAX_TEXT} characters`, 'DRAFT_TOO_LONG'))
      }

      const payload: ChatDraftPayload = {
        text,
        attachments: attachments.length > 0 ? attachments : undefined,
        updatedAt: new Date().toISOString(),
        source: parsed.data.source ?? 'web',
      }
      await upsertUserPreference(userId, DRAFT_GROUP, key, JSON.stringify(payload))
      return reply.send(success({ draft: payload }))
    },
  )

  // DELETE / — 清空当前会话草稿
  server.delete('/', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const parsed = draftKeySchema.safeParse(request.query)
    if (!parsed.success) return reply.status(400).send(error(400, 'Invalid draft key'))
    const key = resolveDraftKey(parsed.data)
    await deleteUserPreference(userId, DRAFT_GROUP, key)
    return reply.send(success({ draft: emptyDraft() }))
  })

  // GET /presence — 轻量探活:客户端据此判断是否启用跨端草稿(未登录 false)
  server.get('/presence', async (request, reply) => {
    try {
      await authenticate(request)
      return reply.send(success({ authenticated: true, crossEnd: true }))
    } catch {
      return reply.send(success({ authenticated: false, crossEnd: false }))
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
