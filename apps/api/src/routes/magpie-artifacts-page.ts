/**
 * /a/<id>/、/a/<id>@<n>/、运行时 _api 与 /_blob/<id> — 本机产物页（2026-12-23 第 301/302 批）。
 *
 * 对齐上游 artifactPage：产物页是别人的代码，在独立不透明源沙箱里跑：
 * - CSP sandbox 无 allow-same-origin，读不到网关 Cookie/存储/响应；
 * - nosniff + Referrer-Policy: no-referrer；辅助文件带 ACAO * 供模块脚本与 fetch 读取；
 * - 编号版本不可变强缓存一年，最新版本 no-cache + ETag；支持 Range 读取大文件；
 * - 导航打开的页面按版本能力注入独立实现的 window.claude 运行时；_api 复用 301 存储与数据面。
 */
import { createReadStream } from 'node:fs'
import { randomBytes } from 'node:crypto'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import {
  ARTIFACT_DEVICE_CAPABILITIES,
  ARTIFACT_PAGE_PATH,
  ArtifactError,
  artifactContentType,
  artifactEtag,
  artifactPageUrl,
  cleanArtifactPath,
  htmlFragment,
  openArtifactFile,
  pageTitle,
  readArtifactMeta,
} from '../services/relay-magpie-artifacts.js'
import {
  injectArtifactOg,
  renderArtifactOgSvg,
  type ArtifactOgMeta,
} from '../services/relay-magpie-artifacts-og.js'
import {
  ARTIFACT_SCRIPT_MAX_SOURCE,
  compileArtifactScript,
  isCompilableArtifactScript,
  isTextScriptBuffer,
} from '../services/relay-magpie-artifacts-jsx.js'
import {
  artifactAppIconPng,
  artifactAppManifest,
  artifactAppWorkerJs,
  injectArtifactPwaHead,
} from '../services/relay-magpie-artifacts-pwa.js'
import {
  ARTIFACT_MAX_API_BODY,
  artifactPageToken,
  artifactShellToken,
  injectArtifactRuntime,
  type ArtifactRuntimeConfig,
} from '../services/relay-magpie-artifacts-runtime.js'
import {
  artifactRuntimeFor,
  handleArtifactRuntimePost,
  serveArtifactBlob,
  serveArtifactEvents,
  serveArtifactReadsEvents,
  serveArtifactServerEvents,
  serveArtifactSessionEvents,
} from '../services/relay-magpie-artifacts-runtime-api.js'
import { attachArtifactRoomSocket } from '../services/relay-magpie-artifacts-room.js'
import { attachArtifactCallSocket } from '../services/relay-magpie-artifacts-call-ws.js'
import { closeAllArtifactReplSessions } from '../services/relay-magpie-artifacts-repl.js'
import magpieArtifactsShareRoutes from './magpie-artifacts-share.js'
import { serveArtifactDesktopEvents } from '../services/relay-magpie-artifacts-desktop-api.js'
import {
  handleArtifactCommentImageGet,
  handleArtifactCommentImageUpload,
  serveArtifactShellEvents,
} from '../services/relay-magpie-artifacts-shell-api.js'
import { artifactShellCsp, artifactShellHtml } from '../services/relay-magpie-artifacts-shell.js'
import { readArtifactMcpManifest } from '../services/relay-magpie-artifacts-mcp-manifest.js'
import { ARTIFACT_LIBS_PATH, readArtifactLib } from '../services/relay-magpie-artifacts-libs.js'

const ARTIFACT_PAGE_CSP = [
  'sandbox allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-downloads',
  "default-src 'self' data: blob: https:",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https:",
  "style-src 'self' 'unsafe-inline' https:",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob: https:",
  "font-src 'self' data: https:",
  "connect-src 'self' http: https:",
  "manifest-src 'self'",
  "worker-src 'self'",
].join('; ')

function decodeSeg(raw: string): string {
  try {
    return decodeURIComponent(raw)
  } catch {
    throw new ArtifactError('bad_path', 'malformed path encoding')
  }
}

