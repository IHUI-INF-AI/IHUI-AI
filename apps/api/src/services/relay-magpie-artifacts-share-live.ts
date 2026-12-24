/**
 * 自托管分享页运行时（2026-12-23 第 378 批）。
 *
 * 对标上游 Live sharing 中的 db / user / room：分享页注入 window.claude 运行时，
 * 访客身份由 HttpOnly Cookie 绑定并签发 HMAC 运行令牌；db 读写直接复用
 * relay-magpie-artifacts.ts 的 artifactData 存储与事件总线，房间复用
 * relay-magpie-artifacts-room.ts 的 ArtifactRoomHub，不另建第二套数据或房间实现。
 * 写权限按 share.defaultRole 判定（view 只读，interact 及以上可写）。
 */
import { randomBytes, timingSafeEqual } from 'node:crypto'
import type { FastifyReply, FastifyRequest } from 'fastify'
import {
  ArtifactError,
  artifactData,
  readArtifactDataRev,
  readArtifactMeta,
  type ArtifactMeta,
} from './relay-magpie-artifacts.js'
import { invokeArtifactEndpoint } from './relay-magpie-artifacts-endpoints.js'
import { subscribeArtifactEvents } from './relay-magpie-artifacts-events.js'
import { artifactRoomHub, type ArtifactRoomSocket } from './relay-magpie-artifacts-room.js'
import {
  deleteServerFile,
  getServerState,
  putServerFile,
  readServerSeq,
  syncServerOps,
  watchServerSeq,
} from './relay-magpie-artifacts-server.js'
import {
  ArtifactRuntimeError,
  artifactPageToken,
  type ArtifactRuntimeConfig,
} from './relay-magpie-artifacts-runtime.js'
import { apiError, parseBody, runtimeDoc, strField } from './relay-magpie-artifacts-runtime-api.js'
import {
  resolveSharedArtifact,
  shareAclRole,
  shareCommentsOn,
  shareInviteRole,
  shareInviteTokenValid,
  shareInviteUsableForView,
  shareTokenMatches,
  shareVisitorIsOwner,
  type ArtifactShareRecord,
} from './relay-magpie-artifacts-share.js'
import {
  handleShareComments,
  readShareCommentEventsSince,
  shareRoleCanComment,
  shareCommentEventsOffset,
} from './relay-magpie-artifacts-share-comments.js'
import { shareDataStoreScope, shareServerStoreScope } from './relay-magpie-artifacts-share-store.js'
import { allowArtifactWindowRate } from './relay-magpie-artifacts-rate.js'
import {
  ArtifactSampleError,
  readSampleCall,
  respondArtifactSample,
  sampleErrorReply,
} from './relay-magpie-artifacts-sample-api.js'
import {
  compileArtifactDbRuleSet,
  type ArtifactDbLevelName,
  type ArtifactDbViewer,
} from './relay-magpie-artifacts-db-rules.js'

const VISITOR_RE = /^[A-Za-z0-9_-]{16,64}$/
const WRITE_ROLES = new Set(['interact', 'edit', 'admin', 'owner'])

export function shareRoleCanWrite(role: string): boolean {
  return WRITE_ROLES.has(role)
}

/** 分享角色到 db 访问等级：view/comment 只读，interact 可写，edit/admin 为 admin，owner 为 owner。 */
export function shareRoleLevel(role: string): ArtifactDbLevelName {
  switch (role) {
    case 'owner':
      return 'owner'
    case 'edit':
    case 'admin':
      return 'admin'
    case 'interact':
      return 'interact'
    default:
      return 'view'
  }
}

/** 店主访客沿用本地制品页的 owner id，其它访客使用 v-<visitor>，与 {self} 规则一致。 */
export function shareRuntimeViewerId(share: ArtifactShareRecord, visitorId: string): string {
  return shareVisitorIsOwner(share, visitorId) ? 'owner' : `v-${visitorId}`
}

export function shareDbViewer(
  share: ArtifactShareRecord,
  inviteToken: string,
  visitorId: string,
): ArtifactDbViewer {
  return {
    id: shareRuntimeViewerId(share, visitorId),
    level: shareRoleLevel(shareWriterRole(share, inviteToken, visitorId)),
    agent: false,
  }
}

function visitorCookieName(shareId: string): string {
  return `magpie_visitor_${shareId}`
}

function readCookie(request: FastifyRequest, name: string): string {
  const raw = String(request.headers.cookie ?? '')
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=')
    if (idx < 0) continue
    if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim())
  }
  return ''
}

