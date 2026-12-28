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
 *
 * 产物一律转存站内(utils/media-persist):上游给的是带 Expires 的签名地址,
 * 直接外发过夜就变死链。转存失败保留上游地址并标 permanent=false,不假装永久有效。
 *
 * 视频默认异步:上游 legacy 通路 95~131 秒才出片,同步挂着必被前端超时掐断,
 * 而那时积分已扣、成片没人接。提交返回本地 taskId,轮询 /tasks/:id 取。
 */
import type { FastifyInstance, FastifyPluginAsync } from 'fastify';

import { z } from 'zod';

import { and, asc, eq, like, sql } from 'drizzle-orm';

import { aiRelayAccountPool } from '@ihui/database';

import { db } from '../db/index.js';

import { success, error } from '../utils/response.js';

import { checkAuthOrInternalService } from '../plugins/auth.js';

import { logger } from '../utils/logger.js';

import { decryptAccountCredentials } from '../services/relay-account-pool-service.js';

import { persistRemoteMedia } from '../utils/media-persist.js';

import { enqueueMcodeVideoTask, getMcodeTask, resumePendingMcodeVideoTasks, type McodeVideoRequestInput } from '../services/mcode-media-task.js';

import { mcodeSynthesizeImage, mcodeSubmitVideo, mcodeQueryVideo, mcodeGetCredits, mcodeResolveGroupId, MCODE_IMAGE_MODEL, MCODE_VIDEO_MODEL_LEGACY, type McodeCallAuth } from '../services/upstream-adapters/minimax-mcode-media.js';
import { isPaidChannelRequestAllowed, paidChannelDeniedResponse } from '../services/ai-paid-channel-policy.js';


const imageBody = z.object({
  prompt: z.string().min(1).max(4000),
  aspectRatio: z.string().optional(),
  resolution: z.string().optional(),
  model: z.string().optional(),
  accountId: z.string().uuid().optional(),
})

const videoBody = z.object({
  prompt: z.string().min(1).max(4000),
  model: z.string().optional(),
  durationSeconds: z.number().int().min(1).max(15).optional(),
  resolution: z.string().optional(),
  ratio: z.string().optional(),
  /** true = 阻塞到出片(脚本/内部用);缺省走异步任务 */
  wait: z.boolean().optional(),
  accountId: z.string().uuid().optional(),
})

interface PickedAccount {
  id: string
  uid: string
  name: string
  auth: McodeCallAuth
}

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
    // decryptAccountCredentials 已保证是对象(2026-12-03 实测:9 键,无嵌套)。
    // 上一轮"双层编码"的判断是错的,那段兼容分支已删 —— 少一层猜,少一处腐坏面。
    const secrets: Record<string, unknown> = cred.secrets
    const groupId = typeof secrets['groupId'] === 'string' ? (secrets['groupId'] as string) : undefined
    const mediaGroupId =
      typeof secrets['mcodeGroupId'] === 'string' ? (secrets['mcodeGroupId'] as string) : groupId
    const region = secrets['region'] === 'global' ? 'global' : 'cn'
    const auth: McodeCallAuth = { token: cred.token, groupId: mediaGroupId, region }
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
    return '积分/额度不可覆盖:视频只有 MiniMax-Hailuo-2.3 走账户积分;H3/H3-Max 需 M Plan 周额度'
  }
  if (code === 400) return '参数形状不对:生图要 requests 数组、视频要 model 必填'
  if (code === 503) return '视频已生成但交付层不可用:走异步任务(taskId 轮询)可绕开同步交付'
  return '按上游 message 处置'
}

/** 读一次积分(取不到落 null,绝不拿 0 冒充「没扣」) */
async function readCredits(auth: McodeCallAuth): Promise<number | null> {
  try {
    const r = await mcodeGetCredits(auth)
    if (!r.ok) return null
    const n = Number(r.data.totalRemaining)
    return Number.isFinite(n) ? n : null
  } catch {
    return null
  }
}

/**
 * 记一次真实调用(2026-12-03 立)。
 * 此前 `total_calls` 恒为 0:号池看不出谁在出力,后续按负载/健康调度也没有依据。
 * 计数失败只 warn —— 记账不该把已经成功的生成判死。
 */
async function touchAccount(id: string): Promise<void> {
  try {
    await db
      .update(aiRelayAccountPool)
      .set({ totalCalls: sql`${aiRelayAccountPool.totalCalls} + 1`, lastUsedAt: new Date() })
      .where(eq(aiRelayAccountPool.id, id))
  } catch (err) {
    logger.warn('[mcode-media] 调用计数更新失败(不影响生成)', { error: err })
  }
}