function parseRefSegment(seg: string): { id: string; version: number } | null {
  const m = /^([a-z2-7]{26})(?:@(\d+))?$/.exec(seg)
  if (!m) return null
  let version = 0
  if (m[2]) {
    const n = Number(m[2])
    if (!Number.isInteger(n) || n < 1) return null
    version = n
  }
  return { id: m[1]!, version }
}

function parseRange(
  header: string | undefined,
  size: number,
): { start: number; end: number } | null | 'bad' {
  if (!header) return null
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!m) return 'bad'
  const [, a, b] = m
  if (!a && !b) return 'bad'
  let start: number
  let end: number
  if (!a) {
    const suffix = Number(b)
    if (!Number.isInteger(suffix) || suffix <= 0) return 'bad'
    start = Math.max(0, size - suffix)
    end = size - 1
  } else {
    start = Number(a)
    end = b ? Number(b) : size - 1
  }
  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    start >= size ||
    end < start
  )
    return 'bad'
  return { start, end: Math.min(end, size - 1) }
}

function errorReply(reply: FastifyReply, e: unknown) {
  if (e instanceof ArtifactError) {
    const status =
      e.code === 'not_found'
        ? 404
        : e.code === 'bad_path' || e.code === 'bad_ref' || e.code === 'bad_request'
          ? 400
          : e.code === 'too_large'
            ? 413
            : e.code === 'busy' || e.code === 'too_many_requests'
              ? 429
              : 500
    return reply
      .status(status)
      .header('Content-Type', 'text/plain; charset=utf-8')
      .header('X-Content-Type-Options', 'nosniff')
      .header('Cache-Control', 'no-store')
      .send(e.message.replace(/[\r\n]+/g, ' '))
  }
  return reply
    .status(500)
    .header('Content-Type', 'text/plain; charset=utf-8')
    .send('artifact could not be served')
}

