// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * O64 号池凭证回写内网端点(2026-10-23 立,设计 docs/engineering/account-pool-checkin-sync-design.md)。
 *
 * POST /api/internal/relay/account-pool/credential —— ai-service(签到引擎 Qoder
 * 自刷新后)→ apps/api 的凭证回流入口。鉴权与 knowledge-card 内网点同款:
 * X-Internal-Secret 匹配 config.AI_CALLBACK_SECRET(未配置 503 不裸奔,不匹配 401)。
 *
 * 响应语义(200 体内的 status,非 HTTP 错误):
 * - applied : CAS 命中,新凭证已落号池并 cred_version +1
 * - conflict: 号池侧在签到刷新后又有更新 → 以号池为准丢弃本次回写(响应带 currentVersion,
 *   签到侧据此校正 device_map.pool_cred_version 基准,下次凭证变化才再回写)
 * - not_found: 号池行已删(404,签到侧账号应已被 pool_deleted 停用;对账收敛器兜底)
 */
import type { FastifyPluginAsync } from 'fastify'
import fp from 'fastify-plugin'
import { createHash, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { aiRelayAccountPool } from '@ihui/database'
import { db } from '../db/index.js'
import { config } from '../config/index.js'
import { error, success } from '../utils/response.js'
import { authorizeInternalSecretCall } from '../plugins/internal-secret-auth.js'
import { applyPoolCredentialWriteback } from '../services/relay-account-pool-credential.js'

const credentialBodySchema = z.object({
  poolAccountId: z.string().min(1).max(64),
  baseVersion: z.number().int().min(0),
  refreshToken: z.string().max(8192).nullable().optional(),
  // 2026-12-07 永久保活 v2:签到侧 access token 回流(票面 exp 可续命/清旧判死)。
  token: z.string().max(16384).nullable().optional(),
  expiresAt: z.string().max(64).nullable().optional(),
  source: z.string().max(64).optional(),
})

/**
 * 小浣熊云主机续期专用写回体(2026-12-07 立)。
 *
 * 与上面的通用 O64 回写刻意分开:
 * - 这里必须带 access_token(小浣熊的 30 天票就是 access_token,refresh_token 同值);
 * - 只接受 raccoon 行,且 token 必须是 IAM JWT + exp 与 expiresAt 对得上;
 * - 只走独立 X-Raccoon-Keepalive-Secret,不碰 AI_CALLBACK_SECRET / 管理员 JWT。
 */
const raccoonKeepaliveBodySchema = z.object({
  poolAccountId: z.string().uuid(),
  baseVersion: z.number().int().min(0),
  accessToken: z.string().min(20).max(8192),
  refreshToken: z.string().max(8192).nullable().optional(),
  expiresAt: z.string().min(10).max(64),
})

function secretsEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a, 'utf8').digest()
  const hb = createHash('sha256').update(b, 'utf8').digest()
  return timingSafeEqual(ha, hb)
}

function readHeader(request: { headers: Record<string, unknown> }, name: string): string {
  const raw = request.headers[name]
  return Array.isArray(raw) ? String(raw[0] ?? '') : String(raw ?? '')
}

/** 解析并核对小浣熊 IAM access token 的 sub/exp;返回 null = 不合法。 */
function verifyRaccoonToken(token: string, expiresAt: string): { exp: number; sub: string } | null {
  const parts = token.split('.')
  if (parts.length !== 3) return null
  try {
    const payload = JSON.parse(Buffer.from(parts[1] ?? '', 'base64url').toString('utf8')) as {
      sub?: unknown
      exp?: unknown
      iss?: unknown
    }
    if (typeof payload.sub !== 'string' || !payload.sub.startsWith('pu-')) return null
    if (typeof payload.iss !== 'string' || !payload.iss.endsWith('/iam')) return null
    if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) return null
    const expMs = payload.exp * 1000
    if (expMs <= Date.now() + 60_000) return null
    const declared = new Date(expiresAt)
    if (Number.isNaN(declared.getTime())) return null
    if (Math.abs(declared.getTime() - expMs) > 120_000) return null
    return { exp: payload.exp, sub: payload.sub }
  } catch {
    return null
  }
}