const minimaxMcodeMediaRoutes: FastifyPluginAsync = async (server: FastifyInstance) => {
  server.addHook('preHandler', async (request, reply) => {
    const ok = await checkAuthOrInternalService(request, reply)
    if (!ok) return reply
  })

  /** 重启恢复:上次没跑完的 mcode 任务照原参数重排(取不到参数/账号的如实标 failed) */
  server.addHook('onReady', async () => {
    try {
      const r = await resumePendingMcodeVideoTasks(async () => (await pickAccount())?.auth ?? null)
      if (r.scanned > 0) {
        logger.info(`[mcode-media] 重启恢复:扫描 ${r.scanned} 条,重排 ${r.resumed} 条,放弃 ${r.dropped} 条`)
      }
    } catch (err) {
      logger.warn('[mcode-media] 重启恢复失败(不影响服务)', { error: err })
    }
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

  /** 生图:115 积分/张(实弹);产物转存站内,返回永久 URL */
  server.post('/images', async (request, reply) => {
    const parsed = imageBody.safeParse(request.body)
    if (!parsed.success) {
      const detail = parsed.error.issues.map(i => `${i.path.join('.')}:${i.message}`).join('; ')
      return reply.code(400).send(error(400, `参数不合法:${detail}`, 'VALIDATION_FAILED'))
    }
    const model = parsed.data.model || MCODE_IMAGE_MODEL
    if (!(await isPaidChannelRequestAllowed(request, 'minimax', model))) {
      return reply.code(403).send(paidChannelDeniedResponse('minimax', model))
    }
    const acc = await pickAccount(parsed.data.accountId)
    if (!acc) return reply.code(404).send(error(404, '号池里没有可用的 mcode 账号'))
    const creditsBefore = await readCredits(acc.auth)
    const r = await mcodeSynthesizeImage(acc.auth, {
      prompt: parsed.data.prompt,
      model,
      aspectRatio: parsed.data.aspectRatio,
      resolution: parsed.data.resolution,
    })
    if (!r.ok) return reply.code(502).send(error(502, `${r.message} | ${hintForCode(r.code)}`, String(r.code)))
    const creditsAfter = await readCredits(acc.auth)
    void touchAccount(acc.id)

    const images: Array<{ url: string; permanent: boolean; bytes: number | null; upstreamUrl: string }> = []
    for (const it of r.data) {
      const saved = await persistRemoteMedia(it.outputUrl, 'image')
      images.push({
        url: saved?.url ?? it.outputUrl,
        permanent: saved !== null,
        bytes: saved?.bytes ?? null,
        upstreamUrl: it.outputUrl,
      })
    }
    return success({
      account: { id: acc.id, uid: acc.uid },
      images,
      credits: {
        before: creditsBefore,
        after: creditsAfter,
        spent:
          creditsBefore !== null && creditsAfter !== null
            ? Math.round((creditsBefore - creditsAfter) * 1000) / 1000
            : null,
      },
    })
  })

  /** 提交视频:缺省异步返回 taskId;wait=true 才阻塞到出片 */
  server.post('/videos', async (request, reply) => {
    const parsed = videoBody.safeParse(request.body)
    if (!parsed.success) {
      const detail = parsed.error.issues.map(i => `${i.path.join('.')}:${i.message}`).join('; ')
      return reply.code(400).send(error(400, `参数不合法:${detail}`, 'VALIDATION_FAILED'))
    }
    const model = parsed.data.model || MCODE_VIDEO_MODEL_LEGACY
    if (!(await isPaidChannelRequestAllowed(request, 'minimax', model))) {
      return reply.code(403).send(paidChannelDeniedResponse('minimax', model))
    }
    const acc = await pickAccount(parsed.data.accountId)
    if (!acc) return reply.code(404).send(error(404, '号池里没有可用的 mcode 账号'))

    const req: McodeVideoRequestInput = {
      prompt: parsed.data.prompt,
      model,
      durationSeconds: parsed.data.durationSeconds,
      resolution: parsed.data.resolution,
      ratio: parsed.data.ratio,
    }

    if (parsed.data.wait === true) {
      const r = await mcodeSubmitVideo(acc.auth, req)
      if (!r.ok) {
        return reply.code(502).send(error(502, `${r.message} | ${hintForCode(r.code)}`, String(r.code)))
      }
      void touchAccount(acc.id)
      return success({ account: { id: acc.id, uid: acc.uid }, task: r.data })
    }

    const taskId = await enqueueMcodeVideoTask({
      userId: request.userId ?? 'system',
      auth: acc.auth,
      req,
    })
    void touchAccount(acc.id)
    return success({
      account: { id: acc.id, uid: acc.uid },
      taskId,
      status: 'accepted',
      poll: `/api/minimax-mcode/tasks/${taskId}`,
    })
  })

  /** 查异步任务:status + 站内永久产物地址 */
  server.get('/tasks/:taskId', async (request, reply) => {
    const p = z.object({ taskId: z.string().min(1).max(40) }).safeParse(request.params)
    if (!p.success) return reply.code(400).send(error(400, 'taskId 不合法', 'VALIDATION_FAILED'))
    const t = await getMcodeTask(p.data.taskId)
    if (!t) return reply.code(404).send(error(404, '任务不存在'))
    return success(t)
  })

  /** 上游原生提交(排查用:看真实 task_id 与交付层状态) */
  server.post('/upstream/videos', async (request, reply) => {
    const parsed = videoBody.safeParse(request.body)
    if (!parsed.success) return reply.code(400).send(error(400, '参数不合法', 'VALIDATION_FAILED'))
    const model = parsed.data.model || MCODE_VIDEO_MODEL_LEGACY
    if (!(await isPaidChannelRequestAllowed(request, 'minimax', model))) {
      return reply.code(403).send(paidChannelDeniedResponse('minimax', model))
    }
    const acc = await pickAccount(parsed.data.accountId)
    if (!acc) return reply.code(404).send(error(404, '号池里没有可用的 mcode 账号'))
    const r = await mcodeSubmitVideo(acc.auth, {
      prompt: parsed.data.prompt,
      model,
      durationSeconds: parsed.data.durationSeconds,
      resolution: parsed.data.resolution,
      ratio: parsed.data.ratio,
    })
    if (!r.ok) return reply.code(502).send(error(502, r.message, String(r.code)))
    return success(r.data)
  })

  server.get('/upstream/videos/:taskId', async (request, reply) => {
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



export default minimaxMcodeMediaRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