async function serveArtifactOg(request: FastifyRequest, reply: FastifyReply) {
  try {
    const refSeg = String((request.params as { ref?: string }).ref ?? '')
    const ref = parseRefSegment(refSeg)
    if (!ref) {
      return reply
        .status(404)
        .header('Content-Type', 'text/plain; charset=utf-8')
        .send('no artifact was named')
    }
    const meta = await readArtifactMeta(ref.id)
    const version = ref.version > 0 ? ref.version : 0
    if (version > 0 && !meta.versions.some((v) => v.n === version)) {
      throw new ArtifactError('not_found', `artifact ${ref.id} has no version ${version}`)
    }
    const svg = renderArtifactOgSvg({
      id: ref.id,
      title: meta.title || ref.id,
      description: meta.description,
    })
    const buf = Buffer.from(svg, 'utf8')
    return reply
      .status(200)
      .header('Content-Type', 'image/svg+xml; charset=utf-8')
      .header('Content-Length', String(buf.length))
      .header('X-Content-Type-Options', 'nosniff')
      .header('Cache-Control', 'no-cache, no-transform')
      .header('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'")
      .send(buf)
  } catch (e) {
    return errorReply(reply, e)
  }
}

function artifactOgFor(
  id: string,
  version: number,
  title: string,
  description?: string,
): ArtifactOgMeta {
  const url = artifactPageUrl(id, version)
  return { title, description, url, image: `${url}og.svg`, siteName: 'IHUI AI' }
}

async function serveArtifact(request: FastifyRequest, reply: FastifyReply) {
  try {
    if (request.method === 'HEAD' || request.method === 'GET') {
      const wildcard = String((request.params as { '*'?: string })['*'] ?? '')
      const raw = wildcard.split('/')
      const refSeg = raw[0] ?? ''
      if (!refSeg) {
        return reply
          .status(404)
          .header('Content-Type', 'text/plain; charset=utf-8')
          .send('no artifact was named')
      }
      const ref = parseRefSegment(refSeg)
      if (!ref) {
        return reply
          .status(404)
          .header('Content-Type', 'text/plain; charset=utf-8')
          .send('no artifact was named')
      }
      // 目录地址缺尾斜杠时先重定向，浏览器才会以 /a/<ref>/ 为基准解析页面相对链接。
      if (wildcard === refSeg) {
        const queryAt = request.url.indexOf('?')
        const query = queryAt >= 0 ? request.url.slice(queryAt) : ''
        return reply.redirect(`/a/${refSeg}/${query}`, 302)
      }
      const rest = raw.slice(1)
      // 目录地址以 / 结尾；没有辅助路径时 rest 为 [''] 或 []，均取 index.html。
      if (rest.length > 0 && rest[rest.length - 1] === '') rest.pop()
      let rel: string | undefined
      if (rest.length > 0) {
        const decoded = rest.map(decodeSeg)
        if (
          decoded.some((s) => !s || s === '.' || s === '..' || s.includes('/') || s.includes('\\'))
        ) {
          throw new ArtifactError('bad_path', 'bad file path')
        }
        rel = cleanArtifactPath(decoded.join('/'))
      }
      const file = await openArtifactFile(ref.id, ref.version, rel)
      const isHtml =
        file.filePath === 'index.html' ||
        file.filePath.endsWith('.html') ||
        file.filePath.endsWith('.htm')
      const pinned = ref.version > 0
      const etag = artifactEtag(ref.id, file.version.n)
      const dest = String(request.headers['sec-fetch-dest'] ?? '').toLowerCase()
      // 浏览器标签直接打开时给查看器外壳；iframe 请求同一地址仍返回沙箱页面。
      if (request.method === 'GET' && rel === undefined && isHtml && dest === 'document') {
        file.stream.destroy()
        const nonce = randomBytes(16).toString('base64')
        const token = await artifactShellToken(ref.id)
        const capsRaw = file.version.capabilities ?? {}
        const commentsCap = (capsRaw.comments ?? {}) as Record<string, unknown>
        const hasComments = Object.prototype.hasOwnProperty.call(capsRaw, 'comments')
        const composerOnly = commentsCap.composer_only === true || commentsCap.composerOnly === true
        const customAnchors = commentsCap.customAnchors === true
        const hasFiles =
          Object.prototype.hasOwnProperty.call(capsRaw, 'files') &&
          typeof file.version.filesDir === 'string'
        const hasDictation = Object.prototype.hasOwnProperty.call(capsRaw, 'dictation')
        const hasTts = Object.prototype.hasOwnProperty.call(capsRaw, 'tts')
        const hasPaste = Object.prototype.hasOwnProperty.call(capsRaw, 'paste')
        const hasRoom = Object.prototype.hasOwnProperty.call(capsRaw, 'room')
        const hasCall = Object.prototype.hasOwnProperty.call(capsRaw, 'call')
        const hasDesktop = Object.prototype.hasOwnProperty.call(capsRaw, 'desktop')
        const hasTrace = Object.prototype.hasOwnProperty.call(capsRaw, 'trace')
        const devices = ARTIFACT_DEVICE_CAPABILITIES.filter((cap) =>
          Object.prototype.hasOwnProperty.call(capsRaw, cap),
        )
        const mcpManifest = readArtifactMcpManifest(capsRaw)
        const shellHtml = artifactShellHtml(
          {
            id: ref.id,
            version: file.version.n,
            pinned,
            api: `/a/${ref.id}${pinned ? `@${ref.version}` : ''}`,
            base: '/a/',
            home: `/a/${ref.id}/`,
            token,
            title: file.meta.title || ref.id,
            ...(pinned ? {} : { app: `/a/${ref.id}/_api` }),
            comments: hasComments,
            ...(composerOnly ? { composerOnly: true } : {}),
            ...(customAnchors ? { customAnchors: true } : {}),
            ...(hasFiles ? { files: file.version.filesDir! } : {}),
            ...(mcpManifest ? { mcp: mcpManifest } : {}),
            ...(hasDictation ? { dictation: true } : {}),
            ...(hasTts ? { tts: true } : {}),
            ...(hasPaste ? { paste: true } : {}),
            ...(hasRoom ? { room: true } : {}),
            ...(hasCall ? { call: true } : {}),
            ...(hasDesktop ? { desktop: true } : {}),
            ...(hasTrace ? { trace: true } : {}),
            ...(devices.length ? { devices } : {}),
          },
          nonce,
        )
        const html = injectArtifactOg(
          shellHtml,
          artifactOgFor(
            ref.id,
            pinned ? ref.version : 0,
            file.meta.title || ref.id,
            file.meta.description,
          ),
        )
        const buf = Buffer.from(html, 'utf8')
        return reply
          .header('Content-Security-Policy', artifactShellCsp(nonce))
          .header('X-Content-Type-Options', 'nosniff')
          .header('Referrer-Policy', 'no-referrer')
          .header('Cache-Control', 'no-store')
          .header('Content-Type', 'text/html; charset=utf-8')
          .header('Content-Length', String(buf.length))
          .status(200)
          .send(buf)
      }
      reply
        .header('Content-Security-Policy', ARTIFACT_PAGE_CSP)
        .header('X-Content-Type-Options', 'nosniff')
        .header('Referrer-Policy', 'no-referrer')
        .header('Access-Control-Allow-Origin', '*')
        .header('Cache-Control', pinned ? 'public, max-age=31536000, immutable' : 'no-cache')
        .header('ETag', etag)
      if (isHtml && rel === undefined) reply.header('Vary', 'Sec-Fetch-Mode')
      if (request.headers['if-none-match'] === etag) {
        file.stream.destroy()
        return reply.status(304).send()
      }
      if (isHtml && rel === undefined) {
        // 最新版或编号版页面：小页面直接读完注入基础文档头；CSP 沙箱在响应头。
        const chunks: Buffer[] = []
        for await (const c of file.stream) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c))
        const rawHtml = Buffer.concat(chunks).toString('utf8')
        let html = htmlFragment(rawHtml, file.meta.title || pageTitle(rawHtml) || ref.id)
        if (artifactRuntimeFor(request)) {
          const token = await artifactPageToken(ref.id)
          const config: ArtifactRuntimeConfig = {
            api: `/a/${ref.id}${pinned ? `@${ref.version}` : ''}`,
            token,
            caps: file.version.capabilities ?? {},
            version: file.version.n,
            pinned,
            home: `/a/${ref.id}/`,
            viewer: { id: 'owner', name: '', owner: true, guest: false },
          }
          html = injectArtifactRuntime(html, config)
        }
        html = injectArtifactPwaHead(html, ref.id, pinned)
        html = injectArtifactOg(
          html,
          artifactOgFor(
            ref.id,
            pinned ? ref.version : 0,
            file.meta.title || pageTitle(rawHtml) || ref.id,
            file.meta.description,
          ),
        )
        const buf = Buffer.from(html, 'utf8')
        reply
          .header('Content-Type', 'text/html; charset=utf-8')
          .header('Content-Length', String(buf.length))
        return reply.status(200).send(buf)
      }
      // HTML 辅助文件也走片段包装（相对资源可读，没有 index 的 base）。
      if (isHtml) {
        const chunks: Buffer[] = []
        for await (const c of file.stream) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c))
        const rawHtml = Buffer.concat(chunks).toString('utf8')
        const html = htmlFragment(rawHtml, pageTitle(rawHtml) || ref.id)
        const buf = Buffer.from(html, 'utf8')
        reply
          .header('Content-Type', 'text/html; charset=utf-8')
          .header('Content-Length', String(buf.length))
        return reply.status(200).send(buf)
      }
      // 支持文件里的 .jsx / .tsx / .ts 在请求时转译；?raw=1 返回源文件本身。
      const query = request.query as { raw?: unknown } | undefined
      const wantRaw = query?.raw === '1' || query?.raw === 'true'
      if (!wantRaw && isCompilableArtifactScript(file.filePath)) {
        if (file.size > ARTIFACT_SCRIPT_MAX_SOURCE) {
          file.stream.destroy()
          throw new ArtifactError('too_large', 'script source is larger than 2 MiB')
        }
        const chunks: Buffer[] = []
        for await (const c of file.stream) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c))
        const sourceBuf = Buffer.concat(chunks)
        if (isTextScriptBuffer(file.filePath, sourceBuf)) {
          const compiled = await compileArtifactScript(sourceBuf.toString('utf8'), file.filePath)
          const buf = Buffer.from(compiled, 'utf8')
          return reply
            .header('Content-Type', 'text/javascript; charset=utf-8')
            .header('Content-Length', String(buf.length))
            .status(200)
            .send(buf)
        }
        return reply
          .header('Content-Type', artifactContentType(file.filePath))
          .header('Accept-Ranges', 'bytes')
          .header('Content-Length', String(sourceBuf.length))
          .status(200)
          .send(sourceBuf)
      }
      const type = artifactContentType(file.filePath)
      const range = parseRange(request.headers.range, file.size)
      if (range === 'bad') {
        file.stream.destroy()
        return reply
          .status(416)
          .header('Content-Range', `bytes */${file.size}`)
          .header('Accept-Ranges', 'bytes')
          .send()
      }
      reply.header('Content-Type', type).header('Accept-Ranges', 'bytes')
      if (range) {
        const len = range.end - range.start + 1
        reply
          .header('Content-Range', `bytes ${range.start}-${range.end}/${file.size}`)
          .header('Content-Length', String(len))
        file.stream.destroy()
        return reply
          .status(206)
          .send(createReadStream(file.absolutePath, { start: range.start, end: range.end }))
      }
      reply.header('Content-Length', String(file.size))
      return reply.status(200).send(file.stream)
    }
    return reply.status(405).send('method not allowed')
  } catch (e) {
    return errorReply(reply, e)
  }
}

