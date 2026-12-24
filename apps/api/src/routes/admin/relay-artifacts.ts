/**
 * /api/admin/relay/artifacts：本机 Magpie Artifacts 管理接口（2026-12-24 第 504 批）。
 *
 * 与 `/api/magpie/artifacts` 共用 relay-magpie-artifacts-manage.ts 单一实现，
 * 但走管理员 JWT 鉴权，供 `magpie artifacts` CLI 与后续管理页面复用。
 */
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { error, success } from '../../utils/response.js'
import { requireAdmin } from '../../plugins/require-permission.js'
import { ArtifactError, artifactPageUrl } from '../../services/relay-magpie-artifacts.js'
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
  importSharedArtifact,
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

const relayArtifactsAdminRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)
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
}

export default relayArtifactsAdminRoutes
