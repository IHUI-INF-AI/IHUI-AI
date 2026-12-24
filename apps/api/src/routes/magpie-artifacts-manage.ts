/**
 * Magpie Artifacts 本地管理 HTTP API（2026-12-24 第 488 批）。
 *
 * 路由挂在 `/api/magpie/artifacts`：项目既有 `/api/artifacts` 属于 G3 项目制品流水线，
 * 不能混用；本路由只管本机 Magpie Artifacts 的列表/元信息/复制/清空。
 * 鉴权复用 Magpie Management API 的网关 Key 校验（管理级别、禁浏览器、防域名重绑定、仅本机或 any）。
 * 全响应 `Cache-Control: no-store`，不返回任何密钥或敏感内容。
 */
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import {
  MagpieAdminError,
  assertMagpieAdminRequestAllowed,
  authenticateMagpieAdmin,
} from '../services/relay-magpie-admin-auth.js'
import { ArtifactError } from '../services/relay-magpie-artifacts.js'
import {
  artifactManageErrorStatus,
  clearManagedArtifactStorage,
  duplicateManagedArtifact,
  listManagedArtifacts,
  updateManagedArtifactMeta,
  type ManagedArtifactListFilter,
} from '../services/relay-magpie-artifacts-manage.js'

const BASE = '/api/magpie/artifacts'

function setNoStore(reply: FastifyReply): void {
  reply.header('Cache-Control', 'no-store')
  reply.header('Pragma', 'no-cache')
  reply.header('X-Content-Type-Options', 'nosniff')
}

function sendError(reply: FastifyReply, err: unknown): FastifyReply {
  setNoStore(reply)
  if (err instanceof MagpieAdminError) {
    return reply.code(err.statusCode).send({ error: err.message, code: err.code })
  }
  if (err instanceof ArtifactError) {
    return reply.code(artifactManageErrorStatus(err)).send({ error: err.message, code: err.code })
  }
  const message = err instanceof Error ? err.message : String(err)
  return reply.code(500).send({ error: message, code: 'unavailable' })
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

export const magpieArtifactsManageRoutes: FastifyPluginAsync = async (app) => {
  const preAdmin = async (request: FastifyRequest, reply: FastifyReply) => {
    setNoStore(reply)
    try {
      assertMagpieAdminRequestAllowed(request)
      await authenticateMagpieAdmin(request)
    } catch (err) {
      if (err instanceof MagpieAdminError) {
        return reply.code(err.statusCode).send({ error: err.message, code: err.code })
      }
      throw err
    }
  }

  app.get(BASE, { preHandler: preAdmin }, async (request, reply) => {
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
      if (typeof query.folder === 'string' && query.folder !== '') {
        filter.folder = query.folder
      }
      return await listManagedArtifacts(process.env, filter)
    } catch (err) {
      return sendError(reply, err)
    }
  })

  app.post(`${BASE}/meta`, { preHandler: preAdmin }, async (request, reply) => {
    setNoStore(reply)
    try {
      return await updateManagedArtifactMeta(bodyObject(request), process.env)
    } catch (err) {
      return sendError(reply, err)
    }
  })

  app.post(`${BASE}/duplicate`, { preHandler: preAdmin }, async (request, reply) => {
    setNoStore(reply)
    try {
      const id = requiredId(bodyObject(request))
      const out = await duplicateManagedArtifact(id, process.env)
      return { id: out.id, title: out.title, url: out.url }
    } catch (err) {
      return sendError(reply, err)
    }
  })

  app.post(`${BASE}/clear`, { preHandler: preAdmin }, async (request, reply) => {
    setNoStore(reply)
    try {
      const raw = bodyObject(request)
      const id = requiredId(raw)
      const what = typeof raw.what === 'string' ? raw.what.trim().toLowerCase() : ''
      return await clearManagedArtifactStorage(id, what, process.env)
    } catch (err) {
      return sendError(reply, err)
    }
  })
}

export default magpieArtifactsManageRoutes
