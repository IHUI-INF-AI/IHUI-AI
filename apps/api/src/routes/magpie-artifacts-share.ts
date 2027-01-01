/**
 * 自托管分享公开路由（2026-12-23 第 376 批）。
 *
 * GET /s/<shareId>/...           只读展示该制品最新版本的页面与辅助文件；
 * GET /s/<shareId>/_blob/<id>    展示随制品上传的资产；
 * GET /api/shares/<shareId>/bundle 返回导入/remix 所需 bundle（受邀模式校验 X-Magpie-Invite）。
 */
import { randomBytes } from 'node:crypto'
import { promises as fs } from 'node:fs'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import {
  ArtifactError,
  artifactContentType,
  htmlFragment,
  openArtifactFile,
  pageTitle,
  readArtifactMeta,
} from '../services/relay-magpie-artifacts.js'
import {
  injectArtifactRuntime,
  openArtifactAsset,
} from '../services/relay-magpie-artifacts-runtime.js'
import {
  injectArtifactOg,
  renderArtifactOgSvg,
  type ArtifactOgMeta,
} from '../services/relay-magpie-artifacts-og.js'
import { ARTIFACT_BLOB_CSP } from '../services/relay-magpie-artifacts-runtime-api.js'
import {
  appendSetCookie,
  attachSharedRoomSocket,
  ensureShareDevice,
  ensureShareVisitor,
  handleShareCommentsPost,
  injectShareCommentsWidget,
  handleShareRuntimePost,
  handleShareSamplePost,
  handleShareSearchPost,
  serveShareCommentEvents,
  serveShareEvents,
  serveShareReadsEvents,
  serveShareServerEvents,
  sharedPageRuntimeConfig,
} from '../services/relay-magpie-artifacts-share-live.js'
import { injectShareShell } from '../services/relay-magpie-artifacts-share-shell.js'
import { staticHtmlControlsStyleTag } from '@ihui/shared/design/static-html-controls'
import { staticHtmlButtonsStyleTag } from '@ihui/shared/design/static-html-buttons'
import { IHUI_STATIC_FONT_STACK, ihuiStaticFontsStyleTag } from '@ihui/shared/design/static-html-fonts'
import { readArtifactLib } from '../services/relay-magpie-artifacts-libs.js'
import {
  ARTIFACT_SCRIPT_MAX_SOURCE,
  compileArtifactScript,
  isCompilableArtifactScript,
  isTextScriptBuffer,
} from '../services/relay-magpie-artifacts-jsx.js'
import {
  allowShareAddressRate,
  bindShareVisitorAccount,
  createShareAccessRequest,
  createShareInviteLink,
  exchangeShareOwnerCode,
  getShareAccess,
  readShareBundle,
  registerShareAccount,
  requestShareVisitorEmailCode,
  revokeShareAccountToken,
  revokeShareDevice,
  revokeShareInviteLink,
  resolveSharedArtifact,
  shareAclRole,
  shareInviteTokenValid,
  shareInviteUsableForView,
  shareVisitorIsOwner,
  setShareAccess,
  unshareArtifact,
  verifyShareAccountToken,
  verifyShareVisitorEmailCode,
  type ArtifactShareRecord,
  type ShareAccessPatch,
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

/** 上游兼容的店主长期密钥请求头：与 OwnerLink 兑换后的店主访客密钥等值。 */
function ownerKeyHeader(request: FastifyRequest): string {
  const raw = request.headers['x-owner-key']
  const value = (Array.isArray(raw) ? String(raw[0] ?? '') : String(raw ?? '')).trim()
  return /^[A-Za-z0-9_-]{16,128}$/.test(value) ? value : ''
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
  visitorOverride?: string,
): boolean | FastifyReply {
  if (share.access !== 'invited') return true
  const token = requestInviteToken(request, share.id)
  const visitor =
    visitorOverride ?? ownerKeyHeader(request) ?? cookieValue(request, `magpie_visitor_${share.id}`)
  const viewOk =
    shareInviteUsableForView(share, token) ||
    shareInviteTokenValid(share, token) ||
    shareVisitorIsOwner(share, visitor) ||
    Boolean(shareAclRole(share, visitor))
  if (!viewOk) {
    const acceptsHtml =
      request.method === 'GET' &&
      String(request.headers.accept ?? '')
        .toLowerCase()
        .includes('text/html')
    if (acceptsHtml) return accessRequestReply(reply, share.id, share.url)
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

function ownerExchangeScript(shareId: string, nonce?: string): string {
  const id = JSON.stringify(shareId).replace(/</g, '\\u003c')
  const nonceAttr = nonce ? ` nonce="${nonce}"` : ''
  return `<script${nonceAttr} data-magpie-owner-exchange>(function(){var m=/[#&]owner=([^&]+)/.exec(location.hash);if(!m)return;var code;try{code=decodeURIComponent(m[1])}catch(e){return}fetch('/api/shares/'+encodeURIComponent(${id})+'/owner',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code:code})}).then(function(r){if(r.ok)location.href=location.pathname}).catch(function(){})})();</script>`
}

function ownerExchangeReply(reply: FastifyReply, shareId: string) {
  const nonce = randomBytes(16).toString('base64')
  const html = `<!doctype html><html><head><meta charset="utf-8">${ihuiStaticFontsStyleTag()}<title>Owner sign-in</title></head><body><p id="om">Signing you in…</p>${ownerExchangeScript(shareId, nonce)}</body></html>`
  return reply
    .status(200)
    .header('Content-Type', 'text/html; charset=utf-8')
    .header(
      'Content-Security-Policy',
      `default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; script-src 'nonce-${nonce}'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'`,
    )
    .header('X-Content-Type-Options', 'nosniff')
    .header('Referrer-Policy', 'no-referrer')
    .header('Cache-Control', 'no-store')
    .send(html)
}

function accessRequestReply(reply: FastifyReply, shareId: string, shareUrl: string) {
  const nonce = randomBytes(16).toString('base64')
  const idJson = JSON.stringify(shareId).replace(/</g, '\\u003c')
  const shareRoot = shareUrl.replace(/\/+$/, '')
  let html = `<!doctype html>
<html lang="en"><head>${staticHtmlControlsStyleTag()}${staticHtmlButtonsStyleTag()}${ihuiStaticFontsStyleTag()}<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Shared page</title>
<style>body{margin:0;display:grid;place-items:center;min-height:100vh;font:15px/1.5 ${IHUI_STATIC_FONT_STACK};background:#f5f5f5;color:#111}
main{width:min(420px,92vw);background:#fff;border:1px solid #ddd;border-radius:var(--radius-xl,12px);padding:24px}
h1{font-size:18px;margin:0 0 8px}h2{font-size:15px;margin:0 0 8px}p{margin:0 0 16px;color:#555}
hr{border:0;border-top:1px solid #eee;margin:20px 0}
label{display:block;font-size:13px;margin:12px 0 4px}input,textarea{width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #ccc;border-radius:var(--radius-lg,8px);font:inherit}
.ihui-btn{margin-top:16px;width:100%;border:0;background:#111;color:#fff}
button:disabled{opacity:.5}#msg,#emsg{margin-top:12px;font-size:13px;color:#555}#cf{display:none}</style></head>
<body><main><h1>Shared page</h1><p>This shared artifact needs an invite link or the owner's approval.</p>
<form id="f"><label for="name">Your name</label><input id="name" name="name" maxlength="80" required>
<label for="note">Note (optional)</label><textarea id="note" name="note" maxlength="500" rows="3"></textarea>
<button type="submit" class="ihui-btn">Request access</button></form><p id="msg" role="status"></p>
<hr>
<h2>Sign in with email</h2><p>If the owner invited your email address, verify it here to open this page.</p>
<form id="ef"><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" required>
<button type="submit" class="ihui-btn">Send code</button></form>
<form id="cf"><label for="code">6-digit code</label><input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required>
<button type="submit" class="ihui-btn">Verify email</button></form><p id="emsg" role="status"></p></main>
<script nonce="${nonce}">(function(){var id=${idJson};var f=document.getElementById('f');var m=document.getElementById('msg');f.addEventListener('submit',function(e){e.preventDefault();var b=f.querySelector('button');b.disabled=true;m.textContent='Sending...';fetch('/api/shares/'+encodeURIComponent(id)+'/requests',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:document.getElementById('name').value,note:document.getElementById('note').value})}).then(function(r){return r.json().then(function(j){return {ok:r.ok,j:j}})}).then(function(x){if(!x.ok){m.textContent=(x.j&&x.j.error&&x.j.error.message)||'Could not send the request.';b.disabled=false;return}m.textContent=x.j.request&&x.j.request.status==='approved'?'Access granted. Reload the page.':'Request sent. The owner will approve or deny it.'}).catch(function(){m.textContent='Network error. Try again.';b.disabled=false})});
var ef=document.getElementById('ef');var cf=document.getElementById('cf');var em=document.getElementById('emsg');var email='';var challenge='';
ef.addEventListener('submit',function(e){e.preventDefault();var b=ef.querySelector('button');b.disabled=true;em.textContent='Sending...';email=document.getElementById('email').value;fetch('/api/shares/'+encodeURIComponent(id)+'/visitors/email',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:email})}).then(function(r){return r.json().then(function(j){return {ok:r.ok,j:j}})}).then(function(x){b.disabled=false;if(!x.ok){em.textContent=(x.j&&x.j.error&&x.j.error.message)||'Could not send the code.';return}if(!x.j.mail){em.textContent='Email sign-in is not available on this server.';return}challenge=x.j.challenge||'';cf.style.display='block';em.textContent='We sent a 6-digit code to your email.'}).catch(function(){b.disabled=false;em.textContent='Network error. Try again.'})});
cf.addEventListener('submit',function(e){e.preventDefault();var b=cf.querySelector('button');b.disabled=true;em.textContent='Verifying...';fetch('/api/shares/'+encodeURIComponent(id)+'/visitors/email/verify',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:email,code:document.getElementById('code').value,challenge:challenge})}).then(function(r){return r.json().then(function(j){return {ok:r.ok,j:j}})}).then(function(x){if(!x.ok){b.disabled=false;em.textContent=(x.j&&x.j.error&&x.j.error.message)||'Could not verify the code.';return}em.textContent='Email verified. Reloading...';location.reload()}).catch(function(){b.disabled=false;em.textContent='Network error. Try again.'})})})();</script>${ownerExchangeScript(shareId, nonce)}</body></html>`
  html = injectArtifactOg(html, {
    title: 'Shared page',
    url: `${shareRoot}/`,
    image: `${shareRoot}/og.svg`,
    siteName: 'IHUI AI',
  })
  return reply
    .status(403)
    .header('Content-Type', 'text/html; charset=utf-8')
    .header(
      'Content-Security-Policy',
      `default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; script-src 'nonce-${nonce}'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`,
    )
    .header('X-Content-Type-Options', 'nosniff')
    .header('Referrer-Policy', 'no-referrer')
    .header('Cache-Control', 'no-store')
    .send(html)
}
function rewriteSharedHtml(html: string, shareId: string): string {
  return html
    .split('/_blob/')
    .join(`/s/${shareId}/_blob/`)
    .split('/a/_libs/')
    .join(`/s/${shareId}/_libs/`)
}

/** 分享页 Open Graph：邀请制分享只说 “Shared page”，不泄露标题与描述。 */
function shareOgFor(share: ArtifactShareRecord, meta?: { title?: string; description?: string }) {
  const restricted = share.access === 'invited'
  const url = share.url.replace(/\/+$/, '')
  const metaTags: ArtifactOgMeta = restricted
    ? {
        title: 'Shared page',
        url: `${url}/`,
        image: `${url}/og.svg`,
        siteName: 'IHUI AI',
      }
    : {
        title: meta?.title || share.artifactId,
        description: meta?.description,
        url: `${url}/`,
        image: `${url}/og.svg`,
        siteName: 'IHUI AI',
      }
  return metaTags
}

function sharePageCsp(share: Pick<ArtifactShareRecord, 'access'>): string {
  // 公开分享允许被任意外部站点内嵌；受邀分享禁止被任何页面框住，避免泄露受限内容。
  const ancestors = share.access === 'invited' ? "frame-ancestors 'none'" : 'frame-ancestors *'
  return `${SHARE_PAGE_CSP}; ${ancestors}`
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function shareIdFromUrl(raw: string): string {
  const match = raw.match(/\/s\/([A-Za-z0-9_-]{16,64})(?:[/?#]|$)/)
  return match ? match[1]! : ''
}

function shareOembed(
  share: ArtifactShareRecord,
  title: string,
  description: string | undefined,
): Record<string, unknown> {
  const url = share.url.replace(/\/+$/, '')
  const embedUrl = `${url}/?embed=1`
  const iframe = `<iframe src="${escapeHtmlAttr(embedUrl)}" width="960" height="640" style="border:0;border-radius:var(--radius-xl,12px);max-width:100%" loading="lazy" allowfullscreen aria-label="${escapeHtmlAttr(title)}"></iframe>`
  let origin = url
  try {
    origin = new URL(url).origin
  } catch {
    // 非法 url 保留原值
  }
  return {
    version: '1.0',
    type: 'rich',
    provider_name: 'IHUI AI',
    provider_url: origin,
    title,
    ...(description ? { description } : {}),
    url: `${url}/`,
    thumbnail_url: `${url}/og.svg`,
    thumbnail_width: 1200,
    thumbnail_height: 630,
    width: 960,
    height: 640,
    html: iframe,
  }
}

async function loadShareOr404(
  shareId: string,
  reply: FastifyReply,
): Promise<ArtifactShareRecord | FastifyReply> {
  const share = await resolveSharedArtifact(shareId)
  if (!share) return textReply(reply, 404, 'there is no such shared artifact')
  return share
}

function shareJson(reply: FastifyReply, status: number, body: unknown): FastifyReply {
  return reply
    .status(status)
    .header('Content-Type', 'application/json; charset=utf-8')
    .header('X-Content-Type-Options', 'nosniff')
    .header('Cache-Control', 'no-store')
    .send(JSON.stringify(body))
}

/** 店主管理接口：认 OwnerLink 兑换后的店主访客 Cookie，或显式 X-Owner-Key 请求头（店主长期访客密钥）。 */
async function requireOwnerShare(
  request: FastifyRequest,
  reply: FastifyReply,
  shareId: string,
): Promise<ArtifactShareRecord | FastifyReply> {
  const share = await loadShareOr404(shareId, reply)
  if ('statusCode' in share) return share
  const visitor = ownerKeyHeader(request) || cookieValue(request, `magpie_visitor_${shareId}`)
  if (!visitor || !shareVisitorIsOwner(share, visitor)) {
    return shareJson(reply, 401, {
      ok: false,
      error: { code: 'owner_required', message: 'owner sign-in required' },
    })
  }
  return share
}

function shareAccessPatchFromBody(raw: Record<string, unknown>): ShareAccessPatch {
  const patch: ShareAccessPatch = {}
  const pick = (camel: string, snake: string): unknown =>
    raw[camel] !== undefined ? raw[camel] : raw[snake]
  const put = (key: Exclude<keyof ShareAccessPatch, 'comments'>, value: unknown): void => {
    if (typeof value === 'string') patch[key] = value
  }
  put('access', raw.access)
  put('defaultRole', pick('defaultRole', 'default_role'))
  put('inviteEmail', pick('inviteEmail', 'invite_email'))
  put('inviteVisitor', pick('inviteVisitor', 'invite_visitor'))
  put('denyVisitor', pick('denyVisitor', 'deny_visitor'))
  put('decideRequestId', pick('decideRequestId', 'decide_request_id'))
  put('decision', raw.decision)
  put('inviteRole', pick('inviteRole', 'invite_role'))
  put('remove', raw.remove)
  if (raw.comments !== undefined) {
    if (typeof raw.comments !== 'boolean') {
      throw new ArtifactError('bad_request', 'comments must be true or false')
    }
    patch.comments = raw.comments
  }
  return patch
}

function shareRouteError(reply: FastifyReply, error: unknown): FastifyReply {
  if (error instanceof ArtifactError) {
    const status =
      error.code === 'not_found'
        ? 404
        : error.code === 'not_shared' || error.code === 'conflict'
          ? 409
          : error.code === 'busy'
            ? 503
            : 400
    return shareJson(reply, status, {
      ok: false,
      error: { code: error.code, message: error.message },
    })
  }
  return shareJson(reply, 500, {
    ok: false,
    error: { code: 'internal', message: error instanceof Error ? error.message : String(error) },
  })
}

const magpieArtifactsShareRoutes: FastifyPluginAsync = async (server) => {
  server.get('/api/oembed', async (request, reply) => {
    const raw = (request.query as { url?: unknown } | undefined)?.url
    if (typeof raw !== 'string' || !raw.trim()) {
      return shareJson(reply, 400, {
        ok: false,
        error: { code: 'bad_request', message: 'url is required' },
      })
    }
    const shareId = shareIdFromUrl(raw.trim())
    if (!shareId) {
      return shareJson(reply, 404, {
        ok: false,
        error: { code: 'not_found', message: 'there is no such shared artifact' },
      })
    }
    const share = await resolveSharedArtifact(shareId)
    if (!share || share.access === 'invited') {
      return shareJson(reply, 404, {
        ok: false,
        error: { code: 'not_found', message: 'there is no such shared artifact' },
      })
    }
    let meta: { title?: string; description?: string } = {}
    try {
      meta = await readArtifactMeta(share.artifactId)
    } catch (e) {
      if (e instanceof ArtifactError && e.code === 'not_found') {
        return shareJson(reply, 404, {
          ok: false,
          error: { code: 'not_found', message: 'there is no such shared artifact' },
        })
      }
      throw e
    }
    const title = meta.title || share.artifactId
    return reply
      .status(200)
      .header('Content-Type', 'application/json; charset=utf-8')
      .header('X-Content-Type-Options', 'nosniff')
      .header('Access-Control-Allow-Origin', '*')
      .header('Cache-Control', 'public, max-age=300')
      .send(JSON.stringify(shareOembed(share, title, meta.description)))
  })

  server.get('/s/:shareId', async (request, reply) => {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const qs = request.url.includes('?') ? request.url.slice(request.url.indexOf('?')) : ''
    return reply.redirect(`/s/${shareId}/${qs}`, 302)
  })

  server.get('/s/:shareId/og.svg', async (request, reply) => {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const share = await loadShareOr404(shareId, reply)
    if ('statusCode' in share) return share
    const restricted = share.access === 'invited'
    let title = 'Shared page'
    let description: string | undefined
    if (!restricted) {
      try {
        const meta = await readArtifactMeta(share.artifactId)
        title = meta.title || share.artifactId
        description = meta.description
      } catch (e) {
        if (e instanceof ArtifactError && e.code === 'not_found') {
          return textReply(reply, 404, 'there is no such shared artifact')
        }
        throw e
      }
    }
    const svg = renderArtifactOgSvg({ id: share.id, title, description })
    const buf = Buffer.from(svg, 'utf8')
    return reply
      .status(200)
      .header('Content-Type', 'image/svg+xml; charset=utf-8')
      .header('Content-Length', String(buf.length))
      .header('X-Content-Type-Options', 'nosniff')
      .header('Cache-Control', 'no-cache, no-transform')
      .header('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'")
      .send(buf)
  })

  server.get('/s/:shareId/*', async (request, reply) => {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    let share = await loadShareOr404(shareId, reply)
    if ('statusCode' in share) return share
    const ownerMark = (request.query as { owner?: unknown } | undefined)?.owner
    if (ownerMark === '1' || ownerMark === 'true') {
      return ownerExchangeReply(reply, share.id)
    }
    const marker = ownerKeyHeader(request)
    const visitorId =
      marker && shareVisitorIsOwner(share, marker)
        ? marker
        : ensureShareVisitor(request, reply, share.id)
    const deviceId = ensureShareDevice(request, reply, share.id)
    const accountToken = cookieValue(request, 'magpie_account')
    if (accountToken) {
      const accountEmail = await verifyShareAccountToken(accountToken)
      if (accountEmail && share.visitorEmails?.[visitorId] !== accountEmail) {
        try {
          share = await bindShareVisitorAccount(share.id, visitorId, accountEmail)
        } catch {
          // 删除或绑定冲突时保持原记录
        }
      }
    }
    const gate = inviteGate(request, reply, share, visitorId)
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
    // 离线库：分享页只读取捆绑资产，不暴露用户本地覆盖文件。
    if (rel.startsWith('_libs/')) {
      const lib = readArtifactLib(rel.slice('_libs/'.length), `/s/${share.id}/_libs/`, false)
      if (!lib) return textReply(reply, 404, '404 page not found')
      return reply
        .status(200)
        .header('Content-Type', lib.contentType)
        .header('Content-Length', String(lib.data.length))
        .header('Content-Security-Policy', sharePageCsp(share))
        .header('X-Content-Type-Options', 'nosniff')
        .header('Referrer-Policy', 'no-referrer')
        .header('Cache-Control', 'public, max-age=3600, no-transform')
        .send(lib.data)
    }
    try {
      // index.html 是制品页面本身，openArtifactFile 以空路径打开它；显式带 index.html 时
      // （例如源码查看 ?raw=1）同样回退到空路径，不能把合法文件名判成非法路径。
      const openRel = rel === 'index.html' ? undefined : rel || undefined
      const file = await openArtifactFile(share.artifactId, 0, openRel)
      const bytes = await fs.readFile(file.absolutePath)
      const isHtml =
        file.filePath.endsWith('.html') ||
        file.filePath.endsWith('.htm') ||
        file.filePath === 'index.html'
      let body = bytes
      const query = request.query as { raw?: unknown; embed?: unknown } | undefined
      const raw = query?.raw === '1' || query?.raw === 'true'
      const embed = query?.embed === '1' || query?.embed === 'true'
      if (isHtml && !raw) {
        const rawHtml = rewriteSharedHtml(bytes.toString('utf8'), share.id)
        const meta = await readArtifactMeta(share.artifactId)
        let html = htmlFragment(rawHtml, meta.title || pageTitle(rawHtml) || share.artifactId)
        html = injectArtifactOg(html, shareOgFor(share, meta))
        const runtimeCfg = await sharedPageRuntimeConfig(
          share,
          meta,
          visitorId,
          requestInviteToken(request, share.id),
          deviceId,
        )
        html = injectArtifactRuntime(html, runtimeCfg)
        html = injectShareCommentsWidget(html, runtimeCfg)
        if (!embed) {
          const latest = meta.versions[meta.versions.length - 1]
          html = await injectShareShell(html, {
            shareId: share.id,
            shareUrl: share.url,
            title: meta.title || pageTitle(rawHtml) || share.artifactId,
            access: share.access,
            files: (latest?.files ?? []).map((f) => ({ path: f.path, size: f.size })),
            invite: requestInviteToken(request, share.id),
            owner: shareVisitorIsOwner(share, visitorId),
          })
        }
        html = html.split('/a/_libs/').join(`/s/${share.id}/_libs/`)
        body = Buffer.from(html, 'utf8')
      }
      let contentType =
        raw && isHtml ? 'text/plain; charset=utf-8' : artifactContentType(file.filePath)
      if (!raw && isCompilableArtifactScript(file.filePath)) {
        if (bytes.length > ARTIFACT_SCRIPT_MAX_SOURCE) {
          throw new ArtifactError('too_large', 'script source is larger than 2 MiB')
        }
        if (isTextScriptBuffer(file.filePath, bytes)) {
          body = Buffer.from(
            await compileArtifactScript(bytes.toString('utf8'), file.filePath),
            'utf8',
          )
          contentType = 'text/javascript; charset=utf-8'
        }
      }
      return (
        reply
          .status(200)
          .header('Content-Type', contentType)
          .header('Content-Length', String(body.length))
          .header('Content-Security-Policy', sharePageCsp(share))
          .header('X-Content-Type-Options', 'nosniff')
          .header('Referrer-Policy', 'no-referrer')
          // Cloudflare 会往未声明 no-transform 的 HTML 响应里注入 Web Analytics 脚本。
          .header('Cache-Control', 'no-cache, no-transform')
          .send(body)
      )
    } catch (e) {
      if (e instanceof ArtifactError) {
        if (e.code === 'not_found') {
          return textReply(reply, 404, 'no such file in this shared artifact')
        }
        if (e.code === 'too_large') return textReply(reply, 413, e.message)
        if (e.code === 'bad_request') return textReply(reply, 400, e.message)
        if (e.code === 'busy' || e.code === 'too_many_requests') {
          return textReply(reply, 429, e.message)
        }
      }
      return textReply(reply, 500, e instanceof Error ? e.message : String(e))
    }
  })

  server.get('/s/:shareId/_blob/:assetId', async (request, reply) => {
    const params = request.params as { shareId?: string; assetId?: string }
    const shareId = String(params.shareId ?? '')
    let share = await loadShareOr404(shareId, reply)
    if ('statusCode' in share) return share
    const marker = ownerKeyHeader(request)
    const visitorId =
      marker && shareVisitorIsOwner(share, marker)
        ? marker
        : ensureShareVisitor(request, reply, share.id)
    ensureShareDevice(request, reply, share.id)
    const accountToken = cookieValue(request, 'magpie_account')
    if (accountToken) {
      const accountEmail = await verifyShareAccountToken(accountToken)
      if (accountEmail && share.visitorEmails?.[visitorId] !== accountEmail) {
        try {
          share = await bindShareVisitorAccount(share.id, visitorId, accountEmail)
        } catch {
          // 删除或绑定冲突时保持原记录
        }
      }
    }
    const gate = inviteGate(request, reply, share, visitorId)
    if (gate !== true) return gate
    if (!(await allowShareAddressRate(request.ip || 'unknown', 'assets', 600))) {
      return textReply(
        reply,
        429,
        'too many asset requests from this network this hour; try again later',
      )
    }
    const asset = await openArtifactAsset(String(params.assetId ?? ''))
    if (!asset || asset.artifactId !== share.artifactId) {
      return textReply(reply, 404, 'no such asset in this shared artifact')
    }
    try {
      const bytes = await fs.readFile(asset.absolutePath)
      const response = reply
        .status(200)
        .header('Content-Type', asset.asset.contentType)
        .header('Content-Length', String(bytes.length))
        .header('X-Content-Type-Options', 'nosniff')
        .header('Referrer-Policy', 'no-referrer')
        .header('Cache-Control', 'public, max-age=300, no-transform')
      // 与本地 /_blob 同口径：除 PDF 外一律加不透明源沙箱 CSP，避免上传的 HTML/SVG 在站点源执行脚本。
      if (asset.asset.contentType !== 'application/pdf') {
        response.header('Content-Security-Policy', ARTIFACT_BLOB_CSP)
      }
      return response.send(bytes)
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
        process.env,
        { ip: request.ip || 'unknown' },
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

  const handleVisitorEmailRequest = async (request: FastifyRequest, reply: FastifyReply) => {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const visitor = ensureShareVisitor(request, reply, shareId)
    const body = (request.body ?? {}) as { email?: unknown }
    try {
      const result = await requestShareVisitorEmailCode(
        shareId,
        visitor,
        typeof body.email === 'string' ? body.email : '',
        undefined,
        undefined,
        { ip: request.ip },
      )
      return reply
        .status(200)
        .header('Content-Type', 'application/json; charset=utf-8')
        .header('X-Content-Type-Options', 'nosniff')
        .header('Cache-Control', 'no-store')
        .send(
          JSON.stringify({
            ok: true,
            mail: result.mail,
            expiresIn: result.expiresIn,
            ...(result.challengeId ? { challenge: result.challengeId } : {}),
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
  const handleOwnerExchange = async (request: FastifyRequest, reply: FastifyReply) => {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const body = (request.body ?? {}) as { code?: unknown }
    try {
      const { visitor } = await exchangeShareOwnerCode(shareId, String(body.code ?? ''))
      appendSetCookie(
        reply,
        `magpie_visitor_${shareId}=${visitor}; Path=/; HttpOnly; SameSite=Lax; Max-Age=315360000`,
      )
      return reply.status(200).send({ ok: true, visitor })
    } catch (e) {
      if (e instanceof ArtifactError) {
        const status = e.code === 'not_found' ? 404 : 400
        return reply.status(status).send({ ok: false, error: { code: e.code, message: e.message } })
      }
      return reply.status(500).send({
        ok: false,
        error: { code: 'internal', message: e instanceof Error ? e.message : String(e) },
      })
    }
  }
  const handleVisitorSignOut = async (request: FastifyRequest, reply: FastifyReply) => {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const device = cookieValue(request, `magpie_device_${shareId}`)
    const accountCookie = cookieValue(request, 'magpie_account')
    let revoked = false
    let accountRevoked = false
    try {
      if (device) revoked = (await revokeShareDevice(shareId, device)).revoked
      if (accountCookie) accountRevoked = await revokeShareAccountToken(accountCookie)
    } catch (e) {
      if (e instanceof ArtifactError && e.code === 'not_found') {
        return reply
          .status(404)
          .send({ ok: false, error: { code: 'not_found', message: e.message } })
      }
      return reply
        .status(500)
        .send({ ok: false, error: { code: 'internal', message: 'could not sign out' } })
    }
    appendSetCookie(reply, `magpie_device_${shareId}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`)
    appendSetCookie(reply, `magpie_visitor_${shareId}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`)
    appendSetCookie(reply, `magpie_account=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`)
    return reply.status(200).send({ ok: true, revoked, accountRevoked })
  }
  server.delete('/api/shares/:shareId/visitors/me', handleVisitorSignOut)
  server.post('/api/shares/:shareId/owner', { bodyLimit: 4 << 10 }, handleOwnerExchange)

  server.get('/api/shares', async (_request, reply) =>
    shareJson(reply, 200, { comments: true, pins: true }),
  )

  const handleOwnerShareDelete = async (request: FastifyRequest, reply: FastifyReply) => {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const share = await requireOwnerShare(request, reply, shareId)
    if ('statusCode' in share) return share
    const raw = (request.query as { comments?: unknown } | undefined)?.comments
    let expected: number | undefined
    if (raw !== undefined) {
      const text = typeof raw === 'string' ? raw.trim() : ''
      if (!/^\d+$/.test(text) || !Number.isSafeInteger(Number(text))) {
        return shareJson(reply, 400, {
          ok: false,
          error: { code: 'bad_request', message: 'comments must be a non-negative integer' },
        })
      }
      expected = Number(text)
    }
    try {
      await unshareArtifact(
        share.artifactId,
        undefined,
        expected === undefined ? {} : { expectedCommentsSeq: expected },
      )
      return shareJson(reply, 200, { deleted: true })
    } catch (e) {
      return shareRouteError(reply, e)
    }
  }
  server.delete('/api/shares/:shareId', handleOwnerShareDelete)

  const handleOwnerAccessGet = async (request: FastifyRequest, reply: FastifyReply) => {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const share = await requireOwnerShare(request, reply, shareId)
    if ('statusCode' in share) return share
    try {
      return shareJson(reply, 200, await getShareAccess(share.artifactId))
    } catch (e) {
      return shareRouteError(reply, e)
    }
  }
  server.get('/api/shares/:shareId/access', handleOwnerAccessGet)

  const handleOwnerAccessPatch = async (request: FastifyRequest, reply: FastifyReply) => {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const share = await requireOwnerShare(request, reply, shareId)
    if ('statusCode' in share) return share
    const body =
      request.body && typeof request.body === 'object'
        ? (request.body as Record<string, unknown>)
        : {}
    try {
      return shareJson(
        reply,
        200,
        await setShareAccess(share.artifactId, shareAccessPatchFromBody(body)),
      )
    } catch (e) {
      return shareRouteError(reply, e)
    }
  }
  server.patch('/api/shares/:shareId/access', { bodyLimit: 64 << 10 }, handleOwnerAccessPatch)

  const handleOwnerInviteCreate = async (request: FastifyRequest, reply: FastifyReply) => {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const share = await requireOwnerShare(request, reply, shareId)
    if ('statusCode' in share) return share
    const body =
      request.body && typeof request.body === 'object'
        ? (request.body as Record<string, unknown>)
        : {}
    const rawRole = typeof body.role === 'string' ? body.role : undefined
    const rawMaxUses = body.maxUses !== undefined ? body.maxUses : body.max_uses
    const rawTtlHours = body.ttlHours !== undefined ? body.ttlHours : body.ttl_hours
    try {
      const link = await createShareInviteLink(share.artifactId, {
        ...(rawRole !== undefined ? { role: rawRole } : {}),
        ...(rawMaxUses !== undefined ? { maxUses: rawMaxUses as number } : {}),
        ...(rawTtlHours !== undefined ? { ttlHours: rawTtlHours as number } : {}),
      })
      return shareJson(reply, 200, { ok: true, link })
    } catch (e) {
      return shareRouteError(reply, e)
    }
  }
  server.post('/api/shares/:shareId/invite-links', { bodyLimit: 8 << 10 }, handleOwnerInviteCreate)

  const handleOwnerInviteRevoke = async (request: FastifyRequest, reply: FastifyReply) => {
    const params = request.params as { shareId?: string; linkId?: string }
    const shareId = String(params.shareId ?? '')
    const share = await requireOwnerShare(request, reply, shareId)
    if ('statusCode' in share) return share
    try {
      const result = await revokeShareInviteLink(share.artifactId, String(params.linkId ?? ''))
      return shareJson(reply, 200, { ok: true, ...result })
    } catch (e) {
      return shareRouteError(reply, e)
    }
  }
  server.delete('/api/shares/:shareId/invite-links/:linkId', handleOwnerInviteRevoke)
  server.post(
    '/api/shares/:shareId/visitors/email',
    { bodyLimit: 4 << 10 },
    handleVisitorEmailRequest,
  )

  const handleVisitorEmailVerify = async (request: FastifyRequest, reply: FastifyReply) => {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const visitor = ensureShareVisitor(request, reply, shareId)
    const body = (request.body ?? {}) as {
      email?: unknown
      code?: unknown
      challenge?: unknown
    }
    try {
      const result = await verifyShareVisitorEmailCode(
        shareId,
        visitor,
        typeof body.email === 'string' ? body.email : '',
        typeof body.code === 'string' ? body.code : '',
        typeof body.challenge === 'string' ? body.challenge : '',
        undefined,
        { ip: request.ip },
      )
      if (result.visitor !== visitor) {
        appendSetCookie(
          reply,
          `magpie_visitor_${shareId}=${result.visitor}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000`,
        )
      }
      const account = await registerShareAccount(result.emailHash)
      appendSetCookie(
        reply,
        `magpie_account=${account.token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000`,
      )
      return reply
        .status(200)
        .header('Content-Type', 'application/json; charset=utf-8')
        .header('X-Content-Type-Options', 'nosniff')
        .header('Cache-Control', 'no-store')
        .send(JSON.stringify({ ok: true, verified: true, visitor: result.visitor }))
    } catch (e) {
      if (e instanceof ArtifactError) {
        const status = e.code === 'not_found' ? 404 : e.code === 'too_many_requests' ? 429 : 400
        return textReply(reply, status, e.message, true)
      }
      return textReply(reply, 500, e instanceof Error ? e.message : String(e), true)
    }
  }
  server.post(
    '/api/shares/:shareId/visitors/email/verify',
    { bodyLimit: 4 << 10 },
    handleVisitorEmailVerify,
  )
  server.get('/api/shares/:shareId/rt/comments/events', serveShareCommentEvents)
  server.post('/api/shares/:shareId/rt/comments', { bodyLimit: 2 << 20 }, handleShareCommentsPost)
  server.post('/api/shares/:shareId/rt/sample', { bodyLimit: 48 << 20 }, handleShareSamplePost)
  server.post('/api/shares/:shareId/rt/search', { bodyLimit: 8 << 10 }, handleShareSearchPost)
  server.post('/api/shares/:shareId/rt/_api/:call', { bodyLimit: 2 << 20 }, handleShareRuntimePost)
  server.get('/api/shares/:shareId/rt/_api/events', serveShareEvents)
  server.get('/api/shares/:shareId/rt/_api/reads/events', serveShareReadsEvents)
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
    if (!(await allowShareAddressRate(request.ip || 'unknown', 'bundles', 120))) {
      return textReply(
        reply,
        429,
        'too many bundle requests from this network this hour; try again later',
        true,
      )
    }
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
