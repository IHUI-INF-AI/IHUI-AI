/**
 * 自托管分享公开路由（2026-12-23 第 376 批）。
 *
 * GET /s/<shareId>/...           只读展示该制品最新版本的页面与辅助文件；
 * GET /s/<shareId>/_blob/<id>    展示随制品上传的资产；
 * GET /api/shares/<shareId>/bundle 返回导入/remix 所需 bundle（受邀模式校验 X-Magpie-Invite）。
 */
import { promises as fs } from 'node:fs'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import {
  ArtifactError,
  artifactContentType,
  openArtifactFile,
  readArtifactMeta,
} from '../services/relay-magpie-artifacts.js'
import {
  injectArtifactRuntime,
  openArtifactAsset,
} from '../services/relay-magpie-artifacts-runtime.js'
import {
  attachSharedRoomSocket,
  ensureShareVisitor,
  handleShareRuntimePost,
  serveShareEvents,
  serveShareServerEvents,
  sharedPageRuntimeConfig,
} from '../services/relay-magpie-artifacts-share-live.js'
import {
  createShareAccessRequest,
  readShareBundle,
  resolveSharedArtifact,
  shareAclRole,
  shareInviteTokenValid,
  shareInviteUsableForView,
  type ArtifactShareRecord,
} from '../services/relay-magpie-artifacts-share.js'

const SHARE_PAGE_CSP = [
  'sandbox allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-downloads',
  "default-src 'self' data: blob: https:",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https:",
  "style-src 'self' 'unsafe-inline' https:",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https:",
  "media-src 'self' data: blob: https:",
  "connect-src 'self' https:",
].join('; ')

function cookieValue(request: FastifyRequest, name: string): string {
  const raw = String(request.headers.cookie ?? '')
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=')
    if (idx < 0) continue
    if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim())
  }
  return ''
}

function requestInviteToken(request: FastifyRequest, shareId: string): string {
  const headers = request.headers as Record<string, unknown>
  const headerRaw = headers['x-magpie-invite']
  const header = Array.isArray(headerRaw) ? String(headerRaw[0] ?? '') : String(headerRaw ?? '')
  if (header.trim()) return header.trim()
  const query = (request.query as { invite?: unknown } | undefined)?.invite
  if (typeof query === 'string' && query.trim()) return query.trim()
  return cookieValue(request, `magpie_share_${shareId}`)
}