function visitorMayAccess(
  share: ArtifactShareRecord,
  request: FastifyRequest,
  visitorId: string,
): boolean {
  if (shareVisitorIsOwner(share, visitorId)) return true
  if (share.access !== 'invited') return true
  const invite = readCookie(request, `magpie_share_${share.id}`)
  return (
    shareInviteUsableForView(share, invite) ||
    shareInviteTokenValid(share, invite) ||
    Boolean(shareAclRole(share, visitorId))
  )
}

function assertLiveShareAccess(
  share: ArtifactShareRecord,
  request: FastifyRequest,
  visitorId: string,
): void {
  if (visitorMayAccess(share, request, visitorId)) return
  throw new ArtifactRuntimeError('not_granted', 'this share no longer lets this visitor in', 403)
}

export function appendSetCookie(reply: FastifyReply, cookie: string): void {
  const existing = reply.getHeader('set-cookie')
  const list = Array.isArray(existing) ? existing.map(String) : existing ? [String(existing)] : []
  list.push(cookie)
  reply.header('Set-Cookie', list)
}

/** 当前访客在本分享可写的角色：有效邀请链接授予的角色优先，否则取 defaultRole。 */
export function shareWriterRole(
  share: ArtifactShareRecord,
  inviteToken: string,
  visitorId = '',
): string {
  if (shareVisitorIsOwner(share, visitorId)) return 'owner'
  return shareInviteRole(share, inviteToken) ?? shareAclRole(share, visitorId) ?? share.defaultRole
}

/** 读取或创建本分享页的访客 Cookie，并返回稳定的访客 id。 */
export function ensureShareVisitor(
  request: FastifyRequest,
  reply: FastifyReply,
  shareId: string,
): string {
  const current = readCookie(request, visitorCookieName(shareId))
  if (VISITOR_RE.test(current)) return current
  const id = randomBytes(18).toString('base64url')
  appendSetCookie(
    reply,
    `${visitorCookieName(shareId)}=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000`,
  )
  return id
}

/** 读取或创建设备 Cookie（用于退出登录时只撤销当前设备的运行令牌）。 */
export function ensureShareDevice(
  request: FastifyRequest,
  reply: FastifyReply,
  shareId: string,
): string {
  const name = `magpie_device_${shareId}`
  const current = readCookie(request, name)
  if (VISITOR_RE.test(current)) return current
  const id = randomBytes(18).toString('base64url')
  appendSetCookie(reply, `${name}=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000`)
  return id
}

export async function shareRuntimeToken(
  shareId: string,
  visitorId: string,
  deviceId?: string,
): Promise<string> {
  if (deviceId) {
    const sig = await artifactPageToken(`share-rt\0${shareId}\0${visitorId}\0${deviceId}`)
    return `${visitorId}.${deviceId}.${sig}`
  }
  const sig = await artifactPageToken(`share-rt\0${shareId}\0${visitorId}`)
  return `${visitorId}.${sig}`
}

export async function verifyShareRuntimeToken(
  shareId: string,
  token: string,
): Promise<string | null> {
  const parts = token.split('.')
  if (parts.length === 3) {
    const [visitorId, deviceId, sig] = parts
    if (!visitorId || !deviceId || !sig) return null
    if (!VISITOR_RE.test(visitorId) || !VISITOR_RE.test(deviceId)) return null
    const expect = await artifactPageToken(`share-rt\0${shareId}\0${visitorId}\0${deviceId}`)
    const a = Buffer.from(expect, 'utf8')
    const b = Buffer.from(sig, 'utf8')
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null
    const share = await resolveSharedArtifact(shareId)
    if (!share || share.revokedDevices?.includes(deviceId)) return null
    return visitorId
  }
  if (parts.length !== 2) return null
  const [visitorId, sig] = parts
  if (!visitorId || !sig || !VISITOR_RE.test(visitorId)) return null
  const expect = await artifactPageToken(`share-rt\0${shareId}\0${visitorId}`)
  const a = Buffer.from(expect, 'utf8')
  const b = Buffer.from(sig, 'utf8')
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  return visitorId
}

/** 链接评论专用令牌：与页面运行时令牌分域签名，页面运行时拿不到评论写权限。 */
export async function shareCommentToken(
  shareId: string,
  visitorId: string,
  deviceId?: string,
): Promise<string> {
  if (deviceId) {
    const sig = await artifactPageToken(`share-comments\0${shareId}\0${visitorId}\0${deviceId}`)
    return `${visitorId}.${deviceId}.${sig}`
  }
  const sig = await artifactPageToken(`share-comments\0${shareId}\0${visitorId}`)
  return `${visitorId}.${sig}`
}

