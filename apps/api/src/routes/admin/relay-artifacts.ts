// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /api/admin/relay/artifacts：本机 Magpie Artifacts 管理接口（2026-12-24 第 504 批）。
 *
 * 与 `/api/magpie/artifacts` 共用 relay-magpie-artifacts-manage.ts 单一实现，
 * 但走管理员 JWT 鉴权，供 `magpie artifacts` CLI 与后续管理页面复用。
 *
 * 鉴权口径（2026-12-27 产物统一 P14 收口）：本机 Artifacts 管理属日常运维面，
 * 沿用李总明确不愿启用管理员 TOTP 的定案，走 requireAdminWithoutTotp（只认人用 JWT +
 * 系统管理员，internal service token 不能打开本面）；不扩大到其他管理后台。
 */
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { error, success } from '../../utils/response.js'
import { requireAdminWithoutTotp } from '../../plugins/require-permission.js'
import {
  ArtifactError,
  artifactPageUrl,
  setArtifactOwner,
} from '../../services/relay-magpie-artifacts.js'
import {
  artifactManageErrorStatus,
  clearManagedArtifactStorage,
  duplicateManagedArtifact,
  listManagedArtifacts,
  updateManagedArtifactMeta,
  type ManagedArtifactListFilter,
} from '../../services/relay-magpie-artifacts-manage.js'
import {
  ConfiguredShareSite,
  EffectiveShareSite,
  SetShareSite,
  createShareInviteLink,
  getShareAccess,
  importSharedArtifact,
  parseShareAccessPatchInput,
  revokeShareInviteLink,
  setShareAccess,
  type CreateInviteOptions,
} from '../../services/relay-magpie-artifacts-share.js'
import {
  artifactTypeByID,
  artifactTypes,
  createFromType,
  formatTypesGuide,
} from '../../services/relay-magpie-artifacts-types.js'

function setNoStore(reply: FastifyReply): void {
  reply.header('Cache-Control', 'no-store')
  reply.header('Pragma', 'no-cache')
  reply.header('X-Content-Type-Options', 'nosniff')
}

function sendError(reply: FastifyReply, err: unknown): FastifyReply {
  setNoStore(reply)
  if (err instanceof ArtifactError) {
    const status = artifactManageErrorStatus(err)
    return reply.status(status).send(error(status, err.message))
  }
  const message = err instanceof Error ? err.message : String(err)
  return reply.status(500).send(error(500, message))
}

function bodyObject(request: FastifyRequest): Record<string, unknown> {
  const raw = request.body
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  return raw as Record<string, unknown>
}

function optionalBoolQuery(value: unknown, field: string): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined
  if (value === true || value === 'true' || value === '1' || value === 1) return true
  if (value === false || value === 'false' || value === '0' || value === 0) return false
  throw new ArtifactError('bad_request', `${field} must be true or false`)
}

function requiredId(raw: Record<string, unknown>): string {
  const id = typeof raw.id === 'string' ? raw.id.trim() : ''
  if (!id) throw new ArtifactError('bad_request', 'id is required')
  return id
}

function shareSiteState(configured: string) {
  return {
    site: EffectiveShareSite(process.env),
    configured,
    envOverride: Boolean(String(process.env.MAGPIE_SHARE_SITE ?? '').trim()),
  }
}

