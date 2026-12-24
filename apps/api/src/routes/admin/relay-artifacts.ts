/**
 * /api/admin/relay/artifacts：本机 Magpie Artifacts 管理接口（2026-12-24 第 504 批）。
 *
 * 与 `/api/magpie/artifacts` 共用 relay-magpie-artifacts-manage.ts 单一实现，
 * 但走管理员 JWT 鉴权，供 `magpie artifacts` CLI 与后续管理页面复用。
 */
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { error, success } from '../../utils/response.js'
import { requireAdmin } from '../../plugins/require-permission.js'
import { ArtifactError } from '../../services/relay-magpie-artifacts.js'
import {
  artifactManageErrorStatus,
  clearManagedArtifactStorage,
  duplicateManagedArtifact,
  listManagedArtifacts,
  updateManagedArtifactMeta,
  type ManagedArtifactListFilter,
} from '../../services/relay-magpie-artifacts-manage.js'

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
}

export default relayArtifactsAdminRoutes