export async function verifyShareCommentToken(
  shareId: string,
  token: string,
): Promise<string | null> {
  const parts = token.split('.')
  if (parts.length !== 3 && parts.length !== 2) return null
  const [visitorId, maybeDevice, maybeSig] = parts
  const deviceId = parts.length === 3 ? maybeDevice : undefined
  const sig = parts.length === 3 ? maybeSig : maybeDevice
  if (!visitorId || !sig || !VISITOR_RE.test(visitorId)) return null
  if (deviceId && !VISITOR_RE.test(deviceId)) return null
  const scope = deviceId
    ? `share-comments\0${shareId}\0${visitorId}\0${deviceId}`
    : `share-comments\0${shareId}\0${visitorId}`
  const expect = await artifactPageToken(scope)
  const a = Buffer.from(expect, 'utf8')
  const b = Buffer.from(sig, 'utf8')
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  const share = await resolveSharedArtifact(shareId)
  if (!share || (deviceId && share.revokedDevices?.includes(deviceId))) return null
  return visitorId
}

function shareVersionOf(
  share: ArtifactShareRecord,
  meta: ArtifactMeta,
): ArtifactMeta['versions'][number] | null {
  return meta.versions.find((v) => v.n === share.version) ?? null
}

/** 分享页 window.claude 配置：只暴露 db / room，user 恒由运行时提供且按访客身份返回非 owner。 */
export async function sharedPageRuntimeConfig(
  share: ArtifactShareRecord,
  meta: ArtifactMeta,
  visitorId: string,
  inviteToken = '',
  deviceId?: string,
): Promise<ArtifactRuntimeConfig> {
  const version = shareVersionOf(share, meta) ?? meta.versions[meta.versions.length - 1]
  const declared = version?.capabilities ?? {}
  const asked = share.requests.find((r) => r.visitor === visitorId)
  const owner = shareVisitorIsOwner(share, visitorId)
  const role = shareWriterRole(share, inviteToken, visitorId)
  const caps: Record<string, unknown> = {}
  if (declared.db) caps.db = declared.db
  if (declared.room) caps.room = declared.room
  if (declared.endpoints) caps.endpoints = declared.endpoints
  if (declared.server) caps.server = declared.server
  if (declared.sample && (owner || shareRoleCanWrite(role))) caps.sample = declared.sample
  const comments = shareCommentsOn(share)
  const canComment = comments && (owner || shareRoleCanComment(role))
  return {
    api: `/api/shares/${share.id}/rt`,
    token: await shareRuntimeToken(share.id, visitorId, deviceId),
    caps,
    version: version?.n ?? share.version,
    pinned: false,
    shared: true,
    home: `/s/${share.id}/`,
    viewer: {
      id: shareRuntimeViewerId(share, visitorId),
      name: owner ? 'Owner' : (asked?.name ?? ''),
      owner,
      guest: !owner && !share.visitorEmails?.[visitorId],
      level: shareRoleLevel(owner ? 'owner' : role),
      canEdit: owner || shareRoleCanWrite(role),
      canComment,
      role: owner ? 'owner' : role,
    },
    ...(comments
      ? { comments: true, commentToken: await shareCommentToken(share.id, visitorId, deviceId) }
      : { comments: false }),
  }
}

async function loadLiveShare(
  shareId: string,
  capability: 'db' | 'room' | 'endpoints' | 'server' | 'sample',
): Promise<{ share: ArtifactShareRecord; meta: ArtifactMeta }> {
  const share = await resolveSharedArtifact(shareId)
  if (!share) throw new ArtifactRuntimeError('revoked', 'this shared artifact is gone', 404)
  let meta: ArtifactMeta
  try {
    meta = await readArtifactMeta(share.artifactId)
  } catch {
    throw new ArtifactRuntimeError('revoked', 'this shared artifact is gone', 404)
  }
  const version = shareVersionOf(share, meta) ?? meta.versions[meta.versions.length - 1]
  if (
    !version?.capabilities ||
    !Object.prototype.hasOwnProperty.call(version.capabilities, capability)
  ) {
    throw new ArtifactRuntimeError(
      'not_granted',
      `this shared page doesn't declare ${capability}`,
      403,
    )
  }
  return { share, meta }
}

