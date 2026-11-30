// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生成式 UI 的「写页令牌」签发与验签（POC 第三十二轮）。
 *
 * 解决的是上一轮的遗留边界：`/api/gen-data` 只认 `x-gen-spec-id`，
 * 任何拿到管理员会话的人都能自己填一个已发布 spec 的 id，把写请求指向
 * 一张并非当前页面渲染出来的表 —— 头是客户端自报的，服务端无从分辨。
 *
 * 现在的判据：
 *   - 令牌由服务端在 **spec 已发布** 时签发（POST /api/gen-ui/spec-token）；
 *   - 令牌里绑定 specId、来源表、**生产 spec 内容的 sha256**、签发人、过期时间；
 *   - 写接口验签后再回查生产 spec 的 sha —— spec 被重新发布后，旧令牌立刻失效；
 *   - 令牌不能用别的 spec 的表，也不能跨 specId 挪用。
 *
 * 不新建密钥体系：签名复用 `@ihui/auth` 的 `getJwtSecret()`（HS256），
 * 与 internal-service-ticket 同一套既有设施，避免第三套 HMAC。
 *
 * TTL 默认 12 小时（`GEN_UI_TOKEN_TTL` 可调，夹在 60s ~ 24h 之间）。
 * 客户端在到期前自动续签，所以“短期令牌”不影响长时间开着的页面。
 */

import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { createHash, randomUUID } from 'node:crypto'
import { SignJWT, jwtVerify } from 'jose'
import { requireAdmin } from '../plugins/require-permission.js'
import { error, success } from '../utils/response.js'
import { findConfigByKey } from '../db/system-queries.js'
import { sourceTableFromSpec, type DriftSpecLike } from '@ihui/shared/spec/gen-ui-drift'

export const SPEC_TOKEN_TYPE = 'gen_spec'
export const SPEC_TOKEN_AUDIENCE = 'gen-data'
/** 与用户 access token（issuer=ihui-ai）区分：同密钥也不接受跨用途的票。 */
export const SPEC_TOKEN_ISSUER = 'ihui-ai-gen-ui'
export const SPEC_TOKEN_HEADER = 'x-gen-spec-token'
export const SPEC_ID_RE = /^[A-Za-z0-9._-]{1,128}$/

const DEFAULT_TTL_SECONDS = 12 * 60 * 60
const MIN_TTL_SECONDS = 60
const MAX_TTL_SECONDS = 24 * 60 * 60

/** 生产 spec 内容的指纹：令牌与写接口两侧用同一个函数，避免口径漂移。 */
export function specSha256(raw: string): string {
  return createHash('sha256').update(raw, 'utf8').digest('hex')
}

export function specTokenTtlSeconds(
  raw: string | undefined = process.env.GEN_UI_TOKEN_TTL,
): number {
  const parsed = raw === undefined || raw === '' ? Number.NaN : Number(raw)
  if (!Number.isFinite(parsed)) return DEFAULT_TTL_SECONDS
  return Math.min(Math.max(Math.floor(parsed), MIN_TTL_SECONDS), MAX_TTL_SECONDS)
}

export interface SpecTokenClaims {
  specId: string
  rootTable: string
  specSha: string
  userId: string
  /** 剩余有效期（秒） */
  remainingSeconds: number
}

export type SpecTokenFailureReason =
  'secret_unavailable' | 'malformed' | 'expired' | 'wrong_audience' | 'wrong_type' | 'missing_claim'

export type SpecTokenVerifyResult =
  { ok: true; claims: SpecTokenClaims } | { ok: false; reason: SpecTokenFailureReason }

async function secret(): Promise<Uint8Array> {
  const { getJwtSecret } = await import('@ihui/auth')
  return getJwtSecret()
}