type ArtifactPwaAsset = 'manifest' | 'icon192' | 'icon512' | 'sw'

function isLoopbackHost(raw: string): boolean {
  const host = String(raw || '')
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
  return host === 'localhost' || host === '127.0.0.1' || host === '::1'
}

function isLoopbackRemote(request: FastifyRequest): boolean {
  const raw = String(request.socket?.remoteAddress || request.ip || '').replace(/^::ffff:/, '')
  return !raw || raw === '127.0.0.1' || raw === '::1'
}

async function serveArtifactLib(request: FastifyRequest, reply: FastifyReply) {
  if (!isLoopbackHost(request.hostname) || !isLoopbackRemote(request)) {
    return reply
      .status(403)
      .header('Content-Type', 'text/plain; charset=utf-8')
      .header('X-Content-Type-Options', 'nosniff')
      .send("an artifact's libraries are read by a browser on this computer")
  }
  // 沙箱 iframe 的 Origin 为 null，清单不向网页暴露用户本地覆盖文件名；无 Origin 的本机程序可见。
  const mine = String(request.headers.origin ?? '') === ''
  const name = String((request.params as { name?: string }).name ?? '')
  const lib = readArtifactLib(name, ARTIFACT_LIBS_PATH, mine)
  reply
    .header('Content-Security-Policy', ARTIFACT_PAGE_CSP)
    .header('X-Content-Type-Options', 'nosniff')
    .header('Referrer-Policy', 'no-referrer')
    .header('Access-Control-Allow-Origin', '*')
  if (!lib) {
    return reply
      .status(404)
      .header('Content-Type', 'text/plain; charset=utf-8')
      .header('Cache-Control', 'no-store')
      .send('404 page not found')
  }
  reply
    .header('Cache-Control', lib.bundled ? 'public, max-age=3600' : 'no-store')
    .header('Content-Type', lib.contentType)
    .header('Content-Length', String(lib.data.length))
  return reply.status(200).send(lib.data)
}