/** 链接评论 HTTP 入口：评论专用令牌或店主 magpie 的分享 bearer 令牌；拒绝跨站 Origin；关闭后店主仍可 list/resolve/delete/purge。 */
export async function handleShareCommentsPost(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<unknown> {
  try {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const origin = String(request.headers.origin ?? '').trim()
    if (origin) {
      let originHost = ''
      try {
        originHost = new URL(origin).host
      } catch {
        originHost = ''
      }
      if (!originHost || originHost !== String(request.headers.host ?? '')) {
        throw new ArtifactRuntimeError(
          'not_permitted',
          "comments are written on the link's page",
          403,
        )
      }
    }
    const body = parseBody(request)
    const share = await resolveSharedArtifact(shareId)
    if (!share) throw new ArtifactRuntimeError('revoked', 'this shared artifact is gone', 404)
    const bearer = /^Bearer\s+(\S+)$/i.exec(String(request.headers.authorization ?? ''))?.[1] ?? ''
    const agent = Boolean(bearer && shareTokenMatches(share, bearer))
    const on = shareCommentsOn(share)
    let viewer: Parameters<typeof handleShareComments>[1]
    if (agent) {
      viewer = {
        id: 'owner',
        name: 'Owner',
        owner: true,
        role: 'owner',
        version: share.version,
        artifactVersion: 0,
        on,
        agent: true,
      }
    } else {
      const visitorId = await verifyShareCommentToken(shareId, strField(body.t))
      if (!visitorId) {
        throw new ArtifactRuntimeError('expired', 'the session ended; open the page again', 401)
      }
      assertLiveShareAccess(share, request, visitorId)
      const owner = shareVisitorIsOwner(share, visitorId)
      const role = owner
        ? 'owner'
        : shareWriterRole(share, readCookie(request, `magpie_share_${shareId}`), visitorId)
      const asked = share.requests.find((r) => r.visitor === visitorId)
      viewer = {
        id: shareRuntimeViewerId(share, visitorId),
        name: owner ? 'Owner' : (asked?.name ?? ''),
        owner,
        role,
        version: share.version,
        artifactVersion: 0,
        on,
        agent: false,
      }
    }
    const out = await handleShareComments(share, viewer, body, { ip: request.ip })
    return reply
      .header('Content-Type', 'application/json; charset=utf-8')
      .header('Cache-Control', 'no-store')
      .header('X-Content-Type-Options', 'nosniff')
      .send(JSON.stringify(out))
  } catch (e) {
    return apiError(reply, e)
  }
}

export async function handleShareRuntimePost(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<unknown> {
  try {
    const params = request.params as { shareId?: string; call?: string }
    const shareId = String(params.shareId ?? '')
    const call = String(params.call ?? '')
    if (call === 'comments') return await handleShareCommentsPost(request, reply)
    if (call !== 'db' && call !== 'endpoints' && call !== 'server') {
      throw new ArtifactRuntimeError('not_found', 'no such shared runtime call', 404)
    }
    const body = parseBody(request)
    const visitorId = await verifyShareRuntimeToken(shareId, strField(body.t))
    if (!visitorId) throw new ArtifactRuntimeError('not_granted', 'invalid visitor token', 403)
    if (call === 'endpoints') {
      const { share, meta } = await loadLiveShare(shareId, 'endpoints')
      assertLiveShareAccess(share, request, visitorId)
      const role = shareWriterRole(share, readCookie(request, `magpie_share_${shareId}`), visitorId)
      const writable = shareRoleCanWrite(role)
      const method =
        typeof body.method === 'string' && body.method ? body.method.toUpperCase() : 'GET'
      if (method !== 'GET' && !writable) {
        throw new ArtifactRuntimeError('not_permitted', 'sign in to call mutating endpoints', 403)
      }
      const owner = shareVisitorIsOwner(share, visitorId)
      const version = shareVersionOf(share, meta) ?? meta.versions[meta.versions.length - 1]
      const dbViewer: ArtifactDbViewer = {
        id: shareRuntimeViewerId(share, visitorId),
        level: shareRoleLevel(role),
        agent: false,
      }
      const endpointDataScope = {
        ...shareDataStoreScope(share.artifactId, shareId),
        readOnly: !writable,
        dbCapabilities: version?.capabilities?.db ?? {},
        viewer: dbViewer,
      }
      const res = await invokeArtifactEndpoint(
        share.artifactId,
        share.version,
        {
          method: body.method,
          path: strField(body.path),
          query:
            body.query && typeof body.query === 'object' && !Array.isArray(body.query)
              ? (body.query as Record<string, string>)
              : undefined,
          body: body.body,
        },
        {
          id: dbViewer.id,
          level: dbViewer.level,
          isOwner: owner,
        },
        endpointDataScope,
      )
      return reply
        .header('Content-Type', 'application/json; charset=utf-8')
        .header('Cache-Control', 'no-store')
        .header('X-Content-Type-Options', 'nosniff')
        .send(JSON.stringify(res))
    }
    if (call === 'server') {
      const { share } = await loadLiveShare(shareId, 'server')
      assertLiveShareAccess(share, request, visitorId)
      const serverScope = shareServerStoreScope(share.artifactId, shareId)
      const writable = shareRoleCanWrite(
        shareWriterRole(share, readCookie(request, `magpie_share_${shareId}`), visitorId),
      )
      const op = strField(body.op) || 'get'
      const sinceRaw = Number(body.sinceSeq ?? 0)
      const sinceSeq = Number.isFinite(sinceRaw) && sinceRaw > 0 ? Math.floor(sinceRaw) : 0
      const mutating = op === 'push' || op === 'file_put' || op === 'file_delete'
      if (mutating && !writable) {
        throw new ArtifactRuntimeError(
          'not_granted',
          'this share gives visitors view access only',
          403,
        )
      }
      let out: unknown
      if (op === 'get' || op === 'sync') {
        out = await getServerState(
          share.artifactId,
          share.version,
          sinceSeq,
          process.env,
          serverScope,
        )
      } else if (op === 'push') {
        out = await syncServerOps(
          share.artifactId,
          share.version,
          sinceSeq,
          body.ops,
          {
            id: shareRuntimeViewerId(share, visitorId),
          },
          process.env,
          serverScope,
          shareDataStoreScope(share.artifactId, shareId),
        )
      } else if (op === 'file_put') {
        const file = await putServerFile(
          share.artifactId,
          share.version,
          body.name,
          body.contentType,
          body.text,
          process.env,
          serverScope,
        )
        out = { file }
      } else if (op === 'file_delete') {
        out = {
          deleted: await deleteServerFile(
            share.artifactId,
            share.version,
            body.name,
            process.env,
            serverScope,
          ),
        }
      } else {
        throw new ArtifactRuntimeError(
          'invalid_argument',
          `${JSON.stringify(op)} isn't a server call`,
          400,
        )
      }
      return reply
        .header('Content-Type', 'application/json; charset=utf-8')
        .header('Cache-Control', 'no-store')
        .header('X-Content-Type-Options', 'nosniff')
        .send(JSON.stringify(out))
    }
    const { share, meta } = await loadLiveShare(shareId, 'db')
    assertLiveShareAccess(share, request, visitorId)
    const version = shareVersionOf(share, meta) ?? meta.versions[meta.versions.length - 1]
    const dbViewer = shareDbViewer(share, readCookie(request, `magpie_share_${shareId}`), visitorId)
    const dataScope = {
      ...shareDataStoreScope(share.artifactId, shareId),
      dbCapabilities: version?.capabilities?.db ?? {},
      viewer: dbViewer,
    }
    const op = strField(body.op)
    const id = share.artifactId
    let out: unknown = {}
    const docMeta: Record<string, { version?: number; updated?: number }> = {}
    if (op === 'get' || op === 'query') {
      const info = (await artifactData(id, 'meta', {}, process.env, dataScope)) as {
        docs?: Record<string, { version?: number; updated?: number }>
      }
      Object.assign(docMeta, info.docs ?? {})
    }
    if (op === 'get') {
      const path = strField(body.path)
      try {
        const res = (await artifactData(id, 'get', { path }, process.env, dataScope)) as Record<
          string,
          unknown
        >
        out = { doc: runtimeDoc(res, path, docMeta[path]) }
      } catch (e) {
        if (e instanceof ArtifactError && e.code === 'not_found') out = { doc: null }
        else throw e
      }
    } else if (op === 'query') {
      const collection = strField(body.collection)
      const where = Array.isArray(body.where) ? body.where : []
      const orderBy = strField(body.orderBy)
      const desc = body.desc === true
      const limitRaw = Number(body.limit ?? 0)
      const limit = Number.isInteger(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 1000) : 100
      const rows = (await artifactData(
        id,
        'query',
        {
          path: collection,
          where,
          order_by: orderBy,
          desc,
          limit,
        },
        process.env,
        dataScope,
      )) as Array<{ id: string } & Record<string, unknown>>
      out = {
        docs: rows.map((row) =>
          runtimeDoc(row, `${collection}/${row.id}`, docMeta[`${collection}/${row.id}`]),
        ),
      }
    } else if (op === 'acquire') {
      out = await artifactData(
        id,
        'acquire',
        {
          path: strField(body.path),
          holder: body.holder,
          ttlMs: body.ttlMs,
          data: body.data,
        },
        process.env,
        dataScope,
      )
    } else if (op === 'set' || op === 'update' || op === 'delete') {
      await artifactData(
        id,
        op,
        {
          path: strField(body.path),
          data: body.data as Record<string, unknown>,
        },
        process.env,
        dataScope,
      )
      out = {}
    } else {
      throw new ArtifactRuntimeError(
        'capability_removed',
        `${JSON.stringify(op)} isn't a store call`,
        400,
      )
    }
    return reply
      .header('Content-Type', 'application/json; charset=utf-8')
      .header('Cache-Control', 'no-store')
      .header('X-Content-Type-Options', 'nosniff')
      .send(JSON.stringify(out))
  } catch (e) {
    return apiError(reply, e)
  }
}

/** 共享页 AI 采样：interact 及以上角色可用，每分享每小时 20 轮，复用本地页采样核心与号池转发器。 */
export async function handleShareSamplePost(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<unknown> {
  try {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const c = readSampleCall(request.body)
    const visitorId = await verifyShareRuntimeToken(shareId, typeof c.t === 'string' ? c.t : '')
    if (!visitorId) throw new ArtifactSampleError(403, 'not_granted', 'invalid visitor token')
    const { share, meta } = await loadLiveShare(shareId, 'sample')
    assertLiveShareAccess(share, request, visitorId)
    const role = shareWriterRole(share, readCookie(request, `magpie_share_${shareId}`), visitorId)
    if (!shareRoleCanWrite(role)) {
      throw new ArtifactSampleError(
        403,
        'not_granted',
        'sampling on a shared page needs interact access or higher',
      )
    }
    const allowed = await allowArtifactWindowRate(
      share.artifactId,
      `share-sample-${share.id}.json`,
      20,
      3_600_000,
    )
    if (!allowed) {
      throw new ArtifactSampleError(
        429,
        'rate_limited',
        'a shared page asks at most 20 times an hour',
      )
    }
    const version = shareVersionOf(share, meta) ?? meta.versions[meta.versions.length - 1]
    return await respondArtifactSample(reply, share.artifactId, version?.capabilities ?? {}, c)
  } catch (e) {
    return sampleErrorReply(reply, e)
  }
}

/** 分享页 server 同步事件流（SSE），复用制品 server 的 seq 监听。 */
export async function serveShareServerEvents(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  try {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const query = request.query as { t?: string }
    const visitorId = await verifyShareRuntimeToken(shareId, strField(query.t))
    if (!visitorId) throw new ArtifactRuntimeError('not_granted', 'invalid visitor token', 403)
    const { share } = await loadLiveShare(shareId, 'server')
    assertLiveShareAccess(share, request, visitorId)
    const serverScope = shareServerStoreScope(share.artifactId, shareId)
    reply.hijack()
    const raw = reply.raw
    raw.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      'X-Content-Type-Options': 'nosniff',
    })
    raw.write('retry: 2000\n: server\n\n')
    let closed = false
    let unsubscribe = () => {}
    let unsubscribeGone = () => {}
    let beat: ReturnType<typeof setInterval> | undefined
    const cleanup = () => {
      if (closed) return
      closed = true
      if (beat) clearInterval(beat)
      unsubscribe()
      unsubscribeGone()
      try {
        raw.end()
      } catch {
        // 已断开
      }
    }
    const send = (event: unknown) => {
      if (closed) return
      try {
        raw.write(`data: ${JSON.stringify(event)}\n\n`)
      } catch {
        cleanup()
      }
    }
    unsubscribe = watchServerSeq(share.artifactId, (seq) => send({ seq }), `share:${shareId}`)
    unsubscribeGone = subscribeArtifactEvents(share.artifactId, (event) => {
      if (event.deleted || event.shareStopped) {
        cleanup()
        return
      }
      if (!event.shareAccessChanged) return
      void resolveSharedArtifact(shareId)
        .then((cur) => {
          if (closed) return
          if (!cur || !visitorMayAccess(cur, request, visitorId)) cleanup()
        })
        .catch(() => cleanup())
    })
    beat = setInterval(() => {
      if (closed) return
      try {
        raw.write(': ping\n\n')
      } catch {
        cleanup()
      }
    }, 15000)
    request.raw.on('close', cleanup)
    reply.raw.on('close', cleanup)
    raw.on('error', cleanup)
    send({ seq: await readServerSeq(share.artifactId, process.env, serverScope) })
  } catch (e) {
    apiError(reply, e)
  }
}

/** 分享页 db 事件流（SSE），复用与制品页相同的订阅与数据版本轮询。 */
export async function serveShareEvents(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  try {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const query = request.query as { t?: string }
    const visitorId = await verifyShareRuntimeToken(shareId, strField(query.t))
    if (!visitorId) throw new ArtifactRuntimeError('not_granted', 'invalid visitor token', 403)
    const { share, meta } = await loadLiveShare(shareId, 'db')
    assertLiveShareAccess(share, request, visitorId)
    const dataScope = shareDataStoreScope(share.artifactId, shareId)
    const version = shareVersionOf(share, meta) ?? meta.versions[meta.versions.length - 1]
    const dbViewer = shareDbViewer(share, readCookie(request, `magpie_share_${shareId}`), visitorId)
    const dbRules = compileArtifactDbRuleSet(version?.capabilities?.db ?? {})
    reply.hijack()
    const raw = reply.raw
    raw.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      'X-Content-Type-Options': 'nosniff',
    })
    raw.write(': connected\n\n')
    let closed = false
    const send = (event: unknown) => {
      if (closed) return
      try {
        raw.write(`data: ${JSON.stringify(event)}\n\n`)
      } catch {
        closed = true
      }
    }
    const unsubscribe = subscribeArtifactEvents(`share:${shareId}`, (event) => {
      if (event.version !== undefined || event.shareComments) return
      if (event.deleted) {
        send({})
        closed = true
        try {
          raw.end()
        } catch {
          // 已断开
        }
        return
      }
      if (event.paths) {
        const visible = event.paths.filter((path) =>
          dbRules.can(dbViewer, String(path).split('/'), false),
        )
        if (visible.length) send({ paths: visible })
      } else send({})
    })
    const endStream = () => {
      cleanup()
      try {
        raw.end()
      } catch {
        // 已断开
      }
    }
    const unsubscribeGone = subscribeArtifactEvents(share.artifactId, (event) => {
      if (closed) return
      if (event.deleted || event.shareStopped) {
        endStream()
        return
      }
      if (!event.shareAccessChanged) return
      void resolveSharedArtifact(shareId)
        .then((cur) => {
          if (closed) return
          if (!cur || !visitorMayAccess(cur, request, visitorId)) endStream()
        })
        .catch(() => endStream())
    })
    let rev = await readArtifactDataRev(share.artifactId, process.env, dataScope)
    const poll = setInterval(() => {
      if (closed) return
      void readArtifactDataRev(share.artifactId, process.env, dataScope)
        .then((next) => {
          if (closed || next === rev) return
          rev = next
          send({})
        })
        .catch(() => {})
    }, 2000)
    const beat = setInterval(() => {
      if (closed) return
      try {
        raw.write(': ping\n\n')
      } catch {
        closed = true
      }
    }, 15000)
    const cleanup = () => {
      if (closed) return
      closed = true
      clearInterval(poll)
      clearInterval(beat)
      unsubscribe()
      unsubscribeGone()
    }
    request.raw.on('close', cleanup)
    reply.raw.on('close', cleanup)
    raw.on('error', cleanup)
  } catch (e) {
    apiError(reply, e)
  }
}

