// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * MiniMax Code(mcode)号池媒体生成路由(2026-12-03 立,本机实弹)。
 *
 * 为什么单独开一组路由,而不是并进 /v1/images/generations:
 * 那条线按 vendor → 开放平台 API Key 转发,而 mcode 号池存的是 OAuth 票(mmoat_),
 * 两者鉴权面互不相认(实弹:OAuth 票打开放平台 401「Please carry the API secret key」,
 * sk-cp- key 打 agent 通道 402 余额为零)。所以 mcode 必须走自己的取票 + 自己的端点。
 *
 * 计费口径:消耗的是 agent 产品积分(op_credit_summary),**不是**平台现金余额。
 * 生图实测 115 积分/张;视频仅 MiniMax-Hailuo-2.3 可走账户积分,H3/H3-Max 需 M Plan 周额度。
 */
import type { FastifyInstance, FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { and, asc, eq, like } from 'drizzle-orm'
import { aiRelayAccountPool } from '@ihui/database'
import { db } from '../db/index.js'
import { success, error } from '../utils/response.js'
import { checkAuthOrInternalService } from '../plugins/auth.js'
import { decryptAccountCredentials } from '../services/relay-account-pool-service.js'
import {
  mcodeSynthesizeImage,
  mcodeSubmitVideo,
  mcodeQueryVideo,
  mcodeBatchTextToVideo,
  mcodeGetCredits,
  mcodeResolveGroupId,
  MCODE_IMAGE_MODEL,
  MCODE_VIDEO_MODEL_LEGACY,
  MCODE_VIDEO_MODEL_H3,
  MCODE_VIDEO_MODEL_H3_MAX,
  type McodeCallAuth,
} from '../services/upstream-adapters/minimax-mcode-media.js'

const imageBody = z.object({
  prompt: z.string().min(1).max(4000),
  aspectRatio: z.string().optional(),
  resolution: z.string().optional(),
  model: z.string().optional(),
  /** 指定号池账号 id;缺省按 priority 选第一枚可用 mcode 号 */
  accountId: z.string().uuid().optional(),
})

const videoBody = z.object({
  prompt: z.string().min(1).max(4000),
  /** 仅 MiniMax-Hailuo-2.3 走账户积分 */
  model: z.string().optional(),
  durationSeconds: z.number().int().min(1).max(15).optional(),
  resolution: z.string().optional(),
  ratio: z.string().optional(),
  /** true = 走 legacy batch_text_to_video(实测唯一稳拿成片 URL 的通路) */
  legacyBatch: z.boolean().optional(),
  accountId: z.string().uuid().optional(),
})

interface PickedAccount {
  id: string
  uid: string
  name: string
  auth: McodeCallAuth
}

/**
 * 选一枚可用 mcode 号并解出票。
 * 只挑 minimax 系、is_enabled、非 temp_unschedulable;priority 越小越优先(表语义)。
 */
async function pickAccount(accountId?: string): Promise<PickedAccount | null> {
  const where = accountId
    ? eq(aiRelayAccountPool.id, accountId)
    : and(
        like(aiRelayAccountPool.providerCode, 'minimax%'),
        eq(aiRelayAccountPool.isEnabled, true),
        eq(aiRelayAccountPool.tempUnschedulable, false),
      )
  const rows = await db
    .select()
    .from(aiRelayAccountPool)
    .where(where)
    .orderBy(asc(aiRelayAccountPool.priority))
    .limit(5)
  for (const row of rows) {
    const cred = decryptAccountCredentials(row)
    if (!cred.token) continue
    // secrets 在库里可能被双层编码(JSON 字符串里再套 JSON),两种形态都认
    let secrets: Record<string, unknown> = {}
    const rawSecrets: unknown = cred.secrets
    if (typeof rawSecrets === 'string') {
      try {
        const again = JSON.parse(rawSecrets) as unknown
        if (again && typeof again === 'object' && !Array.isArray(again)) {
          secrets = again as Record<string, unknown>
        }
      } catch {
        secrets = {}
      }
    } else if (rawSecrets && typeof rawSecrets === 'object' && !Array.isArray(rawSecrets)) {
      secrets = rawSecrets as Record<string, unknown>
    }
    const groupId = typeof secrets['groupId'] === 'string' ? (secrets['groupId'] as string) : undefined
    const mediaGroupId =
      typeof secrets['mcodeGroupId'] === 'string' ? (secrets['mcodeGroupId'] as string) : groupId
    const region = secrets['region'] === 'global' ? 'global' : 'cn'
    const auth: McodeCallAuth = { token: cred.token, groupId: mediaGroupId, region }
    // secrets 缺 groupId 时动态解析一次(进程内缓存),否则 X-Group-Id 缺失会让积分记账错位
    if (!auth.groupId) {
      const resolved = await mcodeResolveGroupId(auth)
      if (resolved) auth.groupId = resolved
    }
    return { id: row.id, uid: row.uid, name: row.name, auth }
  }
  return null
}

/** 402 与 400 的处置完全不同,原样给可执行提示,不合并成"失败" */
function hintForCode(code: number | string): string {
  if (code === 402) {
    return '积分/额度不可覆盖:视频只有 MiniMax-Hailuo-2.3 走账户积分;H3/H3-Max 需 M Plan 周额度。改用 model=MiniMax-Hailuo-2.3 或 legacyBatch=true'
  }
  if (code === 400) return '参数形状不对:生图要 requests 数组、视频要 model 必填(详见 minimax-mcode-media.ts 注释)'
  if (code === 503) return '视频已生成但交付层不可用:用 legacyBatch=true 重试同一 prompt 走 batch 通路取 source_url'
  return '按上游 message 处置'
}

const minimaxMcodeMediaRoutes: FastifyPluginAsync = async (server: FastifyInstance) => {
  server.addHook('preHandler', async (request, reply) => {
    if (!(await checkAuthOrInternalService(request, reply))) return reply
  })

  /** 号池里可用 mcode 号清单(脱敏:不返回票) */
  server.get('/pool', async () => {
    const rows = await db
      .select({
        id: aiRelayAccountPool.id,
        uid: aiRelayAccountPool.uid,
        name: aiRelayAccountPool.name,
        providerCode: aiRelayAccountPool.providerCode,
        isEnabled: aiRelayAccountPool.isEnabled,
        tempUnschedulable: aiRelayAccountPool.tempUnschedulable,
        healthStatus: aiRelayAccountPool.healthStatus,
        tokenExpiresAt: aiRelayAccountPool.tokenExpiresAt,
        totalCalls: aiRelayAccountPool.totalCalls,
      })
      .from(aiRelayAccountPool)
      .where(like(aiRelayAccountPool.providerCode, 'minimax%'))
      .orderBy(asc(aiRelayAccountPool.priority))
    return success(rows)
  })

  /** 读 agent 积分(真实账面) */
  server.get('/credits', async (_request, reply) => {
    const acc = await pickAccount()
    if (!acc) return reply.code(404).send(error(404, '号池里没有可用的 mcode 账号'))
    const r = await mcodeGetCredits(acc.auth)
    if (!r.ok) return reply.code(502).send(error(502, `读取积分失败:${r.message}`, String(r.code)))
    return success({ account: { id: acc.id, uid: acc.uid, name: acc.name }, credits: r.data })
  })

  /** 生图:115 积分/张(实弹),返回 CDN 地址 */
  server.post('/images', async (request, reply) => {
    const parsed = imageBody.safeParse(request.body)
    if (!parsed.success) {
      const detail = parsed.error.issues.map(i => `${i.path.join('.')}:${i.message}`).join('; ')
      return reply.code(400).send(error(400, `参数不合法:${detail}`, 'VALIDATION_FAILED'))
    }
    const acc = await pickAccount(parsed.data.accountId)
    if (!acc) return reply.code(404).send(error(404, '号池里没有可用的 mcode 账号'))
    const r = await mcodeSynthesizeImage(acc.auth, {
      prompt: parsed.data.prompt,
      model: parsed.data.model || MCODE_IMAGE_MODEL,
      aspectRatio: parsed.data.aspectRatio,
      resolution: parsed.data.resolution,
    })
    if (!r.ok) return reply.code(502).send(error(502, `${r.message} | ${hintForCode(r.code)}`, String(r.code)))
    return success({ account: { id: acc.id, uid: acc.uid }, images: r.data })
  })

  /** 提交视频任务(默认 H2.3 走积分);legacyBatch=true 走实测稳拿成片的 batch 通路 */
  server.post('/videos', async (request, reply) => {
    const parsed = videoBody.safeParse(request.body)
    if (!parsed.success) {
      const detail = parsed.error.issues.map(i => `${i.path.join('.')}:${i.message}`).join('; ')
      return reply.code(400).send(error(400, `参数不合法:${detail}`, 'VALIDATION_FAILED'))
    }
    const model = parsed.data.model || MCODE_VIDEO_MODEL_LEGACY
    const acc = await pickAccount(parsed.data.accountId)
    if (!acc) return reply.code(404).send(error(404, '号池里没有可用的 mcode 账号'))

    const req = {
      prompt: parsed.data.prompt,
      model,
      durationSeconds: parsed.data.durationSeconds,
      resolution: parsed.data.resolution,
      ratio: parsed.data.ratio,
    }

    if (parsed.data.legacyBatch) {
      const r = await mcodeBatchTextToVideo(acc.auth, req, { timeoutMs: 300_000 })
      if (!r.ok) {
        return reply.code(502).send(error(502, `${r.message} | ${hintForCode(r.code)}`, String(r.code)))
      }
      return success({ account: { id: acc.id, uid: acc.uid }, mode: 'legacy_batch', videos: r.data })
    }

    const r = await mcodeSubmitVideo(acc.auth, req)
    if (!r.ok) {
      return reply.code(502).send(error(502, `${r.message} | ${hintForCode(r.code)}`, String(r.code)))
    }
    return success({ account: { id: acc.id, uid: acc.uid }, task: r.data })
  })

  /** 查询视频任务(503 交付层不可用时 outputUrl 为 null,status 仍如实返回) */
  server.get('/videos/:taskId', async (request, reply) => {
    const p = z.object({ taskId: z.string().min(1).max(64) }).safeParse(request.params)
    if (!p.success) return reply.code(400).send(error(400, 'taskId 不合法', 'VALIDATION_FAILED'))
    const q = z.object({ model: z.string().optional() }).safeParse(request.query)
    const model = (q.success && q.data.model) || MCODE_VIDEO_MODEL_LEGACY
    const acc = await pickAccount()
    if (!acc) return reply.code(404).send(error(404, '号池里没有可用的 mcode 账号'))
    const r = await mcodeQueryVideo(acc.auth, p.data.taskId, model)
    if (!r.ok) return reply.code(502).send(error(502, r.message, String(r.code)))
    return success(r.data)
  })
}

export const MCODE_MODEL_CHOICES = {
  image: MCODE_IMAGE_MODEL,
  videoLegacy: MCODE_VIDEO_MODEL_LEGACY,
  videoH3: MCODE_VIDEO_MODEL_H3,
  videoH3Max: MCODE_VIDEO_MODEL_H3_MAX,
} as const

export default minimaxMcodeMediaRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
