// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { eq, and, desc, sql, ilike } from 'drizzle-orm'
import { db } from '../db/index.js'
import { success, error, emptyToUndefined } from '../utils/response.js'
import { checkAuth } from '../plugins/auth.js'
import { requireAdmin } from '../plugins/require-permission.js'
import { userAuthInfo } from '@ihui/database'
import { encryptField, decryptField } from '../utils/crypto.js'
import { validateRealNameSubmission } from '../utils/china-id-card.js'

// =============================================================================
// Zod schemas
// =============================================================================

const submitBodySchema = z.object({
  realName: z.string().min(1, '真实姓名不能为空').max(50),
  idCard: z.string().min(1, '身份证号不能为空').max(20),
  // 只允许客户端申报"提交渠道"，不允许自报核验方式（如 ncidas/ctid）。
  // 'manual' 是旧版 RN 客户端的历史取值，仅作兼容：落库前归一为 'app'，
  // 绝不能把它当成"人工已核验"或"公安已核验"。
  authSource: z.enum(['pc', 'h5', 'miniapp', 'app', 'manual']).optional(),
})

const paginationQuery = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
}

const listQuerySchema = z.object({
  ...paginationQuery,
  status: z.string().optional().transform(emptyToUndefined).pipe(z.string().max(32).optional()),
  keyword: z.string().optional().transform(emptyToUndefined).pipe(z.string().max(100).optional()),
})

const userUuidParamSchema = z.object({
  userUuid: z.uuid({ error: '无效的用户 ID' }),
})

const auditBodySchema = z.object({
  action: z.enum(['approve', 'reject']),
  rejectReason: z.string().max(255).optional(),
})

const autoAuditBodySchema = z.object({
  dryRun: z.boolean().optional().default(false),
  limit: z.coerce.number().int().min(1).max(500).default(200),
})

// =============================================================================
// 路由
// =============================================================================

