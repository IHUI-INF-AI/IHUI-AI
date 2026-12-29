// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 抖音本人账号接口 — 发布平台的"作品库"数据面 + 当前 IHUI 用户的登录生命周期。
 *
 * 端点:
 *   GET  /douyin-workspace/status             登录状态与票据到期时间
 *   POST /douyin-workspace/login/begin        发起扫码(返回二维码路径)
 *   GET  /douyin-workspace/login/qrcode       当前用户最近一次二维码 PNG
 *   POST /douyin-workspace/login/complete     核对一次扫码结果
 *   POST /douyin-workspace/logout             退出并清除当前 IHUI 用户的登录态
 *   GET  /douyin-workspace/videos             本人作品列表(count/cursor)
 *   GET  /douyin-workspace/transcript         单条作品官方文本(itemId)
 *   GET  /douyin-workspace/favorites          本人收藏列表(count/cursor)
 *   GET  /douyin-workspace/analytics          按天聚合的作品/互动数(days)
 *   POST /douyin-workspace/snapshot           立即采样一次(用于手动刷新)
 *
 * 业务只读:不发布、不评论、不点赞;登录/退出只改当前用户自己的 CLI 凭据目录,不触达抖音写接口。
 * 登录态按 IHUI 用户隔离:每个用户绑定自己的抖音号,退出只影响自己。
 * CLI 当前版本没有写命令,代码层也拦了写动词。
 * 本机能力:CLI 不存在时回 503 + 可读提示,不影响发布平台其他区块。
 */
import type { FastifyPluginAsync, FastifyReply } from 'fastify'

import { authenticate } from '../plugins/auth.js'
import {
  DouyinCliError,
  beginLogin,
  completeLogin,
  getAuthStatus,
  getVideoTranscript,
  listMyFavorites,
  listMyVideos,
  logout,
  readLastQrImage,
} from '../services/douyin-cli.js'
import { listDouyinAuthUserIds } from '../services/douyin-cli-auth.js'
import {
  ensureTodaySnapshot,
  getDouyinAnalytics,
  takeDouyinSnapshot,
} from '../services/douyin-workspace-analytics.js'
import { error, success } from '../utils/response.js'

const SNAPSHOT_INTERVAL_MS = 6 * 60 * 60 * 1000
const SNAPSHOT_FIRST_DELAY_MS = 90 * 1000
const MANUAL_SNAPSHOT_COOLDOWN_MS = 60 * 1000

function clampDays(value: unknown, fallback = 30): number {
  const num = Number(value)
  if (!Number.isFinite(num) || num <= 0) return fallback
  return Math.min(90, Math.max(1, Math.trunc(num)))
}

function replyError(err: unknown, reply: FastifyReply): void {
  if (err instanceof DouyinCliError) {
    if (err.code === 'RATE_LIMITED') {
      const retryAfter = Number(err.details.retryAfterSeconds)
      if (Number.isFinite(retryAfter) && retryAfter > 0) {
        reply.header('retry-after', String(Math.ceil(retryAfter)))
      }
      reply.code(429).send(error(429, err.message, err.code))
      return
    }
    const status =
      err.code === 'CLI_NOT_FOUND' || err.code === 'CLI_SPAWN_FAILED'
        ? 503
        : err.code === 'E_INVALID_ARGUMENT'
          ? 400
          : err.code === 'E_WRITE_DISABLED' || err.code === 'E_COMMAND_NOT_ALLOWLISTED'
            ? 403
            : err.code === 'AUTH_REQUIRED'
              ? 401
              : 502
    reply.code(status).send(error(status, err.message, err.code))
    return
  }
  reply.code(500).send(error(500, err instanceof Error ? err.message : '抖音数据读取失败'))
}

