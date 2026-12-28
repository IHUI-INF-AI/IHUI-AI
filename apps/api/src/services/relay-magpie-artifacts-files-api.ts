/**
 * Magpie Artifacts `files` 接口（2026-12-23 第 313 批）。
 *
 * POST /a/<ref>/_api/files 只接受外壳令牌、只接受本机回环请求：
 * - list/read/download 返回 JSON；
 * - save 以 application/octet-stream 流式返回文件字节，客户端必须是查看器外壳；
 * - 每个制品每分钟最多 600 次调用。
 */
import { createReadStream } from 'node:fs'
import type { FastifyReply, FastifyRequest } from 'fastify'
import {
  ArtifactFilesError,
  checkArtifactFilesRate,
  runArtifactFilesOp,
} from './relay-magpie-artifacts-files.js'
import { parseArtifactRef, readArtifactMeta } from './relay-magpie-artifacts.js'
import { ArtifactRuntimeError, verifyArtifactShellToken } from './relay-magpie-artifacts-runtime.js'

function loopback(request: FastifyRequest): boolean {
  const h = (request.hostname || '').toLowerCase().replace(/^\[|\]$/g, '')
  return h === 'localhost' || h === '127.0.0.1' || h === '::1'
}

function parseBody(request: FastifyRequest): Record<string, unknown> {
  const raw = Buffer.isBuffer(request.body)
    ? request.body
    : typeof request.body === 'string'
      ? Buffer.from(request.body, 'utf8')
      : Buffer.alloc(0)
  if (raw.length > 1 << 20) {
    throw new ArtifactFilesError('bad_request', 'a files call is at most 1 MiB')
  }
  try {
    const parsed = JSON.parse(raw.toString('utf8')) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not an object')
    }
    return parsed as Record<string, unknown>
  } catch {
    throw new ArtifactFilesError('bad_request', 'the files call must be a JSON object')
  }
}

function errorReply(reply: FastifyReply, e: unknown) {
  let status = 500
  let code = 'unavailable'
  let message = 'files failed'
  if (e instanceof ArtifactFilesError) {
    code = e.code
    message = e.message
    if (e.code === 'bad_request') status = 400
    else if (e.code === 'not_found') status = 404
    else if (e.code === 'not_granted' || e.code === 'capability_disabled') status = 403
    else if (e.code === 'too_large') status = 413
    else if (e.code === 'rate_limited') status = 429
    else if (e.code === 'changed') status = 409
  } else if (e instanceof ArtifactRuntimeError) {
    status = e.status
    code = e.code
    message = e.message
  }
  return reply
    .status(status)
    .header('Content-Type', 'application/json; charset=utf-8')
    .header('Cache-Control', 'no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .send(JSON.stringify({ error: { code, message } }))
}

export async function handleArtifactFiles(
  request: FastifyRequest,
  reply: FastifyReply,
  refSeg: string,
) {
  try {
    if (!loopback(request)) {
      throw new ArtifactFilesError('not_granted', 'files are reached from this computer only')
    }
    const body = parseBody(request)
    const ref = parseArtifactRef(refSeg)
    if (!ref) throw new ArtifactFilesError('not_granted', 'no such artifact here')
    const token = typeof body.t === 'string' ? body.t : ''
    if (!(await verifyArtifactShellToken(ref.id, token))) {
      throw new ArtifactFilesError('not_granted', "files are read from the artifact's viewer shell")
    }
    let meta
    try {
      meta = await readArtifactMeta(ref.id)
    } catch {
      throw new ArtifactFilesError('not_found', 'the artifact is gone')
    }
    const n = ref.version || meta.versions[meta.versions.length - 1]!.n
    const version = meta.versions.find((v) => v.n === n)
    if (!version) throw new ArtifactFilesError('not_found', 'no such version')
    if (!Object.prototype.hasOwnProperty.call(version.capabilities ?? {}, 'files')) {
      throw new ArtifactFilesError('capability_disabled', "this version doesn't declare files")
    }
    const root = version.filesDir
    if (!root)
      throw new ArtifactFilesError('capability_disabled', 'this version has no files folder')
    checkArtifactFilesRate(ref.id)
    const result = await runArtifactFilesOp(root, body)
    if (result.file) {
      const { file } = result
      const encoded = encodeURIComponent(file.name)
      reply
        .header('Content-Type', 'application/octet-stream')
        .header('Content-Length', String(file.size))
        .header(
          'Content-Disposition',
          `attachment; filename="${file.name.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '_')}"; filename*=UTF-8''${encoded}`,
        )
        .header('X-Magpie-Size', String(file.size))
        .header('X-Magpie-Revision', file.revision)
        .header('Cache-Control', 'no-store')
        .header('X-Content-Type-Options', 'nosniff')
      return reply.status(200).send(createReadStream(file.filePath))
    }
    let payload: Record<string, unknown> = {}
    if (result.list) payload = result.list
    else if (result.read) {
      payload = {
        bytes: result.read.bytes.toString('base64'),
        size: result.read.size,
        revision: result.read.revision,
      }
    } else if (result.info) payload = result.info
    return reply
      .status(200)
      .header('Content-Type', 'application/json; charset=utf-8')
      .header('Cache-Control', 'no-store')
      .header('X-Content-Type-Options', 'nosniff')
      .send(JSON.stringify(payload))
  } catch (e) {
    return errorReply(reply, e)
  }
}