/** 分享页房间 WebSocket：访客接入同一 ArtifactRoomHub 并标记 guest。 */
/** 分享链接评论事件流（SSE）：只认评论令牌，推送评论增量与开关变化。 */
export async function serveShareCommentEvents(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  try {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const query = request.query as { t?: string }
    const visitorId = await verifyShareCommentToken(shareId, strField(query.t))
    if (!visitorId) {
      throw new ArtifactRuntimeError('expired', 'the session ended; open the page again', 401)
    }
    const share = await resolveSharedArtifact(shareId)
    if (!share) throw new ArtifactRuntimeError('revoked', 'this shared artifact is gone', 404)
    assertLiveShareAccess(share, request, visitorId)
    if (!shareCommentsOn(share)) {
      throw new ArtifactRuntimeError('comments_off', "this page doesn't take comments", 403)
    }
    reply.hijack()
    const raw = reply.raw
    raw.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      'X-Content-Type-Options': 'nosniff',
    })
    raw.write(': connected\n\n')
    let closed = false
    let unsubscribeLife = () => {}
    const send = (event: unknown) => {
      if (closed) return
      try {
        raw.write(`data: ${JSON.stringify(event)}\n\n`)
      } catch {
        cleanup()
      }
    }
    const cleanup = () => {
      if (closed) return
      closed = true
      clearInterval(poll)
      clearInterval(watch)
      clearInterval(beat)
      unsubscribeLife()
      try {
        raw.end()
      } catch {
        // 已断开
      }
    }
    let offset = await shareCommentEventsOffset(share.artifactId)
    let polling = false
    const poll = setInterval(() => {
      if (closed || polling) return
      polling = true
      void readShareCommentEventsSince(share.artifactId, offset)
        .then(({ events, offset: next }) => {
          offset = next
          if (closed) return
          for (const payload of events) send({ t: 'comments', ...payload })
        })
        .catch(() => {})
        .finally(() => {
          polling = false
        })
    }, 150)
    const watch = setInterval(() => {
      if (closed) return
      void resolveSharedArtifact(shareId)
        .then((cur) => {
          if (closed) return
          if (!cur || !visitorMayAccess(cur, request, visitorId)) {
            cleanup()
            return
          }
          if (!shareCommentsOn(cur)) {
            send({ t: 'comments', on: false })
            cleanup()
          }
        })
        .catch(() => cleanup())
    }, 1000)
    unsubscribeLife = subscribeArtifactEvents(share.artifactId, (event) => {
      if (closed) return
      if (event.deleted || event.shareStopped) {
        cleanup()
        return
      }
      if (!event.shareAccessChanged) return
      void resolveSharedArtifact(shareId)
        .then((cur) => {
          if (closed) return
          if (!cur || !visitorMayAccess(cur, request, visitorId)) {
            cleanup()
            return
          }
          if (!shareCommentsOn(cur)) {
            send({ t: 'comments', on: false })
            cleanup()
          }
        })
        .catch(() => cleanup())
    })
    const beat = setInterval(() => {
      if (closed) return
      try {
        raw.write(': ping\n\n')
      } catch {
        cleanup()
      }
    }, 15000)
    request.raw.on('close', cleanup)
    reply.raw.on('close', cleanup)
    raw.on('error', cleanup)
  } catch (e) {
    apiError(reply, e)
  }
}