export const douyinWorkspaceRoutes: FastifyPluginAsync = async (server) => {
  let firstTimer: NodeJS.Timeout | undefined
  let intervalTimer: NodeJS.Timeout | undefined
  const manualSnapshotAt = new Map<string, number>()

  // 每天至少一次快照：启动 90s 后跑首次，之后每 6 小时补一次。
  // 每个已有登录态的用户各采一次；未登录直接跳过，不制造"作品归零"的假数据。
  server.addHook('onReady', async () => {
    const run = (): void => {
      void (async () => {
        for (const userId of listDouyinAuthUserIds()) {
          try {
            await ensureTodaySnapshot(userId)
          } catch (err) {
            server.log.warn({ err, userId }, '抖音作品快照采样失败')
          }
        }
      })()
    }
    firstTimer = setTimeout(run, SNAPSHOT_FIRST_DELAY_MS)
    firstTimer.unref()
    intervalTimer = setInterval(run, SNAPSHOT_INTERVAL_MS)
    intervalTimer.unref()
  })

  server.addHook('onClose', async () => {
    if (firstTimer) clearTimeout(firstTimer)
    if (intervalTimer) clearInterval(intervalTimer)
  })

  server.get('/douyin-workspace/status', { preHandler: authenticate }, async (request, reply) => {
    try {
      const status = await getAuthStatus(request.userId!)
      return success({
        ...status,
        hint: status.loggedIn
          ? '授权有效，直接读作品即可'
          : '未授权或已过期，请点“扫码登录”用抖音扫一扫',
      })
    } catch (err) {
      replyError(err, reply)
      return reply
    }
  })

  server.post(
    '/douyin-workspace/login/begin',
    { preHandler: authenticate },
    async (request, reply) => {
      try {
        return success(await beginLogin(request.userId!))
      } catch (err) {
        replyError(err, reply)
        return reply
      }
    },
  )

  server.get(
    '/douyin-workspace/login/qrcode',
    { preHandler: authenticate },
    async (request, reply) => {
      const image = readLastQrImage(request.userId!)
      if (!image) {
        reply.code(404).send(error(404, '二维码尚未生成或已清理，请重新发起登录', 'QR_NOT_READY'))
        return reply
      }
      reply.header('cache-control', 'no-store')
      reply.type('image/png').send(image)
      return reply
    },
  )

  server.post(
    '/douyin-workspace/login/complete',
    { preHandler: authenticate },
    async (request, reply) => {
      try {
        return success(await completeLogin(request.userId!))
      } catch (err) {
        replyError(err, reply)
        return reply
      }
    },
  )

  server.post('/douyin-workspace/logout', { preHandler: authenticate }, async (request, reply) => {
    try {
      await logout(request.userId!)
      return success({ loggedOut: true })
    } catch (err) {
      replyError(err, reply)
      return reply
    }
  })

  server.get('/douyin-workspace/videos', { preHandler: authenticate }, async (request, reply) => {
    try {
      const query = request.query as { count?: string; cursor?: string }
      return success(await listMyVideos(request.userId!, query.count, query.cursor))
    } catch (err) {
      replyError(err, reply)
      return reply
    }
  })

  server.get(
    '/douyin-workspace/transcript',
    { preHandler: authenticate },
    async (request, reply) => {
      try {
        const query = request.query as { itemId?: string }
        const itemId = (query.itemId ?? '').trim()
        if (!itemId) {
          reply.code(400).send(error(400, 'itemId 必填', 'E_INVALID_ARGUMENT'))
          return reply
        }
        const text = await getVideoTranscript(request.userId!, itemId)
        return success({ itemId, text, empty: text.length === 0 })
      } catch (err) {
        replyError(err, reply)
        return reply
      }
    },
  )

  server.get(
    '/douyin-workspace/favorites',
    { preHandler: authenticate },
    async (request, reply) => {
      try {
        const query = request.query as { count?: string; cursor?: string }
        return success(await listMyFavorites(request.userId!, query.count, query.cursor))
      } catch (err) {
        replyError(err, reply)
        return reply
      }
    },
  )

  server.get(
    '/douyin-workspace/analytics',
    { preHandler: authenticate },
    async (request, reply) => {
      const query = request.query as { days?: string }
      const days = clampDays(query.days)
      try {
        // 今天还没有快照时先补一次；失败不阻断返回已有历史。
        await ensureTodaySnapshot(request.userId!).catch((err: unknown) => {
          request.log.warn({ err }, '抖音快照补齐失败，返回已有历史')
        })
        return success(await getDouyinAnalytics(request.userId!, days))
      } catch (err) {
        replyError(err, reply)
        return reply
      }
    },
  )

  server.post(
    '/douyin-workspace/snapshot',
    { preHandler: authenticate },
    async (request, reply) => {
      const userId = request.userId!
      const last = manualSnapshotAt.get(userId) ?? 0
      if (Date.now() - last < MANUAL_SNAPSHOT_COOLDOWN_MS) {
        reply.header('retry-after', '60')
        reply.code(429).send(error(429, '刷新太频繁，请稍后再试', 'SNAPSHOT_TOO_FREQUENT'))
        return reply
      }
      try {
        const snapshot = await takeDouyinSnapshot(userId)
        if (!snapshot) {
          reply.code(409).send(error(409, '抖音未授权，先扫码登录再采样', 'AUTH_REQUIRED'))
          return reply
        }
        manualSnapshotAt.set(userId, Date.now())
        return success(snapshot)
      } catch (err) {
        replyError(err, reply)
        return reply
      }
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
