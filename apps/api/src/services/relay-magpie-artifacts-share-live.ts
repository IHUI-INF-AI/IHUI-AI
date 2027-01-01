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
import { ELEVATION_CSS } from '@ihui/design-tokens'
import { ensureStaticHtmlControlsStyleTag } from '@ihui/shared/design/static-html-controls'
import { IHUI_STATIC_FONT_STACK, ihuiStaticFontFaceCss, ensureIhuiStaticFontsStyleTag } from '@ihui/shared/design/static-html-fonts'
import { staticHtmlTooltipScript } from '@ihui/shared/design/static-html-tooltip'
import type { FastifyReply, FastifyRequest } from 'fastify'
import {
  ArtifactError,
  artifactData,
  artifactReadsTargets,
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
  validShareId,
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

/**
 * 分享页的 reads 声明只转发指向「公开分享」的 sources：
 * 源声明里写私有制品 id、被邀请分享或非法地址的别名一律不暴露给页面运行时。
 */
async function sharedReadsCapability(raw: unknown): Promise<Record<string, unknown> | null> {
  const targets = artifactReadsTargets(raw)
  const checked = await Promise.all(
    [...targets.entries()].map(async ([alias, target]) => {
      if (!validShareId(target)) return null
      const share = await resolveSharedArtifact(target).catch(() => null)
      return share && share.access === 'anyone' ? ([alias, target] as const) : null
    }),
  )
  const sources: Record<string, string> = {}
  for (const item of checked) {
    if (item) sources[item[0]] = item[1]
  }
  return Object.keys(sources).length > 0 ? { sources } : null
}

interface SharedReadsTarget {
  share: ArtifactShareRecord
  artifactId: string
  scope: ReturnType<typeof shareDataStoreScope>
  dbCapabilities: unknown
}

/**
 * 解析分享页 reads 别名：目标必须仍是公开分享且该分享版本声明 db。
 * 读取身份固定为「拿到对方链接的匿名访客」，不用当前访客 id，避免同一访客 id
 * 在别的分享里保留的 data/users/<id> 私有数据被交叉读出。
 */
async function resolveShareReadsTarget(
  share: ArtifactShareRecord,
  meta: ArtifactMeta,
  alias: string,
): Promise<SharedReadsTarget> {
  const version = shareVersionOf(share, meta) ?? meta.versions[meta.versions.length - 1]
  const rawTarget = artifactReadsTargets(version?.capabilities?.reads).get(alias)
  if (!rawTarget || !validShareId(rawTarget)) {
    throw new ArtifactRuntimeError(
      'not_granted',
      `reads alias ${JSON.stringify(alias)} does not point at a public share`,
      403,
    )
  }
  const targetShare = await resolveSharedArtifact(rawTarget)
  if (!targetShare || targetShare.access !== 'anyone') {
    throw new ArtifactRuntimeError(
      'not_granted',
      `reads alias ${JSON.stringify(alias)} does not point at a public share`,
      403,
    )
  }
  let targetMeta: ArtifactMeta
  try {
    targetMeta = await readArtifactMeta(targetShare.artifactId)
  } catch {
    throw new ArtifactRuntimeError('unavailable', 'the shared reads target does not exist', 404)
  }
  const targetVersion = shareVersionOf(targetShare, targetMeta) ?? targetMeta.versions.at(-1)
  if (!targetVersion?.capabilities?.db) {
    throw new ArtifactRuntimeError(
      'not_granted',
      `reads alias ${JSON.stringify(alias)} points at a share that does not declare db`,
      403,
    )
  }
  const viewer = shareDbViewer(targetShare, '', '')
  const base = shareDataStoreScope(targetShare.artifactId, targetShare.id)
  return {
    share: targetShare,
    artifactId: targetShare.artifactId,
    dbCapabilities: targetVersion.capabilities.db,
    scope: { ...base, readOnly: true, dbCapabilities: targetVersion.capabilities.db, viewer },
  }
}

/** 分享页 window.claude 配置：按制品声明暴露 db / room 等能力，并始终带 user 的 profile 作用域供 user.search 搜索可见用户。 */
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
  const caps: Record<string, unknown> = { user: { scopes: ['profile'] } }
  if (declared.db) caps.db = declared.db
  if (declared.room) caps.room = declared.room
  if (declared.endpoints) caps.endpoints = declared.endpoints
  if (declared.server) caps.server = declared.server
  const sampleShared =
    !!declared.sample &&
    typeof declared.sample === 'object' &&
    (declared.sample as Record<string, unknown>).shared === true
  if (declared.sample && (sampleShared || owner || shareRoleCanWrite(role))) {
    caps.sample = declared.sample
  }
  if (declared.reads) {
    const reads = await sharedReadsCapability(declared.reads)
    if (reads) caps.reads = reads
  }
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

/** 分享链接访客页悬浮评论面板：复用 `/api/shares/<id>/rt/comments` 现有 list/create/reply 接口。 */
export function injectShareCommentsWidget(html: string, cfg: ArtifactRuntimeConfig): string {
  if (!cfg.comments || !cfg.commentToken || !cfg.api) return html
  const data = JSON.stringify({
    api: cfg.api,
    t: cfg.commentToken,
    version: cfg.version,
    viewerId: cfg.viewer?.id ?? '',
    canComment: cfg.viewer?.canComment !== false,
    canModerate: Boolean(
      cfg.viewer &&
      (cfg.viewer.owner || cfg.viewer.role === 'admin' || cfg.viewer.role === 'owner'),
    ),
  }).replace(/</g, '\\u003c')
  const css = [
    ihuiStaticFontFaceCss(),
    `:root{--ihui-static-tip-bg:#ffffff;--ihui-static-tip-fg:#111111;--ihui-static-tip-border:rgba(0,0,0,.18);--shadow-elevation-lg:${ELEVATION_CSS.lg};--shadow-elevation-xl:${ELEVATION_CSS.xl}}`,
    '#magpie-share-comments{position:fixed;right:16px;bottom:16px;z-index:2147483000;font:13px/1.45 "HarmonyOS Sans SC UI","HarmonyOS Sans SC","PingFang SC","Microsoft YaHei",sans-serif;color:#111}',
    '#magpie-share-comments *{box-sizing:border-box}',
    '.msc-btn{position:relative;width:44px;height:44px;border-radius:var(--radius-xl,12px);border:1px solid rgba(0,0,0,.14);background:#fff;color:#111;box-shadow:var(--shadow-elevation-lg);cursor:pointer;font-size:19px;line-height:1}',
    '.msc-badge{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;padding:0 4px;border-radius:var(--radius-lg,8px);background:#111;color:#fff;font-size:11px;line-height:18px;text-align:center}',
    '.msc-panel{position:absolute;right:0;bottom:54px;width:min(330px,calc(100vw - 32px));max-height:min(70vh,540px);display:flex;flex-direction:column;border-radius:var(--radius-xl,12px);border:1px solid rgba(0,0,0,.12);background:#fff;box-shadow:var(--shadow-elevation-xl);overflow:hidden}',
    '.msc-panel[hidden],.msc-badge[hidden],.msc-form[hidden],.msc-compose-quote[hidden]{display:none}',
    '.msc-compose-quote{margin:8px 8px 0;padding:6px 8px;border-left:3px solid #111;background:#f4f4f4;border-radius:var(--radius-md,6px);color:#444;font-size:12px;max-height:72px;overflow:auto;white-space:pre-wrap}',
    '.msc-head{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-bottom:1px solid rgba(0,0,0,.08)}',
    '.msc-close{border:0;background:transparent;font-size:20px;line-height:1;cursor:pointer;color:#555;padding:0 4px}',
    '.msc-list{flex:1;overflow:auto;padding:8px 12px;display:flex;flex-direction:column;gap:10px}',
    '.msc-empty,.msc-status{color:#666;font-size:12px;padding:4px 0}',
    '.msc-thread{border:1px solid rgba(0,0,0,.09);border-radius:var(--radius-lg,8px);padding:8px;background:#fafafa}',
    '.msc-thread.msc-resolved{opacity:.62}',
    '.msc-quote{border-left:3px solid #ccc;padding-left:7px;color:#555;margin-bottom:6px;white-space:pre-wrap}',
    '.msc-comment{padding:4px 0;white-space:pre-wrap;overflow-wrap:anywhere}',
    '.msc-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}',
    '.msc-action{border:1px solid rgba(0,0,0,.16);background:#fff;border-radius:var(--radius-md,6px);padding:2px 7px;font:inherit;font-size:11px;cursor:pointer;color:#333}',
    '.msc-action:hover{background:#f0f0f0}',
    '.msc-flash{outline:3px solid #111!important;outline-offset:2px!important}',
    '.msc-meta{font-weight:600;margin-right:6px}',
    '.msc-time{color:#888;font-size:11px}',
    '.msc-form{display:flex;gap:6px;padding:8px;border-top:1px solid rgba(0,0,0,.08);margin:0}',
    '.msc-input{flex:1;min-width:0;resize:vertical;min-height:36px;max-height:110px;border:1px solid rgba(0,0,0,.16);border-radius:var(--radius-md,6px);padding:7px 8px;font:inherit;color:inherit;background:#fff}',
    '.msc-submit{border:0;border-radius:var(--radius-md,6px);background:#111;color:#fff;padding:0 12px;font:inherit;cursor:pointer;white-space:nowrap}',
    '.msc-reply{display:flex;gap:6px;margin-top:7px}',
    '.msc-reply .msc-input{min-height:30px;padding:5px 7px}',
  ].join('')
  const js = `(function(d){
var D=${data};
var root=d.getElementById("magpie-share-comments");if(!root)return;
function el(tag,cls){var n=d.createElement(tag);if(cls)n.className=cls;return n}
var btn=el("button","msc-btn");btn.type="button";btn.setAttribute("aria-label","Comments");btn.setAttribute("data-tooltip","Comments");btn.textContent="💬";
var badge=el("span","msc-badge");badge.hidden=true;btn.appendChild(badge);
var panel=el("section","msc-panel");panel.hidden=true;panel.setAttribute("role","dialog");panel.setAttribute("aria-label","Comments");
var head=el("div","msc-head");var title=el("strong",null);title.textContent="Comments";
var close=el("button","msc-close");close.type="button";close.setAttribute("aria-label","Close comments");close.textContent="×";
head.appendChild(title);head.appendChild(close);
var list=el("div","msc-list");
var quoteBox=el("div","msc-compose-quote");quoteBox.hidden=true;
var form=el("form","msc-form");var input=el("textarea","msc-input");input.placeholder="Add a comment…";input.rows=2;
var submit=el("button","msc-submit");submit.type="button";submit.textContent="Post";form.appendChild(input);form.appendChild(submit);
var status=el("div","msc-status");status.hidden=true;
panel.appendChild(head);panel.appendChild(list);panel.appendChild(quoteBox);panel.appendChild(form);panel.appendChild(status);
root.appendChild(btn);root.appendChild(panel);
form.hidden=!D.canComment;
var threads=[],seq=0,open=false,loading=false,pending=null,captured=false,es=null,esRetry=0,cards={},focusId="";
function clamp(v){return Math.max(0,Math.min(1,Number.isFinite(v)?v:.5))}
function pathOf(e){
  var parts=[],n=e,guard=0;
  while(n&&n.nodeType===1&&n!==d.documentElement&&guard++<24){
    if(n.id){parts.unshift("#"+n.id.replace(/[^A-Za-z0-9_-]/g,"_"));break}
    var tag=n.tagName.toLowerCase(),i=1,sib=n;
    while((sib=sib.previousElementSibling)){if(sib.tagName===n.tagName)i++}
    parts.unshift(tag+":nth-of-type("+i+")");n=n.parentElement;
  }
  return parts.join(">")||"body";
}
function selectionInfo(){
  var sel=window.getSelection&&window.getSelection();
  if(!sel||sel.isCollapsed||!sel.rangeCount)return null;
  var range=sel.getRangeAt(0),quote=String(sel).replace(/\\s+/g," ").trim().slice(0,500);
  if(!quote)return null;
  var node=range.commonAncestorContainer,e=node&&node.nodeType===1?node:node&&node.parentElement;
  if(!e||root.contains(e))return null;
  var er=e.getBoundingClientRect(),rr=range.getBoundingClientRect();
  var raw=e.getAttribute("aria-label")||e.getAttribute("alt")||e.getAttribute("title")||e.tagName.toLowerCase();
  return {anchor:{path:pathOf(e),x:Math.round(clamp(er.width?(rr.left+rr.width/2-er.left)/er.width:.5)*1000)/1000,y:Math.round(clamp(er.height?(rr.top+rr.height/2-er.top)/er.height:.5)*1000)/1000},label:String(raw).replace(/\\s+/g," ").trim().slice(0,60),quote:quote};
}
function showPending(){
  if(pending){quoteBox.textContent="“"+pending.quote+"”";quoteBox.hidden=false}
  else{quoteBox.textContent="";quoteBox.hidden=true}
}
function findAnchor(path){
  if(!path)return null;
  try{return d.querySelector(path)}catch(e){return null}
}
function revealAnchor(path){
  var target=findAnchor(path);
  if(!target){say("The anchored element is no longer on the page");return}
  if(target.scrollIntoView)target.scrollIntoView({block:"center",behavior:"smooth"});
  target.classList.add("msc-flash");
  setTimeout(function(){target.classList.remove("msc-flash")},1600);
}
function fmt(t){try{return new Date(t).toLocaleString()}catch(e){return ""}}
function say(msg){status.textContent=msg||"";status.hidden=!msg}
function hashThread(){var m=/^#comment=([A-Za-z0-9_-]+)$/.exec(location.hash||"");return m?m[1]:""}
function threadURL(id){return location.origin+location.pathname+location.search+"#comment="+encodeURIComponent(id)}
function copyLink(id){var u=threadURL(id),ok=function(){say("Link copied")},bad=function(){try{var ta=d.createElement("textarea");ta.value=u;ta.style.cssText="position:fixed;opacity:0";d.body.appendChild(ta);ta.select();d.execCommand("copy");ta.remove();ok()}catch(e){say(u)}};if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(u).then(ok,bad)}else bad()}
function act(label,fn){var b=el("button","msc-action");b.type="button";b.textContent=label;b.onclick=fn;return b}
function api(body){body.t=D.t;return fetch(D.api+"/comments",{method:"POST",body:JSON.stringify(body),headers:{"Content-Type":"text/plain"},cache:"no-store"}).then(function(r){return r.json().catch(function(){return {error:{message:"Comments answered "+r.status}}})}).then(function(j){if(j&&j.error)throw new Error(j.error.message||j.error.code||"Comments failed");return j})}
function focusThread(){
  if(!focusId)return;
  var card=cards[focusId];
  if(!card){say("Comment not found");focusId="";return}
  var id=focusId;focusId="";
  if(card.scrollIntoView)try{card.scrollIntoView({block:"center"})}catch(e){}
  card.classList.add("msc-flash");setTimeout(function(){card.classList.remove("msc-flash")},1600);
  for(var i=0;i<threads.length;i++)if(threads[i].id===id&&threads[i].anchor&&threads[i].anchor.path){revealAnchor(threads[i].anchor.path);break}
}
function openHash(){
  var id=hashThread();if(!id)return;
  focusId=id;
  if(!open)toggle(true);else load(true)
}
function render(){
  list.textContent="";cards={};
  if(!threads.length){var empty=el("div","msc-empty");empty.textContent="No comments yet.";list.appendChild(empty);focusThread();return}
  threads.forEach(function(th){
    var card=el("div","msc-thread"+(th.resolved?" msc-resolved":""));
    cards[th.id]=card;
    if(th.quote){var q=el("div","msc-quote");q.textContent=th.quote;card.appendChild(q)}
    (th.comments||[]).forEach(function(c){
      var row=el("div","msc-comment");var who=el("span","msc-meta");who.textContent=c.authorName||"Guest";var when=el("span","msc-time");when.textContent=fmt(c.at);var text=d.createTextNode((c.text||"")+" ");row.appendChild(who);row.appendChild(when);row.appendChild(text);
      if(D.canModerate||c.authorId===D.viewerId){row.appendChild(act("Delete",function(){api({op:"delete",thread:c.id}).then(function(){return load(true)}).catch(function(e){say(e.message)})}))}
      card.appendChild(row);
    });
    var ta=el("div","msc-actions");
    if(th.anchor&&th.anchor.path){ta.appendChild(act("Show in page",function(){revealAnchor(th.anchor.path)}))}
    ta.appendChild(act("Copy link",function(){copyLink(th.id)}));
    if(D.canModerate){ta.appendChild(act(th.resolved?"Reopen":"Resolve",function(){api({op:"resolve",thread:th.id,resolved:!th.resolved}).then(function(){return load(true)}).catch(function(e){say(e.message)})}))}
    if(D.canModerate||th.authorId===D.viewerId){ta.appendChild(act("Delete thread",function(){api({op:"delete",thread:th.id}).then(function(){return load(true)}).catch(function(e){say(e.message)})}))}
    card.appendChild(ta);
    if(D.canComment){
      var rf=el("form","msc-reply");var ri=el("textarea","msc-input");ri.placeholder="Reply…";ri.rows=1;var rb=el("button","msc-submit");rb.type="submit";rb.textContent="Reply";rf.appendChild(ri);rf.appendChild(rb);
      rf.onsubmit=function(ev){ev.preventDefault();var text=ri.value.trim();if(!text)return;rb.disabled=true;api({op:"reply",thread:th.id,text:text}).then(function(){ri.value="";return load(true)}).catch(function(e){say(e.message);rb.disabled=false})};
      card.appendChild(rf);
    }
    list.appendChild(card);
  });
  var n=threads.length;badge.textContent=n?String(n):"";badge.hidden=!n;
  focusThread();
}
function load(force){
  if(loading)return;loading=true;
  var q={op:"list"};if(!force&&seq)q.seq=seq;
  api(q).then(function(j){loading=false;if(j.same){focusThread();return}seq=j.seq||0;threads=Array.isArray(j.threads)?j.threads:[];render()}).catch(function(e){loading=false;say(e.message||"Could not load comments")});
}
submit.onclick=function(){var text=input.value.trim();if(!text)return;submit.disabled=true;var body={op:"create",version:D.version,text:text};if(pending){body.anchor=pending.anchor;body.label=pending.label;body.quote=pending.quote}api(body).then(function(){input.value="";submit.disabled=false;pending=null;showPending();return load(true)}).catch(function(e){say(e.message);submit.disabled=false})};
input.addEventListener("keydown",function(ev){if(ev.key==="Enter"&&(ev.metaKey||ev.ctrlKey)){ev.preventDefault();submit.click()}});
function toggle(on){if(!on){pending=null;showPending()}open=on;panel.hidden=!on;btn.setAttribute("aria-expanded",on?"true":"false");if(on)load(true)}
close.onclick=function(){toggle(false)};
btn.addEventListener("mousedown",function(){if(!open){pending=selectionInfo();captured=true}});
btn.setAttribute("aria-expanded","false");btn.onclick=function(){if(!open&&!captured)pending=selectionInfo();captured=false;showPending();toggle(!open)};
function listen(){
  if(!window.EventSource||es)return;
  try{es=new window.EventSource(D.api+"/comments/events?t="+encodeURIComponent(D.t))}catch(e){return}
  es.onmessage=function(){load(false)};
  es.onerror=function(){if(es){es.close();es=null}clearTimeout(esRetry);esRetry=setTimeout(listen,7000)};
}
listen();
setInterval(function(){if(open)load(false)},5000);
load(true);
openHash();
addEventListener("hashchange",openHash);
})(document);`
  const tags = `<style id="magpie-share-comments-style">${css}</style><div id="magpie-share-comments" data-magpie-ui="1"></div><script>${staticHtmlTooltipScript()}</script><script>${js}</script>`
  const out = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, (m) => `${tags}${m}`) : `${html}${tags}`
  return ensureIhuiStaticFontsStyleTag(ensureStaticHtmlControlsStyleTag(out))
}

