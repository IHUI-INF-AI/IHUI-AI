// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 用户态 Magpie 产物 API（2026-12-27 产物统一 P3）。
 *
 * 统一入口 `/api/artifacts` 已聚合 G3 + Magpie 列表；这里补齐普通用户自助操作：
 * 元信息/改名/移动/置顶/归档、复制、清理存储、模板新建、导入分享、分享访问。
 * 全部走 `authenticate`（JWT/会话），对象级归属由 `assertArtifactOwnedBy` 校验，
 * 非本人/历史无主/ID 非法一律 404（与不存在不可分辨）；管理员仍用 `/api/admin/relay/artifacts/**`。
 */
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { authenticate } from '../plugins/auth.js'
import {
  DESKTOP_ORIGINS,
  MOBILE_CAP_ORIGINS,
  deriveCorsAllowanceInputs,
  evaluateOriginAllowance,
} from '../plugins/cors-origin.js'
import { ArtifactError, artifactPageUrl } from '../services/relay-magpie-artifacts.js'
import {
  artifactManageErrorStatus,
  assertArtifactOwnedBy,
  clearUserManagedArtifactStorage,
  createUserArtifactFromType,
  duplicateUserManagedArtifact,
  importUserSharedArtifact,
  updateUserManagedArtifactMeta,
} from '../services/relay-magpie-artifacts-manage.js'
import {
  createShareInviteLink,
  createShareOwnerLink,
  getShareAccess,
  parseShareAccessPatchInput,
  revokeShareInviteLink,
  setShareAccess,
  shareArtifactLatest,
  unshareArtifact,
  type CreateInviteOptions,
} from '../services/relay-magpie-artifacts-share.js'
import {
  artifactTypeByID,
  artifactTypes,
  formatTypesGuide,
} from '../services/relay-magpie-artifacts-types.js'
import { error, success } from '../utils/response.js'

const RATE_LIMIT_MAX = 120
const RATE_LIMIT_WINDOW_MS = 60_000
const rateHits = new Map<string, { count: number; resetAt: number }>()

/** 测试隔离用：清空用户态内存限流计数。 */
export function resetArtifactsUserRateLimitForTests(): void {
  rateHits.clear()
}

function setNoStore(reply: FastifyReply): void {
  reply.header('Cache-Control', 'no-store')
  reply.header('Pragma', 'no-cache')
  reply.header('X-Content-Type-Options', 'nosniff')
}

function sendError(reply: FastifyReply, err: unknown): FastifyReply {
  setNoStore(reply)
  if (err instanceof ArtifactError) {
    const status = artifactManageErrorStatus(err)
    return reply.status(status).send(error(status, err.message, err.code))
  }
  const message = err instanceof Error ? err.message : String(err)
  return reply.status(500).send(error(500, message))
}

function bodyObject(request: FastifyRequest): Record<string, unknown> {
  const raw = request.body
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  return raw as Record<string, unknown>
}

function requireBodyId(raw: Record<string, unknown>): string {
  const id = typeof raw.id === 'string' ? raw.id.trim() : ''
  if (!id) throw new ArtifactError('bad_request', 'id is required')
  return id
}

/** 写请求 Origin 校验：无 Origin（curl/移动原生）放行；同源或 CORS 白名单放行；其余 403。 */
function assertMutationOrigin(request: FastifyRequest): void {
  const origin = String(request.headers.origin ?? '').trim()
  if (!origin) return
  const host = String(request.headers.host ?? '')
    .trim()
    .toLowerCase()
  try {
    if (host && new URL(origin).host.toLowerCase() === host) return
  } catch {
    // 非法 Origin 直接落到白名单判定并拒绝
  }
  const derived = deriveCorsAllowanceInputs(
    process.env.CORS_ORIGIN ?? '',
    process.env.IHUI_EXTENSION_IDS ?? '',
  )
  const allowance = evaluateOriginAllowance({
    origin,
    allowedOrigins: derived.allowedOrigins,
    desktopOrigins: DESKTOP_ORIGINS,
    mobileCapOrigins: MOBILE_CAP_ORIGINS,
    extensionIds: derived.extensionIds,
  })
  if (!allowance.allow) throw new ArtifactError('forbidden', 'origin not allowed')
}