function textReply(reply: FastifyReply, status: number, message: string, json = false) {
  return reply
    .status(status)
    .header('Content-Type', json ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8')
    .header('X-Content-Type-Options', 'nosniff')
    .header('Cache-Control', 'no-store')
    .send(json ? JSON.stringify({ error: message }) : message)
}

function inviteGate(
  request: FastifyRequest,
  reply: FastifyReply,
  share: ArtifactShareRecord,
): boolean | FastifyReply {
  if (share.access !== 'invited') return true
  const token = requestInviteToken(request, share.id)
  const visitor = cookieValue(request, `magpie_visitor_${share.id}`)
  const viewOk =
    shareInviteUsableForView(share, token) ||
    shareInviteTokenValid(share, token) ||
    Boolean(shareAclRole(share, visitor))
  if (!viewOk) {
    return textReply(reply, 403, 'this shared artifact needs an invite link')
  }
  const query = (request.query as { invite?: unknown } | undefined)?.invite
  if (typeof query === 'string' && query.trim()) {
    reply.header(
      'Set-Cookie',
      `magpie_share_${share.id}=${encodeURIComponent(query.trim())}; Path=/; HttpOnly; SameSite=Lax`,
    )
  }
  return true
}

function rewriteSharedHtml(html: string, shareId: string): string {
  return html.split('/_blob/').join(`/s/${shareId}/_blob/`)
}

async function loadShareOr404(
  shareId: string,
  reply: FastifyReply,
): Promise<ArtifactShareRecord | FastifyReply> {
  const share = await resolveSharedArtifact(shareId)
  if (!share) return textReply(reply, 404, 'there is no such shared artifact')
  return share
}

const magpieArtifactsShareRoutes: FastifyPluginAsync = async (server) => {
  server.get('/s/:shareId', async (request, reply) => {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const qs = request.url.includes('?') ? request.url.slice(request.url.indexOf('?')) : ''
    return reply.redirect(`/s/${shareId}/${qs}`, 302)
  })

  server.get('/s/:shareId/*', async (request, reply) => {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const share = await loadShareOr404(shareId, reply)
    if ('statusCode' in share) return share
    const gate = inviteGate(request, reply, share)
    if (gate !== true) return gate
    const wildcard = String((request.params as { '*'?: string })['*'] ?? '')
    const parts = wildcard
      .split('/')
      .filter(Boolean)
      .map((seg) => decodeURIComponent(seg))
    if (parts.some((s) => !s || s === '.' || s === '..' || s.includes('/') || s.includes('\\'))) {
      return textReply(reply, 400, 'bad path')
    }
    const rel = parts.join('/')
    try {
      const file = await openArtifactFile(share.artifactId, 0, rel || undefined)
      const bytes = await fs.readFile(file.absolutePath)
      const isHtml =
        file.filePath.endsWith('.html') ||
        file.filePath.endsWith('.htm') ||
        file.filePath === 'index.html'
      let body = bytes
      if (isHtml) {
        let html = rewriteSharedHtml(bytes.toString('utf8'), share.id)
        const meta = await readArtifactMeta(share.artifactId)
        const visitorId = ensureShareVisitor(request, reply, share.id)
        html = injectArtifactRuntime(
          html,
          await sharedPageRuntimeConfig(
            share,
            meta,
            visitorId,
            requestInviteToken(request, share.id),
          ),
        )
        body = Buffer.from(html, 'utf8')
      }
      return reply
        .status(200)
        .header('Content-Type', artifactContentType(file.filePath))
        .header('Content-Length', String(body.length))
        .header('Content-Security-Policy', SHARE_PAGE_CSP)
        .header('X-Content-Type-Options', 'nosniff')
        .header('Referrer-Policy', 'no-referrer')
        .header('Cache-Control', 'no-cache')
        .send(body)
    } catch (e) {
      if (e instanceof ArtifactError && e.code === 'not_found') {
        return textReply(reply, 404, 'no such file in this shared artifact')
      }
      return textReply(reply, 500, e instanceof Error ? e.message : String(e))
    }
  })

  server.get('/s/:shareId/_blob/:assetId', async (request, reply) => {
    const params = request.params as { shareId?: string; assetId?: string }
    const shareId = String(params.shareId ?? '')
    const share = await loadShareOr404(shareId, reply)
    if ('statusCode' in share) return share
    const gate = inviteGate(request, reply, share)
    if (gate !== true) return gate
    const asset = await openArtifactAsset(String(params.assetId ?? ''))
    if (!asset || asset.artifactId !== share.artifactId) {
      return textReply(reply, 404, 'no such asset in this shared artifact')
    }
    try {
      const bytes = await fs.readFile(asset.absolutePath)
      return reply
        .status(200)
        .header('Content-Type', asset.asset.contentType)
        .header('Content-Length', String(bytes.length))
        .header('X-Content-Type-Options', 'nosniff')
        .header('Referrer-Policy', 'no-referrer')
        .header('Cache-Control', 'public, max-age=300')
        .send(bytes)
    } catch {
      return textReply(reply, 404, 'no such asset in this shared artifact')
    }
  })

  const handleAccessRequest = async (request: FastifyRequest, reply: FastifyReply) => {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const visitor = ensureShareVisitor(request, reply, shareId)
    const body = (request.body ?? {}) as { name?: unknown; note?: unknown }
    try {
      const access = await createShareAccessRequest(
        shareId,
        visitor,
        typeof body.name === 'string' ? body.name : '',
        typeof body.note === 'string' ? body.note : '',
      )
      return reply
        .status(200)
        .header('Content-Type', 'application/json; charset=utf-8')
        .header('X-Content-Type-Options', 'nosniff')
        .header('Cache-Control', 'no-store')
        .send(
          JSON.stringify({
            ok: true,
            request: {
              id: access.id,
              status: access.status,
              created: access.created,
            },
          }),
        )
    } catch (e) {
      if (e instanceof ArtifactError) {
        const status = e.code === 'not_found' ? 404 : e.code === 'too_many_requests' ? 429 : 400
        return textReply(reply, status, e.message, true)
      }
      return textReply(reply, 500, e instanceof Error ? e.message : String(e), true)
    }
  }
  for (const path of ['/api/shares/:shareId/access-request', '/api/shares/:shareId/requests']) {
    server.post(path, { bodyLimit: 16 << 10 }, handleAccessRequest)
  }
  server.post('/api/shares/:shareId/rt/_api/:call', { bodyLimit: 2 << 20 }, handleShareRuntimePost)
  server.get('/api/shares/:shareId/rt/_api/events', serveShareEvents)
  server.get('/api/shares/:shareId/rt/_api/server/events', serveShareServerEvents)
  if (server.websocketServer) {
    server.get(
      '/api/shares/:shareId/rt/_api/live',
      { websocket: true },
      (socket: unknown, request: unknown) => {
        void attachSharedRoomSocket(socket as never, request as never)
      },
    )
  }

  server.get('/api/shares/:shareId/bundle', async (request, reply) => {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const headers = request.headers as Record<string, unknown>
    const headerRaw = headers['x-magpie-invite']
    const header = Array.isArray(headerRaw) ? String(headerRaw[0] ?? '') : String(headerRaw ?? '')
    const query = (request.query as { invite?: unknown } | undefined)?.invite
    const inviteToken = header.trim() || (typeof query === 'string' ? query.trim() : '')
    try {
      const bundle = await readShareBundle(shareId, { inviteToken, consumeInvite: true })
      return reply
        .status(200)
        .header('Content-Type', 'application/json; charset=utf-8')
        .header('X-Content-Type-Options', 'nosniff')
        .header('Cache-Control', 'no-store')
        .header('Access-Control-Allow-Origin', '*')
        .send(JSON.stringify(bundle))
    } catch (e) {
      if (e instanceof ArtifactError) {
        const status =
          e.code === 'invite_required'
            ? 403
            : e.code === 'not_found'
              ? 404
              : e.code === 'too_large'
                ? 413
                : 400
        return textReply(reply, status, e.message, true)
      }
      return textReply(reply, 500, e instanceof Error ? e.message : String(e), true)
    }
  })
}

export default magpieArtifactsShareRoutes