export async function attachSharedRoomSocket(
  socket: ArtifactRoomSocket,
  request: FastifyRequest,
): Promise<void> {
  const params = (request.params ?? {}) as { shareId?: string }
  const query = (request.query ?? {}) as { t?: string }
  const shareId = String(params.shareId ?? '')
  let visitorId: string | null = null
  let share: ArtifactShareRecord | null = null
  try {
    visitorId = await verifyShareRuntimeToken(shareId, String(query.t ?? ''))
    if (!visitorId) throw new ArtifactRuntimeError('not_granted', 'invalid visitor token', 403)
    const live = await loadLiveShare(shareId, 'room')
    share = live.share
    assertLiveShareAccess(share, request, visitorId)
  } catch (e) {
    const code =
      e && typeof e === 'object' && 'code' in e ? String((e as { code: unknown }).code) : 'error'
    const message = e instanceof Error ? e.message : 'shared room refused'
    try {
      socket.send(JSON.stringify({ t: 'error', code, message }))
      socket.close(code === 'not_granted' ? 4403 : 4404, message.slice(0, 120))
    } catch {
      // 已断开
    }
    return
  }
  const hub = artifactRoomHub()
  const conn = hub.connect(
    (payload) => socket.send(JSON.stringify(payload)),
    null,
    `v-${visitorId}`,
    share!.artifactId,
    true,
  )
  let closed = false
  let unsubscribe = () => {}
  const cleanup = () => {
    if (closed) return
    closed = true
    unsubscribe()
    hub.disconnect(conn)
  }
  const closeWith = (code: number, reason: string) => {
    cleanup()
    try {
      socket.close(code, reason)
    } catch {
      // 已断开
    }
  }
  unsubscribe = subscribeArtifactEvents(share!.artifactId, (event) => {
    if (event.deleted) {
      closeWith(4001, 'artifact deleted')
      return
    }
    if (event.shareStopped) {
      closeWith(4003, 'sharing stopped')
      return
    }
    if (!event.shareAccessChanged) return
    void resolveSharedArtifact(shareId)
      .then((cur) => {
        if (closed) return
        if (!cur || !visitorMayAccess(cur, request, visitorId ?? '')) {
          closeWith(4403, 'access changed')
        }
      })
      .catch(() => closeWith(4403, 'access changed'))
  })
  socket.on('message', (raw) => {
    if (closed) return
    if (typeof raw === 'string') hub.handleRaw(conn, raw)
    else if (raw instanceof Buffer) hub.handleRaw(conn, raw)
    else if (raw && typeof raw === 'object' && 'toString' in raw) hub.handleRaw(conn, String(raw))
  })
  socket.on('close', cleanup)
  socket.on('error', cleanup)
}