export const authIdentityRoutes: FastifyPluginAsync = async (server) => {
  // 实名认证响应含 idCard(用户自身 + admin 列表查看),需跳过响应脱敏
  // 防止 response-sanitizer 把 idCard 字段误伤为 '***'
  server.addHook('onRequest', async (request) => {
    request.skipResponseSanitization = true
  })

  // POST /auth/realname/submit - 提交实名认证
  server.post('/auth/realname/submit', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!

    const parsed = submitBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { realName, idCard } = parsed.data
    // 旧版 RN 会把提交渠道写成 manual；这里只保留渠道语义，统一归一为 app。
    const submitSource = parsed.data.authSource === 'manual' ? 'app' : parsed.data.authSource
    // P0 隐私修复：写时加密 idCard（AES-256-GCM，应用级密钥），杜绝身份证明文落库。
    const idCardEncrypted = encryptField(idCard)

    // 检查是否已认证（authStatus=approved 则拒绝重复提交）
    const existing = await db
      .select()
      .from(userAuthInfo)
      .where(eq(userAuthInfo.userUuid, userId))
      .limit(1)

    if (existing[0]?.authStatus === 'approved') {
      return reply.status(400).send(error(400, '已通过实名认证，无需重复提交'))
    }

    // upsert userAuthInfo 记录: realName, idCard, authStatus=pending, authSource
    try {
      await db
        .insert(userAuthInfo)
        .values({
          userUuid: userId,
          realName,
          idCard: idCardEncrypted,
          authStatus: 'pending',
          authSource: submitSource,
        })
        .onConflictDoUpdate({
          target: userAuthInfo.userUuid,
          set: {
            realName,
            idCard: idCardEncrypted,
            authStatus: 'pending',
            authSource: submitSource,
            rejectReason: null,
            updatedAt: new Date(),
          },
        })
    } catch (e) {
      request.log.error({ err: e }, '提交实名认证失败')
      return reply.status(500).send(error(500, '提交实名认证失败'))
    }

    return reply.status(201).send(
      success({
        userUuid: userId,
        realName,
        idCard,
        authStatus: 'pending',
        authSource: submitSource,
      }),
    )
  })

  // GET /auth/realname/my - 查询我的认证状态
  server.get('/auth/realname/my', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!

    const rows = await db
      .select()
      .from(userAuthInfo)
      .where(eq(userAuthInfo.userUuid, userId))
      .limit(1)

    const info = rows[0]
    if (!info) {
      // 无记录时返回未认证默认状态
      return reply.send(
        success({
          userUuid: userId,
          authStatus: 'unverified',
          realName: null,
          idCard: null,
          authSource: null,
          authAt: null,
          rejectReason: null,
        }),
      )
    }

    // P0 隐私修复：读时解密 idCard（存量明文经 decryptField 兼容返回）。
    // 解密失败（密钥轮换 / 数据损坏）显式落 null 并喊日志 —— 否则"读不出"会被伪装成"读到了"，
    // 而 decryptField 现在也不再回落原值（那会把密文当身份证号送出去）。
    let idCard: string | null = null
    if (info.idCard) {
      try {
        idCard = decryptField(info.idCard)
      } catch (e) {
        request.log.warn(
          {
            err: (e as Error).message,
            code: (e as Error & { code?: string }).code,
            userUuid: info.userUuid,
          },
          'idCard 解密失败：返回 null 而非密文',
        )
      }
    }
    return reply.send(
      success({
        userUuid: info.userUuid,
        authStatus: info.authStatus,
        realName: info.realName,
        idCard,
        authSource: info.authSource,
        authAt: info.authAt,
        rejectReason: info.rejectReason,
        createdAt: info.createdAt,
        updatedAt: info.updatedAt,
      }),
    )
  })

  // GET /auth/realname/list - 管理员列表（分页）
  server.get('/auth/realname/list', async (request, reply) => {
    await requireAdmin(request, reply)
    if (reply.sent) return

    const parsed = listQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize, status, keyword } = parsed.data

    const conds = []
    if (status) conds.push(eq(userAuthInfo.authStatus, status))
    if (keyword) {
      // idCard 为密文列，模糊搜索永远为空，只按 realName 过滤。
      conds.push(ilike(userAuthInfo.realName, `%${keyword}%`))
    }

    const rows = await db
      .select()
      .from(userAuthInfo)
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(userAuthInfo.updatedAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize)

    // 本路由 skipResponseSanitization，必须先解密再返回，否则后台看到的是整段密文。
    const list = rows.map((row) => ({
      ...row,
      idCard: row.idCard ? decryptField(row.idCard) : null,
    }))

    const countRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(userAuthInfo)
      .where(conds.length ? and(...conds) : undefined)
    const total = countRows[0]?.count ?? 0

    return reply.send(success({ list, total, page, pageSize }))
  })

  // POST /auth/realname/auto-audit - 管理员批量格式预审
  // 只做本地格式/校验位判定:通过的置 approved(authSource=format-check),不通过的保持 pending 并逐条给出原因。
  // 注意:这不是公安联网核验,不能证明姓名与身份证号属于同一人。
  server.post('/auth/realname/auto-audit', async (request, reply) => {
    await requireAdmin(request, reply)
    if (reply.sent) return

    const parsed = autoAuditBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { dryRun, limit } = parsed.data

    const rows = await db
      .select()
      .from(userAuthInfo)
      .where(eq(userAuthInfo.authStatus, 'pending'))
      .orderBy(userAuthInfo.updatedAt)
      .limit(limit)

    const approved: Array<{ userUuid: string; realName: string | null }> = []
    const skipped: Array<{ userUuid: string; realName: string | null; reason: string }> = []

    for (const row of rows) {
      if (!row.realName) {
        skipped.push({ userUuid: row.userUuid, realName: null, reason: '真实姓名为空' })
        continue
      }
      if (!row.idCard) {
        skipped.push({ userUuid: row.userUuid, realName: row.realName, reason: '身份证号为空' })
        continue
      }

      let idCard: string
      try {
        idCard = decryptField(row.idCard)
      } catch {
        skipped.push({
          userUuid: row.userUuid,
          realName: row.realName,
          reason: '身份证号无法解密',
        })
        continue
      }

      const reason = validateRealNameSubmission(row.realName, idCard)
      if (reason) {
        skipped.push({ userUuid: row.userUuid, realName: row.realName, reason })
        continue
      }

      if (!dryRun) {
        await db
          .update(userAuthInfo)
          .set({
            authStatus: 'approved',
            authSource: 'format-check',
            authAt: new Date(),
            rejectReason: null,
            updatedAt: new Date(),
          })
          .where(eq(userAuthInfo.userUuid, row.userUuid))
      }
      approved.push({ userUuid: row.userUuid, realName: row.realName })
    }

    return reply.send(
      success({
        dryRun,
        scanned: rows.length,
        approved: approved.length,
        skipped: skipped.length,
        approvedItems: approved,
        skippedItems: skipped,
      }),
    )
  })

  // PUT /auth/realname/:userUuid/audit - 管理员审核
  server.put('/auth/realname/:userUuid/audit', async (request, reply) => {
    await requireAdmin(request, reply)
    if (reply.sent) return

    const paramParsed = userUuidParamSchema.safeParse(request.params)
    if (!paramParsed.success) {
      return reply.status(400).send(error(400, paramParsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { userUuid } = paramParsed.data

    const bodyParsed = auditBodySchema.safeParse(request.body)
    if (!bodyParsed.success) {
      return reply.status(400).send(error(400, bodyParsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { action, rejectReason } = bodyParsed.data

    // 查询待审核记录
    const rows = await db
      .select()
      .from(userAuthInfo)
      .where(eq(userAuthInfo.userUuid, userUuid))
      .limit(1)

    const info = rows[0]
    if (!info) {
      return reply.status(404).send(error(404, '用户认证记录不存在'))
    }
    if (info.authStatus !== 'pending') {
      return reply.status(400).send(error(400, `当前认证状态为 ${info.authStatus}，不允许审核`))
    }

    if (action === 'approve') {
      await db
        .update(userAuthInfo)
        .set({
          authStatus: 'approved',
          authSource: 'manual',
          authAt: new Date(),
          rejectReason: null,
          updatedAt: new Date(),
        })
        .where(eq(userAuthInfo.userUuid, userUuid))
    } else {
      await db
        .update(userAuthInfo)
        .set({
          authStatus: 'rejected',
          rejectReason: rejectReason ?? null,
          updatedAt: new Date(),
        })
        .where(eq(userAuthInfo.userUuid, userUuid))
    }

    return reply.send(
      success({
        userUuid,
        action,
        authStatus: action === 'approve' ? 'approved' : 'rejected',
      }),
    )
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