async function serveArtifactPwa(
  request: FastifyRequest,
  reply: FastifyReply,
  kind: ArtifactPwaAsset,
) {
  const ref = String((request.params as { ref?: string }).ref ?? '')
  if (!/^[a-z2-7]{26}$/.test(ref)) {
    return reply
      .status(404)
      .header('Content-Type', 'text/plain; charset=utf-8')
      .header('X-Content-Type-Options', 'nosniff')
      .header('Cache-Control', 'no-store')
      .send('no such app asset')
  }
  let meta
  try {
    meta = await readArtifactMeta(ref)
  } catch {
    return reply
      .status(404)
      .header('Content-Type', 'text/plain; charset=utf-8')
      .header('X-Content-Type-Options', 'nosniff')
      .header('Cache-Control', 'no-store')
      .send('no such artifact')
  }
  reply
    .header('X-Content-Type-Options', 'nosniff')
    .header('Cache-Control', 'no-cache')
    .header('Access-Control-Allow-Origin', '*')
  if (kind === 'manifest') {
    return reply
      .header('Content-Type', 'application/manifest+json; charset=utf-8')
      .send(JSON.stringify(artifactAppManifest(meta.title, meta.id)))
  }
  if (kind === 'sw') {
    return reply
      .header('Content-Type', 'text/javascript; charset=utf-8')
      .header('Service-Worker-Allowed', `/a/${meta.id}/`)
      .send(artifactAppWorkerJs(meta.id, meta.title))
  }
  const size = kind === 'icon192' ? 192 : 512
  const png = artifactAppIconPng(meta.title, meta.id, size)
  return reply
    .header('Content-Type', 'image/png')
    .header('Content-Length', String(png.length))
    .send(png)
}

const magpieArtifactsPageRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('onClose', async () => {
    closeAllArtifactReplSessions()
  })
  await server.register(magpieArtifactsShareRoutes)
  // 页面运行时以 text/plain POST JSON 或原始二进制上传，避免不透明源预检；按 Buffer 收包。
  server.addContentTypeParser('text/plain', { parseAs: 'buffer' }, (_request, body, done) => {
    done(null, body)
  })
  // 听写音频由外壳以浏览器录音的 Content-Type 原样 POST；按 Buffer 收包供 _api/dictation 读取。
  for (const audioType of ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav']) {
    server.addContentTypeParser(audioType, { parseAs: 'buffer' }, (_request, body, done) => {
      done(null, body)
    })
  }
  // 评论图片由外壳按原图 Content-Type POST 原始二进制；单张上限 5 MiB（路由 bodyLimit 留 1 KiB 余量）。
  for (const imageType of ['image/jpeg', 'image/png', 'image/webp', 'image/gif']) {
    server.addContentTypeParser(imageType, { parseAs: 'buffer' }, (_request, body, done) => {
      done(null, body)
    })
  }
  server.get('/_blob/:id', serveArtifactBlob)
  server.post('/a/:ref/comment-image', { bodyLimit: (5 << 20) + 1024 }, (request, reply) =>
    handleArtifactCommentImageUpload(
      request,
      reply,
      String((request.params as { ref?: string }).ref ?? ''),
    ),
  )
  server.get('/a/:ref/comment-image/:imgId', (request, reply) => {
    const params = request.params as { ref?: string; imgId?: string }
    return handleArtifactCommentImageGet(
      request,
      reply,
      String(params.ref ?? ''),
      String(params.imgId ?? ''),
    )
  })
  server.get('/a/:ref/og.svg', serveArtifactOg)
  server.get('/a/:ref/_api/events', serveArtifactEvents)
  server.get('/a/:ref/_api/reads/events', serveArtifactReadsEvents)
  server.get('/a/:ref/_api/call/ws', { websocket: true }, (socket: unknown, request: unknown) => {
    void attachArtifactCallSocket(socket as never, request as never)
  })
  server.get('/a/:ref/_api/server/events', serveArtifactServerEvents)
  server.get('/a/:ref/_api/session/events', serveArtifactSessionEvents)
  server.get('/a/:ref/_api/desktop/events', serveArtifactDesktopEvents)
  server.get('/a/:ref/_api/shell', serveArtifactShellEvents)
  if (server.websocketServer) {
    server.get('/a/:ref/_api/live', { websocket: true }, (socket: unknown, request: unknown) => {
      void attachArtifactRoomSocket(socket as never, request as never)
    })
  }
  server.get('/a/:ref/_api/app.webmanifest', (request, reply) =>
    serveArtifactPwa(request, reply, 'manifest'),
  )
  server.get('/a/:ref/_api/app-icon-192.png', (request, reply) =>
    serveArtifactPwa(request, reply, 'icon192'),
  )
  server.get('/a/:ref/_api/app-icon-512.png', (request, reply) =>
    serveArtifactPwa(request, reply, 'icon512'),
  )
  server.get('/a/:ref/_api/app-sw.js', (request, reply) => serveArtifactPwa(request, reply, 'sw'))
  server.post(
    '/a/:ref/_api/:call',
    { bodyLimit: Math.max(ARTIFACT_MAX_API_BODY * 2, 48 << 20) },
    handleArtifactRuntimePost,
  )
  server.get('/a/_libs/:name', serveArtifactLib)
  server.get(`${ARTIFACT_PAGE_PATH}*`, serveArtifact)
}

export default magpieArtifactsPageRoutes