function enforceUserRateLimit(userId: string): void {
  const override = Number(process.env.ARTIFACTS_USER_RATE_LIMIT_MAX)
  const max = Number.isFinite(override) && override > 0 ? Math.floor(override) : RATE_LIMIT_MAX
  const now = Date.now()
  const key = userId || 'anonymous'
  const entry = rateHits.get(key)
  if (!entry || entry.resetAt <= now) {
    rateHits.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS })
    return
  }
  entry.count += 1
  if (entry.count > max) {
    throw new ArtifactError('rate_limited', 'too many requests, try again later')
  }
}

type Authed = { userId: string } | null

async function authUser(request: FastifyRequest, reply: FastifyReply): Promise<Authed> {
  let userId = ''
  try {
    userId = String((await authenticate(request)).userId ?? '').trim()
  } catch (e) {
    const err = e as { statusCode?: number }
    const code = err.statusCode && err.statusCode >= 400 ? err.statusCode : 401
    reply.status(code).send(error(code, '未登录或登录已失效'))
    return null
  }
  if (!userId) {
    reply.status(401).send(error(401, '未登录或登录已失效'))
    return null
  }
  try {
    enforceUserRateLimit(userId)
  } catch (e) {
    if (e instanceof ArtifactError) {
      reply.header('Retry-After', '60')
      reply.status(429).send(error(429, '请求过于频繁，请稍后再试', 'RATE_LIMITED'))
      return null
    }
    throw e
  }
  return { userId }
}

function errorStatusOf(err: ArtifactError): number {
  if (err.code === 'rate_limited') return 429
  return artifactManageErrorStatus(err)
}

