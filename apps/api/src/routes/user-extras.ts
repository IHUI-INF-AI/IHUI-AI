// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { eq, or, sql } from 'drizzle-orm'
import QRCode from 'qrcode'
import { users } from '@ihui/database'
import { db } from '../db/index.js'
import { authenticate } from '../plugins/auth.js'
import { success, error } from '../utils/response.js'
import { asPrefixTerm } from '../utils/like-escape.js'
import { findUserById } from '../db/queries.js'
import { getBalance, getTokenFlowTotals } from '../db/commission-queries.js'
import { config } from '../config/index.js'
import { buildInviteRegisterPath } from '@ihui/shared'

/**
 * 用户扩展接口(2026-08-26 立)
 *
 * 背景:mobile-rn QrCodeScreen / ReferrerScreen 调 /user/qr-code、/user/referrer,
 * 后端此前不存在这些端点(404)——与任务中心同类隐藏缺陷(界面在、接口无)。
 * 本路由补齐(prefix /api/user,与移动端调用路径完全一致):
 *   GET  /api/user/qr-code    — 我的二维码(邀请链接)
 *   GET  /api/user/referrer   — 我的推荐人信息 + 我的邀请码
 *   POST /api/user/referrer   — 绑定推荐人(邀请码)
 *   GET  /api/user/token-balance — 我的智汇值(余额 + 累计获得/累计消耗,2026-09-27 补)
 */

const bindReferrerSchema = z.object({
  code: z.string().min(1).max(32, '邀请码格式不正确'),
})

/**
 * 邀请二维码落点：统一到注册页并携带邀请码。
 * 2026-12-17 修复：旧落点 `/share/${code}` 走 /share/[code] 分享内容接口（只认分享 UUID），
 * 用户邀请码不是 UUID 会直接 404；改为 /sso/register?inviteCode=... 由注册页识别并绑定推荐人。
 * 路径拼法单一源在 @ihui/shared 的 buildInviteRegisterPath。
 */
export const userExtraRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', async (request, reply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      return reply.status(statusCode).send(error(statusCode, (e as Error).message || '请先登录'))
    }
  })

  // GET /api/user/qr-code — 我的二维码(邀请链接)
  server.get('/qr-code', async (request, reply) => {
    const userId = request.userId!
    const user = await findUserById(userId)
    if (!user) {
      return reply.status(404).send(error(404, '用户不存在'))
    }
    const inviteCode = user.inviteCode ?? userId.slice(0, 8).toLowerCase()
    const url = buildInviteRegisterPath(inviteCode)
    // 2026-12-07:同时下发服务端生成的 SVG。RN/小程序没有 DOM 画不了二维码,
    // 共享屏用 SvgXml 直接渲染这串 XML(小程序 compat 会转成 Image data URI),
    // 三端都是可扫描的真码,不再各自画占位。
    // 反向代理后 request.protocol 可能是 http;有 x-forwarded-proto 时以它为准。
    const xfProto = request.headers['x-forwarded-proto']
    const proto =
      (Array.isArray(xfProto) ? xfProto[0] : xfProto)?.split(',')[0]?.trim() || request.protocol
    const base =
      config.PUBLIC_BASE_URL.replace(/\/+$/, '') ||
      `${proto}://${request.headers.host ?? 'aizhs.top'}`
    const qrSvg = await QRCode.toString(`${base}${url}`, {
      type: 'svg',
      margin: 1,
      width: 200,
      errorCorrectionLevel: 'M',
    })
    return reply.send(success({ content: url, url, inviteCode, qrSvg }))
  })

  // GET /api/user/referrer — 我的推荐人信息 + 我的邀请码
  server.get('/referrer', async (request, reply) => {
    const userId = request.userId!
    const user = await findUserById(userId)
    if (!user) {
      return reply.status(404).send(error(404, '用户不存在'))
    }
    let referrerName: string | null = null
    let referrerCode: string | null = null
    if (user.parentId) {
      const [parent] = await db
        .select({ nickname: users.nickname, inviteCode: users.inviteCode })
        .from(users)
        .where(eq(users.id, user.parentId))
        .limit(1)
      if (parent) {
        referrerName = parent.nickname ?? null
        referrerCode = parent.inviteCode ?? null
      }
    }
    return reply.send(
      success({
        referrerName,
        referrerCode,
        code: user.inviteCode ?? userId.slice(0, 8).toLowerCase(),
      }),
    )
  })

  // POST /api/user/referrer — 绑定推荐人(幂等:已绑定 409,自绑 400,码不存在 404)
  server.post('/referrer', async (request, reply) => {
    const userId = request.userId!
    const parsed = bindReferrerSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const user = await findUserById(userId)
    if (!user) {
      return reply.status(404).send(error(404, '用户不存在'))
    }
    if (user.parentId) {
      return reply.status(409).send(error(409, '已绑定推荐人,不可重复绑定'))
    }
    // 自绑检测:持久化 inviteCode 或 fallback(id 前 8 位)命中即拒绝
    const selfCode = user.inviteCode ?? user.id.slice(0, 8).toLowerCase()
    if (selfCode === parsed.data.code.toLowerCase()) {
      return reply.status(400).send(error(400, '不能绑定自己为推荐人'))
    }
    // 匹配:持久化 inviteCode 精确命中;未持久化的新用户支持 id 前缀(fallback 展示码)
    // 注意:users.id 是 uuid 列,LIKE 需显式 ::text cast(drizzle like() 对 uuid 生成非法 SQL)
    const [inviter] = await db
      .select({ id: users.id, inviteCode: users.inviteCode })
      .from(users)
      .where(
        or(
          eq(users.inviteCode, parsed.data.code),
          sql`${users.id}::text LIKE ${asPrefixTerm(parsed.data.code.toLowerCase())}`,
        ),
      )
      .limit(1)
    if (!inviter) {
      return reply.status(404).send(error(404, '邀请码不存在'))
    }
    await db.update(users).set({ parentId: inviter.id }).where(eq(users.id, userId))
    return reply.send(success({ parentId: inviter.id }))
  })

  // GET /token-balance — 我的智汇值余额 + 累计获得/累计消耗
  // 立因:api-client 的 getTokenBalance() 自写下起就打这条路径,而路由从未存在(实测 404),
  // mobile-rn `AgentScreen` 读 `res.data.balance` 且失败保持 0 ⇒ "智汇值"卡恒显 0,而守门 8 一路绿。
  // 契约与 `packages/api-client/src/endpoints/token.ts` 的 TokenBalance 逐字段对齐;
  // vipLevel/monthlyQuota/discountRate 是**可选**字段,刻意不填 —— 那三项归 token-balance-service
  // 的 VIP 口径,在这里猜一个值等于造第二个真相(要接就在服务端引那道出口,另计一票)。
  server.get('/token-balance', async (request, reply) => {
    const userId = request.userId
    if (!userId) {
      return reply.status(401).send(error(401, '请先登录'))
    }
    const [balance, totals] = await Promise.all([getBalance(userId), getTokenFlowTotals(userId)])
    return reply.send(
      success({ balance, totalEarned: totals.totalEarned, totalUsed: totals.totalUsed }),
    )
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