async function loadLiveShare(
  shareId: string,
  capability: 'db' | 'room' | 'endpoints' | 'server' | 'sample' | 'reads',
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

/** 分享页跨分享只读读取（get / query）：往目标公开分享的副本数据里按匿名访客规则读。 */
export async function handleShareReadsPost(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<unknown> {
  try {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const body = parseBody(request)
    const visitorId = await verifyShareRuntimeToken(shareId, strField(body.t))
    if (!visitorId) throw new ArtifactRuntimeError('not_granted', 'invalid visitor token', 403)
    const { share, meta } = await loadLiveShare(shareId, 'reads')
    assertLiveShareAccess(share, request, visitorId)
    const alias = strField(body.alias)
    const target = await resolveShareReadsTarget(share, meta, alias)
    const op = strField(body.op)
    let out: unknown
    if (op === 'get') {
      const path = strField(body.path)
      const info = (await artifactData(
        target.artifactId,
        'meta',
        {},
        process.env,
        target.scope,
      )) as {
        docs?: Record<string, { version?: number; updated?: number }>
      }
      try {
        const row = (await artifactData(
          target.artifactId,
          'get',
          { path },
          process.env,
          target.scope,
        )) as Record<string, unknown>
        out = { doc: runtimeDoc(row, path, info.docs?.[path]) }
      } catch (e) {
        if (e instanceof ArtifactError && e.code === 'not_found') out = { doc: null }
        else throw e
      }
    } else if (op === 'query') {
      const info = (await artifactData(
        target.artifactId,
        'meta',
        {},
        process.env,
        target.scope,
      )) as {
        docs?: Record<string, { version?: number; updated?: number }>
      }
      const collection = strField(body.collection)
      const where = Array.isArray(body.where) ? body.where : []
      const orderBy = strField(body.orderBy)
      const desc = body.desc === true
      const limitRaw = Number(body.limit ?? 0)
      const limit = Number.isInteger(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 1000) : 100
      const rows = (await artifactData(
        target.artifactId,
        'query',
        {
          path: collection,
          where,
          order_by: orderBy,
          desc,
          limit,
        },
        process.env,
        target.scope,
      )) as Array<Record<string, unknown>>
      out = {
        docs: rows.map((row) => {
          const path = `${collection}/${String(row.id ?? '')}`
          return runtimeDoc(row, path, info.docs?.[path])
        }),
        partial: limit > 0 && rows.length >= limit,
      }
    } else {
      throw new ArtifactRuntimeError(
        'invalid_argument',
        `reads is read-only: ${JSON.stringify(op)} is not supported`,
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

/** 分享页跨分享只读事件流：目标公开分享副本数据一变化就推 `{alias, paths?}`。 */
export async function serveShareReadsEvents(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  try {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const query = request.query as { t?: string; alias?: string }
    const visitorId = await verifyShareRuntimeToken(shareId, strField(query.t))
    if (!visitorId) throw new ArtifactRuntimeError('not_granted', 'invalid visitor token', 403)
    const { share, meta } = await loadLiveShare(shareId, 'reads')
    assertLiveShareAccess(share, request, visitorId)
    const alias = strField(query.alias)
    const target = await resolveShareReadsTarget(share, meta, alias)
    reply.hijack()
    const raw = reply.raw
    raw.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      'X-Content-Type-Options': 'nosniff',
    })
    raw.write('retry: 2000\n: reads\n\n')
    let closed = false
    let unsubscribeTarget = () => {}
    let unsubscribeSource = () => {}
    let poll: ReturnType<typeof setInterval> | undefined
    let beat: ReturnType<typeof setInterval> | undefined
    const cleanup = () => {
      if (closed) return
      closed = true
      if (poll) clearInterval(poll)
      if (beat) clearInterval(beat)
      unsubscribeTarget()
      unsubscribeSource()
    }
    const end = () => {
      cleanup()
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
    const fail = (code: string, message: string) => {
      send({ alias, error: { code, message } })
      end()
    }
    const checkTargetStillPublic = () => {
      void resolveSharedArtifact(target.share.id)
        .then((cur) => {
          if (closed) return
          if (!cur || cur.access !== 'anyone') {
            fail('not_granted', 'the shared reads target is no longer public')
          }
        })
        .catch(() => {
          if (!closed) fail('unavailable', 'the shared reads target was deleted')
        })
    }
    unsubscribeTarget = subscribeArtifactEvents(`share:${target.share.id}`, (event) => {
      if (closed) return
      if (event.comments || event.version !== undefined) return
      if (event.deleted) {
        fail('unavailable', 'the shared reads target was deleted')
        return
      }
      if (event.shareStopped) {
        fail('not_granted', 'the shared reads target is no longer shared')
        return
      }
      if (event.shareAccessChanged) {
        checkTargetStillPublic()
        return
      }
      const payload: Record<string, unknown> = { alias }
      if (event.paths) payload.paths = event.paths
      send(payload)
    })
    unsubscribeSource = subscribeArtifactEvents(share.artifactId, (event) => {
      if (closed) return
      if (event.deleted || event.shareStopped) {
        fail('revoked', 'this shared artifact is gone')
        return
      }
      if (event.shareAccessChanged && !visitorMayAccess(share, request, visitorId)) {
        fail('not_granted', 'this share no longer lets this visitor in')
      }
    })
    let rev = await readArtifactDataRev(target.artifactId, process.env, target.scope)
    poll = setInterval(() => {
      if (closed) return
      void readArtifactDataRev(target.artifactId, process.env, target.scope)
        .then((next) => {
          if (closed || next === rev) return
          rev = next
          send({ alias })
        })
        .catch(() => {
          if (!closed) fail('unavailable', 'the shared reads target was deleted')
        })
    }, 2000)
    beat = setInterval(() => {
      if (closed) return
      try {
        raw.write(': beat\n\n')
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

export interface ShareSearchUser {
  id: string
  name: string
  guest: boolean
}

const SHARE_SEARCH_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * 分享页用户搜索（对标上游 `user.search(query,{familiar})`）：只返回店主、调用者本人，
 * 以及调用者是店主或已授权访客时 ACL 内已获授权的访客；不返回仅申请未批准的人，
 * 也不返回仅按邮箱邀请的地址本身。
 *
 * familiar=true 表示"只找调用者熟悉的人"：对店主而言已邀请的 ACL 访客都熟悉；
 * 对普通访客而言只保留店主与自己，不会把同一分享里的其他访客暴露出来。
 */
export function searchShareUsers(
  share: ArtifactShareRecord,
  visitorId: string,
  queryInput: string,
  familiar = false,
): { users: ShareSearchUser[] } {
  const raw = typeof queryInput === 'string' ? queryInput : ''
  if (Array.from(raw).length > 100) return { users: [] }
  const q = raw.trim().toLowerCase()
  const owner = shareVisitorIsOwner(share, visitorId)
  const asked = share.requests.find((r) => r.visitor === visitorId)
  const callerId = shareRuntimeViewerId(share, visitorId)
  const directEntry = share.acl.find((entry) => entry.subject === visitorId)
  const entryName = (label: string | undefined, subject: string): string => {
    const name = String(label ?? '').trim()
    if (!name || name === subject || SHARE_SEARCH_EMAIL_RE.test(name)) return ''
    return name
  }
  const callerName = owner
    ? 'Owner'
    : (asked?.name ?? '').trim() || entryName(directEntry?.label, visitorId)
  const seen = new Set<string>()
  const users: ShareSearchUser[] = []
  const add = (id: string, name: string, guest: boolean): void => {
    if (!id || seen.has(id)) return
    if (q && !id.toLowerCase().includes(q) && !name.toLowerCase().includes(q)) return
    seen.add(id)
    users.push({ id, name, guest })
  }
  add('owner', 'Owner', false)
  add(callerId, callerName, !owner && !share.visitorEmails?.[visitorId])
  if (owner || (!familiar && shareAclRole(share, visitorId) !== null)) {
    for (const entry of share.acl) {
      const subject = String(entry.subject ?? '')
      const label = String(entry.label ?? '')
      if (SHARE_SEARCH_EMAIL_RE.test(subject) || SHARE_SEARCH_EMAIL_RE.test(label)) continue
      if (!VISITOR_RE.test(subject)) continue
      add(
        shareRuntimeViewerId(share, subject),
        entryName(label, subject),
        !share.visitorEmails?.[subject],
      )
    }
  }
  return { users }
}

/** 分享页 `user.search` 的 HTTP 入口：`POST /api/shares/:shareId/rt/search`。 */
export async function handleShareSearchPost(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<unknown> {
  try {
    const shareId = String((request.params as { shareId?: string }).shareId ?? '')
    const body = parseBody(request)
    const visitorId = await verifyShareRuntimeToken(shareId, strField(body.t))
    if (!visitorId) throw new ArtifactRuntimeError('not_granted', 'invalid visitor token', 403)
    const share = await resolveSharedArtifact(shareId)
    if (!share) throw new ArtifactRuntimeError('revoked', 'this shared artifact is gone', 404)
    assertLiveShareAccess(share, request, visitorId)
    const out = searchShareUsers(
      share,
      visitorId,
      typeof body.query === 'string' ? body.query : '',
      body.familiar === true,
    )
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
    if (call === 'reads') return await handleShareReadsPost(request, reply)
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