export const artifactsMagpieUserRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (_request, reply) => {
    setNoStore(reply)
  })

  // ------------------------------------------------------------- 类型目录 ----
  app.get('/artifacts/magpie/types', async (request, reply) => {
    const authed = await authUser(request, reply)
    if (!authed) return
    try {
      const query = (request.query ?? {}) as Record<string, unknown>
      const typeID = typeof query.type === 'string' ? query.type.trim() : ''
      const lower = typeID.toLowerCase()
      const types =
        lower === '' || lower === 'all'
          ? artifactTypes()
          : [artifactTypeByID(typeID)].filter((t): t is NonNullable<typeof t> => t !== null)
      return reply.send(success({ types, guide: formatTypesGuide(typeID) }))
    } catch (err) {
      return sendError(reply, err)
    }
  })

  // ------------------------------------------------------------- 分享状态 ----
  app.get('/artifacts/magpie/share-access', async (request, reply) => {
    const authed = await authUser(request, reply)
    if (!authed) return
    try {
      const query = (request.query ?? {}) as Record<string, unknown>
      const id = typeof query.id === 'string' ? query.id.trim() : ''
      if (!id) throw new ArtifactError('bad_request', 'id is required')
      await assertArtifactOwnedBy(id, authed.userId, process.env)
      return reply.send(success({ id, ...(await getShareAccess(id, process.env)) }))
    } catch (err) {
      if (err instanceof ArtifactError) {
        const status = errorStatusOf(err)
        setNoStore(reply)
        return reply.status(status).send(error(status, err.message, err.code))
      }
      return sendError(reply, err)
    }
  })

  // ----------------------------------------------------- 元信息 / 改名 / 移动 ----
  app.post('/artifacts/magpie/meta', async (request, reply) => {
    const authed = await authUser(request, reply)
    if (!authed) return
    try {
      assertMutationOrigin(request)
      const entry = await updateUserManagedArtifactMeta(
        authed.userId,
        bodyObject(request),
        process.env,
      )
      return reply.send(success({ item: entry }))
    } catch (err) {
      if (err instanceof ArtifactError) {
        const status = errorStatusOf(err)
        setNoStore(reply)
        return reply.status(status).send(error(status, err.message, err.code))
      }
      return sendError(reply, err)
    }
  })

  // ---------------------------------------------------------------- 复制 ----
  app.post('/artifacts/magpie/duplicate', async (request, reply) => {
    const authed = await authUser(request, reply)
    if (!authed) return
    try {
      assertMutationOrigin(request)
      const id = requireBodyId(bodyObject(request))
      const out = await duplicateUserManagedArtifact(authed.userId, id, process.env)
      return reply.send(success({ id: out.id, title: out.title, url: out.url }))
    } catch (err) {
      if (err instanceof ArtifactError) {
        const status = errorStatusOf(err)
        setNoStore(reply)
        return reply.status(status).send(error(status, err.message, err.code))
      }
      return sendError(reply, err)
    }
  })

  // ------------------------------------------------------------ 清理存储 ----
  app.post('/artifacts/magpie/clear', async (request, reply) => {
    const authed = await authUser(request, reply)
    if (!authed) return
    try {
      assertMutationOrigin(request)
      const raw = bodyObject(request)
      const id = requireBodyId(raw)
      if (raw.confirm !== true) {
        throw new ArtifactError('bad_request', 'confirm must be true to clear storage')
      }
      const what = typeof raw.what === 'string' ? raw.what.trim().toLowerCase() : ''
      const out = await clearUserManagedArtifactStorage(authed.userId, id, what, process.env)
      return reply.send(success(out))
    } catch (err) {
      if (err instanceof ArtifactError) {
        const status = errorStatusOf(err)
        setNoStore(reply)
        return reply.status(status).send(error(status, err.message, err.code))
      }
      return sendError(reply, err)
    }
  })

  // ------------------------------------------------------------ 模板新建 ----
  app.post('/artifacts/magpie/new', async (request, reply) => {
    const authed = await authUser(request, reply)
    if (!authed) return
    try {
      assertMutationOrigin(request)
      const raw = bodyObject(request)
      const typeID = typeof raw.type === 'string' ? raw.type.trim() : ''
      if (!typeID) throw new ArtifactError('bad_request', 'type is required')
      if (!artifactTypeByID(typeID)) {
        throw new ArtifactError('bad_request', `unknown artifact type ${JSON.stringify(typeID)}`)
      }
      const title = typeof raw.title === 'string' ? raw.title : ''
      const description = typeof raw.description === 'string' ? raw.description : ''
      const created = await createUserArtifactFromType(
        authed.userId,
        typeID,
        title,
        description,
        process.env,
      )
      return reply.send(
        success({
          id: created.meta.id,
          title: created.meta.title,
          version: created.version.n,
          url: artifactPageUrl(created.meta.id, 0, process.env),
        }),
      )
    } catch (err) {
      if (err instanceof ArtifactError) {
        const status = errorStatusOf(err)
        setNoStore(reply)
        return reply.status(status).send(error(status, err.message, err.code))
      }
      return sendError(reply, err)
    }
  })

  // ------------------------------------------------------------ 导入分享 ----
  app.post('/artifacts/magpie/import', async (request, reply) => {
    const authed = await authUser(request, reply)
    if (!authed) return
    try {
      assertMutationOrigin(request)
      const raw = bodyObject(request)
      const url = typeof raw.url === 'string' ? raw.url.trim() : ''
      if (!url) throw new ArtifactError('bad_request', 'url is required')
      const invite =
        typeof raw.invite === 'string'
          ? raw.invite.trim()
          : typeof raw.invite_token === 'string'
            ? raw.invite_token.trim()
            : ''
      const imported = await importUserSharedArtifact(authed.userId, url, invite, process.env)
      return reply.send(
        success({
          imported: true,
          id: imported.meta.id,
          title: imported.meta.title,
          version: imported.version,
          url: artifactPageUrl(imported.meta.id, 0, process.env),
        }),
      )
    } catch (err) {
      if (err instanceof ArtifactError) {
        const status = errorStatusOf(err)
        setNoStore(reply)
        return reply.status(status).send(error(status, err.message, err.code))
      }
      return sendError(reply, err)
    }
  })

  // ------------------------------------------------------------ 分享访问 ----
  app.post('/artifacts/magpie/share', async (request, reply) => {
    const authed = await authUser(request, reply)
    if (!authed) return
    try {
      assertMutationOrigin(request)
      const raw = bodyObject(request)
      const id = requireBodyId(raw)
      await assertArtifactOwnedBy(id, authed.userId, process.env)
      const action =
        (typeof raw.action === 'string' ? raw.action.trim().toLowerCase() : '') || 'share'
      if (action === 'get' || action === 'access' || action === 'state') {
        return reply.send(success({ id, ...(await getShareAccess(id, process.env)) }))
      }
      if (action === 'unshare') {
        const result = await unshareArtifact(id, process.env, {})
        return reply.send(
          success({
            id,
            shared: false,
            removed: result.removed,
            ...(result.previous ? { url: result.previous.url } : {}),
          }),
        )
      }
      if (action === 'invite' || action === 'invite-link' || action === 'create-link') {
        const opts: CreateInviteOptions = {}
        const role = typeof raw.role === 'string' ? raw.role.trim() : ''
        if (role) opts.role = role
        for (const key of ['maxUses', 'max_uses'] as const) {
          if (raw[key] !== undefined && raw[key] !== null && raw[key] !== '') {
            const n = Number(raw[key])
            if (!Number.isFinite(n))
              throw new ArtifactError('bad_request', 'max_uses must be a number')
            opts.maxUses = n
            break
          }
        }
        for (const key of ['ttlHours', 'ttl_hours'] as const) {
          if (raw[key] !== undefined && raw[key] !== null && raw[key] !== '') {
            const n = Number(raw[key])
            if (!Number.isFinite(n))
              throw new ArtifactError('bad_request', 'ttl_hours must be a number')
            opts.ttlHours = n
            break
          }
        }
        return reply.send(
          success({ id, ...(await createShareInviteLink(id, opts, process.env)), artifactId: id }),
        )
      }
      if (action === 'revoke' || action === 'revoke-link' || action === 'revoke_link') {
        const linkId = [raw.linkId, raw.link_id, raw.inviteToken, raw.invite_token, raw.token]
          .find((v): v is string => typeof v === 'string' && v.trim() !== '')
          ?.trim()
        if (!linkId) throw new ArtifactError('bad_request', 'link_id is required')
        return reply.send(
          success({ id, ...(await revokeShareInviteLink(id, linkId, process.env)) }),
        )
      }
      if (action === 'owner_link' || action === 'owner-link') {
        return reply.send(success({ id, ...(await createShareOwnerLink(id, process.env)) }))
      }
      if (action === 'set' || action === 'set_access' || action === 'update') {
        const state = await setShareAccess(id, parseShareAccessPatchInput(raw), process.env)
        return reply.send(success({ id, ...state }))
      }
      if (action !== 'share') {
        throw new ArtifactError('bad_request', `unknown share action ${JSON.stringify(action)}`)
      }
      const sh = await shareArtifactLatest(id, process.env, undefined, {
        ...(typeof raw.comments === 'boolean' ? { comments: raw.comments } : {}),
      })
      return reply.send(
        success({
          shared: true,
          id,
          shareId: sh.id,
          url: sh.url,
          version: sh.version,
          comments: sh.comments !== false,
        }),
      )
    } catch (err) {
      if (err instanceof ArtifactError) {
        const status = errorStatusOf(err)
        setNoStore(reply)
        return reply.status(status).send(error(status, err.message, err.code))
      }
      return sendError(reply, err)
    }
  })
}

export default artifactsMagpieUserRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