export async function mintSpecToken(input: {
  specId: string
  rootTable: string
  specSha: string
  userId: string
  ttlSeconds?: number
}): Promise<{ token: string; expiresAt: number; ttlSeconds: number }> {
  if (!SPEC_ID_RE.test(input.specId)) throw new Error('specId 不合法')
  if (!input.rootTable) throw new Error('rootTable 不能为空')
  if (!/^[0-9a-f]{64}$/.test(input.specSha)) throw new Error('specSha 必须是 sha256 hex')

  const ttl = specTokenTtlSeconds(
    input.ttlSeconds === undefined ? undefined : String(input.ttlSeconds),
  )
  const jti = randomUUID()
  const token = await new SignJWT({
    type: SPEC_TOKEN_TYPE,
    specId: input.specId,
    table: input.rootTable,
    sha: input.specSha,
    jti,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(SPEC_TOKEN_ISSUER)
    .setSubject(input.userId)
    .setAudience(SPEC_TOKEN_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .sign(await secret())

  return { token, expiresAt: Date.now() + ttl * 1000, ttlSeconds: ttl }
}

export async function verifySpecToken(raw: string): Promise<SpecTokenVerifyResult> {
  let key: Uint8Array
  try {
    key = await secret()
  } catch {
    return { ok: false, reason: 'secret_unavailable' }
  }

  try {
    const { payload } = await jwtVerify(raw, key, {
      algorithms: ['HS256'],
      issuer: SPEC_TOKEN_ISSUER,
      audience: SPEC_TOKEN_AUDIENCE,
      // 只容忍 5 秒时钟漂移：令牌本来就是短期的，宽限不能变成延期
      clockTolerance: 5,
    })

    if (payload.type !== SPEC_TOKEN_TYPE) return { ok: false, reason: 'wrong_type' }

    const specId = payload.specId
    const table = payload.table
    const sha = payload.sha
    const subject = payload.sub
    if (
      typeof specId !== 'string' ||
      !SPEC_ID_RE.test(specId) ||
      typeof table !== 'string' ||
      table === '' ||
      typeof sha !== 'string' ||
      !/^[0-9a-f]{64}$/.test(sha) ||
      typeof subject !== 'string' ||
      subject === ''
    ) {
      return { ok: false, reason: 'missing_claim' }
    }

    const exp = payload.exp
    const nowSeconds = Math.floor(Date.now() / 1000)
    const remainingSeconds = typeof exp === 'number' ? Math.max(0, exp - nowSeconds) : 0
    if (!exp) return { ok: false, reason: 'missing_claim' }

    return {
      ok: true,
      claims: { specId, rootTable: table, specSha: sha, userId: subject, remainingSeconds },
    }
  } catch (err) {
    const code = (err as { code?: string }).code
    if (code === 'ERR_JWT_EXPIRED') return { ok: false, reason: 'expired' }
    // audience 不匹配与签名不对在 jose 里都是 ERR_JWT_CLAIM_VALIDATION_FAILED；
    // 只把前者单独标出来，其余一律按 malformed，不向调用方泄露密钥/签名细节。
    if (code === 'ERR_JWT_CLAIM_VALIDATION_FAILED') {
      const message = err instanceof Error ? err.message : ''
      if (message.includes('"aud" claim value')) return { ok: false, reason: 'wrong_audience' }
    }
    return { ok: false, reason: 'malformed' }
  }
}

/** 读生产 spec 并解析出来源表；404/409 的语义与写接口保持一致。 */
export async function loadPublishedSpec(
  specId: string,
): Promise<
  | { ok: true; raw: string; spec: DriftSpecLike; rootTable: string; specSha: string }
  | { ok: false; status: number; message: string }
> {
  if (!SPEC_ID_RE.test(specId)) return { ok: false, status: 400, message: 'specId 不合法' }
  const row = await findConfigByKey(`admin_page_spec.${specId}`)
  if (!row) return { ok: false, status: 404, message: `spec ${specId} 未发布` }

  let parsed: unknown
  try {
    parsed = JSON.parse(row.value)
  } catch {
    return { ok: false, status: 409, message: `spec ${specId} 不是合法 JSON` }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, status: 409, message: `spec ${specId} 结构不合法` }
  }

  let rootTable: string | null = null
  try {
    rootTable = sourceTableFromSpec(parsed as unknown as DriftSpecLike)
  } catch {
    rootTable = null
  }
  if (!rootTable) return { ok: false, status: 409, message: `spec ${specId} 没有可识别的来源表` }

  return {
    ok: true,
    raw: row.value,
    spec: parsed as unknown as DriftSpecLike,
    rootTable,
    specSha: specSha256(row.value),
  }
}

const bodySchema = z.object({ specId: z.string().regex(SPEC_ID_RE, 'specId 不合法') })

export async function genUiSpecTokenRoutes(server: FastifyInstance) {
  /**
   * 签发写页令牌。
   * 只发给管理员（requireAdmin），并且只对**已发布**的 spec 签发 —— 草稿没有生产内容，
   * 引用的 sha 会指向不存在的版本。
   */
  server.post('/spec-token', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = bodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply
        .code(400)
        .send(error(400, parsed.error.issues[0]?.message ?? '参数错误', 'VALIDATION_FAILED'))
    }

    const actor = request.userId ?? request.jwtPayload?.userId ?? ''
    if (!actor) return reply.code(401).send(error(401, '缺少登录主体', 'GEN_SPEC_TOKEN_REQUIRED'))

    const loaded = await loadPublishedSpec(parsed.data.specId)
    if (!loaded.ok) {
      return reply
        .code(loaded.status)
        .send(error(loaded.status, loaded.message, 'GEN_SPEC_TOKEN_UNAVAILABLE'))
    }

    try {
      const minted = await mintSpecToken({
        specId: parsed.data.specId,
        rootTable: loaded.rootTable,
        specSha: loaded.specSha,
        userId: actor,
      })
      return reply.header('Cache-Control', 'no-store').send(
        success({
          // 字段名不能叫 token：response-sanitizer 对键名做**子串**匹配，
          // 任何含 "token" 的键都会被整值替换成 "***"（长度 3），浏览器拿到的
          // 就不是可验签的票据。`ticket` 不在敏感键表里，且语义就是“一次写票据”。
          ticket: minted.token,
          specId: parsed.data.specId,
          rootTable: loaded.rootTable,
          specSha: loaded.specSha,
          expiresAt: minted.expiresAt,
          ttlSeconds: minted.ttlSeconds,
        }),
      )
    } catch (err) {
      request.log.error(err)
      // 密钥不可用属于服务端配置问题，不把原因回给浏览器
      return reply.code(500).send(error(500, '签发 spec 令牌失败', 'GEN_SPEC_TOKEN_UNAVAILABLE'))
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