const internalRelayAccountPoolCredentialRoutes: FastifyPluginAsync = async (server) => {
  server.post('/api/internal/relay/account-pool/credential', async (request, reply) => {
    // 2026-11-06:X-Internal-Secret 族统一出口(scope=relay-account-pool-credential)。
    // 默认只认短期票;旧密钥仅在显式 dual/legacy 兼容档有效;未配置 ⇒ 503 不裸奔。
    const auth = await authorizeInternalSecretCall(request, {
      scope: 'relay-account-pool-credential',
    })
    if (!auth.ok) {
      return reply.status(auth.status).send(error(auth.status, auth.reason))
    }
    const parsed = credentialBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply
        .status(400)
        .send(error(400, parsed.error.issues[0]?.message ?? '凭证回写参数错误'))
    }
    try {
      const result = await applyPoolCredentialWriteback(parsed.data)
      if (result.status === 'not_found') {
        return reply.status(404).send(error(404, '号池账号不存在(可能已删除)'))
      }
      return reply.send(success(result))
    } catch (e) {
      request.log.error(e, '[relay-account-pool] 凭证回写失败')
      return reply.status(500).send(error(500, '凭证回写失败'))
    }
  })

  // ===== 小浣熊云主机滚动续期专用写回(2026-12-07 立) =====
  // 只做一件事:云主机用当前有效票换到新 30 天票后,把新 access_token 写回号池。
  // 鉴权只认独立 X-Raccoon-Keepalive-Secret;未配置 503,错误 401,不回落任何用户/管理员通道。
  server.post('/api/internal/relay/account-pool/raccoon-token', async (request, reply) => {
    const expected = config.RACCOON_KEEPALIVE_SECRET
    if (!expected) {
      return reply.status(503).send(error(503, 'keepalive_secret_not_configured'))
    }
    const provided = readHeader(request, 'x-raccoon-keepalive-secret')
    if (!provided || !secretsEqual(provided, expected)) {
      request.log.warn({ ip: request.ip }, '[raccoon-keepalive] secret mismatch')
      return reply.status(401).send(error(401, 'keepalive_secret_mismatch'))
    }

    const parsed = raccoonKeepaliveBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply
        .status(400)
        .send(error(400, parsed.error.issues[0]?.message ?? '续期凭证参数错误'))
    }
    const body = parsed.data
    const verified = verifyRaccoonToken(body.accessToken, body.expiresAt)
    if (!verified) {
      return reply.status(400).send(error(400, 'access_token 不是有效的小浣熊 IAM 票'))
    }

    const [row] = await db
      .select({ providerCode: aiRelayAccountPool.providerCode })
      .from(aiRelayAccountPool)
      .where(eq(aiRelayAccountPool.id, body.poolAccountId))
      .limit(1)
    if (!row) return reply.status(404).send(error(404, '号池账号不存在'))
    if (row.providerCode !== 'raccoon') {
      return reply.status(400).send(error(400, '该账号不是 raccoon 号池行'))
    }

    try {
      const result = await applyPoolCredentialWriteback({
        poolAccountId: body.poolAccountId,
        baseVersion: body.baseVersion,
        accessToken: body.accessToken,
        refreshToken: body.refreshToken,
        expiresAt: body.expiresAt,
        markHealthy: true,
      })
      if (result.status === 'not_found') {
        return reply.status(404).send(error(404, '号池账号不存在(可能已删除)'))
      }
      request.log.info(
        {
          poolAccountId: body.poolAccountId,
          sub: verified.sub,
          exp: verified.exp,
          status: result.status,
        },
        '[raccoon-keepalive] credential writeback',
      )
      return reply.header('cache-control', 'no-store').send(success(result))
    } catch (e) {
      request.log.error(e, '[raccoon-keepalive] 凭证写回失败')
      return reply.status(500).send(error(500, '续期凭证写回失败'))
    }
  })
}

export default fp(internalRelayAccountPoolCredentialRoutes, {
  name: 'internal-relay-account-pool-credential',
})