function pickString(raw: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const value = raw[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

function optionalNumber(raw: Record<string, unknown>, ...keys: string[]): number | undefined {
  for (const key of keys) {
    const value = raw[key]
    if (value === undefined || value === null || value === '') continue
    const n = typeof value === 'number' ? value : Number(value)
    if (!Number.isFinite(n)) throw new ArtifactError('bad_request', `${keys[0]} must be a number`)
    return n
  }
  return undefined
}

function shareAccessPatch(raw: Record<string, unknown>) {
  return parseShareAccessPatchInput(raw)
}

const relayArtifactsAdminRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdminWithoutTotp)
  server.addHook('onRequest', async (_request, reply) => {
    setNoStore(reply)
  })

  server.get('/relay/artifacts', async (request, reply) => {
    setNoStore(reply)
    try {
      const query = (request.query ?? {}) as Record<string, unknown>
      const filter: ManagedArtifactListFilter = {}
      const archived = optionalBoolQuery(query.archived, 'archived')
      if (archived !== undefined) filter.archived = archived
      const pinned = optionalBoolQuery(query.pinned, 'pinned')
      if (pinned !== undefined) filter.pinned = pinned
      const shared = optionalBoolQuery(query.shared, 'shared')
      if (shared !== undefined) filter.shared = shared
      if (typeof query.folder === 'string' && query.folder !== '') filter.folder = query.folder
      const owner = query.ownerUserId ?? query.owner
      if (typeof owner === 'string' && owner.trim() !== '') filter.ownerUserId = owner.trim()
      return reply.send(success(await listManagedArtifacts(process.env, filter)))
    } catch (err) {
      return sendError(reply, err)
    }
  })

  server.post('/relay/artifacts/meta', async (request, reply) => {
    setNoStore(reply)
    try {
      return reply.send(success(await updateManagedArtifactMeta(bodyObject(request), process.env)))
    } catch (err) {
      return sendError(reply, err)
    }
  })

  // 管理员转移归属：空串 / system 表示回收为系统无主，仅管理员可见；每次留审计记录。
  server.post('/relay/artifacts/owner', async (request, reply) => {
    setNoStore(reply)
    try {
      const raw = bodyObject(request)
      const id = requiredId(raw)
      const ownerRaw =
        typeof raw.ownerUserId === 'string'
          ? raw.ownerUserId
          : typeof raw.owner === 'string'
            ? raw.owner
            : null
      if (ownerRaw === null) throw new ArtifactError('bad_request', 'ownerUserId is required')
      const out = await setArtifactOwner(id, ownerRaw, request.userId ?? 'admin', process.env)
      return reply.send(
        success({
          id: out.meta.id,
          from: out.from,
          to: out.to,
          ownerUserId: out.to === 'system' ? null : out.to,
        }),
      )
    } catch (err) {
      return sendError(reply, err)
    }
  })

  server.post('/relay/artifacts/duplicate', async (request, reply) => {
    setNoStore(reply)
    try {
      const id = requiredId(bodyObject(request))
      const out = await duplicateManagedArtifact(id, process.env)
      return reply.send(success({ id: out.id, title: out.title, url: out.url }))
    } catch (err) {
      return sendError(reply, err)
    }
  })

  server.post('/relay/artifacts/clear', async (request, reply) => {
    setNoStore(reply)
    try {
      const raw = bodyObject(request)
      const id = requiredId(raw)
      const what = typeof raw.what === 'string' ? raw.what.trim().toLowerCase() : ''
      return reply.send(success(await clearManagedArtifactStorage(id, what, process.env)))
    } catch (err) {
      return sendError(reply, err)
    }
  })

  server.get('/relay/artifacts/share-site', async (_request, reply) => {
    setNoStore(reply)
    try {
      return reply.send(success(shareSiteState(ConfiguredShareSite(process.env))))
    } catch (err) {
      return sendError(reply, err)
    }
  })

  server.post('/relay/artifacts/share-site', async (request, reply) => {
    setNoStore(reply)
    try {
      const raw = bodyObject(request)
      if (typeof raw.site !== 'string') {
        throw new ArtifactError(
          'bad_request',
          'site must be a string (empty clears the saved share site)',
        )
      }
      const saved = await SetShareSite(raw.site, process.env)
      return reply.send(success(shareSiteState(saved)))
    } catch (err) {
      return sendError(reply, err)
    }
  })

  server.get('/relay/artifacts/types', async (request, reply) => {
    setNoStore(reply)
    try {
      const query = (request.query ?? {}) as Record<string, unknown>
      const typeID = typeof query.type === 'string' ? query.type.trim() : ''
      const guide = formatTypesGuide(typeID)
      const lower = typeID.toLowerCase()
      const types =
        lower === '' || lower === 'all'
          ? artifactTypes()
          : [artifactTypeByID(typeID)].filter((t): t is NonNullable<typeof t> => t !== null)
      return reply.send(success({ types, guide }))
    } catch (err) {
      return sendError(reply, err)
    }
  })

  server.post('/relay/artifacts/new', async (request, reply) => {
    setNoStore(reply)
    try {
      const raw = bodyObject(request)
      const typeID = typeof raw.type === 'string' ? raw.type.trim() : ''
      if (!typeID) throw new ArtifactError('bad_request', 'type is required')
      const title = typeof raw.title === 'string' ? raw.title : ''
      const description = typeof raw.description === 'string' ? raw.description : ''
      const created = await createFromType(typeID, title, description, {
        agent: 'admin',
        env: process.env,
      })
      return reply.send(
        success({
          id: created.meta.id,
          title: created.meta.title,
          version: created.version.n,
          url: artifactPageUrl(created.meta.id, 0, process.env),
        }),
      )
    } catch (err) {
      return sendError(reply, err)
    }
  })

  server.post('/relay/artifacts/import', async (request, reply) => {
    setNoStore(reply)
    try {
      const raw = bodyObject(request)
      const url = typeof raw.url === 'string' ? raw.url.trim() : ''
      if (!url) throw new ArtifactError('bad_request', 'url is required')
      const invite = typeof raw.invite === 'string' ? raw.invite.trim() : ''
      const imported = await importSharedArtifact(url, invite, 'admin', process.env)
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
      return sendError(reply, err)
    }
  })

  server.get('/relay/artifacts/share-access', async (request, reply) => {
    setNoStore(reply)
    try {
      const query = (request.query ?? {}) as Record<string, unknown>
      const id = typeof query.id === 'string' ? query.id.trim() : ''
      if (!id) throw new ArtifactError('bad_request', 'id is required')
      return reply.send(success({ id, ...(await getShareAccess(id, process.env)) }))
    } catch (err) {
      return sendError(reply, err)
    }
  })

  server.post('/relay/artifacts/share-access', async (request, reply) => {
    setNoStore(reply)
    try {
      const raw = bodyObject(request)
      const id = requiredId(raw)
      const action = pickString(raw, 'action').toLowerCase() || 'set'
      if (action === 'get' || action === 'state') {
        return reply.send(success({ id, ...(await getShareAccess(id, process.env)) }))
      }
      if (action === 'invite' || action === 'invite-link' || action === 'create-link') {
        const opts: CreateInviteOptions = {}
        const role = pickString(raw, 'role', 'invite_role', 'inviteRole')
        if (role) opts.role = role
        const maxUses = optionalNumber(raw, 'maxUses', 'max_uses')
        if (maxUses !== undefined) opts.maxUses = maxUses
        const ttlHours = optionalNumber(raw, 'ttlHours', 'ttl_hours')
        if (ttlHours !== undefined) opts.ttlHours = ttlHours
        return reply.send(
          success({ id, ...(await createShareInviteLink(id, opts, process.env)), artifactId: id }),
        )
      }
      if (action === 'revoke' || action === 'revoke-link') {
        const linkId = pickString(raw, 'linkId', 'link_id', 'inviteToken', 'invite_token', 'token')
        if (!linkId) throw new ArtifactError('bad_request', 'link_id is required')
        return reply.send(
          success({ id, ...(await revokeShareInviteLink(id, linkId, process.env)) }),
        )
      }
      if (action !== 'set' && action !== 'update') {
        throw new ArtifactError(
          'bad_request',
          `unknown share-access action ${JSON.stringify(action)}`,
        )
      }
      const state = await setShareAccess(id, shareAccessPatch(raw), process.env)
      return reply.send(success({ id, ...state }))
    } catch (err) {
      return sendError(reply, err)
    }
  })
}

export default relayArtifactsAdminRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
