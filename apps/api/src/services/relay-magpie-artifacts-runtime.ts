// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie Artifacts 页面运行时、页面令牌与资产（2026-12-23 第 302 批）。
 *
 * 对标上游 internal/artifact/runtime.js 的公开契约但为本仓独立实现：
 * - 页面令牌 = HMAC-SHA256(<artifacts>/.secret, artifact id)，只注入导航打开的页面；
 * - window.claude.use(name) 提供 db / user / permissions / artifact(alias self) / assets；
 * - 资产落 <artifacts>/<id>/assets/ 与 assets.json，公开只读 /_blob/<id> 回放；
 * - 未声明的能力返回 null，不冒充可用。
 */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { existsSync, promises as fs } from 'node:fs'
import { join } from 'node:path'
import { TextDecoder } from 'node:util'
import { artifactsDir } from './relay-magpie-artifacts.js'
import { allowArtifactMinuteRate } from './relay-magpie-artifacts-rate.js'
import { ELEVATION_CSS, rnRadius } from '@ihui/design-tokens'
import { ensureStaticHtmlControlsStyleTag } from '@ihui/shared/design/static-html-controls'
import { ensureIhuiStaticFontsStyleTag } from '@ihui/shared/design/static-html-fonts'
import {
  STATIC_HTML_BUTTONS_CSS,
  ensureStaticHtmlButtonsStyleTag,
} from '@ihui/shared/design/static-html-buttons'

export const ARTIFACT_MAX_API_BODY = 1 << 20
export const ARTIFACT_MAX_ASSET = 20 << 20
export const ARTIFACT_UPLOAD_MOST = 60
const ARTIFACT_MAX_SCRIPT_ASSET = 16 << 20
const ARTIFACT_MAX_SVG_ASSET = 2 << 20
const ARTIFACT_MAX_ASSETS = 1000
const ARTIFACT_MAX_ASSETS_BYTES = 1 << 30

/** 每制品每分钟最多上传 60 个资产（复用 sample 同一落盘限流实现）。 */
export async function allowArtifactUpload(artifactId: string, now = Date.now()): Promise<boolean> {
  return allowArtifactMinuteRate(artifactId, 'upload-rate.json', ARTIFACT_UPLOAD_MOST, now)
}

const ASSET_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'image/avif',
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'audio/mp4',
  'video/mp4',
  'video/webm',
  'text/csv',
  'text/markdown',
  'text/plain',
  'text/css',
  'text/javascript',
  'application/javascript',
  'application/json',
  'application/pdf',
  'font/woff2',
  'font/woff',
  'font/ttf',
  'font/otf',
])

export interface ArtifactAsset {
  id: string
  size: number
  contentType: string
  created: string
}

/** 按扩展名推断资产 MIME；与上游 AssetMIMEForPath 同表并保留本仓已有的 avif/audio 扩展。 */
export function artifactAssetMimeForPath(name: string): string {
  const ext = name.slice(name.lastIndexOf('.')).toLowerCase()
  switch (ext) {
    case '.png':
      return 'image/png'
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg'
    case '.gif':
      return 'image/gif'
    case '.webp':
      return 'image/webp'
    case '.svg':
      return 'image/svg+xml'
    case '.avif':
      return 'image/avif'
    case '.mp4':
      return 'video/mp4'
    case '.webm':
      return 'video/webm'
    case '.mp3':
      return 'audio/mpeg'
    case '.wav':
      return 'audio/wav'
    case '.ogg':
      return 'audio/ogg'
    case '.m4a':
      return 'audio/mp4'
    case '.pdf':
      return 'application/pdf'
    case '.woff2':
      return 'font/woff2'
    case '.woff':
      return 'font/woff'
    case '.ttf':
      return 'font/ttf'
    case '.otf':
      return 'font/otf'
    case '.csv':
      return 'text/csv'
    case '.md':
    case '.markdown':
      return 'text/markdown'
    case '.json':
      return 'application/json'
    case '.txt':
      return 'text/plain'
    case '.css':
      return 'text/css'
    case '.js':
    case '.mjs':
      return 'text/javascript'
    default:
      return ''
  }
}

export function artifactAssetRefId(ref: string): string {
  const trimmed = ref.trim()
  return trimmed.startsWith('/_blob/')
    ? trimmed.slice('/_blob/'.length).split(/[/?#]/)[0]!
    : trimmed
}

/** 复制另一制品的既有资产到目标制品；读取与写入分锁避免同制品复制自锁。 */
export async function copyArtifactAsset(
  srcId: string,
  ref: string,
  dstId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ asset: ArtifactAsset; copiedFrom: string }> {
  const wanted = artifactAssetRefId(ref)
  if (!/^[a-f0-9]{40}$/.test(wanted)) {
    throw new ArtifactRuntimeError('not_found', `asset ${JSON.stringify(ref)} is not valid`, 404)
  }
  const folder = join(artifactsDir(env), srcId)
  const loaded = await withAssetLock(srcId, async () => {
    const manifest = await readAssetManifest(folder)
    const asset = manifest.assets.find((a) => a.id === wanted)
    if (!asset) {
      throw new ArtifactRuntimeError('not_found', `asset ${wanted} is not found`, 404)
    }
    const bytes = await fs.readFile(join(folder, 'assets', asset.id))
    return { asset, bytes }
  })
  const uploaded = await uploadArtifactAsset(dstId, loaded.bytes, loaded.asset.contentType, env)
  return { asset: uploaded.asset, copiedFrom: wanted }
}

/** 读取指定制品自己的某个 /_blob/ 资产字节；不属于该制品即 404。 */
export async function readArtifactAsset(
  id: string,
  ref: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ asset: ArtifactAsset; bytes: Buffer }> {
  const wanted = artifactAssetRefId(ref)
  if (!/^[a-f0-9]{40}$/.test(wanted)) {
    throw new ArtifactRuntimeError(
      'not_found',
      `artifact ${id} has no asset ${JSON.stringify(ref)}`,
      404,
    )
  }
  const folder = join(artifactsDir(env), id)
  return withAssetLock(id, async () => {
    const manifest = await readAssetManifest(folder)
    const asset = manifest.assets.find((a) => a.id === wanted)
    if (!asset) {
      throw new ArtifactRuntimeError(
        'not_found',
        `artifact ${id} has no asset ${JSON.stringify(ref)}`,
        404,
      )
    }
    try {
      const bytes = await fs.readFile(join(folder, 'assets', asset.id))
      return { asset, bytes }
    } catch {
      throw new ArtifactRuntimeError('not_found', `asset ${wanted} is missing on disk`, 404)
    }
  })
}

export interface ArtifactRuntimeConfig {
  api: string
  token: string
  caps: Record<string, unknown>
  version: number
  pinned: boolean
  home: string
  /** 分享页为 true：访问者等级、文件写入权限与本地制品页不同。 */
  shared?: boolean
  viewer: {
    id: string
    name: string
    owner: boolean
    guest: boolean
    /** 分享页 visitor 等级：view / interact / admin / owner。 */
    level?: string
    canEdit?: boolean
    canComment?: boolean
    role?: string
  }
  theme?: string
  comments?: boolean
  commentToken?: string
}

export class ArtifactRuntimeError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status = 400,
    public readonly extra: Record<string, unknown> = {},
  ) {
    super(message)
    this.name = 'ArtifactRuntimeError'
  }
}

async function pageSecret(env: NodeJS.ProcessEnv): Promise<string> {
  const root = artifactsDir(env)
  await fs.mkdir(root, { recursive: true, mode: 0o700 })
  const file = join(root, '.secret')
  try {
    const existing = (await fs.readFile(file, 'utf8')).trim()
    if (existing) return existing
  } catch {
    // 首次使用创建
  }
  const hex = randomBytes(32).toString('hex')
  try {
    await fs.writeFile(file, hex, { mode: 0o600, flag: 'wx' })
    return hex
  } catch {
    const existing = (await fs.readFile(file, 'utf8')).trim()
    if (!existing) throw new Error('artifact secret is empty')
    return existing
  }
}

export async function artifactPageToken(
  id: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<string> {
  const secret = await pageSecret(env)
  return createHmac('sha256', secret).update(id).digest('hex')
}

export async function verifyArtifactPageToken(
  id: string,
  token: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  if (!token) return false
  const expect = await artifactPageToken(id, env)
  const a = Buffer.from(expect, 'utf8')
  const b = Buffer.from(token, 'utf8')
  return a.length === b.length && timingSafeEqual(a, b)
}

/** 外壳令牌：与页面令牌分开派生（带 artifact-shell 前缀），只能读写评论流。 */
export async function artifactShellToken(
  id: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<string> {
  const secret = await pageSecret(env)
  return createHmac('sha256', secret).update(`artifact-shell\0${id}`).digest('hex')
}

export async function verifyArtifactShellToken(
  id: string,
  token: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  if (!token) return false
  const expect = await artifactShellToken(id, env)
  const a = Buffer.from(expect, 'utf8')
  const b = Buffer.from(token, 'utf8')
  return a.length === b.length && timingSafeEqual(a, b)
}

function normalizeAssetType(raw: string): string {
  const original = String(raw).trim()
  const t = original.toLowerCase()
  if (!ASSET_TYPES.has(t)) {
    const semi = t.indexOf(';')
    if (semi >= 0 && ASSET_TYPES.has(t.slice(0, semi).trim())) {
      throw new ArtifactRuntimeError(
        'unsupported_type',
        `content type is ${JSON.stringify(original.slice(0, semi).trim())} exactly, with no parameters`,
        415,
      )
    }
    throw new ArtifactRuntimeError(
      'unsupported_type',
      `content type ${JSON.stringify(raw)} is not supported`,
      415,
    )
  }
  return t
}

const SVG_DROPPED_ELEMENTS = new Set([
  'script',
  'foreignobject',
  'style',
  'link',
  'animate',
  'animatemotion',
  'animatetransform',
  'animatecolor',
  'set',
  'discard',
  'iframe',
  'embed',
  'object',
  'audio',
  'video',
  'handler',
  'listener',
  'meta',
  'base',
])

const SVG_NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  colon: ':',
  tab: '\t',
  newline: '\n',
}

function decodeSvgEntities(raw: string): string {
  return raw.replace(
    /&(#[xX][0-9A-Fa-f]+|#[0-9]+|[A-Za-z][A-Za-z0-9]+);/g,
    (whole, ent: string) => {
      if (ent.startsWith('#')) {
        const hex = ent[1] === 'x' || ent[1] === 'X'
        const code = Number.parseInt(ent.slice(hex ? 2 : 1), hex ? 16 : 10)
        if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return '\uFFFD'
        try {
          return String.fromCodePoint(code)
        } catch {
          return '\uFFFD'
        }
      }
      return SVG_NAMED_ENTITIES[ent.toLowerCase()] ?? whole
    },
  )
}

function escapeSvgText(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function escapeSvgAttr(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** XML 不允许的 C0 控制字符（Tab/LF/CR 除外）统一换成空格，避免写回后变成非法文档。 */
function stripSvgControls(raw: string): string {
  return raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
}

function svgLocalName(name: string): string {
  const idx = name.indexOf(':')
  return (idx >= 0 ? name.slice(idx + 1) : name).toLowerCase()
}

function svgAttrDropped(elementLocal: string, rawName: string, value: string): boolean {
  const local = svgLocalName(rawName)
  if (local.startsWith('on')) return true
  let normalized = ''
  for (const ch of value.toLowerCase()) {
    const code = ch.charCodeAt(0)
    // 浏览器会把空白/控制字符从 javascript: 等协议里吞掉，判前先按同样口径归一。
    if (code <= 0x20 || code === 0x7f) continue
    normalized += ch
  }
  if (normalized.includes('javascript:') || normalized.includes('vbscript:')) return true
  if (local === 'href' || local === 'src') {
    if (normalized.startsWith('data:')) return true
    if (elementLocal === 'use' && !normalized.startsWith('#')) return true
  }
  if (
    normalized.includes('url(data:') ||
    normalized.includes("url('data:") ||
    normalized.includes('url("data:')
  ) {
    return true
  }
  return false
}

function readSvgName(src: string, start: number): { name: string; next: number } | null {
  let i = start
  while (i < src.length) {
    const ch = src[i]!
    if (
      ch === ' ' ||
      ch === '\t' ||
      ch === '\n' ||
      ch === '\r' ||
      ch === '/' ||
      ch === '>' ||
      ch === '=' ||
      ch === '<' ||
      ch === '"' ||
      ch === "'" ||
      ch === '&'
    ) {
      break
    }
    i++
  }
  if (i === start) return null
  return { name: src.slice(start, i), next: i }
}

function skipSvgWs(src: string, start: number): number {
  let i = start
  while (i < src.length && /\s/.test(src[i]!)) i++
  return i
}

/**
 * 按上游 SanitizeSVG 的规则做严格 XML 清理：只允许单个 <svg> 根、标签必须闭合配对；
 * script/foreignObject/style/动画/嵌入元素连同内部整段删除；事件属性、javascript:/
 * vbscript:/data: 协议、外部 <use>、url(data:) 一律删除；注释、处理指令和 DOCTYPE 丢弃。
 */
export function sanitizeSvg(input: Buffer): Buffer {
  let src = input.toString('utf8')
  if (src.charCodeAt(0) === 0xfeff) src = src.slice(1)
  const fail = (detail: string): never => {
    throw new ArtifactRuntimeError(
      'invalid_request',
      `the SVG isn't well-formed XML: ${detail}`,
      400,
    )
  }
  const out: string[] = []
  const open: string[] = []
  let skip = 0
  let roots = 0
  let i = 0
  while (i < src.length) {
    if (src[i] !== '<') {
      const next = src.indexOf('<', i)
      const end = next < 0 ? src.length : next
      const raw = src.slice(i, end)
      if (skip === 0 && open.length > 0)
        out.push(escapeSvgText(stripSvgControls(decodeSvgEntities(raw))))
      i = end
      continue
    }
    if (src.startsWith('<!--', i)) {
      const end = src.indexOf('-->', i + 4)
      if (end < 0) fail('unterminated comment')
      i = end + 3
      continue
    }
    if (src.startsWith('<?', i)) {
      const end = src.indexOf('?>', i + 2)
      if (end < 0) fail('unterminated processing instruction')
      i = end + 2
      continue
    }
    if (src.startsWith('<![CDATA[', i)) {
      const end = src.indexOf(']]>', i + 9)
      if (end < 0) fail('unterminated CDATA section')
      if (skip === 0 && open.length > 0) {
        out.push(escapeSvgText(stripSvgControls(src.slice(i + 9, end))))
      }
      i = end + 3
      continue
    }
    if (src.startsWith('<!', i)) {
      let j = i + 2
      let bracket = 0
      let quote = ''
      for (; j < src.length; j++) {
        const ch = src[j]!
        if (quote) {
          if (ch === quote) quote = ''
          continue
        }
        if (ch === '"' || ch === "'") quote = ch
        else if (ch === '[') bracket++
        else if (ch === ']') bracket = Math.max(0, bracket - 1)
        else if (ch === '>' && bracket === 0) break
      }
      if (j >= src.length) fail('unterminated directive')
      i = j + 1
      continue
    }
    if (src.startsWith('</', i)) {
      let j = skipSvgWs(src, i + 2)
      const parsed = readSvgName(src, j)
      if (!parsed) fail('expected a closing tag name')
      const name = parsed!.name
      j = skipSvgWs(src, parsed!.next)
      if (src[j] !== '>') fail(`malformed closing tag </${name}>`)
      if (skip > 0) {
        skip--
        i = j + 1
        continue
      }
      const top = open.pop()
      if (!top || top !== name) fail(`</${name}> closes nothing open`)
      out.push(`</${name}>`)
      i = j + 1
      continue
    }
    let j = i + 1
    const parsed = readSvgName(src, j)
    if (!parsed) fail('expected an element name')
    const name = parsed!.name
    j = parsed!.next
    const attrs: Array<[string, string]> = []
    let selfClosing = false
    for (;;) {
      j = skipSvgWs(src, j)
      if (src[j] === '>') {
        j++
        break
      }
      if (src.startsWith('/>', j)) {
        selfClosing = true
        j += 2
        break
      }
      if (j >= src.length) fail(`unterminated start tag <${name}>`)
      const attr = readSvgName(src, j)
      if (!attr) fail(`malformed attribute in <${name}>`)
      j = skipSvgWs(src, attr!.next)
      if (src[j] !== '=') fail(`attribute ${attr!.name} has no value`)
      j = skipSvgWs(src, j + 1)
      const quote = src[j]
      if (quote !== '"' && quote !== "'") fail(`attribute ${attr!.name} is not quoted`)
      const closeQuote = quote === "'" ? "'" : '"'
      const valueStart = j + 1
      const valueEnd = src.indexOf(closeQuote, valueStart)
      if (valueEnd < 0) fail(`unterminated value for ${attr!.name}`)
      const rawValue = src.slice(valueStart, valueEnd)
      if (rawValue.includes('<')) fail(`attribute ${attr!.name} contains <`)
      attrs.push([attr!.name, decodeSvgEntities(rawValue)])
      j = valueEnd + 1
    }
    const local = svgLocalName(name)
    if (skip > 0) {
      if (!selfClosing) skip++
      i = j
      continue
    }
    if (open.length === 0) {
      roots++
      if (roots > 1 || local !== 'svg') fail('an SVG asset is one <svg> document')
    }
    if (SVG_DROPPED_ELEMENTS.has(local)) {
      if (!selfClosing) skip = 1
      i = j
      continue
    }
    let tag = `<${name}`
    for (const [attrName, attrValue] of attrs) {
      if (svgAttrDropped(local, attrName, attrValue)) continue
      tag += ` ${attrName}="${escapeSvgAttr(stripSvgControls(attrValue))}"`
    }
    if (selfClosing) {
      out.push(`${tag}/>`)
    } else {
      out.push(`${tag}>`)
      open.push(name)
    }
    i = j
  }
  if (roots === 0) fail('an SVG asset is one <svg> document')
  if (open.length > 0 || skip > 0) fail('the SVG ends with elements still open')
  return Buffer.from(out.join(''), 'utf8')
}

function looksLikeMarkup(buf: Buffer): boolean {
  const head = buf
    .subarray(0, 512)
    .toString('utf8')
    .replace(/^\uFEFF/, '')
    .trimStart()
    .toLowerCase()
  return head.startsWith('<') || head.startsWith('<!doctype') || head.startsWith('<?xml')
}

const assetLocks = new Map<string, Promise<unknown>>()

async function withAssetLock<T>(id: string, fn: () => Promise<T>): Promise<T> {
  const prev = assetLocks.get(id) ?? Promise.resolve()
  const run = prev.catch(() => {}).then(fn)
  assetLocks.set(
    id,
    run.catch(() => {}),
  )
  try {
    return await run
  } finally {
    if (assetLocks.get(id) === run) assetLocks.delete(id)
  }
}

interface AssetManifest {
  assets: ArtifactAsset[]
}

async function readAssetManifest(folder: string): Promise<AssetManifest> {
  try {
    const raw = JSON.parse(await fs.readFile(join(folder, 'assets.json'), 'utf8')) as AssetManifest
    if (!raw || !Array.isArray(raw.assets)) return { assets: [] }
    return { assets: raw.assets }
  } catch {
    return { assets: [] }
  }
}

async function writeAssetManifest(folder: string, manifest: AssetManifest): Promise<void> {
  const target = join(folder, 'assets.json')
  const tmp = `${target}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
  await fs.writeFile(tmp, JSON.stringify(manifest), { mode: 0o600 })
  await fs.rename(tmp, target)
}

export async function listArtifactAssets(
  id: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{
  assets: ArtifactAsset[]
  usage: { count: number; bytes: number; limit: number; bytesLimit: number }
}> {
  const folder = join(artifactsDir(env), id)
  const manifest = await readAssetManifest(folder)
  const bytes = manifest.assets.reduce((sum, a) => sum + a.size, 0)
  return {
    assets: manifest.assets,
    usage: {
      count: manifest.assets.length,
      bytes,
      limit: ARTIFACT_MAX_ASSETS,
      bytesLimit: ARTIFACT_MAX_ASSETS_BYTES,
    },
  }
}

export async function uploadArtifactAsset(
  id: string,
  bytes: Buffer,
  rawType: string,
  env: NodeJS.ProcessEnv = process.env,
  opts: { assetId?: string; created?: string } = {},
): Promise<{ asset: ArtifactAsset; usage: { count: number; bytes: number } }> {
  const contentType = normalizeAssetType(rawType)
  if (!bytes.length) throw new ArtifactRuntimeError('invalid_request', 'the file is empty')
  const limit =
    contentType === 'image/svg+xml'
      ? ARTIFACT_MAX_SVG_ASSET
      : contentType === 'text/css' ||
          contentType === 'text/javascript' ||
          contentType === 'application/javascript'
        ? ARTIFACT_MAX_SCRIPT_ASSET
        : ARTIFACT_MAX_ASSET
  if (bytes.length > limit) {
    throw new ArtifactRuntimeError(
      'too_large',
      `asset is ${bytes.length} bytes, over the ${limit} byte limit`,
      413,
    )
  }
  const textual =
    contentType.startsWith('text/') ||
    contentType === 'application/json' ||
    contentType === 'application/javascript'
  if (textual) {
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    } catch {
      throw new ArtifactRuntimeError(
        'invalid_request',
        'a text file is UTF-8: re-encode it before uploading',
        400,
      )
    }
  }
  const codeAsset =
    contentType === 'text/css' ||
    contentType === 'text/javascript' ||
    contentType === 'application/javascript'
  if (codeAsset) {
    if (looksLikeMarkup(bytes)) {
      throw new ArtifactRuntimeError(
        'unsupported_type',
        'a stylesheet or script does not start with markup',
        415,
      )
    }
    if (bytes.includes(0)) {
      throw new ArtifactRuntimeError('unsupported_type', 'a stylesheet or script is text', 415)
    }
  }
  if (!textual && contentType !== 'image/svg+xml' && looksLikeMarkup(bytes)) {
    throw new ArtifactRuntimeError(
      'unsupported_type',
      'a binary asset must not start with markup',
      415,
    )
  }
  const payload = contentType === 'image/svg+xml' ? sanitizeSvg(bytes) : bytes
  const folder = join(artifactsDir(env), id)
  if (!existsSync(join(folder, 'meta.json'))) {
    throw new ArtifactRuntimeError('quota_or_state', 'the artifact is gone', 409)
  }
  return withAssetLock(id, async () => {
    if (!existsSync(join(folder, 'meta.json'))) {
      throw new ArtifactRuntimeError('quota_or_state', 'the artifact is gone', 409)
    }
    const manifest = await readAssetManifest(folder)
    const usedBytes = manifest.assets.reduce((sum, a) => sum + a.size, 0)
    if (
      manifest.assets.length >= ARTIFACT_MAX_ASSETS ||
      usedBytes + payload.length > ARTIFACT_MAX_ASSETS_BYTES
    ) {
      throw new ArtifactRuntimeError('quota_or_state', 'the artifact asset quota is exceeded', 409)
    }
    const assetId = opts.assetId ?? randomBytes(20).toString('hex')
    if (!/^[a-f0-9]{40}$/.test(assetId)) {
      throw new ArtifactRuntimeError(
        'invalid_request',
        'asset id must be 40 lowercase hex characters',
      )
    }
    if (manifest.assets.some((a) => a.id === assetId)) {
      throw new ArtifactRuntimeError('quota_or_state', `asset ${assetId} is already there`, 409)
    }
    const assetDir = join(folder, 'assets')
    await fs.mkdir(assetDir, { recursive: true, mode: 0o700 })
    await fs.writeFile(join(assetDir, assetId), payload, { mode: 0o600 })
    const asset: ArtifactAsset = {
      id: assetId,
      size: payload.length,
      contentType,
      created: opts.created || new Date().toISOString(),
    }
    manifest.assets.push(asset)
    await writeAssetManifest(folder, manifest)
    return { asset, usage: { count: manifest.assets.length, bytes: usedBytes + payload.length } }
  })
}

export async function deleteArtifactAsset(
  id: string,
  ref: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ deleted: boolean }> {
  const wanted = artifactAssetRefId(ref)
  if (!/^[a-f0-9]{40}$/.test(wanted)) {
    throw new ArtifactRuntimeError('invalid_request', "that isn't an asset id or url", 400)
  }
  const folder = join(artifactsDir(env), id)
  return withAssetLock(id, async () => {
    const manifest = await readAssetManifest(folder)
    const idx = manifest.assets.findIndex((a) => a.id === wanted)
    if (idx < 0) return { deleted: false }
    const [removed] = manifest.assets.splice(idx, 1)
    await fs.unlink(join(folder, 'assets', removed!.id)).catch(() => {})
    await writeAssetManifest(folder, manifest)
    return { deleted: true }
  })
}

export async function openArtifactAsset(
  assetId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ asset: ArtifactAsset; absolutePath: string; artifactId: string } | null> {
  if (!/^[a-f0-9]{40}$/.test(assetId)) return null
  const root = artifactsDir(env)
  let entries: string[] = []
  try {
    entries = await fs.readdir(root)
  } catch {
    return null
  }
  for (const id of entries) {
    if (!/^[a-z2-7]{26}$/.test(id)) continue
    const folder = join(root, id)
    const manifest = await readAssetManifest(folder)
    const asset = manifest.assets.find((a) => a.id === assetId)
    if (!asset) continue
    const absolutePath = join(folder, 'assets', assetId)
    if (!existsSync(absolutePath)) return null
    return { asset, absolutePath, artifactId: id }
  }
  return null
}

export function injectArtifactRuntime(html: string, config: ArtifactRuntimeConfig): string {
  const json = JSON.stringify(config)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
  const needsJsx =
    /<script\b[^>]*\btype\s*=\s*(?:"\s*text\/(?:tsx|jsx|babel|typescript)\s*"|'\s*text\/(?:tsx|jsx|babel|typescript)\s*'|text\/(?:tsx|jsx|babel|typescript))(?=[\s>])/i.test(
      html,
    )
  const usesJsxBundle = html.includes('_libs/jsx.js')
  let jsxTags = ''
  if (needsJsx) {
    const libs = ['tailwind.js', 'react.js', 'react-dom.js', 'lucide.js']
    if (!usesJsxBundle) libs.push('sucrase.js')
    jsxTags = libs
      .filter((name) => !html.includes(`_libs/${name}`))
      .map((name) => `<script src="/a/_libs/${name}"></script>`)
      .join('')
    // `/a/_libs/jsx.js` 自身已带 Sucrase 与自动运行器；页面已引用它时不再注入第二份运行器，避免重复编译。
    if (!usesJsxBundle) jsxTags += `<script>${ARTIFACT_TSX_RUNNER_JS}</script>`
  }
  // 每个制品页都补齐项目字体：未自行引入 fonts.css 的自由 HTML 也拿到 HarmonyOS Sans SC 字族，
  // 同时兼容旧制品写死的 Inter / DM Sans / Space Grotesk 别名；已引入时由 ensure 幂等去重。
  const fontLink = /(?:href|url)\s*[=(]\s*['"]?[^'")\s>]*fonts\.css/i.test(html)
    ? ''
    : '<link rel="stylesheet" href="/a/_libs/fonts.css">'
  const tags =
    `${fontLink}<script>window.__MAGPIE_ARTIFACT__=${json};</script><script>${ARTIFACT_RUNTIME_JS}</script>${jsxTags}`
  let out: string
  if (/<head\b[^>]*>/i.test(html)) out = html.replace(/<head\b[^>]*>/i, (m) => `${m}${tags}`)
  else if (/<html\b[^>]*>/i.test(html))
    out = html.replace(/<html\b[^>]*>/i, (m) => `${m}<head>${tags}</head>`)
  else {
    const dt = /<!doctype[^>]*>/i.exec(html)
    if (dt) {
      out = `${html.slice(0, dt.index + dt[0].length)}<head>${tags}</head>${html.slice(dt.index + dt[0].length)}`
    } else out = `<head>${tags}</head>${html}`
  }
  return ensureIhuiStaticFontsStyleTag(ensureStaticHtmlButtonsStyleTag(ensureStaticHtmlControlsStyleTag(out)))
}

/**
 * 页面内 `<script type="text/tsx|text/jsx|text/babel|text/typescript">` 运行器：
 * - 离线改写 react/react-dom/lucide-react/recharts/d3/three/pele 等模块导入到已有浏览器全局；
 * - 用离线 Sucrase 把 TSX/TS/JSX 转成 CommonJS，再在自定义 require 下执行；
 * - 暴露 `window.MagpieJSX = { transform, runAll, rewriteOfflineImports }` 与 `LucideReact` 图标代理；
 * - 默认导出或 App 自动挂载到 #root，支持 `data-no-mount`/`data-root`/`data-src`/`src`，
 *   出错时在控制台与旁边显示诊断；每个脚本带 data-magpie-tsx-ran 防重复执行。
 */
export const ARTIFACT_TSX_RUNNER_JS = String.raw`(function(){
"use strict";
var g=typeof globalThis!=="undefined"?globalThis:window;
function makeLucideComponent(iconName){
  return function LucideIcon(props){
    var R=g.React,L=g.lucide;
    if(!R)return null;
    var p=props||{};
    var def=L&&L.icons?(L.icons[iconName]||L.icons[iconName.replace(/Icon$/,"")]):null;
    var size=p.size!=null?p.size:20;
    var color=p.color!=null?p.color:"currentColor";
    var sw=p.strokeWidth!=null?p.strokeWidth:2;
    var svgProps={
      xmlns:"http://www.w3.org/2000/svg",width:size,height:size,viewBox:"0 0 24 24",
      fill:p.fill!=null?p.fill:"none",stroke:color,strokeWidth:sw,
      strokeLinecap:"round",strokeLinejoin:"round",className:p.className||"",style:p.style,
      "aria-hidden":p["aria-label"]?undefined:"true","aria-label":p["aria-label"]
    };
    var nodes=Array.isArray(def)&&def[0]==="svg"&&Array.isArray(def[2])?def[2]:(Array.isArray(def)?def:null);
    if(!nodes)return R.createElement("svg",svgProps,R.createElement("circle",{cx:12,cy:12,r:9}));
    var children=nodes.map(function(node,idx){
      if(!Array.isArray(node)||typeof node[0]!=="string")return null;
      var rawAttrs=node[1]&&typeof node[1]==="object"?node[1]:{};
      var attrs={key:idx};
      for(var k in rawAttrs){
        if(Object.prototype.hasOwnProperty.call(rawAttrs,k)){
          var rk=k.replace(/-([a-z])/g,function(_,c){return c.toUpperCase()});
          attrs[rk]=rawAttrs[k];
        }
      }
      return R.createElement(node[0],attrs);
    });
    return R.createElement.apply(R,["svg",svgProps].concat(children));
  };
}
var lucideCache={};
if(typeof Proxy==="function"&&!g.LucideReact){
  g.LucideReact=new Proxy({},{get:function(_,prop){
    if(typeof prop!=="string"||prop==="__esModule"||prop==="then")return undefined;
    if(!lucideCache[prop])lucideCache[prop]=makeLucideComponent(prop);
    return lucideCache[prop];
  }});
}
var OFFLINE_GLOBALS={
  "react":"React",
  "react-dom":"ReactDOM",
  "react-dom/client":"ReactDOM",
  "lucide-react":"LucideReact",
  "lucide":"lucide",
  "recharts":"Recharts",
  "papaparse":"Papa",
  "lodash":"_",
  "d3":"d3",
  "three":"THREE",
  "chart.js":"Chart",
  "chart.js/auto":"Chart",
  "katex":"katex",
  "marked":"marked",
  "mermaid":"mermaid",
  "pele":"pele"
};
function importWord(local,glob){
  return local===glob&&glob==="pele"?"var ":"const ";
}
function rewriteOfflineImports(code){
  return String(code||"").replace(
    /^[ \t]*import\s+([\s\S]*?)\s+from\s+["']([^"']+)["']\s*;?[ \t]*$/gm,
    function(full,clause,spec){
      var glob=OFFLINE_GLOBALS[spec];
      if(!glob)return full;
      var c=clause.trim();
      var expr="(globalThis."+glob+" || {})";
      var parts=[];
      var mStar=c.match(/^\*\s+as\s+([A-Za-z_$][\w$]*)$/);
      if(mStar)return importWord(mStar[1],glob)+mStar[1]+" = "+expr+";";
      var braceIdx=c.indexOf("{");
      if(braceIdx>=0){
        var before=c.slice(0,braceIdx).replace(/,\s*$/,"").trim();
        var inside=c.slice(braceIdx+1,c.lastIndexOf("}")).trim();
        if(before)parts.push(importWord(before,glob)+before+" = "+expr+";");
        if(inside){
          var mapped=inside.replace(/\b([A-Za-z_$][\w$]*)\s+as\s+([A-Za-z_$][\w$]*)\b/g,"$1: $2");
          parts.push("const { "+mapped+" } = "+expr+";");
        }
        return parts.join(" ");
      }
      return importWord(c,glob)+c+" = "+expr+";";
    }
  );
}
function transform(code,opts){
  var S=g.Sucrase||window.Sucrase;
  if(!S||typeof S.transform!=="function")throw new Error("Sucrase is not loaded");
  var o=Object.assign({transforms:["typescript","jsx"],jsxRuntime:"classic",production:true},opts||{});
  return S.transform(rewriteOfflineImports(code),o).code;
}
function resolve(name){
  var n=String(name||"");
  if(n==="react")return window.React;
  if(n==="react-dom"||n==="react-dom/client")return window.ReactDOM||{};
  if(n==="lucide-react")return window.LucideReact||{};
  if(n==="lucide")return window.lucide||window.LucideReact||{};
  if(n==="react/jsx-runtime"||n==="react/jsx-dev-runtime"){
    var R=window.React;
    function jsx(type,props,key){
      var p={};
      if(props)for(var k in props)if(Object.prototype.hasOwnProperty.call(props,k))p[k]=props[k];
      if(key!==undefined)p.key=key;
      return R.createElement(type,p);
    }
    return {Fragment:R.Fragment,jsx:jsx,jsxs:jsx,jsxDEV:jsx};
  }
  if(Object.prototype.hasOwnProperty.call(OFFLINE_GLOBALS,n)){
    var glob=OFFLINE_GLOBALS[n];
    if(glob==="React")return window.React;
    if(glob==="ReactDOM")return window.ReactDOM||{};
    if(glob==="LucideReact")return window.LucideReact||{};
    var value=window[glob];
    if(typeof window[glob]==="undefined")value=g[glob];
    return value==null?{}:value;
  }
  throw new Error("inline JSX cannot require "+JSON.stringify(n));
}
function runOne(el){
  if(el.getAttribute&&el.getAttribute("data-magpie-tsx-ran"))return;
  try{if(el.setAttribute)el.setAttribute("data-magpie-tsx-ran","1")}catch(e){}
  var src=(el.getAttribute&&el.getAttribute("data-src"))||el.src||"";
  var source=el.textContent||"";
  if(!String(src).trim()&&!String(source).trim())return;
  var type=(el.getAttribute&&el.getAttribute("type"))||el.type||"text/tsx";
  function execute(text,name){
    var importsOnly=String(type).toLowerCase()==="text/typescript";
    var out=transform(text,{
      transforms:importsOnly?["typescript","imports"]:["typescript","jsx","imports"],
      production:true,
      jsxRuntime:"classic",
      filePath:name||"inline.tsx"
    });
    var module={exports:{}};
    var fn=new Function("require","module","exports",out);
    fn(resolve,module,module.exports);
    return module.exports;
  }
  function mount(exported){
    if(el.getAttribute&&el.getAttribute("data-no-mount")!=null)return;
    var app=exported&&(exported.default||exported.App);
    if(!app)return;
    var rootId=(el.getAttribute&&el.getAttribute("data-root"))||"root";
    var target=document.getElementById(rootId);
    if(!target||!window.React||!window.ReactDOM||typeof window.ReactDOM.createRoot!=="function")return;
    var element=window.React.isValidElement&&window.React.isValidElement(app)
      ?app
      :window.React.createElement(app);
    window.ReactDOM.createRoot(target).render(element);
  }
  function report(err){
    var message=err&&err.message?err.message:String(err==null?"TSX error":err);
    try{window.__MAGPIE_TSX_ERRORS=(window.__MAGPIE_TSX_ERRORS||[]).concat([message]);}catch(e){}
    try{console.error("magpie inline TSX:",message,err);}catch(e){}
    try{
      var pre=document.createElement("pre");
      pre.setAttribute("data-magpie-tsx-error","");
      pre.style.cssText="color:#b91c1c;background:#fef2f2;border:1px solid #fecaca;padding:10px;border-radius:var(--radius-lg,8px);font:12px/1.5 monospace;white-space:pre-wrap";
      pre.textContent="inline TSX failed: "+message;
      if(el.parentNode)el.parentNode.insertBefore(pre,el.nextSibling);
    }catch(e){}
  }
  if(src&&String(src).trim()){
    fetch(src,{credentials:"omit"}).then(function(r){
      if(!r.ok)throw new Error("failed to load "+src+" (HTTP "+r.status+")");
      return r.text();
    }).then(function(text){
      try{mount(execute(text,src));}catch(e){report(e);}
    },report);
  }else{
    try{mount(execute(source,"inline.tsx"));}catch(e){report(e);}
  }
}
function boot(){
  var list=document.querySelectorAll?document.querySelectorAll('script[type="text/babel"],script[type="text/jsx"],script[type="text/tsx"],script[type="text/typescript"]'):[];
  for(var i=0;i<list.length;i++)runOne(list[i]);
}
window.MagpieJSX={transform:transform,runAll:boot,rewriteOfflineImports:rewriteOfflineImports};
window.__magpieRunInlineTsx=boot;
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();`

export const ARTIFACT_RUNTIME_JS = String.raw`(function(){
"use strict";
var IHUI_ARTIFACT_FONT_STACK="'HarmonyOS Sans SC UI', 'HarmonyOS Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif";
function applyArtifactChartFont(chart){
  try{
    if(!chart)return;
    if(chart.defaults&&chart.defaults.font){chart.defaults.font.family=IHUI_ARTIFACT_FONT_STACK}
    if(chart.Chart&&chart.Chart.defaults&&chart.Chart.defaults.font){chart.Chart.defaults.font.family=IHUI_ARTIFACT_FONT_STACK}
  }catch(e){}
}
function installArtifactFontHooks(){
  if(typeof window==="undefined")return;
  var chartValue=window.Chart;
  applyArtifactChartFont(chartValue);
  try{
    var desc=Object.getOwnPropertyDescriptor(window,"Chart");
    if(!desc||desc.configurable){
      Object.defineProperty(window,"Chart",{
        configurable:true,enumerable:true,
        get:function(){return chartValue},
        set:function(v){
          chartValue=v;applyArtifactChartFont(v);
          if(typeof setTimeout==="function")setTimeout(function(){applyArtifactChartFont(chartValue)},0);
        }
      });
    }
  }catch(e){}
  if(typeof document!=="undefined"&&typeof document.addEventListener==="function"){
    var sync=function(){applyArtifactChartFont(window.Chart)};
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",sync);
    if(typeof window.addEventListener==="function")window.addEventListener("load",sync);
  }
}
installArtifactFontHooks();
if(window.claude&&window.claude.use)return;
var C=window.__MAGPIE_ARTIFACT__||{};
var themeSet=false;
function sendTelemetry(kind,message,more){
  try{
    if(!C.api||!C.token)return;
    var d={t:C.token,kind:kind,message:String(message==null?"":message).slice(0,1000)};
    if(C.version)d.version=C.version;
    if(more)for(var k in more)if(Object.prototype.hasOwnProperty.call(more,k)&&more[k]!==undefined&&more[k]!==""&&more[k]!==0)d[k]=more[k];
    fetch(C.api+"/_api/telemetry",{method:"POST",body:JSON.stringify(d),headers:{"Content-Type":"text/plain"},keepalive:true}).catch(function(){});
  }catch(e){}
}
if(typeof window!=="undefined"&&window.addEventListener){
  window.addEventListener("error",function(ev){
    if(ev&&ev.target&&ev.target!==window)return;
    sendTelemetry("error",(ev&&ev.message)||"uncaught error",{source:(ev&&ev.filename)||"",line:(ev&&ev.lineno)||0,col:(ev&&ev.colno)||0});
  });
  window.addEventListener("unhandledrejection",function(ev){
    var r=ev&&ev.reason;var m=r&&r.message?r.message:String(r==null?"unhandled rejection":r);
    sendTelemetry("unhandledrejection",m,{source:(r&&r.code?String(r.code):"")});
  });
}
function applyTheme(t){
  if(typeof document==="undefined")return;
  var root=document.documentElement;if(!root)return;
  if(t==="light"||t==="dark"){root.dataset.theme=t;root.style.colorScheme=t;themeSet=true}
  else if(themeSet){delete root.dataset.theme;root.style.colorScheme="";themeSet=false}
}
applyTheme(C.theme);
function freeze(o){return Object.freeze(o)}
function deepFreeze(o){if(o&&typeof o==="object"&&!Object.isFrozen(o)){Object.freeze(o);for(var k in o)if(Object.prototype.hasOwnProperty.call(o,k))deepFreeze(o[k])}return o}
function mkErr(name,code,msg,more){var e=new Error(msg||code);e.name=name;e.code=code;if(more)for(var k in more)if(Object.prototype.hasOwnProperty.call(more,k))e[k]=more[k];return e}
function post(what,body,errFn,netCode){
  var text;
  try{text=JSON.stringify(body)}catch(e){return Promise.reject(errFn?errFn("invalid_request","the arguments aren't JSON: "+e.message):mkErr("DbError","transform_error","the arguments aren't JSON: "+e.message))}
  return fetch(C.api+"/_api/"+what,{method:"POST",body:text,headers:{"Content-Type":"text/plain"},cache:"no-store"}).then(function(r){
    return r.text().then(function(t){try{return JSON.parse(t)}catch(e){return {error:{code:"unavailable",message:"magpie answered "+r.status}}}});
  },function(e){throw errFn?errFn(netCode||"upstream_error","magpie can't be reached: "+e.message):mkErr("DbError","unavailable","magpie can't be reached: "+e.message)}).then(function(j){
    if(j&&j.error){sendTelemetry("capability",j.error.message||j.error.code,{source:j.error.code||""});throw errFn?errFn(j.error.code||netCode||"upstream_error",j.error.message,j.error):mkErr("DbError",j.error.code||"unavailable",j.error.message,j.error)}
    return j;
  });
}
function callDb(op,body){var p={t:C.token,op:op};for(var k in body)if(Object.prototype.hasOwnProperty.call(body,k))p[k]=body[k];return post("db",p)}
var dbQueue=[],dbQueueSeq=0,dbQueueLoaded=false,dbQueueLoadP=null,dbFlushP=null;
var DBQ_NAME="magpie-artifact-db-queue",DBQ_STORE="pending";
function dbqId(){return Date.now().toString(36)+"-"+(++dbQueueSeq).toString(36)+"-"+Math.random().toString(36).slice(2,8)}
function dbqOpen(){
  return new Promise(function(res){
    var idb=null;try{idb=typeof indexedDB!=="undefined"?indexedDB:null}catch(e){idb=null}
    if(!idb||typeof idb.open!=="function"){res(null);return}
    var req;try{req=idb.open(DBQ_NAME,1)}catch(e){res(null);return}
    req.onupgradeneeded=function(){var d=req.result;try{if(!d.objectStoreNames.contains(DBQ_STORE))d.createObjectStore(DBQ_STORE,{keyPath:"qid"})}catch(e){}};
    req.onsuccess=function(){res(req.result)};
    req.onerror=function(){res(null)};
    req.onblocked=function(){res(null)};
  });
}
function dbqRun(db,mode,fn){
  return new Promise(function(res,rej){
    var tx;try{tx=db.transaction(DBQ_STORE,mode)}catch(e){rej(e);return}
    var store=tx.objectStore(DBQ_STORE),out;
    try{out=fn(store)}catch(e){rej(e);return}
    tx.oncomplete=function(){res(out&&typeof out==="object"&&"result" in out?out.result:out)};
    tx.onerror=function(){rej(tx.error||new Error("db queue storage failed"))};
    tx.onabort=function(){rej(tx.error||new Error("db queue storage aborted"))};
  });
}
function dbqLoad(){
  if(dbQueueLoaded)return Promise.resolve(dbQueue.length);
  if(dbQueueLoadP)return dbQueueLoadP;
  dbQueueLoadP=dbqOpen().then(function(db){
    if(!db)return;
    return dbqRun(db,"readonly",function(store){return store.getAll()}).then(function(all){
      if(!Array.isArray(all))return;
      var have={};dbQueue.forEach(function(e){have[e.qid]=1});
      all.forEach(function(rec){
        if(!rec||rec.api!==C.api||!rec.qid||have[rec.qid])return;
        have[rec.qid]=1;dbQueue.push({qid:rec.qid,api:rec.api,op:rec.op,body:rec.body,at:rec.at||0});
      });
      dbQueue.sort(function(a,b){return (a.at||0)-(b.at||0)});
    });
  }).catch(function(){}).then(function(){dbQueueLoaded=true;dbQueueLoadP=null;return dbQueue.length});
  return dbQueueLoadP;
}
function dbqPut(entry){
  return dbqOpen().then(function(db){if(!db)return;return dbqRun(db,"readwrite",function(store){return store.put(entry)})}).catch(function(){});
}
function dbqDelete(qid){
  return dbqOpen().then(function(db){if(!db)return;return dbqRun(db,"readwrite",function(store){return store.delete(qid)})}).catch(function(){});
}
function dbqEnqueue(op,body){
  var entry={qid:dbqId(),api:C.api,op:op,body:body,at:Date.now()};
  dbQueue.push(entry);
  return dbqPut(entry).then(function(){return dbQueue.length});
}
function dbqPaths(entry){
  if(entry.op==="batch"&&entry.body&&Array.isArray(entry.body.ops))return entry.body.ops.map(function(o){return o&&o.path}).filter(Boolean);
  if(entry.body&&typeof entry.body.path==="string")return [entry.body.path];
  return [];
}
function dbqFlush(){
  if(dbFlushP)return dbFlushP;
  dbFlushP=dbqLoad().then(function(){
    function next(n){
      if(!dbQueue.length)return n;
      var entry=dbQueue[0];
      return callDb(entry.op,entry.body).then(function(){
        dbQueue.shift();heardPaths(dbqPaths(entry));
        return dbqDelete(entry.qid).then(function(){return next(n+1)});
      });
    }
    return next(0);
  });
  dbFlushP=dbFlushP.then(function(n){dbFlushP=null;return n},function(e){dbFlushP=null;throw e});
  return dbFlushP;
}
function dbWrite(op,body){
  return dbqLoad().then(function(){
    if(dbQueue.length){
      return dbqEnqueue(op,body).then(function(){
        if(typeof navigator==="undefined"||navigator.onLine!==false)dbqFlush().catch(function(){});
        return {queued:true};
      });
    }
    return callDb(op,body).catch(function(e){
      if(!e||e.code!=="unavailable")throw e;
      return dbqEnqueue(op,body).then(function(){return {queued:true}});
    });
  });
}
if(typeof window!=="undefined"&&window.addEventListener){
  window.addEventListener("online",function(){
    if(!dbQueue.length&&!dbFlushP)return;
    var p=dbFlushP||Promise.resolve();
    p.catch(function(){}).then(function(){if(dbQueue.length)return dbqFlush()}).catch(function(){});
  });
}
dbqLoad().then(function(n){
  if(n&&(typeof navigator==="undefined"||navigator.onLine!==false))return dbqFlush().catch(function(){});
}).catch(function(){});
function checkPath(p,doc){
  if(typeof p!=="string"||!p||p.length>1000)throw new TypeError("a path is a non-empty string up to 1000 bytes");
  var segs=p.split("/");
  if(segs.length>16)throw new TypeError("a path has at most 16 segments");
  for(var i=0;i<segs.length;i++)if(!segs[i]||segs[i]==="."||segs[i]==="..")throw new TypeError("bad path segment");
  if(doc&&segs.length%2)throw new TypeError("a document path has an even number of segments");
  if(!doc&&segs.length%2===0)throw new TypeError("a collection path has an odd number of segments");
  return p;
}
function newId(){var a="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789",b=new Uint8Array(20),s="";if(window.crypto&&crypto.getRandomValues)crypto.getRandomValues(b);for(var i=0;i<b.length;i++)s+=a[b[i]%62];return s}
function meta(pending){return freeze({fromCache:false,hasPendingWrites:!!pending})}
function snap(id,d,pending){return freeze({id:id,exists:!!d,data:function(){return d?freeze(d.data):undefined},metadata:meta(pending)})}
var listeners=new Set(),source=null,poll=null,reloading=false;
var follows=!!(C.caps&&(C.caps.artifact||C.caps.self)&&!C.pinned&&(C.version||0)>0);
function notify(path){listeners.forEach(function(f){try{f(path)}catch(e){}})}
function connect(){
  if(source)return;
  if(!listeners.size&&!follows)return;
  if(typeof EventSource!=="function"){if(!poll&&listeners.size)poll=setInterval(function(){notify(null)},30000);return}
  var url=C.api+"/_api/events?t="+encodeURIComponent(C.token)+(follows?"&v="+version:"");
  try{source=new EventSource(url)}catch(e){source=null;if(!poll)poll=setInterval(function(){notify(null)},30000);return}
  source.onmessage=function(e){
    var m;try{m=JSON.parse(e.data)}catch(_){return}
    if(m.version){var n=+m.version;if(n>C.version&&!reloading){reloading=true;setTimeout(function(){if(C.pinned&&C.home)location.assign(C.home);else location.reload()},30)}return}
    if(m.paths)notify(m.paths);else notify(null);
  };
  source.onopen=function(){if(poll){clearInterval(poll);poll=null}notify(null)};
  source.onerror=function(){if(!poll)poll=setInterval(function(){notify(null)},30000)};
}
function disconnect(){
  if(listeners.size||follows)return;
  if(source){source.close();source=null}
  if(poll){clearInterval(poll);poll=null}
}
function snapshotFail(error,e){
  if(error){try{error(e)}catch(_){ }return}
  if(typeof reportError==="function"){reportError(e);return}
  setTimeout(function(){throw e},0);
}
function snapshotReader(read,error){
  var l={busy:false,again:false,dead:false,cleanup:null};
  var winStart=0,winCount=0,stormWarned=false,stormTimer=0;
  function runRead(){
    if(l.dead)return;
    if(l.busy){l.again=true;return}
    l.busy=true;
    read().then(function(){
      l.busy=false;
      if(l.again){l.again=false;l.refresh()}
    },function(e){
      l.busy=false;
      if(l.dead)return;
      if(e&&e.code==="unavailable"){l.again=false;return}
      l.dead=true;
      try{if(l.cleanup)l.cleanup()}catch(_){}
      disconnect();
      snapshotFail(error,e);
    });
  }
  l.refresh=function(){
    if(l.dead)return;
    var now=Date.now();
    if(now-winStart>=1000){winStart=now;winCount=0;stormWarned=false}
    winCount++;
    if(winCount>50){
      if(!stormWarned){stormWarned=true;try{console.warn("db.onSnapshot: high-frequency refresh storm detected (>50/sec); throttling listener")}catch(_){}}
      if(!stormTimer){stormTimer=setTimeout(function(){stormTimer=0;runRead()},50)}
      return;
    }
    runRead();
  };
  return l;
}
function docRef(path){
  checkPath(path,true);var id=path.slice(path.lastIndexOf("/")+1);var polls=[];
  function write(op,data){
    var body={path:path};
    if(op!=="delete"){try{body.data=clonePlainDoc(data)}catch(e){return Promise.reject(e)}}
    return dbWrite(op,body).then(function(){notify(path)},function(e){throw e});
  }
  return freeze({
    id:id,path:path,
    get:function(){return callDb("get",{path:path}).then(function(j){return snap(id,j.doc||null,false)})},
    set:function(data){if(!data||typeof data!=="object"||Array.isArray(data))return Promise.reject(mkErr("DbError","invalid_argument","a document's body is a JSON object"));return write("set",data)},
    update:function(data){if(!data||typeof data!=="object"||Array.isArray(data))return Promise.reject(mkErr("DbError","invalid_argument","a document's body is a JSON object"));return write("update",data)},
    delete:function(){return write("delete")},
    acquire:function(o){o=o||{};return callDb("acquire",{path:path,holder:String(o.holder==null?"":o.holder),ttlMs:o.ttlMs|0,data:o.data||{}}).then(function(j){notify(path);return freeze(j.lease)})},
    onSnapshot:function(next,error){
      var last=null;
      var l=snapshotReader(function(){
        return callDb("get",{path:path}).then(function(j){
          if(l.dead)return;
          var s=snap(id,j.doc||null,false);
          var k=JSON.stringify(s.data());
          if(k===last)return;
          last=k;next(s);
        });
      },error);
      function refresh(p){if(!p||p===path)l.refresh()}
      l.cleanup=function(){listeners.delete(refresh);disconnect()};
      listeners.add(refresh);l.refresh();connect();
      return function(){l.dead=true;l.cleanup();disconnect()}
    },
    collection:function(sub){return collRef(path+"/"+checkPath(sub,false))}
  });
}
function queryRef(coll,q){
  function run(){return callDb("query",{collection:coll,where:q.where,orderBy:(q.orderBy[0]||{}).field||"",desc:!!(q.orderBy[0]||{}).desc,limit:q.limit||0,startAfter:q.startAfter||""}).then(function(j){return j.docs||[]})}
  function make(docs){
    var snaps=docs.map(function(d){return snap(d.id,d,false)});
    return freeze({docs:freeze(snaps),size:snaps.length,empty:!snaps.length,docChanges:function(){return freeze(snaps.map(function(s,i){return freeze({type:"added",doc:s,oldIndex:-1,newIndex:i})}))},metadata:meta(false)});
  }
  var self={
    where:function(field,op,value){return queryRef(coll,{where:q.where.concat([{field:String(field),op:String(op),value:value}]),orderBy:q.orderBy,limit:q.limit,startAfter:q.startAfter})},
    orderBy:function(field,dir){if(q.orderBy.length)throw mkErr("DbError","invalid_argument","a query has at most one orderBy");return queryRef(coll,{where:q.where,orderBy:[{field:String(field),desc:dir==="desc"}],limit:q.limit,startAfter:q.startAfter})},
    limit:function(n){return queryRef(coll,{where:q.where,orderBy:q.orderBy,limit:n,startAfter:q.startAfter})},
    get:function(){return run().then(make)},
    onSnapshot:function(next,error){
      var last="",timer=null;
      var l=snapshotReader(function(){
        return run().then(function(docs){
          if(l.dead)return;
          var s=make(docs);
          var k=s.docs.map(function(d){return d.id+":"+JSON.stringify(d.data())}).join("|");
          if(k===last)return;
          last=k;next(s);
        });
      },error);
      function refresh(){l.refresh()}
      l.cleanup=function(){if(timer!==null){clearInterval(timer);timer=null}listeners.delete(refresh);disconnect()};
      listeners.add(refresh);l.refresh();connect();timer=setInterval(function(){l.refresh()},5000);
      return function(){l.dead=true;l.cleanup();disconnect()}
    }
  };
  Object.defineProperties(self,{
    startAfter:{value:function(docOrId){var id=docOrId&&typeof docOrId==="object"&&typeof docOrId.id==="string"?docOrId.id:String(docOrId||"");return queryRef(coll,{where:q.where,orderBy:q.orderBy,limit:q.limit,startAfter:id})},enumerable:false},
    count:{value:function(){return callDb("count",{collection:coll,where:q.where}).then(function(j){return Number(j&&j.count)||0})},enumerable:false}
  });
  return self;
}
function collRef(path){
  checkPath(path,false);var q=queryRef(path,{where:[],orderBy:[]});
  var obj=Object.assign({path:path,doc:function(id){return docRef(path+"/"+(id===undefined?newId():id))},add:function(data){var r=docRef(path+"/"+newId());return r.set(data).then(function(){return r})}},q);
  Object.defineProperties(obj,{startAfter:{value:q.startAfter,enumerable:false},count:{value:q.count,enumerable:false}});
  return freeze(obj);
}
var FieldValue=freeze({
  increment:function(n){if(typeof n!=="number"||!isFinite(n))throw new TypeError("FieldValue.increment requires a finite number");return freeze({__magpie_op__:"increment",by:n})},
  arrayUnion:function(){return freeze({__magpie_op__:"arrayUnion",elements:Array.prototype.slice.call(arguments)})},
  arrayRemove:function(){return freeze({__magpie_op__:"arrayRemove",elements:Array.prototype.slice.call(arguments)})},
  serverTimestamp:function(){return freeze({__magpie_op__:"serverTimestamp"})},
  deleteField:function(){return freeze({__magpie_op__:"delete"})}
});
function refPathOf(ref){if(!ref||typeof ref.path!=="string")throw new TypeError("expected a document reference");return checkPath(ref.path,true)}
function clonePlainDoc(data){
  if(data===null||typeof data!=="object"||Array.isArray(data))throw mkErr("DbError","invalid_argument","a document's body is a JSON object");
  try{return JSON.parse(JSON.stringify(data))}catch(e){throw mkErr("DbError","transform_error",e.message)}
}
function heardPaths(paths){paths.forEach(function(path){notify(path)})}
function writeBatch(){
  var ops=[],committed=false;
  function push(op,ref,data){
    if(committed)throw mkErr("DbError","invalid_argument","batch has already been committed");
    var p=refPathOf(ref);
    if(op!=="delete")ops.push({op:op,path:p,data:clonePlainDoc(data)});
    else ops.push({op:"delete",path:p});
    return batchObj;
  }
  var batchObj=freeze({
    set:function(ref,data){return push("set",ref,data)},
    update:function(ref,data){return push("update",ref,data)},
    delete:function(ref){return push("delete",ref)},
    commit:function(){
      if(committed)return Promise.reject(mkErr("DbError","invalid_argument","batch has already been committed"));
      committed=true;
      if(!ops.length)return Promise.resolve();
      var paths=ops.map(function(o){return o.path});
      return dbWrite("batch",{ops:ops}).then(function(){heardPaths(paths)});
    }
  });
  return batchObj;
}
function runTransaction(updateFn,opts){
  if(typeof updateFn!=="function")return Promise.reject(new TypeError("runTransaction takes a function"));
  var maxAttempts=Math.min(10,Math.max(1,(opts&&opts.maxAttempts)||5));
  function attempt(n){
    var reads=new Map(),ops=[];
    var tx=freeze({
      get:function(ref){
        var p=refPathOf(ref);var id=p.slice(p.lastIndexOf("/")+1);
        return callDb("get",{path:p}).then(function(j){
          var d=j&&j.doc;
          if(!reads.has(p))reads.set(p,{path:p,exists:!!d,version:d?Number(d.version)||0:0});
          return snap(id,d,false);
        });
      },
      set:function(ref,data){ops.push({op:"set",path:refPathOf(ref),data:clonePlainDoc(data)});return tx},
      update:function(ref,data){ops.push({op:"update",path:refPathOf(ref),data:clonePlainDoc(data)});return tx},
      delete:function(ref){ops.push({op:"delete",path:refPathOf(ref)});return tx}
    });
    return Promise.resolve().then(function(){return updateFn(tx)}).then(function(result){
      var readList=Array.from(reads.values());
      if(!readList.length&&!ops.length)return result;
      var paths=ops.map(function(o){return o.path});
      return callDb("commit_tx",{reads:readList,ops:ops}).then(function(){
        if(paths.length)heardPaths(paths);
        return result;
      },function(err){
        if(err&&(err.code==="aborted"||err.code==="conflict")&&n<maxAttempts){
          return new Promise(function(res){setTimeout(res,15*n+Math.floor(Math.random()*20))}).then(function(){return attempt(n+1)});
        }
        throw err;
      });
    });
  }
  return attempt(1);
}
var dbObj={doc:function(p){return docRef(checkPath(p,true))},collection:function(p){return collRef(checkPath(p,false))}};
Object.defineProperties(dbObj,{
  FieldValue:{value:FieldValue,enumerable:false},
  writeBatch:{value:writeBatch,enumerable:false},
  runTransaction:{value:runTransaction,enumerable:false},
  pendingCount:{value:function(){return dbqLoad().then(function(){return dbQueue.length})},enumerable:false},
  flush:{value:function(){return dbqFlush()},enumerable:false}
});
var db=freeze(dbObj);
var LEVELS={view:0,interact:1,admin:2,owner:3};
var uid=C.viewer&&C.viewer.id?C.viewer.id:"owner";
var level=LEVELS[C.viewer&&C.viewer.level]!=null?LEVELS[C.viewer.level]:(C.shared?(C.viewer&&C.viewer.canEdit?LEVELS.interact:LEVELS.view):LEVELS.owner);
var viewerOwner=!C.shared||!!(C.viewer&&C.viewer.owner);
var viewerCanEdit=level>=LEVELS.admin;
var viewerCan={"data.write":level>=LEVELS.interact,"files.write":!C.shared||level>=LEVELS.admin,"assets.write":!C.shared||level>=LEVELS.admin,"people.add":!C.shared||level>=LEVELS.admin};
var me=freeze({id:uid,name:(C.viewer&&C.viewer.name)||"",avatarUrl:"data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="${rnRadius['2xl']}" fill="#5E81AC"/><circle cx="16" cy="12.5" r="5.5" fill="#fff"/><path d="M6.5 27a9.5 9.5 0 0 1 19 0" fill="#fff"/></svg>'),color:"#5E81AC",email:null,isOwner:viewerOwner,canEdit:viewerCanEdit});
var userPalette=["#5E81AC","#A3785F","#6F8F72","#8E6C8A","#B0884A","#5F8A8B","#9C6B6B","#7A7F8C"];
function userColorOf(id){var h=0;for(var i=0;i<id.length;i++)h=(h*31+id.charCodeAt(i))>>>0;return userPalette[h%userPalette.length]}
function userAvatar(color){return "data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="${rnRadius['2xl']}" fill="'+color+'"/><circle cx="16" cy="12.5" r="5.5" fill="#fff" fill-opacity=".85"/><path d="M6.5 27a9.5 9.5 0 0 1 19 0" fill="#fff" fill-opacity=".85"/></svg>')}
function sharedSearchUser(query,familiar){
  if(!C.api||!C.token)return Promise.resolve(freeze([]));
  return fetch(C.api+"/search",{method:"POST",body:JSON.stringify({t:C.token,query:query,familiar:!!familiar}),headers:{"Content-Type":"text/plain"},cache:"no-store"}).then(function(r){return r&&r.ok?r.json():null},function(){return null}).then(function(j){
    var rows=j&&Array.isArray(j.users)?j.users:[],out=[];
    for(var i=0;i<rows.length;i++){
      var u=rows[i];if(!u||typeof u.id!=="string"||!u.id)continue;
      var c=userColorOf(u.id);
      out.push(freeze({id:u.id,name:typeof u.name==="string"?u.name:"",avatarUrl:userAvatar(c),color:c,email:null,isMe:u.id===uid,guest:!!u.guest,roles:null}));
    }
    return freeze(out);
  });
}
var user=freeze({
  isOwner:function(){return Promise.resolve(viewerOwner)},canEdit:function(){return Promise.resolve(viewerCanEdit)},
  can:function(name){return Promise.resolve(viewerCan[name]===true)},me:function(){return Promise.resolve(me)},id:function(){return Promise.resolve(uid)},
  name:function(){return Promise.resolve(me.name)},avatarUrl:function(){return Promise.resolve(me.avatarUrl)},email:function(){return Promise.resolve(null)},
  profiles:function(ids){var out={};[].concat(ids==null?[]:ids).forEach(function(x){out[String(x)]=freeze({id:String(x),name:"",avatarUrl:"",color:"#5E81AC",email:null,isMe:String(x)===uid,guest:false,roles:null})});return Promise.resolve(freeze(out))},
  search:function(query,opts){
    var cu=C.caps&&C.caps.user;if(!cu||!Array.isArray(cu.scopes)||cu.scopes.indexOf("profile")<0)return Promise.resolve(freeze([]));
    var q=typeof query==="string"?query:"";
    if(Array.from(q).length>100)return Promise.resolve(freeze([]));
    if(!C.shared)return Promise.resolve(freeze([]));
    return sharedSearchUser(q,!!(opts&&typeof opts==="object"&&opts.familiar===true));
  }
});
var DEVICE_CAPS=["camera","microphone","geolocation","midi","motion","screenshare","speech"];
function permDevList(){var caps=C.caps||{};return DEVICE_CAPS.filter(function(dc){return !!caps[dc]})}
function permDevDeclared(n){return DEVICE_CAPS.indexOf(n)>=0&&!!(C.caps&&C.caps[n])}
function permAnyDevice(){return permShellUp()&&permDevList().length>0}
var permGrants={dictation:"prompt",paste:"prompt",files:"prompt",comments:"prompt",devices:{},mcp:{}};
var permReq=0,permWait={};
function permShellUp(){return !!(window.parent&&window.parent!==window)}
function applyPermGrants(g){
  if(!g||typeof g!=="object")return;
  ["dictation","paste","files","comments"].forEach(function(k){if(g[k]==="prompt"||g[k]==="granted"||g[k]==="denied")permGrants[k]=g[k]});
  if(g.devices&&typeof g.devices==="object"){Object.keys(g.devices).forEach(function(k){var v=g.devices[k];if(v==="prompt"||v==="granted"||v==="denied")permGrants.devices[k]=v})}
  if(g.mcp&&typeof g.mcp==="object"){var next={};Object.keys(g.mcp).forEach(function(k){var v=g.mcp[k];if(v==="prompt"||v==="granted"||v==="denied")next[k]=v});permGrants.mcp=next;mGrants(g.mcp)}
}
function permCommentsOnly(){var c=(C.caps&&C.caps.comments)||{};return c.composer_only===true||c.composerOnly===true}
function permCAsks(){return !!(served.comments&&!permCommentsOnly())}
function permAsksViewer(){return !!(permShellUp()&&(served.dictation||served.paste||served.files||permCAsks()||served.mcp||permAnyDevice()||served.desktop))}
function permMState(server){
  if(!served.mcp||!permShellUp())return "unavailable";
  if(server===null){
    if(!MAN.length)return "unavailable";
    var all=MAN.map(function(m){return permGrants.mcp[m.server]||"prompt"});
    return all.every(function(g){return g==="granted"})?"granted":all.indexOf("prompt")>=0?"prompt":"denied";
  }
  return inManifest(server)?(permGrants.mcp[server]||"prompt"):"unavailable";
}
function permStates(names){
  var out={};
  var all=names||Object.keys(C.caps||{}).concat(served.mcp?MAN.map(function(m){return "mcp:"+m.server}):[]);
  all.forEach(function(n){
    if(n==="mcp"||n.indexOf("mcp:")===0)out[n]=permMState(n==="mcp"?null:n.slice(4));
    else if(permDevDeclared(n))out[n]=permShellUp()?(permGrants.devices[n]||"prompt"):"unavailable";
    else if(served[n]&&(n==="user"||(C.caps&&C.caps[n])||((n==="artifact"||n==="self")&&mayPublish))){
      if(n==="dictation")out[n]=permShellUp()?permGrants.dictation:"unavailable";
      else if(n==="paste")out[n]=permShellUp()?permGrants.paste:"unavailable";
      else if(n==="files")out[n]=permShellUp()?permGrants.files:"unavailable";
      else if(n==="comments"&&permCAsks())out[n]=permShellUp()?permGrants.comments:"unavailable";
      else out[n]="granted";
    }else if(names)out[n]="unavailable";
    if(!names&&out[n]==="unavailable")delete out[n];
  });
  return freeze(out);
}
function permAskShell(t,more,timeoutMs){
  var parent=permShellUp()?window.parent:null;
  if(!parent)return Promise.reject(mkErr("PermissionError","unavailable","the Permissions panel is in magpie's viewer: open the page in its own tab"));
  var req=++permReq;
  return new Promise(function(res,rej){
    var timer=setTimeout(function(){delete permWait[req];rej(mkErr("PermissionError","unavailable","the viewer didn't answer the permissions request"))},timeoutMs||130000);
    permWait[req]=function(d){clearTimeout(timer);res(d)};
    var msg={source:"magpie-page",t:t,req:req};if(more)Object.keys(more).forEach(function(k){msg[k]=more[k]});
    try{parent.postMessage(msg,"*")}catch(e){clearTimeout(timer);delete permWait[req];rej(mkErr("PermissionError","unavailable","can't reach the viewer shell"))}
  });
}
function permSync(){
  if(!permAsksViewer())return Promise.resolve();
  return permAskShell("perm-state",null,3000).then(function(d){if(d&&d.grants)applyPermGrants(d.grants)},function(){});
}
var permissions=freeze({
  state:function(name){
    var one=arguments.length>0;
    return permSync().then(function(){return one?permStates([String(name)])[String(name)]:permStates(null)});
  },
  request:function(names){
    var list=names===undefined||names===null?null:[].concat(names).map(String);
    if(!permAsksViewer())return Promise.resolve(permStates(list));
    return permAskShell("perm-request",{names:list}).then(function(d){if(d&&d.grants)applyPermGrants(d.grants);return permStates(list)});
  },
  manage:function(){
    if(!permAsksViewer())return Promise.reject(mkErr("PermissionError","unavailable","this page has nothing for the viewer to allow: what it may do is set when it is published"));
    if(!permShellUp())return Promise.reject(mkErr("PermissionError","unavailable","the Permissions panel is in magpie's viewer: open the page in its own tab"));
    var serves={dictation:!!served.dictation,paste:!!served.paste,devices:permDevList(),mcp:!!served.mcp,files:!!served.files,comments:permCAsks(),network:(C.caps&&C.caps.network&&Array.isArray(C.caps.network.origins)?C.caps.network.origins.slice():[]),desktop:!!served.desktop};
    return permAskShell("perm-manage",{serves:serves}).then(function(d){if(d&&d.grants)applyPermGrants(d.grants)});
  }
});
function devNotAllowed(){
  if(typeof DOMException==="function"){try{return new DOMException("The viewer has not allowed this artifact to use this device.","NotAllowedError")}catch(e){}}
  var e=new Error("The viewer has not allowed this artifact to use this device.");e.name="NotAllowedError";return e;
}
function gateDevices(need,proceed){
  if(!permShellUp())return Promise.reject(devNotAllowed());
  if(need.every(function(dc){return permGrants.devices[dc]==="granted"}))return Promise.resolve().then(proceed);
  return permissions.request(need).then(function(res){
    var all=need.every(function(dc){return res&&res[dc]==="granted"});
    if(all)return proceed();
    throw devNotAllowed();
  });
}
function installDeviceShims(){
  if(!permAnyDevice()||window.__frameDeviceShim)return;
  window.__frameDeviceShim=true;
  var declSet={};permDevList().forEach(function(dc){declSet[dc]=true});
  var nav=typeof navigator!=="undefined"?navigator:null;
  var md=nav&&nav.mediaDevices;
  if(md){
    if(typeof md.getUserMedia==="function"&&(declSet.camera||declSet.microphone)){
      var origGUM=md.getUserMedia.bind(md);
      md.getUserMedia=function(constraints){
        var need=[];
        if(constraints&&constraints.video&&declSet.camera)need.push("camera");
        if(constraints&&constraints.audio&&declSet.microphone)need.push("microphone");
        return need.length?gateDevices(need,function(){return origGUM(constraints)}):origGUM(constraints);
      };
    }
    if(typeof md.getDisplayMedia==="function"&&declSet.screenshare){
      var origGDM=md.getDisplayMedia.bind(md);
      md.getDisplayMedia=function(constraints){return gateDevices(["screenshare"],function(){return origGDM(constraints)})};
    }
  }
  var geo=nav&&nav.geolocation;
  if(geo&&declSet.geolocation){
    var origPos=geo.getCurrentPosition&&geo.getCurrentPosition.bind(geo);
    var origWatch=geo.watchPosition&&geo.watchPosition.bind(geo);
    var geoDenied=function(errCb){if(typeof errCb==="function")errCb({code:1,message:"User denied Geolocation",PERMISSION_DENIED:1,POSITION_UNAVAILABLE:2,TIMEOUT:3})};
    geo.getCurrentPosition=function(okCb,errCb,opts){
      gateDevices(["geolocation"],function(){if(origPos)origPos(okCb,errCb,opts)}).catch(function(){geoDenied(errCb)});
    };
    var watchSeq=0;
    geo.watchPosition=function(okCb,errCb,opts){
      var wid=++watchSeq;
      gateDevices(["geolocation"],function(){if(origWatch)origWatch(okCb,errCb,opts)}).catch(function(){geoDenied(errCb)});
      return wid;
    };
  }
  if(nav&&typeof nav.requestMIDIAccess==="function"&&declSet.midi){
    var origMIDI=nav.requestMIDIAccess.bind(nav);
    nav.requestMIDIAccess=function(opts){return gateDevices(["midi"],function(){return origMIDI(opts)})};
  }
  if(declSet.speech){
    ["SpeechRecognition","webkitSpeechRecognition"].forEach(function(k){
      var proto=window[k]&&window[k].prototype;
      if(!proto||typeof proto.start!=="function")return;
      var origStart=proto.start;
      proto.start=function(){
        var self=this;
        gateDevices(["speech"],function(){return origStart.call(self)}).catch(function(){
          var ev;try{ev=new Event("error")}catch(e){return}
          try{Object.defineProperty(ev,"error",{value:"not-allowed"})}catch(e){}
          if(self.dispatchEvent){self.dispatchEvent(ev);try{self.dispatchEvent(new Event("end"))}catch(e){}}
        });
      };
    });
  }
  if(declSet.motion){
    var motionEvents={devicemotion:1,deviceorientation:1,deviceorientationabsolute:1},motionAsked=false;
    var origAdd=window.addEventListener.bind(window);
    window.addEventListener=function(type,listener,opts){
      if(motionEvents[type]&&!motionAsked){motionAsked=true;gateDevices(["motion"],function(){}).catch(function(){})}
      return origAdd(type,listener,opts);
    };
    ["DeviceMotionEvent","DeviceOrientationEvent"].forEach(function(k){
      var ctor=window[k];
      if(ctor&&typeof ctor.requestPermission==="function"){
        var origPerm=ctor.requestPermission.bind(ctor);
        ctor.requestPermission=function(){return gateDevices(["motion"],origPerm).catch(function(){return "denied"})};
      }
    });
  }
}
function declared(name){var c=C.caps&&C.caps[name];return c&&typeof c==="object"?c:null}
var mayPublish=[declared("artifact"),declared("self")].every(function(c){return !c||c.publish!==false});
var maySearch=[declared("artifact"),declared("self")].some(function(c){return !!c&&c.search===true});
var artifactKind=(declared("artifact")&&declared("artifact").kind)||(declared("self")&&declared("self").kind)||"";
var version=C.version||0;
function artifactError(code,message,more){var e=mkErr("ArtifactError",code,message);if(more)["live","paths","changed","limit"].forEach(function(k){if(more[k]!==undefined)e[k]=mDeep(more[k])});return e}
function reloadPageSoon(){setTimeout(function(){location.reload()},30)}
function publishLost(e){if(e&&e.code==="conflict")reloadPageSoon();throw e}
function removeNode(n){if(!n)return;if(typeof n.remove==="function")n.remove();else if(n.parentNode)n.parentNode.removeChild(n)}
function serializeLiveDoc(){
  var clone=document.documentElement.cloneNode(true);
  var rm=clone.querySelectorAll("artifact-local, [data-artifact-local], style[data-magpie-sync], [data-magpie-trace-ui]");
  for(var i=0;i<rm.length;i++)removeNode(rm[i]);
  var scripts=clone.querySelectorAll("script");
  for(var j=0;j<scripts.length;j++){
    var t=scripts[j].textContent||"";
    if(t.indexOf("window.claude && window.claude.use")>=0||t.indexOf("window.claude&&window.claude.use")>=0||t.indexOf("window.__MAGPIE_ARTIFACT__=")>=0)removeNode(scripts[j]);
  }
  return "\x3c!doctype html>\n"+clone.outerHTML;
}
function blob64(blob){return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){var s=String(r.result||"");res(s.slice(s.indexOf(",")+1))};r.onerror=function(){rej(r.error||new Error("read failed"))};r.readAsDataURL(blob)})}
function fileIsBlob(v){return typeof Blob!=="undefined"&&v instanceof Blob||v&&typeof v==="object"&&typeof v.size==="number"&&typeof v.arrayBuffer==="function"}
function fileBare(t){return String(t||"").split(";")[0].trim().toLowerCase()}
function fileEntry(name,v){
  if(v===null)return Promise.resolve(null);
  if(typeof v==="string")return Promise.resolve({text:v});
  if(fileIsBlob(v))return blob64(v).then(function(b){var e={base64:b};if(fileBare(v.type))e.contentType=fileBare(v.type);return e});
  if(v&&typeof v==="object"&&!Array.isArray(v)){
    var e={};
    if(Object.prototype.hasOwnProperty.call(v,"ifMatch")){
      if(v.ifMatch!==null&&typeof v.ifMatch!=="string")return Promise.reject(mkErr("ArtifactError","invalid_content",name+": ifMatch is a sha256 or null"));
      e.ifMatch=v.ifMatch;
    }
    if(v.delete===true){e.delete=true;return Promise.resolve(e)}
    if(v.contentType!==undefined)e.contentType=String(v.contentType);
    if(typeof v.content==="string"){e.text=v.content;return Promise.resolve(e)}
    if(fileIsBlob(v.content))return blob64(v.content).then(function(b){e.base64=b;if(e.contentType===undefined&&fileBare(v.content.type))e.contentType=fileBare(v.content.type);return e});
  }
  return Promise.reject(mkErr("ArtifactError","invalid_content",name+": a file is a string, a Blob, {content, contentType, ifMatch}, {delete: true} or null"));
}
function publish(what){
  if(!mayPublish)return Promise.reject(artifactError("not_granted","the artifact declares publish: false"));
  if(typeof what==="string"){
    return post("publish",{t:C.token,base:version,html:what},artifactError,"upstream_error").then(function(j){version=Math.max(version,+j.version||version);reloadPageSoon();return freeze({version:j.version})},publishLost);
  }
  if(!what||typeof what!=="object"||Array.isArray(what))return Promise.reject(artifactError("invalid_content","publish takes html or files by path"));
  var names=Object.keys(what);if(!names.length)return Promise.reject(artifactError("invalid_content","name the files that changed"));
  return Promise.all(names.map(function(n){return fileEntry(n,what[n])})).then(function(entries){
    var files={};names.forEach(function(n,i){files[n]=entries[i]});
    return post("publish",{t:C.token,base:version,files:files},artifactError,"upstream_error");
  }).then(function(j){version=Math.max(version,+j.version||version);if(j.changed&&j.changed.length)reloadPageSoon();var out={version:j.version};if(j.changed)out.changed=j.changed;if(j.shas)out.shas=j.shas;return freeze(out)},publishLost);
}
var artifactNS={
  publish:publish,
  edit:function(spec){
    if(!arguments.length||spec==null)return Promise.reject(artifactError("not_granted","a page here changes itself with publish"));
    if(!mayPublish)return Promise.reject(artifactError("not_granted","the artifact declares publish: false"));
    var edits=Array.isArray(spec)?spec:(spec&&Array.isArray(spec.edits)?spec.edits:null);
    if(!edits||!edits.length)return Promise.reject(artifactError("invalid_content","edit takes an array of {old_str, new_str, path?, replace_all?} patches"));
    var body={t:C.token,base:version,edits:edits};
    if(spec&&typeof spec.label==="string"&&spec.label)body.label=spec.label;
    return post("publish",body,artifactError,"upstream_error").then(function(j){
      version=Math.max(version,+j.version||version);
      reloadPageSoon();
      return freeze({version:j.version});
    },publishLost);
  },
  sync:function(fn){
    if(typeof fn!=="function")return Promise.reject(artifactError("transform_error","sync takes a function"));
    if(!mayPublish)return Promise.resolve().then(function(){return fn()}).then(function(){throw artifactError("not_granted","the artifact declares publish: false")});
    var beforeRegions={};
    if(artifactKind==="live_doc"){
      var rNodes=document.querySelectorAll("artifact-sync[id], [artifact-sync][id]");
      for(var i=0;i<rNodes.length;i++){var rid=rNodes[i].getAttribute&&rNodes[i].getAttribute("id");if(rid)beforeRegions[rid]=rNodes[i].outerHTML}
    }
    return Promise.resolve().then(function(){return fn()}).then(function(){
      if(artifactKind==="live_doc"){
        var edits=[];var keys=Object.keys(beforeRegions);
        for(var j=0;j<keys.length;j++){var el=document.getElementById(keys[j]);if(el&&el.outerHTML!==beforeRegions[keys[j]])edits.push({old_str:beforeRegions[keys[j]],new_str:el.outerHTML})}
        if(edits.length>0)return artifactNS.edit({edits:edits,label:"sync"}).catch(function(){return publish(serializeLiveDoc())});
        return publish(serializeLiveDoc());
      }
      if(document.querySelector("artifact-sync,[artifact-sync]"))throw artifactError("invalid_content","artifact-sync saves nothing: publish the page instead");
    });
  },
  metadata:function(refs){
    var list=[].concat(refs==null?[]:refs).map(String);
    if(!list.length)return Promise.resolve(freeze({}));
    return post("meta",{t:C.token,refs:list}).then(function(j){var out={},got=(j&&j.artifacts)||{};list.forEach(function(r){var e=got[r]||{};out[r]=freeze({id:String(e.id||""),title:String(e.title||""),type:typeof e.type==="string"?e.type:null})});return freeze(out)});
  }
};
if(maySearch){
  artifactNS.search=function(query,opts){
    var o=opts&&typeof opts==="object"?opts:{};
    var type=o.type===""||o.type==null?undefined:o.type;
    var cursor=o.cursor===""||o.cursor==null?undefined:o.cursor;
    var fallback=freeze(cursor!==undefined?{entries:freeze([]),cursor:cursor}:{entries:freeze([])});
    if(typeof query!=="string"||query.length>100)return Promise.resolve(freeze({entries:freeze([])}));
    if((type!==undefined&&typeof type!=="string")||(cursor!==undefined&&typeof cursor!=="string"))return Promise.resolve(freeze({entries:freeze([])}));
    var body={t:C.token,query:query};
    if(type!==undefined)body.type=type;
    if(cursor!==undefined)body.cursor=cursor;
    return post("search",body).then(function(j){
      var list=Array.isArray(j&&j.entries)?j.entries:[];
      var entries=[];
      for(var i=0;i<list.length;i++){
        var e=list[i];
        if(e&&typeof e.id==="string"&&e.id)entries.push(freeze({id:e.id,title:typeof e.title==="string"?e.title:"",type:typeof e.type==="string"&&e.type?e.type:null}));
      }
      var out={entries:freeze(entries)};
      if(typeof j.cursor==="string"&&j.cursor)out.cursor=j.cursor;
      return freeze(out);
    },function(){return fallback});
  };
}
var artifact=freeze(artifactNS);
if(C.caps&&(C.caps.artifact||C.caps.self)){try{var acss=document.createElement("style");acss.textContent="artifact-sync,artifact-local{display:contents}";(document.head||document.documentElement).appendChild(acss)}catch(_){}connect()}
function assetsError(code,message){return mkErr("AssetsError",code==="revoked"?"quota_or_state":code,message)}
var assets=freeze({
  upload:function(blob,opts){
    if(typeof Blob==="undefined"||!(blob instanceof Blob))return Promise.reject(assetsError("invalid_request","upload takes a Blob or a File"));
    if(!blob.size)return Promise.reject(assetsError("invalid_request","the file is empty"));
    if(opts!=null&&(typeof opts!=="object"||Array.isArray(opts)||opts.type!==undefined&&typeof opts.type!=="string"))return Promise.reject(assetsError("invalid_request","options is {type}, a media type"));
    var t=opts&&opts.type!==undefined?opts.type:blob.type;
    if(!t)return Promise.reject(assetsError("invalid_request","the file has no type: pass {type}, e.g. image/png"));
    var url=C.api+"/_api/upload?t="+encodeURIComponent(C.token)+"&type="+encodeURIComponent(t);
    return fetch(url,{method:"POST",body:blob,headers:{"Content-Type":"text/plain"},cache:"no-store"}).then(function(r){
      return r.json().catch(function(){return {error:{code:r.status===413?"too_large":"upstream_error",message:"magpie answered "+r.status}}});
    },function(e){throw assetsError("upstream_error","magpie can't be reached: "+e.message)}).then(function(j){
      if(j&&j.error)throw assetsError(j.error.code||"upstream_error",j.error.message);
      return freeze({id:j.id,url:j.url,sizeBytes:j.sizeBytes,contentType:j.contentType});
    });
  },
  list:function(){
    var all=[];
    function page(cursor,depth){
      var body={t:C.token,op:"list"};
      if(cursor)body.cursor=cursor;
      return post("assets",body,assetsError,"upstream_error").then(function(j){
        var items=Array.isArray(j&&j.assets)?j.assets:[];
        for(var i=0;i<items.length;i++)all.push(items[i]);
        if(typeof j.next==="string"&&j.next){
          if(depth+1>=16)throw assetsError("upstream_error","asset listing did not terminate");
          return page(j.next,depth+1);
        }
        return deepFreeze({assets:all,usage:j.usage});
      });
    }
    return page("",0);
  },
  delete:function(ref){
    if(typeof ref!=="string"||!ref)return Promise.reject(assetsError("invalid_request","delete takes an asset's id or its url"));
    return post("assets",{t:C.token,op:"delete",ref:ref},assetsError,"upstream_error").then(function(j){return freeze({deleted:!!j.deleted})});
  }
});
function roomErr(code,message){var e=new Error(message);e.code=code;return e}
var ROOM_RE=/^[a-z0-9][a-z0-9_.-]{0,47}$/,TOPIC_RE=/^[a-z][a-z0-9_.-]{0,47}$/;
var sock=null,up=false,dead=null,backoff=1000,retry=null,rooms=new Map(),refSeq=0;
function wireUp(){return up&&sock&&sock.readyState===1}
function wireSend(m){if(!wireUp())return;try{sock.send(JSON.stringify(m))}catch(e){}}
function roomFace(r){return freeze({name:r.name,emit:function(topic,data){return r.emit(topic,data)},on:function(topic,fn){return r.on(topic,fn)},presence:function(patch){return r.presence(patch)},peers:function(){return r.list()},onPeers:function(fn){return r.onPeers(fn)},connected:function(){return wireUp()},onConnection:function(fn){return r.onConnection(fn)},leave:function(){return r.leave()}})}
function Room(name){this.name=name;this.state="idle";this.peers=new Map();this.mine={};this.topicFns=new Map();this.peerFns=new Set();this.connFns=new Set();this.waiters=[]}
Room.prototype.list=function(){var out=[],self=this;this.peers.forEach(function(p){out.push(p)});return freeze(out)};
Room.prototype.emit=function(topic,data){if(typeof topic!=="string"||!TOPIC_RE.test(topic))return Promise.reject(roomErr("invalid_argument","a topic is ^[a-z][a-z0-9_.-]{0,47}$"));var m={t:"emit",room:this.name,topic:topic};if(data!==undefined)m.data=data;if(wireUp())wireSend(m);return Promise.resolve()};
Room.prototype.presence=function(patch){if(!patch||typeof patch!=="object"||Array.isArray(patch))return Promise.reject(roomErr("invalid_argument","a presence patch is a plain object"));var merged=Object.assign({},this.mine);for(var k in patch){if(!Object.prototype.hasOwnProperty.call(patch,k))continue;if(patch[k]===null){delete merged[k];continue}merged[k]=patch[k]}this.mine=merged;var m={t:"presence",room:this.name,patch:{}};for(var j in merged)m.patch[j]=merged[j];if(wireUp())wireSend(m);return Promise.resolve()};
Room.prototype.on=function(topic,fn){if(typeof fn!=="function")throw new TypeError("room.on(topic, handler): the handler is a function");if(typeof topic!=="string"||!TOPIC_RE.test(topic))return function(){};if(!this.topicFns.has(topic))this.topicFns.set(topic,new Set());var set=this.topicFns.get(topic);set.add(fn);var self=this;return function(){set.delete(fn)}};
Room.prototype.onPeers=function(fn){if(typeof fn!=="function")throw new TypeError("onPeers(handler): the handler is a function");var self=this;this.peerFns.add(fn);Promise.resolve().then(function(){if(self.peerFns.has(fn)){var all=self.list();try{fn(freeze({peers:all,joined:all,left:freeze([]),updated:freeze([])}))}catch(e){}}});return function(){self.peerFns.delete(fn)}};
Room.prototype.onConnection=function(fn){if(typeof fn!=="function")throw new TypeError("onConnection(handler): the handler is a function");var self=this;this.connFns.add(fn);Promise.resolve().then(function(){if(self.connFns.has(fn))try{fn(wireUp())}catch(e){}});return function(){self.connFns.delete(fn)}};
Room.prototype.join=function(){this.ref="r"+(++refSeq);this.state="joining";wireSend({t:"join",room:this.name,ref:this.ref})};
Room.prototype.leave=function(){if(this.state==="left")return Promise.resolve();this.state="left";if(rooms.get(this.name)===this)rooms.delete(this.name);if(wireUp())wireSend({t:"leave",room:this.name});this.waiters.splice(0).forEach(function(w){w.no(roomErr("invalid_argument","left before it was joined"))});return Promise.resolve()};
function ensureLobby(){var r=rooms.get("");if(!r){r=new Room("");rooms.set("",r);wireStart();r.join()}return r}
function joinRoom(name){if(dead)return Promise.reject(roomErr(dead.code,dead.message));if(typeof name!=="string"||!ROOM_RE.test(name))return Promise.reject(roomErr("invalid_argument","a room's name is ^[a-z0-9][a-z0-9_.-]{0,47}$"));ensureLobby();var old=rooms.get(name);if(old&&old.face)return old.face;var n=0;rooms.forEach(function(x){if(x.name)n++});if(n>=16)return Promise.reject(roomErr("limit_reached","a page is in 16 rooms at most: leave one first"));var r=new Room(name);rooms.set(name,r);r.face=roomFace(r);r.join();var p=new Promise(function(yes,no){var t=setTimeout(function(){if(r.state==="in")return;r.state="left";no(roomErr("upstream_error","no answer within 10 seconds"))},10000);r.waiters.push({ref:r.ref,yes:function(){clearTimeout(t);yes(r.face)},no:function(e){clearTimeout(t);no(e)}})});return p}
function wireStart(){if(dead)return;if(typeof WebSocket!=="function"){dead={code:"unavailable",message:"this browser has no WebSocket"};return}if(sock)return;var proto=location.protocol==="https:"?"wss:":"ws:";try{sock=new WebSocket(proto+"//"+location.host+C.api+"/_api/live?t="+encodeURIComponent(C.token))}catch(e){sock=null;scheduleRetry();return}sock.onopen=function(){up=true;backoff=1000;rooms.forEach(function(r){if(r.state!=="left"){r.state="joining";r.join()}});rooms.forEach(function(r){r.connFns.forEach(function(fn){try{fn(true)}catch(e){}})})};sock.onclose=function(ev){var was=up;up=false;sock=null;if(ev&&ev.code===4001){dead={code:"revoked",message:"artifact deleted"};rooms.clear();return}if(was)rooms.forEach(function(r){if(r.state==="in")r.state="idle"});scheduleRetry()};sock.onerror=function(){};sock.onmessage=function(e){var m;try{m=JSON.parse(String(e.data))}catch(_){return}if(m.t==="hi")return;if(m.t==="error"){if(m.code==="revoked"||m.code==="not_granted"){dead={code:m.code,message:m.message};rooms.clear()}return}firstRoom=null;rooms.forEach(function(r){if(firstRoom)return;if(m.room===undefined||m.room===r.name)firstRoom=r});var r=firstRoom;if(!r)return;if(m.t==="joined"){r.state="in";r.peers=new Map();(m.peers||[]).forEach(function(p){r.peers.set(p.peer,p)});if(Object.keys(r.mine).length)wireSend({t:"presence",room:r.name,patch:r.mine});r.waiters.splice(0).forEach(function(w){w.yes()});r.peerFns.forEach(function(fn){try{var all=r.list();fn(freeze({peers:all,joined:all,left:freeze([]),updated:freeze([])}))}catch(e){}})}else if(m.t==="peer"&&m.peer){var p=m.peer,was=r.peers.has(p.peer);r.peers.set(p.peer,p);r.peerFns.forEach(function(fn){try{fn(freeze({peers:r.list(),joined:freeze(was?[]:[p]),left:freeze([]),updated:freeze(was?[p]:[])}))}catch(e){}})}else if(m.t==="gone"){var q=r.peers.get(String(m.peer));if(q){r.peers.delete(q.peer);r.peerFns.forEach(function(fn){try{fn(freeze({peers:r.list(),joined:freeze([]),left:freeze([q]),updated:freeze([])}))}catch(e){}})}}else if(m.t==="msg"&&m.from){var set=r.topicFns.get(m.topic);if(!set)return;var f=m.from,msg=freeze({peer:String(f.peer),by:f.by==null?null:String(f.by),isMe:!!f.isMe,sameTab:!!f.sameTab,kind:f.kind==="agent"?"agent":"viewer",guest:!!f.guest,topic:m.topic,data:m.data===undefined?undefined:m.data});set.forEach(function(fn){try{fn(msg)}catch(e){}})}};sock.onclose=sock.onclose||function(){}}
var firstRoom=null;
function scheduleRetry(){if(dead||retry)return;retry=setTimeout(function(){retry=null;wireStart()},backoff);backoff=Math.min(30000,backoff*2)}
var netOrigins=(C.caps&&C.caps.network&&Array.isArray(C.caps.network.origins))?C.caps.network.origins.filter(function(s){return typeof s==="string";}).slice(0,100):[];
var network=freeze({origins:function(){return Promise.resolve(freeze(netOrigins.slice()))}});
function followOf(p){return p&&p.presence&&p.presence.follow&&typeof p.presence.follow==="object"?p.presence.follow:{}}
function followFramed(){return !!(window.parent&&window.parent!==window)}
function followPath(el){
  var parts=[];
  while(el&&el.nodeType===1&&el!==document.documentElement){
    var tag=String(el.tagName||"").toLowerCase(),n=1,sib=el.previousElementSibling;
    while(sib){if(sib.tagName===el.tagName)n++;sib=sib.previousElementSibling}
    parts.unshift(tag+":nth-of-type("+n+")");el=el.parentElement;
  }
  return parts.join(">");
}
function followFind(path){
  if(typeof path!=="string"||!path||!document.documentElement)return null;
  var segs=path.split(">"),cur=document.documentElement;
  for(var i=0;i<segs.length;i++){
    var m=/^([a-z0-9-]+)(?::nth-(of-type|child)\((\d+)\))?$/i.exec(segs[i]);if(!m)return null;
    var tag=m[1].toUpperCase(),mode=m[2],idx=m[3]?Number(m[3]):1,k=0,hit=null,ch=cur.children||[];
    for(var j=0;j<ch.length;j++){
      var c=ch[j],same=String(c.tagName||"").toUpperCase()===tag;
      if(!same&&mode!=="child")continue;
      k++;if(k===idx){hit=c;break}
    }
    if(!hit)return null;cur=hit;
  }
  return cur;
}
var followCmd=null;
var ROOM_SEND_KEY=/^[A-Za-z_][A-Za-z0-9_-]{0,63}$/,ROOM_SEND_BAD={__proto__:1,constructor:1,prototype:1},roomReqs={},roomReqSeq=0,roomSendSeq=0,roomStatusFns=null;
function roomUtf8Len(s){var n=0;for(var i=0;i<s.length;i++){var c=s.charCodeAt(i);if(c<128)n++;else if(c<2048)n+=2;else if(c>=55296&&c<=56319&&i+1<s.length){n+=4;i++}else n+=3}return n}
function checkRoomSendData(v,depth){
  if(v===null||typeof v==="boolean")return "";
  if(typeof v==="number")return isFinite(v)?"":"data must contain only finite numbers";
  if(typeof v==="string")return /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u2028\u2029\u200b-\u200f\ufeff]/.test(v)?"data has a control or invisible character":"";
  if(typeof v!=="object"||depth>=8)return "data must be plain JSON data up to 8 levels deep";
  if(Array.isArray(v)){
    if(v.length>64)return "array has more than 64 entries";
    for(var i=0;i<v.length;i++){var e=checkRoomSendData(v[i],depth+1);if(e)return e}
    return "";
  }
  if(!v||typeof v!=="object"||Object.getPrototypeOf(v)!==Object.prototype)return "data must be a plain object";
  var ks=Object.keys(v);if(ks.length>64)return "object has more than 64 keys";
  for(var j=0;j<ks.length;j++){
    var k=ks[j];if(!ROOM_SEND_KEY.test(k)||ROOM_SEND_BAD[k]===1||k in Object.prototype)return "key "+JSON.stringify(k)+" is not a valid identifier";
    var err=checkRoomSendData(v[k],depth+1);if(err)return err;
  }
  return "";
}
function roomPost(m){if(!window.parent||window.parent===window)return false;m.source="magpie-page";try{window.parent.postMessage(m,"*");return true}catch(e){return false}}
function roomSendToClaude(data,opts){
  if(!data||typeof data!=="object"||Array.isArray(data)||Object.getPrototypeOf(data)!==Object.prototype)return Promise.reject(roomErr("invalid_argument","room.sendToClaudeSession takes one plain object"));
  var bad=checkRoomSendData(data,0);if(bad)return Promise.reject(roomErr("invalid_argument",bad));
  var raw;try{raw=JSON.stringify(data)}catch(e){return Promise.reject(roomErr("invalid_argument","data must be plain JSON data"))}
  if(typeof raw!=="string"||roomUtf8Len(raw)>4096)return Promise.reject(roomErr("invalid_argument","data may be at most 4096 bytes of JSON"));
  var clean=JSON.parse(raw);if(!Object.keys(clean).length)return Promise.reject(roomErr("invalid_argument","nothing to send: the object has no fields"));
  if(opts!==undefined&&(!opts||typeof opts!=="object"||Array.isArray(opts)))return Promise.reject(roomErr("invalid_argument","options must be a plain object"));
  var o=opts||{};
  if(o.onStatus!==undefined&&typeof o.onStatus!=="function")return Promise.reject(roomErr("invalid_argument","onStatus must be a function"));
  var deliver=o.deliver==="send"?"send":"stage",attachPresence=o.attachPresence!==false;
  if(dead)return Promise.reject(roomErr(dead.code,dead.message));
  if(!followFramed())return Promise.reject(roomErr("claude_unavailable","no agent session is beside this view"));
  return new Promise(function(res,rej){
    var req=++roomReqSeq,id="s"+(++roomSendSeq)+"-"+Math.random().toString(36).slice(2,10);
    if(o.onStatus){if(!roomStatusFns)roomStatusFns=new Map();if(roomStatusFns.size>=32)roomStatusFns.delete(roomStatusFns.keys().next().value);roomStatusFns.set(id,o.onStatus)}
    var timer=setTimeout(function(){delete roomReqs[req];if(roomStatusFns)roomStatusFns.delete(id);rej(roomErr("claude_unavailable","the viewer didn't answer"))},30000);
    roomReqs[req]=function(d){
      clearTimeout(timer);delete roomReqs[req];
      if(d.error){if(roomStatusFns)roomStatusFns.delete(id);rej(roomErr(d.error.code||"claude_unavailable",d.error.message||"could not send to agent"));return}
      var to=d.to==="session"||d.to==="new"?d.to:"pane";
      if(to==="pane"){if(roomStatusFns)roomStatusFns.delete(id);res(freeze({to:to}))}else res(freeze({to:to,id:id}));
    };
    var presence=undefined;if(attachPresence){try{presence=ensureLobby().mine}catch(e){}}
    if(!roomPost({t:"room-send",req:req,id:id,data:clean,deliver:deliver,attachPresence:attachPresence,presence:presence})){
      clearTimeout(timer);delete roomReqs[req];if(roomStatusFns)roomStatusFns.delete(id);rej(roomErr("claude_unavailable","can't reach the viewer shell"));
    }
  });
}
function roomCanSendToClaude(){
  if(dead)return Promise.resolve("unsupported");
  if(!followFramed())return Promise.resolve("unsupported");
  var req=++roomReqSeq;
  return new Promise(function(res){
    var timer=setTimeout(function(){delete roomReqs[req];res("no_session")},5000);
    roomReqs[req]=function(d){clearTimeout(timer);delete roomReqs[req];res(typeof d.can==="string"?d.can:"no_session")};
    if(!roomPost({t:"room-can-send",req:req})){clearTimeout(timer);delete roomReqs[req];res("unsupported")}
  });
}
function makeRoomFollow(){
  var active=null,target=null,docId=Math.random().toString(36).slice(2,8),lastSent="",lastPeersSig="",timer=0,lastPres=null,missed=0;
  var sync=function(){
    var others=ensureLobby().list().filter(function(p){return !p.sameTab});
    var someoneFollowing=target===null&&others.some(function(p){return !!followOf(p).of});
    if(followFramed()){
      var brief=active?others.map(function(p){return {peer:p.peer,name:(p.presence&&p.presence.name)||p.by||String(p.peer||"").slice(0,6),color:(p.presence&&p.presence.color)||""}}):[];
      var psig=JSON.stringify([brief,target]);
      if(psig!==lastPeersSig){lastPeersSig=psig;try{window.parent.postMessage({source:"magpie-page",t:"room-peers",peers:brief,following:target},"*")}catch(e){}}
    }
    var f=null;
    if(active){
      f={doc:docId};if(target!==null)f.of=target;
      if(someoneFollowing){
        var center=typeof document.elementFromPoint==="function"?document.elementFromPoint(window.innerWidth/2,window.innerHeight/2):null;
        center=center||document.body||document.documentElement;
        var r=center&&typeof center.getBoundingClientRect==="function"?center.getBoundingClientRect():{top:0,height:1};
        var se=document.scrollingElement||document.documentElement;
        f.at=followPath(center);
        f.y=(window.innerHeight/2-r.top)/(r.height||1);
        f.s=Math.min(1,Math.max(0,(se.scrollTop||0)/((se.scrollHeight||0)-(se.clientHeight||0)||1)));
      }
    }
    var sig=JSON.stringify([f,others.map(function(p){return followOf(p).doc})]);
    if(sig!==lastSent){lastSent=sig;ensureLobby().presence({follow:f}).catch(function(){})}
  };
  var notify=function(peer){if(!active||!active.go)return;try{active.go(peer)}catch(e){}};
  var setTarget=function(peerId){
    if(peerId===target)return;
    target=peerId;lastPres=null;missed=0;sync();
    if(peerId===null)notify(null);
  };
  var step=function(){
    if(!active){timer=0;return}
    if(target!==null){
      var peer=ensureLobby().list().filter(function(p){return p.peer===target})[0],fl=followOf(peer);
      if(peer&&fl.doc&&!fl.of){
        missed=0;
        var presSig=JSON.stringify(Object.keys(peer.presence||{}).filter(function(k){return k!=="follow"}).map(function(k){return [k,peer.presence[k]]}));
        if(presSig!==lastPres){lastPres=presSig;notify(peer)}
        if(typeof fl.at==="string"){
          var el=followFind(fl.at);
          if(el&&typeof el.getBoundingClientRect==="function"){
            if(typeof el.scrollIntoView==="function")el.scrollIntoView({block:"center",behavior:"instant"});
            var r=el.getBoundingClientRect();
            if(typeof window.scrollBy==="function")window.scrollBy({top:r.top+Number(fl.y||0)*r.height-window.innerHeight/2,behavior:"instant"});
          }else if(typeof fl.s==="number"){
            var se=document.scrollingElement||document.documentElement;
            if(se&&typeof se.scrollTo==="function")se.scrollTo({top:fl.s*(se.scrollHeight-se.clientHeight),behavior:"instant"});
          }
        }
      }else if(++missed>10||(peer&&fl.of&&lastPres!==null)){setTarget(null)}
    }
    sync();timer=setTimeout(step,200);
  };
  ["wheel","pointerdown","keydown"].forEach(function(ev){
    window.addEventListener(ev,function(e){if(e&&e.isTrusted&&target!==null)setTarget(null)},{capture:true,passive:true});
  });
  followCmd=function(cmd,peerId){
    if(!active)return;
    if(cmd==="stop")setTarget(null);
    else if(cmd==="follow"&&typeof peerId==="string"&&peerId)setTarget(peerId);
  };
  return function(fn){
    if(fn!=null&&typeof fn!=="function")throw new TypeError("room.follow takes a function, or nothing");
    var cur={go:fn||null};active=cur;lastPres=null;sync();if(!timer)step();
    return function(){
      if(active===cur){setTarget(null);active=null;if(timer){clearTimeout(timer);timer=0}sync()}
    };
  };
}
var roomNS={emit:function(topic,data){return ensureLobby().emit(topic,data)},on:function(topic,fn){return ensureLobby().on(topic,fn)},presence:function(patch){return ensureLobby().presence(patch)},peers:function(){return ensureLobby().list()},onPeers:function(fn){return ensureLobby().onPeers(fn)},connected:function(){return wireUp()},onConnection:function(fn){return ensureLobby().onConnection(fn)},join:joinRoom,followControls:function(){if(dead)return Promise.reject(roomErr(dead.code,dead.message));var rd=declared("room");return Promise.resolve(followFramed()&&rd&&rd.followView===true?"host":"none")},sendToClaudeSession:roomSendToClaude,canSendToClaudeSession:roomCanSendToClaude};
var roomDeclared=declared("room");
if(roomDeclared&&roomDeclared.followView===true)roomNS.follow=makeRoomFollow();
var room=freeze(roomNS);
function commentErr(code,msg){var e=new Error(msg||code);e.name="CommentError";e.code=code;return e}
function commentFetch(op,payload){
  var body={t:C.token,op:op};if(payload)for(var k in payload)if(Object.prototype.hasOwnProperty.call(payload,k))body[k]=payload[k];
  return fetch(C.api+"/_api/comments",{method:"POST",headers:{"Content-Type":"text/plain"},body:JSON.stringify(body),cache:"no-store"}).then(function(r){return r.json().catch(function(){return {error:{code:"unavailable",message:"magpie answered "+r.status}}})},function(e){throw commentErr("unavailable","magpie can't be reached: "+e.message)}).then(function(j){if(j&&j.error)throw commentErr(j.error.code||"unavailable",j.error.message);return j});
}
function cssPathOf(el){
  if(!el||el.nodeType!==1)return "";
  function uniqueId(node){if(!node.id)return null;try{return document.querySelectorAll("#"+CSS.escape(node.id)).length===1?"#"+CSS.escape(node.id):null}catch(e){return null}}
  var own=uniqueId(el);if(own)return own;
  var segs=[];
  while(el&&el.nodeType===1&&el!==document.documentElement){
    var own2=uniqueId(el);if(own2){segs.unshift(own2);break}
    var tag=el.tagName.toLowerCase(),p=el.parentElement;if(!p){segs.unshift(tag);break}
    var same=[];for(var i=0;i<p.children.length;i++)if(p.children[i].tagName===el.tagName)same.push(p.children[i]);
    segs.unshift(tag+(same.length>1?":nth-of-type("+(same.indexOf(el)+1)+")":""));
    el=p;
  }
  return segs.join(" > ");
}
function clamp01(v){return Math.min(1,Math.max(0,v))}
function anchorFor(el,x,y){
  if(!el||el.nodeType!==1)throw new TypeError("anchorFor takes an element");
  var a={path:cssPathOf(el),x:0.5,y:0.5};
  if(typeof x==="number"&&typeof y==="number"){
    var r=el.getBoundingClientRect();
    if(x>=0&&x<=1&&y>=0&&y<=1){a.x=clamp01(x);a.y=clamp01(y)}
    else if(r.width>0&&r.height>0){a.x=clamp01((x-r.left)/r.width);a.y=clamp01((y-r.top)/r.height)}
  }
  return freeze(a);
}
function anchorAreaFor(el,x1,y1,x2,y2){
  if(!el||el.nodeType!==1)throw new TypeError("anchorAreaFor takes an element");
  if(typeof x1!=="number"||typeof y1!=="number"||typeof x2!=="number"||typeof y2!=="number"||!isFinite(x1)||!isFinite(y1)||!isFinite(x2)||!isFinite(y2))throw new TypeError("anchorAreaFor takes four corner coordinates");
  var ax=Math.min(clamp01(x1),clamp01(x2)),ay=Math.min(clamp01(y1),clamp01(y2));
  return freeze({path:cssPathOf(el),x:ax,y:ay,w:Math.abs(clamp01(x2)-clamp01(x1)),h:Math.abs(clamp01(y2)-clamp01(y1))});
}
var commentSeq=0,pendingComments=new Map(),commentMode=false;
var sendAskers=[],askingSend={},sendAskSeq=0,pinsList=[],pinsQueued=false;
function findEl(path){try{return path&&typeof document.querySelector==="function"?document.querySelector(path):null}catch(_){return null}}
function placePins(){
  if(pinsQueued)return;pinsQueued=true;
  var run=function(){
    pinsQueued=false;var map={};
    pinsList.forEach(function(p){
      var el=findEl(p.path),r=el&&el.getBoundingClientRect?el.getBoundingClientRect():null,item=null;
      if(r&&(r.width||r.height)){item={x:r.left+p.x*r.width,y:r.top+p.y*r.height};if(typeof p.w==="number"&&typeof p.h==="number"){item.w=p.w*r.width;item.h=p.h*r.height}}
      map[p.id]=item;
    });
    if(window.parent&&window.parent!==window){try{window.parent.postMessage({source:"magpie-page",t:"placed",map:map},"*")}catch(_){}}
  };
  if(typeof requestAnimationFrame==="function")requestAnimationFrame(run);else setTimeout(run,16);
}
function revealEl(path){var el=findEl(path);if(el&&el.scrollIntoView)try{el.scrollIntoView({block:"center",behavior:"smooth"})}catch(_){}}
var SECRET_TYPES={password:1,hidden:1,file:1},SECRET_AUTO=/(^|\s)(cc-|one-time-code|current-password|new-password)/i;
function isSecretInput(el){
  if(!el||el.tagName!=="INPUT")return false;
  if(SECRET_TYPES[String(el.type||"").toLowerCase()])return true;
  var ac=(el.getAttribute?String(el.getAttribute("autocomplete")||""):"")+" "+(el.autocomplete||"");
  if(SECRET_AUTO.test(ac))return true;
  try{if(typeof el.matches==="function"&&(el.matches(":autofill")||el.matches(":-webkit-autofill")))return true}catch(e){}
  return false;
}
var hotPathId=/^[A-Za-z][\w-]*$/;
function hotPathOf(node){
  var parts=[];
  for(var e=node;e&&e.nodeType===1;e=e.parentElement){
    if(e===document.documentElement)break;
    if(e===document.body){parts.unshift("body");break}
    if(e.id&&hotPathId.test(e.id)&&document.querySelectorAll("#"+e.id).length===1){parts.unshift("#"+e.id);break}
    var i=1,s=e;while((s=s.previousElementSibling))if(s.tagName===e.tagName)i++;
    parts.unshift(String(e.tagName||"").toLowerCase()+":nth-of-type("+i+")");
  }
  return parts.join(">")||"body";
}
function captureScrollFocus(){
  var scroll={x:(typeof window!=="undefined"&&window.scrollX)||0,y:(typeof window!=="undefined"&&window.scrollY)||0},focus=null;
  try{
    var ae=document.activeElement;
    if(ae&&ae.nodeType===1&&ae!==document.body&&ae!==document.documentElement&&ae.isConnected&&!isSecretInput(ae)){
      focus={path:hotPathOf(ae)};
      if(ae.tagName==="TEXTAREA"||ae.tagName==="INPUT"){
        try{if(typeof ae.selectionStart==="number")focus.start=ae.selectionStart;if(typeof ae.selectionEnd==="number")focus.end=ae.selectionEnd}catch(e){}
      }
    }
  }catch(e){}
  return {scroll:scroll,focus:focus};
}
function restoreScrollFocus(scroll,focus){
  var apply=function(){
    try{if(scroll&&(scroll.x||scroll.y)&&!location.hash&&typeof window.scrollTo==="function")window.scrollTo({left:Number(scroll.x)||0,top:Number(scroll.y)||0,behavior:"instant"})}catch(e){}
    try{
      if(focus&&typeof focus.path==="string"){
        var el=findEl(focus.path);
        if(el&&!isSecretInput(el)&&typeof el.focus==="function"){
          el.focus({preventScroll:true});
          if(typeof focus.start==="number"&&typeof el.setSelectionRange==="function"){try{el.setSelectionRange(focus.start,typeof focus.end==="number"?focus.end:focus.start)}catch(e){}}
        }
      }
    }catch(e){}
  };
  var raf=typeof requestAnimationFrame==="function"?requestAnimationFrame:function(fn){return setTimeout(fn,16)};
  if(document.readyState==="loading"&&typeof document.addEventListener==="function"){
    document.addEventListener("DOMContentLoaded",function(){apply();raf(apply)},{once:true});
  }else{apply();raf(apply)}
}
var hotData={},hotFrom=null,hotGen=0,hotRestored=false,hotReadyRan=false;
var hotAC=typeof AbortController==="function"?new AbortController():null,hotSnapFn=null,hotReadyFn=null,hotAcceptFn=null;
var HOT_RESTART=freeze({restart:true});
function hotSend(m){if(!window.parent||window.parent===window)return;m.source="magpie-page";try{window.parent.postMessage(m,"*")}catch(e){}}
function hotFail(e){if(typeof console!=="undefined"&&console.error)console.error(e)}
function runHotReady(){if(!hotReadyFn||!hotRestored||hotReadyRan)return;hotReadyRan=true;var fn=hotReadyFn,data=hotData;Promise.resolve().then(function(){fn(data)}).catch(hotFail)}
function handleHotSnapshot(d){
  try{if(hotAC)hotAC.abort()}catch(e){}
  var sf=captureScrollFocus(),gen=d.gen|0;
  var finish=function(handoff,data){hotSend({t:"hot-snapshotted",gen:gen,handoff:handoff,data:data,scroll:sf.scroll,focus:sf.focus})};
  if(!hotSnapFn)return finish("empty",{});
  var done=false,ms=typeof d.timeoutMs==="number"&&d.timeoutMs>=0?Math.min(d.timeoutMs,10000):800;
  var timer=setTimeout(function(){if(!done){done=true;finish("snapshot_timeout",{})}},ms);
  var ctx=freeze({handoff:d.handoff!==false,timeoutMs:ms,deadline:freeze({until:null,now:false})});
  Promise.resolve().then(function(){return hotSnapFn(ctx)}).then(function(val){
    if(done)return;done=true;clearTimeout(timer);
    var str;try{str=JSON.stringify(val)}catch(e){return finish("unclonable",{})}
    if(typeof str!=="string")return finish("unclonable",{});
    var size=typeof TextEncoder==="function"?new TextEncoder().encode(str).length:str.length;
    if(size>262144)return finish("oversize",{});
    finish("ok",JSON.parse(str));
  },function(){if(done)return;done=true;clearTimeout(timer);finish("snapshot_error",{})});
}
function handleHotUpdate(d){
  if(!hotAcceptFn)return hotSend({t:"hot-verdict",id:d.id,verdict:"restart"});
  var chosen=null,closed=false,done=false;
  var pick=function(v){if(closed||chosen!==null)return false;chosen=v;return true};
  var curVer=String(version),curSeq=version;
  var u=freeze({
    from:freeze(d.from||{ver:curVer,seq:curSeq}),to:freeze(d.to||{ver:curVer,seq:curSeq}),
    changed:Array.isArray(d.changed)?freeze(d.changed):null,required:d.required||"hot-restart",deadline:freeze(d.deadline||{until:null,now:false}),
    adopt:function(){if(pick("adopt")&&d.required!=="none")chosen="restart"},
    defer:function(){pick("defer");return HOT_RESTART},
    restart:function(){pick("restart");return HOT_RESTART}
  });
  var send=function(how){if(done)return;done=true;closed=true;clearTimeout(timer);var v=how==="threw"||chosen===null||chosen==="restart"?"restart":chosen==="adopt"?"applied":"deferred";hotSend({t:"hot-verdict",id:d.id,verdict:v})};
  var timer=setTimeout(function(){send("timeout")},typeof d.verdictTimeoutMs==="number"?d.verdictTimeoutMs:1500);
  Promise.resolve().then(function(){return hotAcceptFn(u)}).then(function(){send("settled")},function(){send("threw")});
}
var hot=freeze({get data(){return hotData},get from(){return hotFrom},get gen(){return hotGen},signal:hotAC?hotAC.signal:undefined,snapshot:function(fn){if(typeof fn==="function")hotSnapFn=fn},ready:function(fn){if(typeof fn==="function"&&!hotReadyFn){hotReadyFn=fn;runHotReady()}},accept:function(fn){if(typeof fn==="function")hotAcceptFn=fn},restart:function(o){hotSend({t:"hot-restart",note:o&&typeof o.note==="string"?o.note:undefined,required:o&&o.required==="hard-reload"?"hard-reload":undefined})}});
function shellRequest(op,payload){
  var parent=window.parent&&window.parent!==window?window.parent:null;
  if(!parent)return Promise.reject(commentErr("consent_required","this page isn't in the viewer shell; comments need the shell to write"));
  var id="c"+(++commentSeq);
  return new Promise(function(yes,no){
    var timer=setTimeout(function(){pendingComments.delete(id);no(commentErr("unavailable","the shell didn't answer the comment request"))},15000);
    pendingComments.set(id,{yes:yes,no:no,timer:timer});
    try{parent.postMessage({source:"magpie-page",t:"comments-request",id:id,op:op,payload:payload||{}},"*")}catch(e){clearTimeout(timer);pendingComments.delete(id);no(commentErr("unavailable","can't reach the viewer shell"))}
  });
}
function clearFindMarks(){
  var marks=document.querySelectorAll("mark[data-magpie-find]");
  for(var i=0;i<marks.length;i++){
    var m=marks[i],p=m.parentNode;if(!p)continue;
    while(m.firstChild)p.insertBefore(m.firstChild,m);
    p.removeChild(m);if(p.normalize)p.normalize();
  }
}
function findInPage(query,index){
  clearFindMarks();
  query=String(query||"");if(!query||!document.body)return {count:0,index:0};
  var walker=document.createTreeWalker(document.body,4,{acceptNode:function(n){
    if(!n.nodeValue||!n.nodeValue.length)return 2;
    var p=n.parentElement;
    if(p&&p.closest){
      if(p.closest("script,style,noscript,textarea,input,option,select,[data-uncommentable]"))return 2;
    }
    return 1;
  }});
  var nodes=[],n;while((n=walker.nextNode()))nodes.push(n);
  var ql=query.toLowerCase(),marks=[];
  for(var i=0;i<nodes.length;i++){
    var node=nodes[i],text=node.nodeValue||"",low=text.toLowerCase(),at=low.indexOf(ql);
    if(at<0)continue;
    var frag=document.createDocumentFragment(),last=0;
    while(at>=0){
      if(at>last)frag.appendChild(document.createTextNode(text.slice(last,at)));
      var mk=document.createElement("mark");
      mk.setAttribute("data-magpie-find","1");mk.style.background="#fde68a";mk.style.color="#111";
      mk.textContent=text.slice(at,at+query.length);frag.appendChild(mk);marks.push(mk);
      last=at+query.length;at=low.indexOf(ql,last);
    }
    if(last<text.length)frag.appendChild(document.createTextNode(text.slice(last)));
    if(node.parentNode)node.parentNode.replaceChild(frag,node);
  }
  var idx=marks.length?((Number(index)||0)%marks.length+marks.length)%marks.length:0;
  if(marks.length){
    var cur=marks[idx];cur.style.background="#fb923c";
    if(cur.scrollIntoView){try{cur.scrollIntoView({block:"center",inline:"nearest"})}catch(_){cur.scrollIntoView()}}
  }
  return {count:marks.length,index:idx};
}
function onWindowMessage(e){
  if(!window.parent||e.source!==window.parent)return;
  var d=e.data;if(!d||typeof d!=="object"||d.magpie!=="artifact-shell")return;
  if(d.t==="hi"){hotHello();return}
  if(d.t==="hot-snapshot"){handleHotSnapshot(d);return}
  if(d.t==="hot-update"){handleHotUpdate(d);return}
  if(d.t==="hot-restore"){
    hotGen=d.gen|0;
    hotFrom=d.from&&typeof d.from==="object"?freeze(Object.assign({},d.from)):null;
    hotData=d.data&&typeof d.data==="object"?d.data:{};
    hotRestored=true;
    runHotReady();
    restoreScrollFocus(d.scroll,d.focus);
    return;
  }
  if(d.t==="comments-response"){
    var w=pendingComments.get(d.id);if(!w)return;pendingComments.delete(d.id);clearTimeout(w.timer);
    if(d.ok)w.yes(freeze(d.result||{}));else{w.no(commentErr((d.error&&d.error.code)||"unavailable",(d.error&&d.error.message)||"the shell refused"))}
    return;
  }
  if(d.t==="send-ask"){answerSendAsk(d);return}
  if(d.t==="send-cancel"){var sc=askingSend[d.id];if(sc){delete askingSend[d.id];try{sc.abort()}catch(_){}}return}
  if(d.t==="room-follow"){if(followCmd)followCmd("follow",typeof d.peer==="string"?d.peer:"");return}
  if(d.t==="room-follow-stop"){if(followCmd)followCmd("stop");return}
  if(d.t==="room-sent"){var rw=roomReqs[d.req];if(!rw)return;delete roomReqs[d.req];rw(d);return}
  if(d.t==="room-can-sent"){var cw=roomReqs[d.req];if(!cw)return;delete roomReqs[d.req];cw(d);return}
  if(d.t==="room-send-status"){
    if(!roomStatusFns)return;
    var sf=typeof d.id==="string"?roomStatusFns.get(d.id):null;if(!sf||typeof d.state!=="string")return;
    var sev={state:d.state};if(typeof d.reason==="string"&&d.reason)sev.reason=d.reason;
    if(d.state==="done"||d.state==="failed"||d.state==="cancelled")roomStatusFns.delete(d.id);
    try{sf(freeze(sev))}catch(_){}
    return;
  }
  if(d.t==="save-response"){
    var dw=downloadWait[d.req];if(!dw)return;delete downloadWait[d.req];
    if(d.status==="saved")dw.yes(freeze({status:"saved"}));
    else dw.no(downloadErr(d.error||"declined",d.error==="rate_limited"?"another file is waiting for the viewer":"the viewer didn't save it"));
    return;
  }
  if(d.t==="files-response"){var fw=filesWait[d.req];if(!fw)return;delete filesWait[d.req];fw(d);return}
  if(d.t==="mcp-response"){
    var mw=mwait[d.req];if(!mw)return;delete mwait[d.req];
    if(d.error){var me=d.error;mw({magpie:"artifact-shell",t:"mcp-response",req:d.req,error:me});return}
    mw({magpie:"artifact-shell",t:"mcp-response",req:d.req,result:d.result});
    return;
  }
  if(d.t==="comment-mode"){commentMode=!!d.on;caAreas=!!d.on&&!!d.areas;if(caCurrent&&caCurrent.mode)try{caCurrent.mode(commentMode)}catch(_){};return}
  if(d.t==="ca-threads"){caThreads=Array.isArray(d.threads)?d.threads:[];if(caCurrent&&caCurrent.threads)try{caCurrent.threads(caThreads.map(function(x){return Object.assign({},x)}))}catch(_){};return}
  if(d.t==="ca-composing"){caComposing=!!d.on;if(caCurrent&&caCurrent.composing)try{caCurrent.composing(caComposing)}catch(_){};return}
  if(d.t==="ca-claude"){if(caCurrent&&caCurrent.claude&&d.info)try{caCurrent.claude(d.info)}catch(_){};return}
  if(d.t==="ca-reveal"){if(caCurrent&&caCurrent.reveal&&typeof d.id==="string")try{caCurrent.reveal(d.id)}catch(_){};return}
  if(d.t==="ca-move"){handleCaMove(d);return}
  if(d.t==="ca-ui"){if(cui){cuiState=d.state&&typeof d.state==="object"?d.state:{comments:{},composer:null};try{cui.change(cuiSnapshot())}catch(_){}}return}
  if(d.t==="ca-ui-done"){var uw=caReplies[d.req];if(!uw)return;delete caReplies[d.req];uw(d);return}
  if(d.t==="composed"){var cw=caReplies[d.req];if(!cw)return;delete caReplies[d.req];cw(d);return}
  if(d.t==="ca-moved"){var mw=caMoves[d.n];if(!mw)return;delete caMoves[d.n];clearTimeout(mw.timer);mw.resolve(d);return}
  if(d.t==="ui-state"){["share","comment","people"].forEach(function(k){if(d[k]!==undefined)uiLastState[k]=d[k]});uiListeners.forEach(function(sub){sub.notify()});return}
  if(d.t==="theme"){applyTheme(d.theme);return}
  if(d.t==="find"){
    var fr=findInPage(d.query,d.index);
    if(window.parent){try{window.parent.postMessage({source:"magpie-page",t:"find-result",req:d.req,count:fr.count,index:fr.index},"*")}catch(_){}}
    return;
  }
  if(d.t==="trace-inspect"){setTraceInspect(!!d.on);return}
  if(d.t==="pins"){
    pinsList=Array.isArray(d.list)?d.list.slice(0,500).filter(function(p){return p&&typeof p==="object"&&typeof p.id==="string"&&typeof p.path==="string"&&typeof p.x==="number"&&typeof p.y==="number"}).map(function(p){
      var out={id:p.id,path:p.path,x:clamp01(p.x),y:clamp01(p.y)};
      if(typeof p.w==="number"&&typeof p.h==="number"&&isFinite(p.w)&&isFinite(p.h)&&p.w>=0&&p.h>=0&&p.w<=1&&p.h<=1){out.w=p.w;out.h=p.h}
      return out;
    }):[];
    placePins();return;
  }
  if(d.t==="reveal"){revealEl(typeof d.path==="string"?d.path:"");return}
  if(d.t==="dictation"){onDictMsg(d);return}
  if(d.t==="call-done"){var vw=callWait[d.req];if(!vw)return;delete callWait[d.req];vw(d);return}
  if(d.t==="call-ev"){if(handleCallEvent)handleCallEvent(d.ev);return}
  if(d.t==="desktop-done"){var dww=desktopWait[d.req];if(!dww)return;delete desktopWait[d.req];dww(d);return}
  if(d.t==="desktop-ev"){if(handleDesktopEvent)handleDesktopEvent(d.ev);return}
  if(d.t==="tts"){onTtsMsg(d);return}
  if(d.t==="paste-done"){onPasteMsg(d);return}
  if(d.t==="grants"){applyPermGrants(d.grants);return}
  if(d.t==="perm-state"||d.t==="perm-response"){var pw=permWait[d.req];if(!pw)return;delete permWait[d.req];pw(d);return}
}
if(typeof window.addEventListener==="function"){window.addEventListener("message",onWindowMessage);window.addEventListener("scroll",placePins,true);window.addEventListener("resize",placePins)}
var pickDrag=null,suppressPickClick=false,pickBox=null;
function pickBoxShow(x1,y1,x2,y2){
  if(typeof document==="undefined"||!document||!document.body)return;
  if(!pickBox){
    pickBox=document.createElement("div");pickBox.setAttribute("aria-hidden","true");
    pickBox.style.cssText="position:fixed;z-index:2147483647;pointer-events:none;border:2px solid #2563eb;background:rgba(37,99,235,.14);border-radius:var(--radius-xs,2px);box-sizing:border-box";
    document.body.appendChild(pickBox);
  }
  pickBox.style.display="block";
  pickBox.style.left=Math.min(x1,x2)+"px";pickBox.style.top=Math.min(y1,y2)+"px";
  pickBox.style.width=Math.abs(x2-x1)+"px";pickBox.style.height=Math.abs(y2-y1)+"px";
}
function pickBoxHide(){if(pickBox)pickBox.style.display="none"}
function pickTarget(e){
  var target=e.target;
  if(!target||target.nodeType!==1)return null;
  if(target.closest&&target.closest("[data-uncommentable]"))return null;
  return (target.closest&&target.closest("[data-comment-target]"))||target;
}
function onPickDown(e){
  if(!commentMode||(typeof e.button==="number"&&e.button!==0))return;
  var t=pickTarget(e);if(!t)return;
  pickDrag={target:t,startX:e.clientX,startY:e.clientY,lastX:e.clientX,lastY:e.clientY,active:false};
}
function onPickMove(e){
  if(!pickDrag||!commentMode)return;
  pickDrag.lastX=e.clientX;pickDrag.lastY=e.clientY;
  if(!pickDrag.active&&(Math.abs(e.clientX-pickDrag.startX)>=12||Math.abs(e.clientY-pickDrag.startY)>=12))pickDrag.active=true;
  if(pickDrag.active){pickBoxShow(pickDrag.startX,pickDrag.startY,e.clientX,e.clientY);e.preventDefault()}
}
function onPickCancel(){pickDrag=null;pickBoxHide()}
function onPickUp(e){
  if(!pickDrag)return;
  var dg=pickDrag;pickDrag=null;pickBoxHide();
  if(!commentMode||!dg.active)return;
  suppressPickClick=true;
  e.preventDefault();e.stopPropagation();
  var r=dg.target.getBoundingClientRect?dg.target.getBoundingClientRect():null;
  if(!r||!(r.width>0)||!(r.height>0))return;
  var nx1=clamp01((Math.min(dg.startX,e.clientX)-r.left)/r.width),nx2=clamp01((Math.max(dg.startX,e.clientX)-r.left)/r.width);
  var ny1=clamp01((Math.min(dg.startY,e.clientY)-r.top)/r.height),ny2=clamp01((Math.max(dg.startY,e.clientY)-r.top)/r.height);
  var anchor=anchorAreaFor(dg.target,nx1,ny1,nx2,ny2);
  var label=labelOf(dg.target);
  var quote="";try{quote=String(window.getSelection?window.getSelection():"").trim().slice(0,512)}catch(_){}
  commentMode=false;
  if(window.parent&&window.parent!==window){try{window.parent.postMessage({source:"magpie-page",t:"pick",anchor:anchor,label:label,quote:quote},"*")}catch(_){}}
}
function onPickClick(e){
  if(suppressPickClick){suppressPickClick=false;e.preventDefault();e.stopPropagation();return}
  if(!commentMode)return;
  var t=pickTarget(e);
  if(!t)return;
  e.preventDefault();e.stopPropagation();
  var label="";try{label=String(t.getAttribute("aria-label")||t.getAttribute("title")||t.textContent||"").replace(/\s+/g," ").trim().slice(0,80)}catch(_){}
  var quote="";try{quote=String(window.getSelection?window.getSelection():"").trim().slice(0,512)}catch(_){}
  var anchor=anchorFor(t,e.clientX,e.clientY);
  commentMode=false;
  if(window.parent&&window.parent!==window){try{window.parent.postMessage({source:"magpie-page",t:"pick",anchor:anchor,label:label,quote:quote},"*")}catch(_){}}
}
if(typeof document!=="undefined"&&document&&typeof document.addEventListener==="function"){
  document.addEventListener("click",onPickClick,true);
  document.addEventListener("pointerdown",onPickDown,true);
  document.addEventListener("pointermove",onPickMove,true);
  document.addEventListener("pointerup",onPickUp,true);
  document.addEventListener("pointercancel",onPickCancel,true);
}
function commentTextError(s){
  if(typeof s!=="string"||!s.trim())return commentErr("invalid","a comment's text is a non-empty string");
  var n=0;if(typeof TextEncoder==="function")n=new TextEncoder().encode(s).length;else if(typeof unescape==="function")n=unescape(encodeURIComponent(s)).length;else n=s.length;
  if(n>4096)return commentErr("invalid","a comment is at most 4 KiB as UTF-8");
  if(/[\u0000-\u0008\u000b-\u001f\u007f]/.test(s))return commentErr("invalid","a comment has no control characters but newlines and tabs");
  return null;
}
function checkAnchorObj(a){
  if(!(a&&typeof a==="object"&&typeof a.path==="string"&&a.path&&typeof a.x==="number"&&typeof a.y==="number"&&isFinite(a.x)&&isFinite(a.y)))return false;
  if(a.w!==undefined||a.h!==undefined)return typeof a.w==="number"&&typeof a.h==="number"&&isFinite(a.w)&&isFinite(a.h)&&a.w>=0&&a.h>=0&&a.w<=1&&a.h<=1;
  return true;
}
function labelOf(el){
  var s="";try{s=String(el.getAttribute("aria-label")||el.getAttribute("alt")||el.getAttribute("title")||el.textContent||el.tagName||"")}catch(_){}
  return s.replace(/\s+/g," ").trim().slice(0,80);
}
function normRect(r){
  var l=r.left||0,t=r.top||0;
  return {left:l,top:t,right:typeof r.right==="number"?r.right:l+(r.width||0),bottom:typeof r.bottom==="number"?r.bottom:t+(r.height||0)};
}
function shownPoint(e,range){
  var rectOf=function(){return normRect((range||e).getBoundingClientRect())};
  var r=rectOf();
  var vw=typeof innerWidth==="number"?innerWidth:(window.innerWidth||r.right||1);
  var vh=typeof innerHeight==="number"?innerHeight:(window.innerHeight||r.bottom||1);
  if(!(r.bottom>0&&r.top<vh&&r.right>0&&r.left<vw)&&e.scrollIntoView){try{e.scrollIntoView({block:"nearest",inline:"nearest"})}catch(_){}r=rectOf()}
  var mid=function(a,b,max){return (Math.max(a,0)+Math.min(b,max))/2};
  return {x:mid(r.left,r.right,vw),y:range?Math.min(Math.max(r.bottom,0),vh):mid(r.top,r.bottom,vh)};
}
function sendAnswerToShell(d,handled,reply){
  if(!window.parent||window.parent===window)return;
  var m={source:"magpie-page",t:"send-answer",id:d.id,handled:!!handled};if(reply!==undefined)m.reply=reply;
  try{window.parent.postMessage(m,"*")}catch(_){}
}
function answerSendAsk(d){
  var ctl=typeof AbortController==="function"?new AbortController():{aborted:false,abort:function(){this.aborted=true}};
  askingSend[d.id]=ctl;
  var i=0,ls=sendAskers.slice();
  var req=freeze({text:String(d.text||""),anchor:d.anchor==null?null:String(d.anchor),label:d.label||undefined,threadId:d.threadId||undefined});
  function next(){
    if(i>=ls.length||ctl.aborted){delete askingSend[d.id];if(!ctl.aborted)sendAnswerToShell(d,false);return}
    var l=ls[i++],p;
    try{p=l(req,{signal:ctl.signal})}catch(_){next();return}
    Promise.resolve(p).then(function(a){
      if(ctl.aborted){delete askingSend[d.id];return}
      if(a&&a.handled){delete askingSend[d.id];sendAnswerToShell(d,true,typeof a.reply==="string"?a.reply.slice(0,500):undefined)}
      else next();
    },function(){if(ctl.aborted){delete askingSend[d.id];return}next()});
  }
  next();
}
var caCurrent=null,caSeq=0,caReplies={},caMoves={},caMoveSeq=0,caThreads=[],caComposing=false,caAreas=false,caZoom,caFrames=[],caPlacedMap=null,caPlacedRAF=false;
var cui=null,cuiState={comments:{},composer:null},cuiAt=new Map(),cuiLit=new Set(),cuiCompAt=null;
function cuiSnapshot(){
  var commentsOut={},src=(cuiState&&cuiState.comments)||{};
  Object.keys(src).forEach(function(id){
    var item=Object.assign({},src[id]);
    if(cuiAt.has(id))item.at=Object.assign({},cuiAt.get(id));
    if(cuiLit.has(id))item.hovered=true;
    commentsOut[id]=item;
  });
  var comp=cuiState&&cuiState.composer?Object.assign({},cuiState.composer):null;
  if(comp&&cuiCompAt&&cuiCompAt.anchor===comp.anchor&&cuiCompAt.at)comp.at=Object.assign({},cuiCompAt.at);
  return {comments:commentsOut,composer:comp};
}
function cuiSyncPlaced(){
  var map={};
  cuiAt.forEach(function(pt,id){map[id]=pt});
  if(cuiCompAt&&cuiCompAt.at)map.composer=cuiCompAt.at;
  caPlacedMap=map;
  caSchedulePlaced();
}
function caPost(m){
  if(!window.parent||window.parent===window)return;
  m.source="magpie-page";
  try{window.parent.postMessage(m,"*")}catch(_){}
}
function caAsk(m){
  var parent=window.parent&&window.parent!==window?window.parent:null;
  if(!parent)return Promise.reject(commentErr("unavailable","custom anchors open in magpie's viewer: open the page in its own tab"));
  var req=++caSeq;
  return new Promise(function(res,rej){
    var timer=setTimeout(function(){delete caReplies[req];rej(commentErr("unavailable","magpie's viewer didn't answer"))},15000);
    caReplies[req]=function(d){clearTimeout(timer);res(d)};
    m.source="magpie-page";m.req=req;
    try{parent.postMessage(m,"*")}catch(e){clearTimeout(timer);delete caReplies[req];rej(commentErr("unavailable","can't reach the viewer shell"))}
  });
}
function caByteLen(s){
  if(typeof TextEncoder==="function")return new TextEncoder().encode(s).length;
  if(typeof unescape==="function")return unescape(encodeURIComponent(s)).length;
  return s.length;
}
function caValidName(name){
  return typeof name==="string"&&name.length>0&&caByteLen(name)<=256&&!/[\u0000-\u001f\u007f\u200b\ufeff]/.test(name);
}
function caSendPlaced(){
  if(!caCurrent||!caPlacedMap)return;
  var sx=typeof window.scrollX==="number"?window.scrollX:0,sy=typeof window.scrollY==="number"?window.scrollY:0;
  var map={};
  Object.keys(caPlacedMap).forEach(function(k){
    var pt=caPlacedMap[k];
    map[k]=pt?{x:pt.x-sx,y:pt.y-sy}:null;
  });
  var msg={t:"ca-placed",map:map};
  if(caZoom!==undefined)msg.zoom=caZoom;
  if(caFrames.length)msg.frames=caFrames.map(function(f){return Object.assign({},f,{x:f.x-sx,y:f.y-sy})});
  caPost(msg);
}
function caSchedulePlaced(){
  if(caPlacedRAF)return;
  caPlacedRAF=true;
  var run=function(){caPlacedRAF=false;caSendPlaced()};
  if(typeof requestAnimationFrame==="function")requestAnimationFrame(run);else setTimeout(run,16);
}
function caDomAnchor(el,ev){
  if(!el||el.nodeType!==1||el.isConnected===false)throw new TypeError("domAnchor takes an Element in the document");
  var p=cssPathOf(el),r=el.getBoundingClientRect?el.getBoundingClientRect():{left:0,right:0,top:0,bottom:0};
  var hasEv=ev&&typeof ev==="object"&&typeof ev.clientX==="number"&&typeof ev.clientY==="number";
  var cx=hasEv?ev.clientX:(r.left+r.right)/2,cy=hasEv?ev.clientY:(r.top+r.bottom)/2;
  var sx=typeof window.scrollX==="number"?window.scrollX:0,sy=typeof window.scrollY==="number"?window.scrollY:0;
  return [p,{x:cx+sx,y:cy+sy}];
}
function caPointOf(target){
  var sx=typeof window.scrollX==="number"?window.scrollX:0,sy=typeof window.scrollY==="number"?window.scrollY:0;
  if(target&&target.nodeType===1){
    if(target.isConnected===false)return null;
    if(target.closest&&target.closest("[data-uncommentable]"))return {excluded:true};
    var r=target.getBoundingClientRect?target.getBoundingClientRect():{left:0,right:0,top:0,bottom:0};
    return {vx:(r.left+r.right)/2,vy:(r.top+r.bottom)/2,el:target};
  }
  if(target&&typeof target==="object"&&typeof target.x==="number"&&typeof target.y==="number"&&isFinite(target.x)&&isFinite(target.y)){
    return {vx:target.x-sx,vy:target.y-sy};
  }
  return null;
}
function caReplyMove(n,payload){caPost(Object.assign({t:"ca-moved",n:n},payload))}
function handleCaMove(d){
  var n=d.n;
  if(caCurrent&&caCurrent.move&&typeof d.id==="string"){
    var sx=typeof window.scrollX==="number"?window.scrollX:0,sy=typeof window.scrollY==="number"?window.scrollY:0;
    Promise.resolve().then(function(){return caCurrent.move(d.id,{x:Number(d.x)+sx,y:Number(d.y)+sy})}).then(function(r){
      if(!r||typeof r!=="object"||typeof r.anchor!=="string")return caReplyMove(n,{id:d.id,refused:true});
      caReplyMove(n,{id:d.id,anchor:r.anchor,label:r.label,detail:r.detail});
    },function(){caReplyMove(n,{id:d.id,refused:true})});
  }else caReplyMove(n,{id:d.id,refused:true});
}
var comments=(function(){
  var cdecl=(C.caps&&C.caps.comments)||{},composerOnly=cdecl.composer_only===true||cdecl.composerOnly===true;
  var api={
    openComposer:function(input){
      var o=input||{},el=null,range=null;
      if(o.range&&o.range.commonAncestorContainer){range=o.range;el=range.commonAncestorContainer}
      if(o.element)el=o.element;
      if(el&&el.nodeType!==1)el=el.parentElement;
      if(range||o.element||el||Object.prototype.hasOwnProperty.call(o,"element")||Object.prototype.hasOwnProperty.call(o,"range")){
        if(!el||el.nodeType!==1||el.isConnected===false)return Promise.reject(commentErr("invalid","openComposer takes {element} or {range} in this document"));
        var at=shownPoint(el,range),quote="";
        if(range){try{quote=String(range).replace(/\s+/g," ").trim().slice(0,500)}catch(_){}}
        return shellRequest("openComposer",{anchor:anchorFor(el,at.x,at.y),label:labelOf(el),quote:quote}).then(function(){return freeze({opened:true})});
      }
      return shellRequest("openComposer",o).then(function(){return freeze({opened:true})});
    },
    anchorFor:anchorFor,
    anchorAreaFor:anchorAreaFor,
    can:function(){return commentFetch("can",null).then(function(j){return freeze({can:typeof j.can==="string"?j.can:(j.can?"available":"no_session"),role:j.role||"page"})},function(e){if(e&&e.code==="not_granted")return freeze({can:"off",role:"page"});throw e})},
    onSendToClaude:function(l){
      if(typeof l!=="function")throw new TypeError("onSendToClaude takes a function");
      sendAskers.push(l);
      return function(){var i=sendAskers.indexOf(l);if(i>=0)sendAskers.splice(i,1)};
    }
  };
  if(!composerOnly){
    api.create=function(input){return shellRequest("create",input||{})};
    api.reply=function(tid,text){return shellRequest("reply",{tid:String(tid||""),text:text})};
    api.resolve=function(tid,resolved){return shellRequest("resolve",{tid:String(tid||""),resolved:resolved!==false})};
    api["delete"]=function(tid,cid){return shellRequest("delete",{tid:String(tid||""),cid:cid===undefined?undefined:String(cid)})};
    api.sendToClaude=function(o){
      var bad=commentTextError(o&&o.text);if(bad)return Promise.reject(bad);
      var payload={text:o.text};
      if(o.threadId)payload.threadId=String(o.threadId);
      else if(checkAnchorObj(o.anchor)){
        payload.anchor={path:o.anchor.path,x:o.anchor.x,y:o.anchor.y};
        if(typeof o.anchor.w==="number"&&typeof o.anchor.h==="number"){payload.anchor.w=clamp01(o.anchor.w);payload.anchor.h=clamp01(o.anchor.h)}
        var found=null;try{if(typeof document.querySelector==="function")found=document.querySelector(o.anchor.path)}catch(_){}
        if(found&&found.nodeType===1){
          payload.label=labelOf(found);
          try{payload.at=shownPoint(found)}catch(_){}
        }
      }else return Promise.reject(commentErr("invalid","sendToClaude takes {anchor, text} or {threadId, text}"));
      return shellRequest("sendComposer",payload).then(function(j){return freeze({threadId:j&&j.threadId,commentId:j&&j.commentId})},function(e){
        var code=(e&&e.code)||"unavailable";
        var msg=code==="consent_required"?"the viewer didn't send it":code==="claude_unavailable"?"no agent can take it; nothing was posted":code==="not_found"?"that comment thread no longer exists":(e&&e.message)||"it can't be sent from here";
        throw commentErr(code,msg);
      });
    };
    api.canSendToClaude=function(){return commentFetch("can",null).then(function(j){return j&&typeof j.can==="string"?j.can:(j&&j.can?"available":"no_session")},function(){return "off"})};
  }
  if(cdecl.customAnchors)api.customAnchors=function(handlers){
    if(!handlers||typeof handlers!=="object"||typeof handlers.mode!=="function"||typeof handlers.threads!=="function"||typeof handlers.reveal!=="function"||
      (handlers.composing!==undefined&&typeof handlers.composing!=="function")||
      (handlers.drafts!==undefined&&typeof handlers.drafts!=="function")||
      (handlers.claude!==undefined&&typeof handlers.claude!=="function")||
      (handlers.posted!==undefined&&typeof handlers.posted!=="function")||
      (handlers.move!==undefined&&typeof handlers.move!=="function")||
      (handlers.hotkey!==undefined&&typeof handlers.hotkey!=="boolean")||
      (handlers.pinsOutsideMode!==undefined&&typeof handlers.pinsOutsideMode!=="boolean")){
      return Promise.reject(commentErr("invalid","customAnchors takes {mode, threads, reveal} callbacks"));
    }
    if(caCurrent)return Promise.reject(commentErr("invalid","a customAnchors or ui registration is already live - release() it first"));
    var reg={mode:handlers.mode,threads:handlers.threads,reveal:handlers.reveal,composing:handlers.composing,drafts:handlers.drafts,claude:handlers.claude,posted:handlers.posted,move:handlers.move};
    caCurrent=reg;
    caPost({t:"ca-reg",on:true,claude:!!reg.claude,drafts:!!reg.drafts,posted:!!reg.posted,move:!!reg.move,hotkey:!!handlers.hotkey,pinsOutsideMode:!!handlers.pinsOutsideMode});
    var alive=function(){return caCurrent===reg};
    Promise.resolve().then(function(){
      if(!alive())return;
      if(commentMode)try{reg.mode(true)}catch(_){}
      if(caComposing&&reg.composing)try{reg.composing(true)}catch(_){}
    });
    var handle={
      compose:function(anchorName,target,opts){
        if(!alive())return Promise.reject(commentErr("invalid","this customAnchors registration was released"));
        if(!caValidName(anchorName))return Promise.reject(commentErr("invalid","compose takes a non-empty anchor name of at most 256 bytes"));
        var pt=caPointOf(target);
        if(!pt)return Promise.reject(commentErr("invalid","compose takes an Element or a {x, y} point in document CSS px"));
        if(pt.excluded)return Promise.resolve(freeze({opened:false}));
        var o=opts&&typeof opts==="object"?opts:{};
        var anc=pt.el?{path:cssPathOf(pt.el),x:0.5,y:0.5,name:anchorName}:{name:anchorName,x:0.5,y:0.5};
        return caAsk({t:"ca-compose",anchor:anc,at:{x:pt.vx,y:pt.vy},label:typeof o.label==="string"?o.label:"",detail:typeof o.detail==="string"?o.detail:"",area:!!o.area}).then(function(d){return freeze({opened:!!d.opened})});
      },
      open:function(id,target){
        if(!alive())return Promise.reject(commentErr("invalid","this customAnchors registration was released"));
        if(typeof id!=="string"||!id||id.length>256)return Promise.reject(commentErr("invalid","open takes a thread id"));
        var pt=caPointOf(target);
        if(!pt||pt.excluded)return Promise.reject(commentErr("invalid","open takes an Element or a {x, y} point in document CSS px"));
        caPost({t:"ca-open",id:id,at:{x:pt.vx,y:pt.vy}});
        return Promise.resolve();
      },
      placed:function(map,opts){
        if(!alive()||!map||typeof map!=="object")return;
        var next={};
        Object.keys(map).forEach(function(k){
          if(!k||k.length>256)return;
          var pt=map[k];
          if(pt===null&&k==="composer"){next[k]=null;return}
          if(pt&&typeof pt==="object"&&typeof pt.x==="number"&&typeof pt.y==="number"&&isFinite(pt.x)&&isFinite(pt.y))next[k]={x:pt.x,y:pt.y};
        });
        caZoom=opts&&typeof opts.zoom==="number"&&opts.zoom>0?opts.zoom:undefined;
        caFrames=opts&&Array.isArray(opts.frames)?opts.frames.slice(0,256):[];
        caPlacedMap=next;
        caSchedulePlaced();
      },
      domAnchor:caDomAnchor,
      enterMode:function(){if(alive()&&!commentMode)caPost({t:"ca-enter"})},
      exitMode:function(){if(alive()&&commentMode)caPost({t:"ca-exit"})},
      openClaude:function(id){if(alive()&&typeof id==="string"&&id&&id.length<=256)caPost({t:"ca-claude-open",id:id})},
      stopClaude:function(id,opts){if(alive()&&typeof id==="string"&&id&&id.length<=256)caPost({t:"ca-claude-stop",id:id,keep:!!(opts&&opts.keep)})},
      release:function(){
        if(!alive())return;
        caCurrent=null;caThreads=[];caPlacedMap=null;
        caPost({t:"ca-reg",on:false});
      },
      get areas(){return alive()&&caAreas}
    };
    return Promise.resolve(handle);
  };
  if(cdecl.customAnchors)api.ui=function(handlers){
    if(!handlers||typeof handlers!=="object"||typeof handlers.change!=="function"||(handlers.move!==undefined&&typeof handlers.move!=="function")){
      return Promise.reject(commentErr("invalid","ui takes {change, move?}"));
    }
    if(caCurrent)return Promise.reject(commentErr("invalid","a customAnchors or ui registration is already live - release() it first"));
    var noop=function(){};
    var reg={mode:noop,threads:noop,reveal:noop,move:handlers.move};
    caCurrent=reg;cui={change:handlers.change};cuiState={comments:{},composer:null};cuiAt=new Map();cuiLit=new Set();cuiCompAt=null;
    caPost({t:"ca-reg",on:true,ui:true,move:!!handlers.move});
    var alive=function(){return caCurrent===reg};
    return Promise.resolve({
      set:function(patch){
        if(!alive())return Promise.reject(commentErr("invalid","this ui registration was released"));
        if(!patch||typeof patch!=="object")return Promise.reject(commentErr("invalid","set takes {comments?, composer?}"));
        var wire={};
        if(patch.comments&&typeof patch.comments==="object"){
          var wc={};
          Object.keys(patch.comments).forEach(function(id){
            var it=patch.comments[id];
            if(!it||typeof it!=="object")return;
            if(it.at===null)cuiAt.delete(id);
            else if(it.at&&typeof it.at.x==="number"&&typeof it.at.y==="number")cuiAt.set(id,{x:it.at.x,y:it.at.y});
            if(typeof it.hovered==="boolean"){if(it.hovered)cuiLit.add(id);else cuiLit.delete(id)}
            if(it.display!==undefined)wc[id]={display:it.display};
          });
          if(Object.keys(wc).length)wire.comments=wc;
        }
        if(patch.composer===null){wire.composer=null;cuiCompAt=null}
        else if(patch.composer&&typeof patch.composer==="object"){
          if(!caValidName(patch.composer.anchor)||typeof patch.composer.sendToClaude!=="boolean"){
            return Promise.reject(commentErr("invalid","composer takes {anchor, sendToClaude, at?, label?, detail?, area?} or null"));
          }
          var pt=patch.composer.at?{x:patch.composer.at.x,y:patch.composer.at.y}:null;
          cuiCompAt={anchor:patch.composer.anchor,at:pt};
          wire.composer={anchor:{name:patch.composer.anchor,x:0.5,y:0.5},at:pt?{x:pt.x-(window.scrollX||0),y:pt.y-(window.scrollY||0)}:undefined,label:patch.composer.label||"",detail:patch.composer.detail||"",sendToClaude:patch.composer.sendToClaude};
        }
        cuiSyncPlaced();
        if(!Object.keys(wire).length)return Promise.resolve(cuiSnapshot());
        return caAsk({t:"ca-ui-set",patch:wire}).then(function(d){
          if(d.error)throw commentErr(d.error.code||"upstream_error",d.error.message);
          if(d.state)cuiState=d.state;
          return cuiSnapshot();
        });
      },
      focus:function(id,on){
        if(!alive())return Promise.reject(commentErr("invalid","this ui registration was released"));
        if(typeof id!=="string"||!id||(on!=="card"&&on!=="reply"))return Promise.reject(commentErr("invalid",'focus takes (id, "card" | "reply")'));
        return caAsk({t:"ca-ui-set",patch:{focus:{id:id,on:on}}}).then(function(d){return !!(d&&d.landed)});
      },
      domAnchor:caDomAnchor,
      release:function(){
        if(!alive())return;
        caCurrent=null;cui=null;caPlacedMap=null;cuiAt.clear();cuiLit.clear();cuiCompAt=null;
        caPost({t:"ca-reg",on:false});
      }
    });
  };
  return freeze(api);
})();
var pasteReq=0,pasteWait={};
function pasteErr(code,msg){var e=new Error(msg||code);e.name="PasteError";e.code=code;return e}
function onPasteMsg(d){
  var w=pasteWait[d.req];if(!w)return;delete pasteWait[d.req];clearTimeout(w.timer);
  if(d.error){w.no(pasteErr(d.error.code||"unavailable",d.error.message||"could not paste"));return}
  var raw=d.result,out={};
  if(raw&&typeof raw==="object"){
    if(typeof raw.text==="string"&&raw.text!=="")out.text=raw.text;
    if(raw.image instanceof Blob)out.image=raw.image;
    else if(raw.image&&raw.image.bytes)out.image=new Blob([raw.image.bytes],{type:raw.image.type||"image/png"});
    if(out.image&&typeof raw.imageAlt==="string"&&raw.imageAlt!=="")out.imageAlt=Array.from(raw.imageAlt).slice(0,250).join("");
  }
  if(out.text===undefined&&out.image===undefined){w.no(pasteErr("empty","nothing to paste"));return}
  w.yes(freeze(out));
}
var paste=freeze({read:function(){
  var parent=window.parent&&window.parent!==window?window.parent:null;
  if(!parent)return Promise.reject(pasteErr("unavailable","paste requires magpie's viewer"));
  var req=++pasteReq;
  return new Promise(function(res,rej){
    var timer=setTimeout(function(){delete pasteWait[req];rej(pasteErr("unavailable","the platform did not answer"))},130000);
    pasteWait[req]={yes:res,no:rej,timer:timer};
    try{parent.postMessage({source:"magpie-page",t:"paste-read",req:req},"*")}catch(e){clearTimeout(timer);delete pasteWait[req];rej(pasteErr("unavailable","can't reach the viewer shell"))}
  });
}});
var downloadWait={},downloadSeq=0;
function downloadErr(code,msg){var e=new Error(msg||code);e.name="DownloadsError";e.code=code;return e}
var DOWNLOAD_TYPES={gif:"image/gif",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",mp4:"video/mp4",webm:"video/webm",mov:"video/quicktime",txt:"text/plain;charset=utf-8",json:"application/json",md:"text/markdown;charset=utf-8",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",epub:"application/epub+zip",csv:"text/csv;charset=utf-8",ttf:"font/ttf",html:"text/html;charset=utf-8",svg:"image/svg+xml",pdf:"application/pdf",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",zip:"application/zip",fig:"application/octet-stream"};
function cleanDownloadName(n){
  n=n.replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,"").replace(/[\/\\:*?"<>|]/g,"_").replace(/\s+/g," ").trim().replace(/^\.+/,"");
  if(typeof TextEncoder==="function"){
    var enc=new TextEncoder();
    if(enc.encode(n).length>240){
      var dot=n.lastIndexOf("."),ext=dot>0?n.slice(dot):"",base=dot>0?n.slice(0,dot):n,chars=Array.from(base);
      while(chars.length&&enc.encode(chars.join("")+ext).length>240)chars.pop();
      n=chars.join("").trim()+ext;
    }
  }
  return n;
}
var downloads=freeze({
  save:function(o){
    if(!o||typeof o!=="object")return Promise.reject(downloadErr("bad_request","save takes {filename, data}"));
    if(o.request!==undefined)return Promise.reject(downloadErr("request_unknown","no export was asked of this page"));
    if(typeof o.filename!=="string"||o.filename.length>512)return Promise.reject(downloadErr("bad_request","filename is a string of at most 512 characters"));
    var name=cleanDownloadName(o.filename),dot=name.lastIndexOf("."),ext=dot>0?name.slice(dot+1).toLowerCase():"";
    if(!ext||!Object.prototype.hasOwnProperty.call(DOWNLOAD_TYPES,ext))return Promise.reject(downloadErr("rejected_extension","the extension is one of "+Object.keys(DOWNLOAD_TYPES).join(" ")));
    if(ext==="mov")return Promise.reject(downloadErr("not_signed","a mov is saved only with content credentials, which a page's own file has none of: offer mp4 or webm"));
    var d=o.data,blob=null;
    try{
      if(typeof d==="string")blob=new Blob([d],{type:DOWNLOAD_TYPES[ext]});
      else if(typeof Blob==="function"&&d instanceof Blob)blob=d.type===DOWNLOAD_TYPES[ext]?d:new Blob([d],{type:DOWNLOAD_TYPES[ext]});
      else if(typeof ArrayBuffer==="function"&&d instanceof ArrayBuffer)blob=new Blob([d.slice(0)],{type:DOWNLOAD_TYPES[ext]});
      else if(typeof ArrayBuffer==="function"&&ArrayBuffer.isView(d))blob=new Blob([new Uint8Array(d.buffer,d.byteOffset,d.byteLength).slice()],{type:DOWNLOAD_TYPES[ext]});
    }catch(e){return Promise.reject(downloadErr("bad_request","the data can't be read: "+e.message))}
    if(!blob||!blob.size)return Promise.reject(downloadErr("bad_request","data is a non-empty string, Blob, ArrayBuffer or view"));
    if(blob.size>64<<20)return Promise.reject(downloadErr("too_large","a file is at most 64 MiB"));
    var parent=window.parent&&window.parent!==window?window.parent:null;
    if(!parent)return Promise.reject(downloadErr("unavailable","files are saved from magpie's viewer: open the page in its own tab"));
    var req=++downloadSeq;
    return new Promise(function(yes,no){
      downloadWait[req]={yes:yes,no:no};
      try{parent.postMessage({source:"magpie-page",t:"save",req:req,filename:name,size:blob.size,blob:blob},"*")}catch(e){delete downloadWait[req];no(downloadErr("unavailable","can't reach the viewer shell"))}
    });
  }
});
var filesWait={},filesSeq=0,FILE_READ_MAX=25<<20,FILE_TEXT=12<<10;
var FILE_CODES={not_found:1,not_granted:1,changed:1,rate_limited:1,too_large:1,declined:1,bad_request:1,unavailable:1,capability_disabled:1,capability_removed:1,transform_error:1};
function filesErr(code,msg,more){
  var e=new Error(msg||code);e.name="FilesError";e.code=FILE_CODES[code]?code:"unavailable";
  if(more&&typeof more.retryAfterMs==="number"&&more.retryAfterMs>0)e.retryAfterMs=Math.min(more.retryAfterMs,60000);
  return e;
}
function viaFiles(m){
  var parent=window.parent&&window.parent!==window?window.parent:null;
  if(!parent)return Promise.reject(filesErr("capability_disabled","the page reads files in magpie's viewer: open it in its own tab"));
  var req=++filesSeq;
  return new Promise(function(res,rej){
    var timer=setTimeout(function(){delete filesWait[req];rej(filesErr("unavailable","magpie's viewer didn't answer"))},m.op==="download"?15*60000:130000);
    filesWait[req]=function(d){
      delete filesWait[req];clearTimeout(timer);
      if(d.error)rej(filesErr(String(d.error.code||"unavailable"),String(d.error.message||""),d.error));
      else res(d.result||{});
    };
    var msg={source:"magpie-page",t:"files",req:req,op:m.op};
    Object.keys(m).forEach(function(k){if(k!=="op")msg[k]=m[k]});
    try{parent.postMessage(msg,"*")}catch(e){delete filesWait[req];clearTimeout(timer);rej(filesErr("unavailable","can't reach the viewer shell"))}
  });
}
function filesPathArg(p,what){
  if(typeof p!=="string"||p.length>4096)throw filesErr("bad_request",what+" is a path string, as an entry gives it");
  return p;
}
function filesNum(v,what,most){
  if(v===undefined)return undefined;
  if(typeof v!=="number"||!isFinite(v)||v<0||Math.floor(v)!==v||v>most)throw filesErr("bad_request",what+" is a whole number from 0 to "+most);
  return v;
}
function filesList(o){
  try{
    if(o!==undefined&&(o===null||typeof o!=="object"))throw filesErr("bad_request","list takes {path, recursive, cursor}");
    o=o||{};
    var m={op:"list",path:o.path===undefined?"":filesPathArg(o.path,"path"),recursive:!!o.recursive};
    if(o.cursor!==undefined)m.cursor=filesPathArg(o.cursor,"cursor");
  }catch(e){return Promise.reject(e)}
  return viaFiles(m).then(function(j){
    var out={entries:(Array.isArray(j.entries)?j.entries:[]).map(function(e){return freeze({path:String(e.path),isDirectory:!!e.isDirectory,size:Number(e.size)||0})})};
    if(typeof j.cursor==="string"&&j.cursor)out.cursor=j.cursor;
    freeze(out.entries);return freeze(out);
  });
}
function filesRead(path,o){
  var m;
  try{
    if(o!==undefined&&(o===null||typeof o!=="object"))throw filesErr("bad_request","read's options are {offset, length}");
    o=o||{};
    m={op:"read",path:filesPathArg(path,"path"),offset:filesNum(o.offset,"offset",Number.MAX_SAFE_INTEGER),length:filesNum(o.length,"length",FILE_READ_MAX)};
    if(m.path==="")throw filesErr("bad_request","read takes a file's path");
  }catch(e){return Promise.reject(e)}
  return viaFiles(m).then(function(j){
    var b=j.bytes instanceof ArrayBuffer?new Uint8Array(j.bytes):new Uint8Array(0);
    return freeze({bytes:b,size:Number(j.size)||0,revision:String(j.revision||"")});
  });
}
function filesDownload(path){
  try{
    path=filesPathArg(path,"path");
    if(path==="")throw filesErr("bad_request","download takes a file's path");
  }catch(e){return Promise.reject(e)}
  return viaFiles({op:"download",path:path}).then(function(){return freeze({status:"saved"})});
}
function filesTools(){
  var listTool={name:"list_project_files",description:"Lists the files and folders of the project. path is a folder (omit it for the top level); recursive lists everything below it; cursor continues a list that said there is more.",inputSchema:{type:"object",properties:{path:{type:"string"},recursive:{type:"boolean"},cursor:{type:"string"}}},execute:function(input){
    input=input||{};
    return filesList({path:typeof input.path==="string"?input.path:undefined,recursive:!!input.recursive,cursor:typeof input.cursor==="string"&&input.cursor?input.cursor:undefined}).then(function(r){
      var lines=r.entries.map(function(e){return e.isDirectory?e.path+"/":e.path+" ("+e.size+" bytes)"});
      if(r.cursor)lines.push("(more: call again with cursor "+JSON.stringify(r.cursor)+")");
      return lines.join("\n")||"(empty)";
    });
  }};
  var readTool={name:"read_project_file",description:"Reads a text file of the project, about 12 KB at a time. offset is the byte to start at; the answer says where the next part starts.",inputSchema:{type:"object",properties:{path:{type:"string"},offset:{type:"integer",minimum:0}},required:["path"]},execute:function(input){
    input=input||{};
    var off=typeof input.offset==="number"&&input.offset>=0?Math.floor(input.offset):0;
    return filesRead(String(input.path||""),{offset:off,length:FILE_TEXT}).then(function(r){
      var b=r.bytes;
      for(var i=0;i<Math.min(b.length,8000);i++)if(b[i]===0)return "("+input.path+" isn't a text file: "+r.size+" bytes)";
      var end=b.length;
      if(off+end<r.size){
        var k=0;var j=end-1;
        while(j>=0&&k<3&&(b[j]&0xc0)===0x80){j--;k++}
        if(j>=0&&b[j]>=0xc0&&end-j<(b[j]>=0xf0?4:b[j]>=0xe0?3:2))end=j;
      }
      var text=new TextDecoder().decode(b.subarray(0,end));
      var next=off+end;
      return next<r.size?text+"\n("+(r.size-next)+" more bytes: call again with offset "+next+")":text;
    });
  }};
  return Promise.resolve(freeze([freeze(listTool),freeze(readTool)]));
}
var files=freeze({list:filesList,read:filesRead,download:filesDownload,asSampleTools:filesTools});
var MAN=[].concat(C.caps&&C.caps.mcp&&Array.isArray(C.caps.mcp.servers)?C.caps.mcp.servers:[],C.caps&&C.caps.mcp&&Array.isArray(C.caps.mcp.artifactServers)?C.caps.mcp.artifactServers:[]).filter(function(s){return s&&typeof s.server==="string"});
var mgrant={},mwait={},mreq=0,mnotes={},mcache={},mflights={},mwatches={},mwatchN=0;
var MDENIALS={not_in_manifest:1,needs_reauth:1,server_not_connected:1,blocked_by_policy:1,approval_required:1};
var MREPLY=130000,MWEEK=604800000,MGC=300000,MFLOOR=30000,MWATCHES=64,MINPUT=1<<20;
function mErr(code,message,more){
  var e=new Error(message||code);e.name="McpError";e.code=code;
  if(more)["server","retryable","retryAfterMs","result"].forEach(function(k){if(more[k]!==undefined)e[k]=more[k]});
  if(e.retryAfterMs>60000)e.retryAfterMs=60000;
  return e;
}
function mDeep(o){if(o&&typeof o==="object"&&!Object.isFrozen(o)){freeze(o);Object.keys(o).forEach(function(k){mDeep(o[k])})}return o}
function mGrants(g){
  if(!g||typeof g!=="object"||Array.isArray(g))return;
  var was=mgrant;mgrant={};
  Object.keys(g).forEach(function(k){if(g[k]==="granted"||g[k]==="denied")mgrant[k]=g[k]});
  Object.keys(was).concat(Object.keys(mgrant)).forEach(function(s){if(mgrant[s]==="denied"&&was[s]!=="denied")mDrop(s)});
}
function inManifest(server){for(var i=0;i<MAN.length;i++)if(MAN[i].server===server)return MAN[i];return null}
function viaMcp(m,signal){
  return Promise.resolve().then(function(){
    var parent=window.parent&&window.parent!==window?window.parent:null;
    if(!parent)throw mErr("capability_disabled","the page calls MCP tools in magpie's viewer: open it in its own tab");
    if(signal&&signal.aborted)throw mErr("cancelled","the call was cancelled",{server:m.server});
    var req=++mreq;
    return new Promise(function(res,rej){
      var timer=setTimeout(function(){end();rej(mErr("upstream_error","magpie's viewer didn't answer in "+(MREPLY/1000)+"s",{server:m.server}))},MREPLY);
      var onAbort=function(){end();try{parent.postMessage({source:"magpie-page",t:"mcp-cancel",req:req},"*")}catch(e){}rej(mErr("cancelled","the call was cancelled",{server:m.server}))};
      function end(){delete mwait[req];clearTimeout(timer);if(signal)signal.removeEventListener("abort",onAbort)}
      mwait[req]=function(d){
        end();
        if(d.error)rej(mErr(String(d.error.code||"upstream_error"),String(d.error.message||""),d.error));
        else res(d.result||{});
      };
      if(signal)signal.addEventListener("abort",onAbort);
      var msg={source:"magpie-page",t:"mcp",req:req};Object.keys(m).forEach(function(k){msg[k]=m[k]});
      try{parent.postMessage(msg,"*")}catch(e){delete mwait[req];clearTimeout(timer);rej(mErr("unavailable","can't reach the viewer shell"))}
    });
  });
}
function mcpFileArgsOK(){return !!(served&&(served.assets||served.files))}
function checkFileArg(fv){
  if(!mcpFileArgsOK())return "capability_disabled";
  if(typeof fv==="string"){
    if(!served.assets)return "capability_disabled";
    return fv.length>0&&fv.length<=256?"":"bad_request";
  }
  if(!fv||typeof fv!=="object"||Array.isArray(fv))return "bad_request";
  var hasAsset=typeof fv.asset==="string"&&fv.asset||typeof fv.assetId==="string"&&fv.assetId;
  var hasPath=typeof fv.path==="string"&&fv.path;
  if(!!hasAsset===!!hasPath)return "bad_request";
  if(hasAsset&&!served.assets)return "capability_disabled";
  if(hasPath&&!served.files)return "capability_disabled";
  if(fv.encoding!==undefined&&fv.encoding!=="utf8"&&fv.encoding!=="base64"&&fv.encoding!=="dataUrl")return "bad_request";
  return "";
}
function plainErr(v,depth){
  if(depth>100)return "bad_request";
  if(v===null||typeof v==="string"||typeof v==="boolean")return "";
  if(typeof v==="number")return isFinite(v)?"":"bad_request";
  if(typeof v!=="object")return "bad_request";
  var proto=Object.getPrototypeOf(v);
  if(Array.isArray(v)){if(proto!==Array.prototype)return "bad_request";for(var i=0;i<v.length;i++){var a=plainErr(v[i],depth+1);if(a)return a}return ""}
  if(proto!==Object.prototype&&proto!==null)return "bad_request";
  var ks=Object.keys(v);
  if(ks.length===1&&ks[0]==="$file")return checkFileArg(v.$file);
  for(var j=0;j<ks.length;j++){if(v[ks[j]]===undefined)continue;var b=plainErr(v[ks[j]],depth+1);if(b)return b}
  return "";
}
function inputOf(server,input){
  if(input===undefined||input===null)return {input:undefined,id:"{}"};
  var bad=plainErr(input,0);
  if(bad==="capability_disabled")return {err:mErr(bad,"file arguments aren't served here: send the bytes inline, as base64",{server:server})};
  if(bad||typeof input!=="object"||Array.isArray(input))return {err:mErr("bad_request","input is a plain JSON object",{server:server})};
  var s=JSON.stringify(input);
  if(new TextEncoder().encode(s).length>MINPUT)return {err:mErr("bad_request","input is at most 1 MiB as JSON",{server:server})};
  return {input:JSON.parse(s),id:canon(input)};
}
function canon(v){
  if(v===null||typeof v!=="object")return JSON.stringify(v);
  if(Array.isArray(v))return "["+v.map(function(x){return x===undefined?"null":canon(x)}).join(",")+"]";
  return "{"+Object.keys(v).filter(function(k){return v[k]!==undefined}).sort().map(function(k){return JSON.stringify(k)+":"+canon(v[k])}).join(",")+"}";
}
function mKeyOf(server,tool,id){return JSON.stringify([server,tool])+id}
function noteOf(server,tool){return mnotes[JSON.stringify([server,tool])]}
function note(server,tools){(tools||[]).forEach(function(t){if(t&&typeof t.name==="string"&&t.annotations&&typeof t.annotations==="object")mnotes[JSON.stringify([server,t.name])]=t.annotations})}
function mPolicy(server,tool,c,watch){
  if(c===false)return null;
  var n=noteOf(server,tool),ro=n?n.readOnlyHint:undefined;
  if(ro===false)return null;
  if(c&&typeof c==="object"){
    var gc=c.gcTime===undefined?MGC:Math.min(Number(c.gcTime)||0,MWEEK);
    if(!(gc>0))return null;
    var st=Math.min(Math.max(Number(c.staleTime)||0,0),gc);
    return {staleTime:st,gcTime:gc,refresh:!watch&&!!c.refresh};
  }
  if(ro===true||watch)return {staleTime:0,gcTime:MGC};
  return null;
}
function mDeliver(raw,cache){
  var r=JSON.parse(raw);
  if(!r||typeof r!=="object"||Array.isArray(r))return r;
  if(r.structuredContent!==undefined)r.payload=r.structuredContent;
  else{
    var first=Array.isArray(r.content)?r.content.filter(function(b){return b&&b.type==="text"&&typeof b.text==="string"})[0]:null;
    if(first){try{r.payload=JSON.parse(first.text)}catch(e){r.payload=first.text}}
  }
  if(cache)r.cache=cache;
  return r;
}
function mStore(key,server,tool,raw,p){
  var was=mcache[key];if(was)clearTimeout(was.timer);
  var e={server:server,tool:tool,raw:raw,at:Date.now(),staleTime:p.staleTime,gcTime:p.gcTime};
  e.timer=setTimeout(function(){if(mcache[key]===e)delete mcache[key]},p.gcTime);
  mcache[key]=e;mFeed(key,{type:"data",result:mDeliver(raw)});
}
function mDrop(server,tool,key){
  Object.keys(mcache).forEach(function(k){
    var e=mcache[k];
    if(server!==undefined&&e.server!==server||tool!==undefined&&e.tool!==tool||key!==undefined&&k!==key)return;
    clearTimeout(mcache[k].timer);delete mcache[k];
  });
}
function mFresh(key){var e=mcache[key];return e&&Date.now()-e.at<e.gcTime?e:null}
function mRun(server,tool,inp,key,copt,share,ask,signal,watch){
  var shared=share&&!signal;
  if(shared&&mflights[key])return mflights[key];
  var f=viaMcp({op:"call",server:server,tool:tool,input:inp.input,ask:ask,watch:!!watch},signal).then(function(j){
    if(j.annotations)note(server,[{name:tool,annotations:j.annotations}]);
    var r=j.result;
    if(r&&typeof r==="object"&&!Array.isArray(r))delete r.cache;
    var raw=JSON.stringify(r===undefined?null:r);
    var q=mPolicy(server,tool,copt,watch);
    if(q)mStore(key,server,tool,raw,q);
    return raw;
  },function(e){if(MDENIALS[e.code])mDrop(server);throw e});
  if(shared){mflights[key]=f;var clear=function(){if(mflights[key]===f)delete mflights[key]};f.then(clear,clear)}
  return f;
}
function badArgs(server,tool){
  if(typeof server!=="string"||!server||typeof tool!=="string"||!tool)return mErr("bad_request","server and tool are strings",{server:typeof server==="string"?server:undefined});
  return null;
}
function mRace(f,signal,server){
  return new Promise(function(res,rej){
    var onAbort=function(){rej(mErr("cancelled","the call was cancelled",{server:server}))};
    signal.addEventListener("abort",onAbort);
    f.then(function(v){signal.removeEventListener("abort",onAbort);res(v)},function(e){signal.removeEventListener("abort",onAbort);rej(e)});
  });
}
function callTool(server,tool,input,o){
  var bad=badArgs(server,tool);if(bad)return Promise.reject(bad);
  if(o!==undefined&&(o===null||typeof o!=="object"))return Promise.reject(mErr("bad_request","options are an object",{server:server}));
  o=o||{};
  if(o.cache!==undefined&&o.cache!==false&&(o.cache===null||typeof o.cache!=="object"))return Promise.reject(mErr("bad_request","cache is false or an object",{server:server}));
  var signal=o.signal;
  if(signal!==undefined&&!(signal&&typeof signal.aborted==="boolean"&&typeof signal.addEventListener==="function"))return Promise.reject(mErr("bad_request","signal is an AbortSignal",{server:server}));
  if(signal&&signal.aborted)return Promise.reject(mErr("cancelled","the call was cancelled",{server:server}));
  var inp=inputOf(server,input);if(inp.err)return Promise.reject(inp.err);
  var key=mKeyOf(server,tool,inp.id),p=mPolicy(server,tool,o.cache);
  if(p&&!p.refresh){var e=mFresh(key);if(e&&Date.now()-e.at<p.staleTime)return Promise.resolve().then(function(){return mDeliver(e.raw,{storedAt:e.at,revalidating:false})})}
  var share=!!p&&!p.refresh;
  var f=share&&signal&&mflights[key]?mRace(mflights[key],signal,server):mRun(server,tool,inp,key,o.cache,share,true,signal);
  return f.then(function(raw){return mDeliver(raw)});
}
function mFeed(key,ev){var w=mwatches[key];if(!w)return;w.list.slice().forEach(function(x){if(!x.gone)x.send(ev)})}
function mHear(handler){return function(ev){try{handler(ev)}catch(e){setTimeout(function(){throw e})}}}
function mRefetch(key){
  var w=mwatches[key];if(!w||!w.list.length)return;
  var x=w.list[0];w.last=Date.now();
  mRun(x.server,x.tool,x.inp,key,x.copt,true,false,null,true).then(null,function(e){mFeed(key,{type:"error",error:e})});
}
function mPoll(key){
  var w=mwatches[key];if(!w)return;
  clearTimeout(w.timer);w.timer=null;
  var every=0;w.list.forEach(function(x){if(x.every&&(!every||x.every<every))every=x.every});w.every=every;
  if(!every||document.hidden)return;
  w.timer=setTimeout(function(){mRefetch(key);mPoll(key)},Math.max(every-(Date.now()-(w.last||0)),0)||every);
}
if(typeof document!=="undefined"&&document&&typeof document.addEventListener==="function")document.addEventListener("visibilitychange",function(){
  Object.keys(mwatches).forEach(function(key){
    var w=mwatches[key];
    if(document.hidden){clearTimeout(w.timer);w.timer=null;return}
    if(w.every&&Date.now()-(w.last||0)>=w.every)mRefetch(key);
    mPoll(key);
  });
});
function watchTool(server,tool,input,handler,o){
  if(typeof handler!=="function")throw new TypeError("watchTool's handler is a function");
  var send=mHear(handler),gone=false;
  var fail=function(e){setTimeout(function(){if(!gone)send({type:"error",error:e})},0);return function(){gone=true}};
  var bad=badArgs(server,tool);if(bad)return fail(bad);
  if(o!==undefined&&(o===null||typeof o!=="object"))return fail(mErr("bad_request","options are an object",{server:server}));
  o=o||{};
  var n=noteOf(server,tool);
  if(n&&n.readOnlyHint===false)return fail(mErr("bad_request",tool+" declares it changes things: watch reads only, and call an action once with callTool",{server:server}));
  var inp=inputOf(server,input);if(inp.err)return fail(inp.err);
  if(mwatchN>=MWATCHES)return fail(mErr("bad_request","a page keeps at most "+MWATCHES+" watches: unsubscribe the ones it no longer shows",{server:server}));
  var key=mKeyOf(server,tool,inp.id),w=mwatches[key]||(mwatches[key]={list:[],timer:null,last:0,every:0});
  for(var i=0;i<w.list.length;i++)if(w.list[i].handler===handler)return fail(mErr("bad_request","this handler already watches this call",{server:server}));
  var copt=o.cache&&typeof o.cache==="object"?{staleTime:o.cache.staleTime,gcTime:o.cache.gcTime}:undefined;
  var p=mPolicy(server,tool,copt,true)||{staleTime:0,gcTime:MGC};
  var every=Number(o.refetchInterval)>0?Math.max(Number(o.refetchInterval),MFLOOR):0;
  var x={server:server,tool:tool,inp:inp,copt:copt,handler:handler,every:every,gone:false,send:function(ev){if(!x.gone)send(ev)}};
  w.list.push(x);mwatchN++;
  setTimeout(function(){
    if(x.gone)return;
    var e=mFresh(key),stale=!e||Date.now()-e.at>=p.staleTime;
    if(e)x.send({type:"data",result:mDeliver(e.raw,{storedAt:e.at,revalidating:stale})});
    if(stale)mRefetch(key);
    mPoll(key);
  },0);
  return function(){
    if(x.gone)return;x.gone=true;mwatchN--;w.list.splice(w.list.indexOf(x),1);
    if(!w.list.length){clearTimeout(w.timer);if(mwatches[key]===w)delete mwatches[key]}else mPoll(key);
  };
}
function invalidate(server,tool,input){
  if(server!==undefined&&typeof server!=="string"||tool!==undefined&&typeof tool!=="string")return Promise.reject(mErr("bad_request","server and tool are strings"));
  if(tool!==undefined&&server===undefined)return Promise.reject(mErr("bad_request","a tool needs its server"));
  var key;
  if(input!==undefined){
    if(server===undefined||tool===undefined)return Promise.reject(mErr("bad_request","an input needs its server and tool"));
    var inp=inputOf(server,input);if(inp.err)return Promise.reject(inp.err);
    key=mKeyOf(server,tool,inp.id);
  }
  mDrop(server,tool,key);
  Object.keys(mwatches).forEach(function(k){
    var x=mwatches[k].list[0];
    if(x&&(server===undefined||x.server===server)&&(tool===undefined||x.tool===tool)&&(key===undefined||k===key))mRefetch(k);
  });
  return Promise.resolve();
}
function listTools(server){
  if(server!==undefined&&typeof server!=="string")return Promise.reject(mErr("bad_request","server is a string"));
  var m={op:"list"};if(server!==undefined)m.server=server;
  return viaMcp(m).then(function(j){
    var out=(Array.isArray(j.servers)?j.servers:[]).map(function(s){
      var tools=(Array.isArray(s.tools)?s.tools:[]).map(function(t){
        var x={name:String(t.name),description:String(t.description||"")};
        if(t.annotations&&typeof t.annotations==="object")x.annotations=t.annotations;
        return x;
      });
      note(s.server,tools);
      var st=s.authStatus==="connected"||s.authStatus==="needs_reauth"?s.authStatus:"unknown";
      return {server:String(s.server),kind:"connector",authStatus:st,tools:tools};
    });
    var res={servers:out};
    if(server===undefined&&j.fileArgs===true)res.fileArgs=true;
    return mDeep(res);
  });
}
function describeTool(server,tool){
  var bad=badArgs(server,tool);if(bad)return Promise.reject(bad);
  return viaMcp({op:"describe",server:server,tool:tool}).then(function(j){note(server,[j]);return mDeep(j)});
}
var MNOT_TOOLS={then:1,toJSON:1};
function serverOf(name){
  if(typeof name!=="string"||!name)return Promise.reject(mErr("bad_request","name is a string"));
  return listTools(name).then(function(l){
    var s=l.servers.filter(function(x){return x.server===name})[0];
    if(s&&s.authStatus==="needs_reauth")throw mErr("needs_reauth",name+" needs signing in again in magpie's Library",{server:name});
    if(!s||!s.tools.length)throw mErr("server_not_connected","no MCP server named "+name+" can be reached from this page",{server:name});
    var h=Object.create(null);
    s.tools.forEach(function(t){
      if(MNOT_TOOLS[t.name]||t.name in Object.prototype||!/^[A-Za-z0-9_.-]+$/.test(t.name))return;
      h[t.name]=function(input,o){return callTool(name,t.name,input,o).then(function(r){return r&&r.payload!==undefined?r.payload:r})};
    });
    return freeze(h);
  });
}
function listResources(server){
  if(typeof server!=="string"||!server)return Promise.reject(mErr("bad_request","server is a string"));
  return viaMcp({op:"list_resources",server:server,ask:true}).then(function(j){return mDeep((j&&j.result)||{})});
}
function readResource(server,uri){
  if(typeof server!=="string"||!server||typeof uri!=="string"||!uri)return Promise.reject(mErr("bad_request","server and uri are strings"));
  return viaMcp({op:"read_resource",server:server,uri:uri,ask:true}).then(function(j){return mDeep((j&&j.result)||{})});
}
function listPrompts(server){
  if(typeof server!=="string"||!server)return Promise.reject(mErr("bad_request","server is a string"));
  return viaMcp({op:"list_prompts",server:server,ask:true}).then(function(j){return mDeep((j&&j.result)||{})});
}
function getPrompt(server,name,args){
  if(typeof server!=="string"||!server||typeof name!=="string"||!name)return Promise.reject(mErr("bad_request","server and prompt name are strings"));
  return viaMcp({op:"get_prompt",server:server,prompt:name,input:args||{},ask:true}).then(function(j){return mDeep((j&&j.result)||{})});
}
var mcpObj={callTool:callTool,watchTool:watchTool,invalidate:invalidate,listTools:listTools,server:serverOf,describeTool:describeTool};
Object.defineProperties(mcpObj,{
  listResources:{value:listResources,enumerable:false},
  readResource:{value:readResource,enumerable:false},
  listPrompts:{value:listPrompts,enumerable:false},
  getPrompt:{value:getPrompt,enumerable:false}
});
var mcp=freeze(mcpObj);
var DICT_REASONS={stopped:1,viewer_stopped:1,hidden:1,time_limit:1,not_granted:1,dismissed:1,unavailable:1,rate_limited:1,upstream_error:1};
var DICT_CJK=/[⺀-鿿가-힯豈-﫿＀-￯　-〿]/;
var dictState="idle",dictStart=null,dictNext=null,dictStops=[],dictLast="",dictSeq=0,dictOn={state:[],partial:[],final:[]};
function dictErr(code,msg,more){var e=new Error(msg||code);e.name="DictationError";e.code=code;if(more)Object.keys(more).forEach(function(k){e[k]=more[k]});return e}
function dictEmit(k,v){dictOn[k].slice().forEach(function(f){try{f(v)}catch(e){setTimeout(function(){throw e})}})}
function dictSub(k){
  return function(fn){
    if(typeof fn!=="function")throw dictErr("invalid_argument","pass a function");
    dictOn[k].push(fn);
    var off=function(){var i=dictOn[k].indexOf(fn);if(i>=0)dictOn[k].splice(i,1)};
    if(k==="state"&&dictState!=="idle"){var now=dictState;setTimeout(function(){if(dictOn.state.indexOf(fn)>=0&&dictState===now)fn(freeze({state:now}))},0)}
    return off;
  };
}
function dictFinal(text){
  if(dictState!=="listening"&&dictState!=="finishing")return;
  text=String(text||"").trim();
  if(!text)return;
  var a=dictLast.slice(-1),b=text.charAt(0);
  if(dictLast&&!/\s/.test(a)&&!DICT_CJK.test(a)&&!DICT_CJK.test(b)&&!/^[,.;:!?)\]}%'’"”]/.test(b))text=" "+text;
  dictLast=text;
  dictEmit("partial",freeze({text:""}));
  dictEmit("final",freeze({text:text}));
}
function dictSetState(d){
  var st=d.state;
  if(st!=="idle"&&st!=="starting"&&st!=="listening"&&st!=="finishing")return;
  if(st!=="idle"){
    if(st===dictState)return;
    dictState=st;
    dictEmit("state",freeze({state:st}));
    if(st==="listening"&&dictStart){var w=dictStart;dictStart=null;w.res()}
    return;
  }
  if(dictState==="idle")return;
  var reason=DICT_REASONS[d.reason]?d.reason:"upstream_error";
  dictState="idle";
  if(dictStart){
    var s=dictStart;dictStart=null;
    var code=(reason==="stopped"||reason==="viewer_stopped"||reason==="hidden"||reason==="time_limit")?"stopped":reason;
    s.rej(dictErr(code,d.message||("dictation ended: "+reason),{reason:reason}));
  }
  dictEmit("state",freeze({state:"idle",reason:reason}));
  dictStops.splice(0).forEach(function(f){try{f()}catch(e){}});
  if(dictNext){var n=dictNext;dictNext=null;dictBegin(n)}
}
function dictBegin(w){
  if(ttsReading)ttsEndReading(ttsReading,"interrupted");
  dictStart=w;
  dictSetState({state:"starting"});
  if(!window.parent||window.parent===window){
    dictSetState({state:"idle",reason:"unavailable",message:"the page takes dictation in magpie's viewer: open it in its own tab"});
    return;
  }
  try{window.parent.postMessage({source:"magpie-page",t:"dictation",req:w.req,op:"start",language:w.lang||""},"*")}
  catch(e){dictSetState({state:"idle",reason:"unavailable",message:"can't reach the viewer shell"})}
}
function onDictMsg(d){
  if(d.event==="partial"){dictEmit("partial",freeze({text:String(d.text||"")}));return}
  if(d.event==="final"){dictFinal(d.text);return}
  if(d.event==="state"||d.event==="idle"){
    if(d.event==="state")dictSetState({state:d.state});
    else dictSetState({state:"idle",reason:d.reason,message:d.message});
    return;
  }
}
var dictation=freeze({
  start:function(o){
    if(o!==undefined&&(!o||typeof o!=="object"))return Promise.reject(dictErr("invalid_argument","options are an object"));
    var lang=o&&o.language;
    if(lang!==undefined&&(typeof lang!=="string"||!/^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8}){0,4}$/.test(lang)))return Promise.reject(dictErr("invalid_argument","language is a BCP 47 tag such as \"es\" or \"es-MX\""));
    if(dictState==="listening")return Promise.resolve();
    if(dictState==="starting"&&dictStart)return dictStart.p;
    if(dictNext)return dictNext.p;
    var ua=navigator.userActivation;
    if(ua&&!ua.isActive)return Promise.reject(dictErr("no_gesture","call start() from the viewer's click or key press, before anything is awaited"));
    var w={lang:lang,req:++dictSeq};
    w.p=new Promise(function(res,rej){w.res=res;w.rej=rej});
    if(dictState==="finishing")dictNext=w;else dictBegin(w);
    return w.p;
  },
  stop:function(){
    if(dictNext){var n=dictNext;dictNext=null;n.rej(dictErr("stopped","stopped before it was listening",{reason:"stopped"}))}
    if(dictState==="idle")return Promise.resolve();
    var p=new Promise(function(res){dictStops.push(res)});
    if(dictState==="starting"&&(!window.parent||window.parent===window))dictSetState({state:"idle",reason:"stopped"});
    else{
      try{window.parent.postMessage({source:"magpie-page",t:"dictation",req:++dictSeq,op:"stop"},"*")}
      catch(e){dictSetState({state:"idle",reason:"stopped"})}
    }
    return p;
  },
  active:function(){return dictState!=="idle"},
  onPartial:dictSub("partial"),onFinal:dictSub("final"),onState:dictSub("state")
});
if(typeof window.addEventListener==="function")window.addEventListener("keydown",function(e){
  if(e.key!=="Escape"||(dictState!=="listening"&&dictState!=="finishing")||e.defaultPrevented)return;
  var t=e.target;if(t&&t.nodeType===1&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))return;
  try{window.parent.postMessage({source:"magpie-page",t:"dictation",req:++dictSeq,op:"stop",viewer:true},"*")}catch(_){}
});
var TVOICES=["buttery","airy","glassy","rounded"];
var TTS_LANGS=freeze(["en","zh","ja","ko","es","fr","de","it","pt","ru","ar","hi","nl","pl","sv","tr","vi","th","id","uk"]);
var ttsState="idle",ttsReading=null,ttsSeq=0,ttsWait={},ttsRate=1,ttsCoolUntil=0;
var ttsOn={state:[],line:[],position:[],sound:[]};
var ttsSoundState=null,ttsSoundWatch=null,ttsSoundSeq=0,ttsSoundWait={};
function ttsSoundUpdate(drawn,on){ttsSoundState=freeze({drawn:!!drawn,on:!!on});ttsEmit("sound",ttsSoundState)}
function ttsErr(code,msg,more){var e=new Error(msg||code);e.name="TTSError";e.code=code;if(more)Object.keys(more).forEach(function(k){e[k]=more[k]});return e}
function ttsEmit(k,v){ttsOn[k].slice().forEach(function(f){try{f(v)}catch(e){setTimeout(function(){throw e})}})}
function ttsSub(k){return function(fn){if(typeof fn!=="function")throw ttsErr("invalid_argument","pass a function");ttsOn[k].push(fn);return function(){var i=ttsOn[k].indexOf(fn);if(i>=0)ttsOn[k].splice(i,1)}}}
function ttsToShell(m){if(!window.parent||window.parent===window)return;m.source="magpie-page";m.t="tts";try{window.parent.postMessage(m,"*")}catch(e){}}
function ttsSetState(st,reason){if(st===ttsState&&!reason)return;ttsState=st;ttsToShell({op:"state",state:st,reason:reason||""});ttsEmit("state",freeze(reason?{state:st,reason:reason}:{state:st}))}
function ttsClampRate(r,why){if(r===undefined)return undefined;if(typeof r!=="number"||!isFinite(r))throw ttsErr("invalid_argument",why+" is a number, 1 being normal");return Math.min(1.5,Math.max(0.7,r))}
function ttsLinesOf(what,o){
  o=o===undefined?{}:o;
  if(!o||typeof o!=="object")throw ttsErr("invalid_argument","options are an object");
  var list=(typeof what==="string"||(what&&!Array.isArray(what)&&typeof what==="object"))?[what]:what;
  if(!Array.isArray(list)||!list.length||list.length>100)throw ttsErr("invalid_argument","speak takes text, a line {text}, or 1 to 100 lines");
  return list.map(function(l){
    if(typeof l==="string")l={text:l};
    if(!l||typeof l!=="object"||typeof l.text!=="string")throw ttsErr("invalid_argument","a line is {text, voice?, rate?, language?, id?}");
    var text=l.text.trim(),n=Array.from(text).length;
    if(!n||n>2000)throw ttsErr("invalid_argument","a line's text is 1 to 2,000 characters");
    var voice=l.voice!==undefined?l.voice:(o.voice!==undefined?o.voice:"buttery");
    if(TVOICES.indexOf(voice)<0)throw ttsErr("invalid_argument","voice is one of "+TVOICES.join(", "));
    var lang=l.language!==undefined?l.language:o.language;
    if(lang!==undefined&&(typeof lang!=="string"||!/^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8}){0,4}$/.test(lang)))throw ttsErr("invalid_argument","language is a tag such as en or pt-BR");
    if(l.id!==undefined&&(typeof l.id!=="string"||!l.id||l.id.length>64))throw ttsErr("invalid_argument","a line's id is a string of 1 to 64 characters");
    var rate=ttsClampRate(l.rate!==undefined?l.rate:o.rate,"rate");
    return {text:text,voice:voice,language:lang,id:l.id,rate:rate};
  });
}
function ttsGestureGate(){
  var ua=navigator.userActivation;
  if(ua&&!ua.hasBeenActive)return ttsErr("no_gesture","tts speaks once the viewer has clicked or typed in the page");
  var wait=ttsCoolUntil-Date.now();
  if(wait>0)return ttsErr("no_gesture","the viewer just stopped the reading",{retryAfterMs:wait});
  return null;
}
function ttsBusyGate(){return dictState!=="idle"?ttsErr("busy","the viewer is dictating"):null}
function ttsFetchLine(r,i){
  var line=r.lines[i];
  if(!line||line.audio)return line&&line.audio;
  var req=++ttsSeq;
  line.audio=new Promise(function(res){ttsWait[req]=function(d){delete ttsWait[req];res(d)};ttsToShell({op:"line",req:req,text:line.text,voice:line.voice,language:line.language||""})});
  return line.audio;
}
function ttsCallOf(r,lines){
  return new Promise(function(res,rej){
    var c={left:lines.length,ms:0,res:res,rej:rej};
    lines.forEach(function(l){l.call=c;r.lines.push(l)});
    r.calls.push(c);
  });
}
function ttsEndReading(r,reason,err){
  if(ttsReading!==r)return;
  ttsReading=null;
  clearTimeout(r.pauseTimer);
  if(r.el){try{r.el.pause();r.el.removeAttribute("src");r.el.load()}catch(e){}}
  if(r.url){try{URL.revokeObjectURL(r.url)}catch(e){}}
  try{document.removeEventListener("visibilitychange",r.onHide)}catch(e){}
  ttsWait={};
  r.calls.forEach(function(c){if(c.left>0)c.rej(err||ttsErr("stopped","the reading ended: "+reason,{reason:reason}))});
  ttsSetState("idle",reason);
}
function ttsViewerStop(){ttsCoolUntil=Date.now()+6000;if(ttsReading)ttsEndReading(ttsReading,"viewer_stopped")}
function onTtsMsg(d){
  if(d.event==="audio"||d.event==="error"){
    var w=ttsWait[d.req];if(!w)return;delete ttsWait[d.req];
    if(d.event==="audio"&&d.data){w.res({blob:new Blob([d.data],{type:d.mime||"audio/mpeg"})})}
    else{w.res({error:String(d.error||"upstream_error"),message:String(d.message||""),retryAfterMs:Number(d.retryAfterMs)||0})}
    return;
  }
  if(d.event==="stop"){ttsViewerStop();return}
  if(d.event==="sound"){ttsSoundUpdate(!!d.drawn,!!d.on);return}
  if(d.event==="soundDone"){
    var sw=ttsSoundWait[d.req];if(sw){delete ttsSoundWait[d.req];sw(!!d.drawn)}
    return;
  }
}
var ttsFailReasons={rate_limited:1,not_granted:1,unavailable:1,upstream_error:1};
function ttsPlayFrom(r,i){
  if(ttsReading!==r)return;
  if(i>=r.lines.length){ttsEndReading(r,"completed");return}
  var line=r.lines[i];
  Promise.resolve(ttsFetchLine(r,i)).then(function(d){
    if(ttsReading!==r)return;
    if(!d||d.error||typeof Blob==="undefined"||!(d.blob instanceof Blob)){
      var code=d&&ttsFailReasons[d.error]?d.error:"upstream_error";
      ttsEndReading(r,code,ttsErr(code,(d&&d.message)||"the line couldn't be read aloud",d&&d.retryAfterMs?{retryAfterMs:d.retryAfterMs}:null));
      return;
    }
    if(r.url){try{URL.revokeObjectURL(r.url)}catch(e){}}
    r.url=URL.createObjectURL(d.blob);
    var a=r.el;
    a.src=r.url;a.playbackRate=line.rate||ttsRate;
    a.onended=function(){
      if(ttsReading!==r)return;
      var c=line.call;
      if(c){c.ms+=Math.round((a.duration||a.currentTime||0)*1000);if(--c.left===0)c.res(freeze({playedMs:c.ms}))}
      ttsPlayFrom(r,i+1);
    };
    a.ontimeupdate=function(){if(ttsReading===r)ttsEmit("position",freeze({ms:Math.round((a.currentTime||0)*1000),line:i}))};
    a.onerror=function(){ttsEndReading(r,"upstream_error",ttsErr("upstream_error","the audio couldn't be played"))};
    var p=a.play();
    (p&&p.then?p:Promise.resolve()).then(function(){
      if(ttsReading!==r)return;
      if(r.paused){a.pause();return}
      ttsSetState("speaking");
      ttsEmit("line",freeze(line.id!==undefined?{line:i,id:line.id}:{line:i}));
      ttsFetchLine(r,i+1);
    },function(e){
      if(ttsReading!==r)return;
      if(e&&e.name==="NotAllowedError")ttsEndReading(r,"interrupted",ttsErr("no_gesture","the browser wants a click in the page before it plays sound"));
      else ttsEndReading(r,"interrupted",ttsErr("upstream_error","the audio couldn't be played"));
    });
  });
}
function ttsStartReading(lines){
  var r={lines:[],calls:[],el:null,paused:false};
  var p=ttsCallOf(r,lines);
  ttsReading=r;
  ttsSetState("starting");
  if(!served.tts){setTimeout(function(){ttsEndReading(r,"unavailable",ttsErr("unavailable","the page reads aloud in magpie's viewer: open it in its own tab"))},0);return p}
  try{r.el=new Audio();r.el.preload="auto"}catch(e){setTimeout(function(){ttsEndReading(r,"unavailable",ttsErr("unavailable","this browser cannot play audio"))},0);return p}
  r.onHide=function(){if(document.visibilityState==="hidden")ttsEndReading(r,"hidden")};
  if(typeof document.addEventListener==="function")document.addEventListener("visibilitychange",r.onHide);
  setTimeout(function(){if(ttsReading===r)ttsPlayFrom(r,0)},0);
  return p;
}
var tts=freeze({
  speak:function(what,o){
    var lines;try{lines=ttsLinesOf(what,o)}catch(e){return Promise.reject(e)}
    var g=ttsBusyGate()||ttsGestureGate();if(g)return Promise.reject(g);
    if(ttsReading)ttsEndReading(ttsReading,"replaced");
    return ttsStartReading(lines);
  },
  add:function(what,o){
    var lines;try{lines=ttsLinesOf(what,o)}catch(e){return Promise.reject(e)}
    if(!ttsReading){var g=ttsBusyGate()||ttsGestureGate();if(g)return Promise.reject(g);return ttsStartReading(lines)}
    return ttsCallOf(ttsReading,lines);
  },
  stop:function(){if(ttsReading)ttsEndReading(ttsReading,"stopped");return Promise.resolve()},
  pause:function(){
    var r=ttsReading;if(!r||r.paused)return Promise.resolve();
    r.paused=true;try{r.el.pause()}catch(e){}
    r.pauseTimer=setTimeout(function(){ttsEndReading(r,"time_limit")},5*60*1000);
    ttsSetState("paused");return Promise.resolve();
  },
  resume:function(){
    var r=ttsReading;if(!r||!r.paused)return Promise.resolve();
    r.paused=false;clearTimeout(r.pauseTimer);
    if(r.el&&r.el.src&&!r.el.ended){var p=r.el.play();if(p&&p.catch)p.catch(function(){ttsEndReading(r,"interrupted",ttsErr("no_gesture","the browser wants a click in the page before it plays sound"))})}
    ttsSetState(r.el&&r.el.src?"speaking":"starting");return Promise.resolve();
  },
  setRate:function(rate){try{ttsRate=ttsClampRate(rate,"rate")}catch(e){return Promise.reject(e)}if(ttsReading&&ttsReading.el)ttsReading.el.playbackRate=ttsRate;return Promise.resolve(ttsRate)},
  active:function(){return Promise.resolve(ttsState!=="idle")},
  voices:function(){return Promise.resolve(freeze(TVOICES.map(function(v){return freeze({id:v,default:v==="buttery"})})))},
  languages:function(){return Promise.resolve(freeze(TTS_LANGS))},
  soundButton:function(el,opts){
    if(el!==null&&!(typeof Element==="function"&&el instanceof Element))return Promise.reject(ttsErr("invalid_argument","soundButton() takes an element or null"));
    var tone=opts&&typeof opts==="object"?opts.tone:undefined;
    if(tone!==undefined&&tone!=="light"&&tone!=="dark")return Promise.reject(ttsErr("invalid_argument","tone must be \"light\" or \"dark\""));
    if(ttsSoundWatch!==null){clearInterval(ttsSoundWatch);ttsSoundWatch=null}
    var rectOf=function(){
      var r=el&&el.isConnected?el.getBoundingClientRect():null;
      return r&&r.width>0&&r.height>0?{x:r.x,y:r.y,w:r.width,h:r.height,tone:tone}:null;
    };
    var last=JSON.stringify(rectOf());
    if(!window.parent||window.parent===window)return Promise.resolve(false);
    var req=++ttsSoundSeq;
    return new Promise(function(res){
      ttsSoundWait[req]=function(drawn){
        delete ttsSoundWait[req];
        if(drawn&&el!==null){
          ttsSoundWatch=setInterval(function(){
            var r=rectOf(),cur=JSON.stringify(r);
            if(cur!==last){last=cur;ttsToShell({op:"soundRect",rect:r})}
          },100);
        }
        res(!!drawn);
      };
      ttsToShell({op:"soundButton",req:req,rect:rectOf()});
    });
  },
  mute:function(){
    if(ttsReading)ttsEndReading(ttsReading,"stopped");
    ttsToShell({op:"mute"});
    ttsSoundUpdate(!!(ttsSoundState&&ttsSoundState.drawn),false);
    return Promise.resolve();
  },
  onSound:function(fn){
    if(typeof fn!=="function")throw new TypeError("handler must be a function");
    ttsOn.sound.push(fn);
    var alive=true;
    Promise.resolve().then(function(){
      if(alive&&ttsSoundState!==null)try{fn(ttsSoundState)}catch(e){setTimeout(function(){throw e})}
    });
    return function(){alive=false;var i=ttsOn.sound.indexOf(fn);if(i>=0)ttsOn.sound.splice(i,1)};
  },
  onState:ttsSub("state"),onLine:ttsSub("line"),onPosition:ttsSub("position")
});
if(typeof window.addEventListener==="function")window.addEventListener("keydown",function(e){
  if(e.key!=="Escape"||!ttsReading||e.defaultPrevented)return;
  var t=e.target;if(t&&t.nodeType===1&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))return;
  ttsViewerStop();
});
// -- sample（模型抽样：页面自带提示词/工具/图片，走网关号池） -----------------
var sampleLim={prompt:262144,images:8,imageInput:20000000,imageSide:10000,imagePixels:64e6,imageTarget:1.2e6,imageOut:5<<20,tools:32,rounds:8,toolResult:32768,toolTime:150000,gcMost:864e5};
var sampleTypes=["image/jpeg","image/png","image/webp","image/gif"];
var sampleTiers=["default","complex","quick"];
var sampleImages=!!(C.caps&&C.caps.sample&&C.caps.sample.images);
var sampleWebSearch=(function(){var ws=C.caps&&C.caps.sample&&C.caps.sample.webSearch;if(ws===true)return 5;if(ws&&typeof ws==="object"&&!Array.isArray(ws)){var n=ws.maxSearches===undefined?5:Number(ws.maxSearches);if(Math.floor(n)===n&&n>=1&&n<=20)return n}return null})();
function sampleErr(code,message,text,extra){var e={code:code,message:message||code};if(text)e.text=text;if(extra&&extra.reason)e.reason=extra.reason;return freeze(e)}
function samplePlain(v){if(!v||typeof v!=="object")return false;var p=Object.getPrototypeOf(v);return p===Object.prototype||p===null}
function sampleBare(t){return String(t||"").split(";")[0].trim().toLowerCase()}
function sampleBlob(v){return typeof Blob==="function"&&v instanceof Blob||v&&typeof v==="object"&&typeof v.size==="number"&&typeof v.arrayBuffer==="function"}
function sampleTurns(input){
  var turns=[];
  if(typeof input==="string"){if(!input.trim())throw sampleErr("invalid_request","the input is empty");turns.push({role:"user",content:input})}
  else if(Array.isArray(input)){
    if(!input.length)throw sampleErr("invalid_request","the input has no turns");
    input.forEach(function(t,i){
      if(!samplePlain(t)||(t.role!=="user"&&t.role!=="assistant"))throw sampleErr("invalid_request","turn "+i+" is {role: \"user\" | \"assistant\", content}");
      if(typeof t.content!=="string"||!t.content.trim())throw sampleErr("invalid_request","turn "+i+"'s content is a string with text in it");
      var last=turns[turns.length-1];
      if(last&&last.role===t.role)last.content+="\n\n"+t.content;
      else turns.push({role:t.role,content:t.content});
    });
    if(turns[0].role!=="user"||turns[turns.length-1].role!=="user")throw sampleErr("invalid_request","the turns start and end on a user turn");
  } else throw sampleErr("invalid_request","the input is a string or a list of {role, content} turns");
  var n=0,enc=typeof TextEncoder==="function"?new TextEncoder():null;
  turns.forEach(function(t){n+=enc?enc.encode(t.content).length:t.content.length*2});
  if(n>sampleLim.prompt)throw sampleErr("prompt_too_large","the input is "+Math.ceil(n/1024)+" KiB; a call takes at most 256 KiB");
  return turns;
}
function sampleOpts(o,verbJSON){
  if(o==null)o={};
  if(!samplePlain(o))throw sampleErr("invalid_request","options is an object");
  var out={body:{json:verbJSON},tools:null,images:null,onText:null,signal:null};
  if(o.onText!==undefined&&typeof o.onText!=="function")throw sampleErr("invalid_request","onText is a function");
  out.onText=o.onText;
  if(o.signal!==undefined&&!(typeof AbortSignal==="function"&&o.signal instanceof AbortSignal))throw sampleErr("invalid_request","signal is an AbortSignal");
  out.signal=o.signal;
  if(o.modelTier!==undefined){
    if(o.modelTier!=="inherit"&&sampleTiers.indexOf(o.modelTier)<0)throw sampleErr("invalid_request","modelTier is \"default\", \"complex\" or \"quick\"");
    out.body.modelTier=o.modelTier==="inherit"?"default":o.modelTier;
  }
  if(o.model!==undefined){if(typeof o.model!=="string")throw sampleErr("invalid_request","model is a string");out.body.model=o.model}
  if(o.effort!==undefined){
    if(["low","medium","high"].indexOf(o.effort)>=0)out.body.effort=o.effort;
    else console.warn("claude.use(\"sample\"): effort is low, medium or high; "+JSON.stringify(o.effort)+" is left out");
  }
  if(o.webSearch!==undefined){if(o.webSearch===true&&sampleWebSearch!==null)out.body.webSearch=true;else if(o.webSearch)console.warn("claude.use(\"sample\"): webSearch ignored"+(sampleWebSearch!==null?"":" (not declared)"))}
  if(o.fast!==undefined){
    if(o.fast!=="off"&&o.fast!=="auto")throw sampleErr("invalid_request","fast is \"off\" or \"auto\"");
    out.body.fast=o.fast;
  }
  if(o.tools!==undefined){
    if(!Array.isArray(o.tools))throw sampleErr("invalid_request","tools is a list");
    if(o.tools.length>sampleLim.tools)throw sampleErr("invalid_request","a call offers at most "+sampleLim.tools+" tools");
    var names={};
    out.tools={};
    out.body.tools=o.tools.map(function(t,i){
      if(!samplePlain(t))throw sampleErr("invalid_request","tools["+i+"] is {name, description, inputSchema?, execute}");
      if(typeof t.name!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(t.name)||names[t.name])throw sampleErr("invalid_request","tools["+i+"]'s name is 1-128 of A-Z a-z 0-9 _ -, unique in the list");
      names[t.name]=true;
      if(typeof t.description!=="string"||!t.description.trim()||t.description.length>1024)throw sampleErr("invalid_request","tools["+i+"] ("+t.name+") needs a description of at most 1 KB");
      if(typeof t.execute!=="function")throw sampleErr("invalid_request","tools["+i+"] ("+t.name+")'s execute is a function");
      var schema;
      if(t.inputSchema!==undefined){
        var s;try{s=JSON.stringify(t.inputSchema)}catch(e){s=""}
        if(!samplePlain(t.inputSchema)||t.inputSchema.type!=="object"||!s||s.length>4096)throw sampleErr("invalid_request","tools["+i+"] ("+t.name+")'s inputSchema is a JSON Schema of type object, at most 4 KB");
        schema=t.inputSchema;
      }
      out.tools[t.name]=t.execute;
      return {name:t.name,description:t.description,inputSchema:schema};
    });
    if(!o.tools.length){out.tools=null;delete out.body.tools}
  }
  var cache=o.cache;
  if(cache!==undefined){
    if(out.tools&&cache!==false)throw sampleErr("invalid_request","a call with tools isn't cached: leave cache out");
    if(cache===false)out.body.cache={off:true};
    else if(cache===true)out.body.cache={};
    else if(samplePlain(cache)){
      if(cache.gcTime!==undefined&&!(typeof cache.gcTime==="number"&&cache.gcTime>=0))throw sampleErr("invalid_request","cache.gcTime is a number of milliseconds");
      if(cache.refresh!==undefined&&typeof cache.refresh!=="boolean")throw sampleErr("invalid_request","cache.refresh is true or false");
      out.body.cache={gcTime:cache.gcTime===undefined?0:Math.min(Math.round(cache.gcTime),sampleLim.gcMost),refresh:!!cache.refresh};
    } else throw sampleErr("invalid_request","cache is true, false or {gcTime, refresh}");
  }
  if(out.tools)out.body.cache={off:true};
  if(o.images!==undefined){
    if(!Array.isArray(o.images))throw sampleErr("invalid_request","images is a list of Blobs");
    if(o.images.length){
      if(!sampleImages)throw sampleErr("images_unavailable","the page doesn't declare {sample: {images: true}}");
      if(o.images.length>sampleLim.images)throw sampleErr("image_rejected","a call carries at most "+sampleLim.images+" images");
      o.images.forEach(function(b,i){
        if(!sampleBlob(b))throw sampleErr("invalid_request","images["+i+"] is a Blob");
        if(sampleTypes.indexOf(sampleBare(b.type))<0)throw sampleErr("image_rejected","images["+i+"] is "+(b.type||"of no type")+"; an image is JPEG, PNG, WebP or GIF");
        if(!b.size||b.size>sampleLim.imageInput)throw sampleErr("image_rejected","images["+i+"] is "+(b.size?"over 20 MB":"empty"));
      });
      out.images=o.images.slice();
    }
  }
  return out;
}
function sampleBlobB64(b){
  return new Promise(function(res,rej){
    var r=new FileReader();
    r.onload=function(){var s=String(r.result);res(s.slice(s.indexOf(",")+1))};
    r.onerror=function(){rej(r.error)};
    r.readAsDataURL(b);
  });
}
function sampleImage(b,i){
  var t=sampleBare(b.type);
  var fail=function(m){return sampleErr("image_rejected","images["+i+"] "+m)};
  if(typeof createImageBitmap!=="function"||typeof document==="undefined")return Promise.reject(fail("can't be read in this browser"));
  return createImageBitmap(b,{imageOrientation:"from-image"}).catch(function(){throw fail("isn't an image this browser reads")}).then(function(bm){
    var w=bm.width,h=bm.height;
    if(!w||!h)throw fail("is empty");
    if(w>sampleLim.imageSide||h>sampleLim.imageSide||w*h>sampleLim.imagePixels)throw fail("is "+w+"×"+h+"; an image is at most 10,000 px a side and 64 megapixels");
    var k=Math.min(1,Math.sqrt(sampleLim.imageTarget/(w*h)));
    if(k===1&&b.size<=sampleLim.imageOut&&t!=="image/gif"){
      if(bm.close)bm.close();
      return sampleBlobB64(b).then(function(d){return {type:t,data:d}});
    }
    var cw=Math.max(1,Math.round(w*k)),ch=Math.max(1,Math.round(h*k));
    var cv=document.createElement("canvas");cv.width=cw;cv.height=ch;
    cv.getContext("2d").drawImage(bm,0,0,cw,ch);
    if(bm.close)bm.close();
    var out=t==="image/jpeg"?"image/jpeg":t==="image/webp"?"image/webp":"image/png";
    var enc=function(type,q){return new Promise(function(res){cv.toBlob(res,type,q)})};
    return enc(out,0.85).then(function(o){
      if(o&&o.type===out&&o.size<=sampleLim.imageOut)return o;
      return enc("image/jpeg",0.85);
    }).then(function(o){
      if(!o||o.size>sampleLim.imageOut)throw fail("is too large once downsized");
      return sampleBlobB64(o).then(function(d){return {type:sampleBare(o.type),data:d}});
    });
  });
}
function sampleParse(text){
  var t=text.trim();
  try{return {ok:true,v:JSON.parse(t)}}catch(e){}
  var fences=t.match(/\x60\x60\x60[A-Za-z0-9_-]*\s*\n([\s\S]*?)\n?\x60\x60\x60/g);
  if(fences&&fences.length===1){
    var m=/\x60\x60\x60[A-Za-z0-9_-]*\s*\n([\s\S]*?)\n?\x60\x60\x60/.exec(fences[0]);
    try{return {ok:true,v:JSON.parse(m[1].trim())}}catch(e){}
  }
  var i=t.search(/[{[]/),j=Math.max(t.lastIndexOf("}"),t.lastIndexOf("]"));
  if(i>=0&&j>i){try{return {ok:true,v:JSON.parse(t.slice(i,j+1))}}catch(e){}}
  return {ok:false};
}
function sampleRound(body,ctl,on){
  return fetch(C.api+"/sample",{method:"POST",body:JSON.stringify(body),headers:{"Content-Type":"text/plain"},cache:"no-store",signal:ctl.signal})
    .then(function(r){
      if(!r.ok||!r.body||!/ndjson/.test(r.headers.get("Content-Type")||"")){
        return r.json().catch(function(){return {error:{code:r.status===429?"rate_limited":"upstream_error",message:"magpie answered "+r.status}}}).then(function(j){
          var e=(j&&j.error)||{code:"upstream_error",message:"magpie answered "+r.status};
          throw sampleErr(e.code||"upstream_error",e.message,"",e);
        });
      }
      var reader=r.body.getReader(),dec=new TextDecoder(),buf="",end=null;
      function line(l){
        if(!l.trim())return;
        var m;
        try{m=JSON.parse(l)}catch(e){return}
        if(m.text)on(m.text);
        else if(m.end)end=m.end;
        else if(m.error)throw sampleErr(m.error.code||"upstream_error",m.error.message,"",m.error);
      }
      function pump(){
        return reader.read().then(function(x){
          if(x.done){
            buf+=dec.decode();
            line(buf);
            if(!end)throw sampleErr("upstream_error","the answer ended before it finished");
            return end;
          }
          buf+=dec.decode(x.value,{stream:true});
          var k;
          while((k=buf.indexOf("\n"))>=0){var l=buf.slice(0,k);buf=buf.slice(k+1);line(l)}
          return pump();
        });
      }
      return pump();
    },function(e){
      if(ctl.signal.aborted)throw e;
      throw sampleErr("upstream_error","magpie can't be reached: "+e.message);
    });
}
function sampleToolResult(id,v,err){
  var s;
  if(err)s="Error: "+(err&&err.message?err.message:String(err));
  else if(typeof v==="string")s=v;
  else{try{s=JSON.stringify(v===undefined?null:v)}catch(e){s="Error: the tool's result isn't JSON: "+e.message;err=true}}
  if(s.length>sampleLim.toolResult){s="Error: the tool's result is over 32 KB; return less";err=true}
  return {type:"tool_result",tool_use_id:id,content:s,is_error:!!err};
}
function runSample(input,o,verbJSON){
  var turns,opts;
  try{turns=sampleTurns(input);opts=sampleOpts(o,verbJSON)}catch(e){return Promise.reject(e)}
  if(opts.signal&&opts.signal.aborted)return Promise.reject(sampleErr("cancelled","the call was cancelled before it started"));
  var ctl=new AbortController(),settled=false,text="",roundText="";
  var stop=function(){ctl.abort()};
  if(opts.signal)opts.signal.addEventListener("abort",stop);
  var said=function(delta){
    if(settled||!delta)return;
    if(!roundText&&text)delta="\n\n"+delta;
    roundText+=delta;
    text+=delta;
    if(opts.onText){try{opts.onText({text:text,delta:delta})}catch(e){setTimeout(function(){throw e})}}
  };
  var finish=function(){settled=true;if(opts.signal)opts.signal.removeEventListener("abort",stop);ctl.abort()};
  var cancelled=function(){return sampleErr("cancelled","the call was cancelled",text)};
  return Promise.resolve().then(function(){
    if(!opts.images)return null;
    return Promise.all(opts.images.map(sampleImage));
  }).then(function(ims){
    if(ctl.signal.aborted)throw cancelled();
    var msgs=turns.slice(),round=0;
    function next(){
      var body=Object.assign({t:C.token,messages:msgs,last:round===sampleLim.rounds-1},opts.body);
      if(ims)body.images=ims;
      roundText="";
      return sampleRound(body,ctl,said).then(function(end){
        var uses=(end.content||[]).filter(function(b){return b.type==="tool_use"});
        if(end.stop!=="tool_use"||!opts.tools||!uses.length||body.last)return end;
        msgs=msgs.concat([{role:"assistant",content:end.content}]);
        var tc=new AbortController(),timer=setTimeout(function(){tc.abort()},sampleLim.toolTime);
        var off=function(){tc.abort()};
        ctl.signal.addEventListener("abort",off);
        return Promise.all(uses.map(function(u){
          var fn=opts.tools[u.name];
          if(!fn)return sampleToolResult(u.id,null,new Error("there is no tool named "+u.name));
          return new Promise(function(res){res(fn(u.input||{},{signal:tc.signal}))}).then(function(v){return sampleToolResult(u.id,v)},function(e){return sampleToolResult(u.id,null,e||new Error("the tool failed"))});
        })).then(function(results){
          clearTimeout(timer);
          ctl.signal.removeEventListener("abort",off);
          tc.abort();
          if(ctl.signal.aborted)throw cancelled();
          msgs=msgs.concat([{role:"user",content:results}]);
          round++;
          return next();
        });
      });
    }
    return next();
  }).then(function(end){
    var out=text;
    finish();
    if(end.stop==="refusal")throw sampleErr("refused","the model declined to answer");
    if(!out.trim())throw sampleErr("empty_completion","the model's answer was empty");
    var res={text:out,truncated:!!end.truncated,modelTierApplied:end.tier||"default"};
    if(end.model)res.modelApplied=end.model;
    if(!verbJSON)return freeze(res);
    if(res.truncated)throw sampleErr("invalid_json","the answer was cut off before its JSON ended",out);
    var p=sampleParse(out);
    if(!p.ok)throw sampleErr("invalid_json","the answer isn't JSON",out);
    return p.v;
  },function(e){
    var was=ctl.signal.aborted&&!settled;
    finish();
    if(was||e&&e.name==="AbortError")throw cancelled();
    if(e&&e.code&&!e.text&&text)throw sampleErr(e.code,e.message,text,e);
    throw e&&e.code?e:sampleErr("upstream_error",e&&e.message?e.message:String(e),text);
  });
}
var sample=function(input,opts){return runSample(input,opts,false)};
sample.json=function(input,opts){return runSample(input,opts,true)};
sample.limits=function(){
  var l={maxPromptBytes:sampleLim.prompt,tools:freeze({maxCount:sampleLim.tools}),modelTiers:freeze(sampleTiers.slice())};
  if(sampleImages)l.images=freeze({maxCount:sampleLim.images,maxInputBytes:sampleLim.imageInput,mediaTypes:freeze(sampleTypes.slice())});
  if(sampleWebSearch!==null)l.webSearch=freeze({maxSearches:sampleWebSearch});
  return Promise.resolve(freeze(l));
};
freeze(sample);
// -- trace ----------------------------------------------------------------
var setTraceInspect=function(){};
function traceFail(error,e){
  if(error)error(e);
  else if(typeof reportError==="function")reportError(e);
  else setTimeout(function(){throw e},0);
}
var trace=(function makeTrace(){
  var SYM_PLACES=Symbol.for("claude.places");
  var SYM_TRACED=Symbol.for("claude.traced");
  var evalFn=function(v,arg){return typeof v==="function"?v(arg):v};
  var flatten=function(v){
    if(v&&v.call&&!v.later)return flatten(v());
    var arr=v&&v.records!==undefined?v.records:v;
    if(Array.isArray(arr)){
      var out=[];
      arr.forEach(function(x){out=out.concat(flatten(x))});
      return out;
    }
    return v&&!v.onInspect?[v]:[];
  };
  var isInspecting=function(){return !!(document.documentElement&&typeof document.documentElement.hasAttribute==="function"&&document.documentElement.hasAttribute("data-inspecting"))};
  var placed=function(x){var p=window[SYM_PLACES];return (p&&typeof p.placed==="function"?p.placed(x):null)||{}};
  var pathOfRef=function(x){
    if(!x)return "";
    if(x.ref||(x.path&&x.get)){
      var p=window[SYM_PLACES];
      return (p&&typeof p.path==="function"?p.path(x):null)||(x.ref||x).path;
    }
    return x.path!==undefined?x.path:x;
  };
  function resolveList(kind,items,fieldSpec){
    var fields=flatten(fieldSpec),list=flatten(items);
    var extra=list.length>200&&!list[200][SYM_TRACED]?list.splice(200):[];
    var out=[];
    list.forEach(function(it){
      if(it[SYM_TRACED]){
        var v=it.valueOf();
        var hasOther=Object.keys(v).some(function(k){return !/^(from|writes|code)$/.test(k)});
        if((v.code&&v.code.trim)||hasOther)out.push(it);
        else out=out.concat(evalFn(v[kind]||v.from||[]));
        return;
      }
      var p=pathOfRef(it);
      if(typeof p==="string"&&p.trim()){
        (fields.length?fields:[undefined]).forEach(function(f){
          out.push(Object.assign({path:p,field:f},placed(it)));
        });
      }else if(p&&typeof p.code==="string"&&p.code.trim()){
        out.push(p);
      }else{
        out.push({label:"Not traced"});
      }
    });
    if(extra.length){
      var firstPath=String(pathOfRef(extra[0])||"");
      out.push(Object.assign({path:firstPath.slice(0,firstPath.lastIndexOf("/")+1),label:extra.length+" more"},placed(extra[0])));
    }
    return out;
  }
  var ATTRS=["from","writes","label","value","props","code","draft","at"].map(function(k){
    return {
      k:k,
      enumerable:true,
      get:function(){
        try{
          var v=evalFn(this.valueOf()[k]);
          if(v===undefined)v=null;
          if(k==="code"&&v&&v.stack){
            return JSON.stringify(String(v.stack).replace(/\?\S*(?=:\d+:\d+)/g,"").split(/[\s(@)]/).filter(function(s){return /:\d+:\d+$/.test(s)}).slice(2,5));
          }
          return JSON.stringify(k==="code"&&v!==null?[].concat(v):v);
        }catch(e){traceFail(null,e);return "null"}
      }
    };
  });
  function TraceNode(parent,kind,target,fieldSpec,dp,df){
    this._p=parent;
    this._k=kind;
    this._t=target;
    this._f=fieldSpec;
    this._err=null;
    var pathVal=dp!==undefined?dp:parent&&parent["data-path"];
    var fieldVal=df!==undefined?df:parent&&parent["data-field"];
    if(typeof pathVal==="string"&&pathVal.trim()){
      this["data-path"]=pathVal;
      if(fieldVal)this["data-field"]=String(fieldVal);
    }
    if(parent&&isInspecting()){
      this._err=new Error();
      for(var i=0;i<ATTRS.length;i++){
        if(this[SYM_TRACED](ATTRS[i].k))Object.defineProperty(this,"data-trace-"+ATTRS[i].k,ATTRS[i]);
      }
    }
  }
  TraceNode.prototype[SYM_TRACED]=function(k,tgt){
    tgt=tgt!==undefined?tgt:this._t;
    if(k==="code"||k===this._k)return true;
    if(!this._k&&placed(tgt)[k])return true;
    if(this._k==="with"&&tgt&&(tgt[SYM_TRACED]?tgt[SYM_TRACED](k):tgt[k]!==undefined))return true;
    return !!(this._p&&this._p[SYM_TRACED](k));
  };
  TraceNode.prototype.shows=function(target,field){
    var p=target&&pathOfRef(target);
    if(field&&(field.map||field.call))return new TraceNode(this,"from",target,field);
    if(target&&typeof p==="string"&&p.trim())return new TraceNode(this,"",target,0,p,field==null?null:field);
    return new TraceNode(this,"with",p&&typeof p.code==="string"&&p.code.trim()?p:null,0);
  };
  TraceNode.prototype.from=function(src,field){return new TraceNode(this,"from",src,field)};
  TraceNode.prototype.writes=function(dst,field){return new TraceNode(this,"writes",dst,field)};
  TraceNode.prototype.with=function(extra){
    var dp=extra&&extra["data-path"];
    return new TraceNode(this,"with",extra&&!extra.onInspect?extra:null,0,dp,dp?(extra["data-field"]==null?null:extra["data-field"]):undefined);
  };
  TraceNode.prototype.on=function(el){
    if(!el||el.canvas){if(el&&typeof el.trace==="function")el.trace(this);return el}
    if(typeof el.setAttribute==="function"){
      if(el.trace){
        for(var oldK in el.trace)if(Object.prototype.hasOwnProperty.call(el.trace,oldK)&&!(oldK in this))el.removeAttribute(oldK);
      }
      for(var k in this)if(k.indexOf("data-")===0)el.setAttribute(k,this[k]);
    }else if(!el.trace&&!this._err){
      this._err=new Error();
    }
    el.trace=this;
    return el;
  };
  TraceNode.prototype.valueOf=function(arg){
    var k=this._k;
    var base=this._p?this._p.valueOf(arg):{};
    var own=null;
    if(k==="with"){
      var r=evalFn(this._t,arg);
      own=r&&typeof r.valueOf==="function"?r.valueOf(arg):r;
    }else if(k){
      own={};
      var self=this;
      own[k]=function(){return resolveList(k,self._t,self._f)};
    }
    var merged=Object.assign({},base,own||{});
    ["from","writes"].forEach(function(fk){
      if(base[fk]&&own&&own[fk])merged[fk]=function(){return [].concat(evalFn(base[fk]),evalFn(own[fk]))};
    });
    if(!k){
      merged.path=this["data-path"];
      merged.field=this["data-field"];
      Object.assign(merged,placed(this._t));
    }
    if(this._err&&(!merged.code||merged.code.stack))merged.code=this._err;
    return merged;
  };
  TraceNode.prototype.toJSON=function(){
    var v=this.valueOf();
    ["from","writes","props"].forEach(function(k){if(v[k]!==undefined)v[k]=evalFn(v[k])});
    if(v.code&&v.code.stack)delete v.code;
    return JSON.parse(JSON.stringify(v));
  };
  TraceNode.prototype[Symbol.toPrimitive]=function(){
    var t=!this._err&&isInspecting()?new TraceNode(this,"with",0,0):this;
    var out="";
    for(var k in t){
      if(k.indexOf("data-")===0){
        out+=" "+k+"='"+String(t[k]).replace(/['&<]/g,function(ch){return "&#"+ch.charCodeAt(0)+";"})+"'";
      }
    }
    return out;
  };
  var traceTip=null,traceStyle=null,traceMove=null;
  setTraceInspect=function(on){
    var root=document.documentElement;
    if(!root)return;
    if(!on){
      if(typeof root.removeAttribute==="function")root.removeAttribute("data-inspecting");
      if(traceMove){document.removeEventListener("pointermove",traceMove,true);traceMove=null}
      if(traceStyle){if(typeof traceStyle.remove==="function")traceStyle.remove();traceStyle=null}
      if(traceTip){if(typeof traceTip.remove==="function")traceTip.remove();traceTip=null}
      return;
    }
    root.setAttribute("data-inspecting","1");
    if(!traceStyle){
      traceStyle=document.createElement("style");
      traceStyle.setAttribute("data-magpie-trace-ui","1");
      traceStyle.textContent="[data-path],[data-trace-from],[data-trace-writes],[data-trace-label]{outline:1.5px dashed #0a84ff!important;outline-offset:2px!important;cursor:help!important}#__magpie_trace_tip{position:fixed;z-index:2147483647;pointer-events:none;max-width:340px;padding:8px 10px;border-radius:var(--radius-lg,8px);background:#121418;color:#f5f7fa;font:11.5px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;box-shadow:var(--shadow-elevation-xl);white-space:pre-wrap;word-break:break-word;display:none}:root{--shadow-elevation-xl:${ELEVATION_CSS.xl}}";
      (document.head||root).appendChild(traceStyle);
    }
    if(!traceTip){
      traceTip=document.createElement("div");
      traceTip.id="__magpie_trace_tip";
      traceTip.setAttribute("data-magpie-trace-ui","1");
      (document.body||root).appendChild(traceTip);
    }
    if(!traceMove){
      traceMove=function(ev){
        if(!traceTip)return;
        var cur=ev.target,hit=null;
        while(cur&&cur.nodeType===1){
          if(cur.trace||(cur.hasAttribute&&(cur.hasAttribute("data-path")||cur.hasAttribute("data-trace-from")||cur.hasAttribute("data-trace-writes")||cur.hasAttribute("data-trace-label")))){
            hit=cur;
            break;
          }
          cur=cur.parentElement;
        }
        if(!hit){traceTip.style.display="none";return;}
        var info={};
        if(hit.trace&&typeof hit.trace.toJSON==="function"){
          try{info=hit.trace.toJSON()}catch(_){}
        }
        ["data-path","data-field","data-trace-label","data-trace-from","data-trace-writes"].forEach(function(attr){
          var val=hit.getAttribute&&hit.getAttribute(attr);
          if(val!=null&&info[attr]===undefined)info[attr]=val;
        });
        var lines=[];
        if(info.label||info["data-trace-label"])lines.push("label: "+(info.label||info["data-trace-label"]));
        if(info.path||info["data-path"])lines.push("path: "+(info.path||info["data-path"])+(info.field||info["data-field"]?"."+(info.field||info["data-field"]):""));
        if(info.from)lines.push("from: "+(typeof info.from==="string"?info.from:JSON.stringify(info.from)));
        if(info.writes)lines.push("writes: "+(typeof info.writes==="string"?info.writes:JSON.stringify(info.writes)));
        if(!lines.length)lines.push(JSON.stringify(info));
        traceTip.textContent=lines.join("\n");
        traceTip.style.display="block";
        var x=Math.min(window.innerWidth-356,Math.max(8,ev.clientX+14));
        var y=Math.min(window.innerHeight-140,Math.max(8,ev.clientY+14));
        traceTip.style.left=x+"px";
        traceTip.style.top=y+"px";
      };
      document.addEventListener("pointermove",traceMove,true);
    }
  };
  var rootNode=new TraceNode(null,"with",0,0);
  return freeze({
    shows:rootNode.shows.bind(rootNode),
    from:rootNode.from.bind(rootNode),
    writes:rootNode.writes.bind(rootNode),
    with:rootNode.with.bind(rootNode),
    on:function(el){return new TraceNode(rootNode,"with",0,0).on(el)},
    canvas:function(el,info){if(el)el.inspect=Object.assign({},el.inspect,info)},
    inspecting:isInspecting,
    onInspect:function(fn){
      if(typeof fn!=="function")throw new TypeError("onInspect takes a function");
      var cur=isInspecting(),el=document.documentElement;
      var mo=el&&typeof MutationObserver==="function"?new MutationObserver(function(){
        var next=isInspecting();
        if(next!==cur){cur=next;fn(next)}
      }):null;
      if(mo)mo.observe(el,{attributeFilter:["data-inspecting"]});
      return function(){if(mo)mo.disconnect()};
    },
    toString:function(){return ""}
  });
})();

// -- reads ----------------------------------------------------------------
var readsAliases=new Set();
(function(){
  var rc=C.caps&&C.caps.reads;
  if(!rc||typeof rc!=="object")return;
  if(Array.isArray(rc.aliases))rc.aliases.forEach(function(a){if(typeof a==="string"&&a)readsAliases.add(a)});
  if(rc.sources&&typeof rc.sources==="object"){
    if(Array.isArray(rc.sources))rc.sources.forEach(function(it){if(it&&typeof it.alias==="string"&&it.alias)readsAliases.add(it.alias)});
    else Object.keys(rc.sources).forEach(function(k){if(k)readsAliases.add(k)});
  }
})();
var readsStreams=new Map();
function readsErr(code,msg){return mkErr("DbError",code,msg)}
function readsDeepFreeze(o){
  if(!o||typeof o!=="object")return o;
  if(!Object.isFrozen(o))Object.freeze(o);
  Object.keys(o).forEach(function(k){readsDeepFreeze(o[k])});
  return o;
}
function readsCall(alias,op,body){
  var p={t:C.token,alias:alias,op:op};
  for(var k in body)if(Object.prototype.hasOwnProperty.call(body,k))p[k]=body[k];
  return post("reads",p);
}
function readsParentOf(p){return p.slice(0,p.lastIndexOf("/"))}
function readsMeta(pending){return freeze({fromCache:false,hasPendingWrites:!!pending})}
function readsDocSnap(id,d,pending){
  var data=d?readsDeepFreeze(d.data):undefined;
  return freeze({id:id,exists:!!d,data:function(){return data},metadata:readsMeta(pending)});
}
function readsKey(d){return d?d.version+"@"+d.updated:""}
function readsQuerySnap(docs,changes){
  var all=changes||freeze(docs.map(function(d,i){return freeze({type:"added",doc:d,oldIndex:-1,newIndex:i})}));
  return freeze({docs:freeze(docs),size:docs.length,empty:!docs.length,docChanges:function(){return all},metadata:readsMeta(false)});
}
function readsFail(error,e){
  if(error)error(e);
  else if(typeof reportError==="function")reportError(e);
  else setTimeout(function(){throw e},0);
}
function readsReader(read,error){
  var l={busy:false,again:false,dead:false};
  l.refresh=function(){
    if(l.dead)return;
    if(l.busy){l.again=true;return}
    l.busy=true;
    read().then(function(){
      l.busy=false;
      if(l.again){l.again=false;l.refresh()}
    },function(e){
      l.busy=false;
      if(l.dead)return;
      if(e&&e.code==="unavailable"){l.again=false;return}
      l.dead=true;
      readsFail(error,e);
    });
  };
  return l;
}
function readsListen(alias,l,error){
  var entry=readsStreams.get(alias);
  if(!entry){
    entry={es:null,poll:null,listeners:new Set()};
    readsStreams.set(alias,entry);
    var notify=function(paths){
      Array.from(entry.listeners).forEach(function(x){if(!paths||x.touches(paths))x.refresh()});
    };
    if(typeof EventSource==="function"&&!C.shared){
      entry.es=new EventSource(C.api+"/_api/reads/events?t="+encodeURIComponent(C.token)+"&alias="+encodeURIComponent(alias));
      entry.es.onmessage=function(e){
        var m;
        try{m=JSON.parse(e.data)}catch(_){return}
        if(m&&m.error){
          var err=readsErr(m.error.code||"unavailable",m.error.message||"source unavailable");
          Array.from(entry.listeners).forEach(function(x){
            x.dead=true;
            entry.listeners.delete(x);
            readsFail(x.error,err);
          });
          return;
        }
        notify(Array.isArray(m&&m.paths)?m.paths:null);
      };
      entry.es.onopen=function(){if(entry.poll){clearInterval(entry.poll);entry.poll=null}notify(null)};
      entry.es.onerror=function(){if(!entry.poll)entry.poll=setInterval(function(){notify(null)},30000)};
    }else{
      entry.poll=setInterval(function(){notify(null)},5000);
    }
  }
  l.error=error;
  entry.listeners.add(l);
  l.refresh();
  return function(){
    l.dead=true;
    entry.listeners.delete(l);
    if(!entry.listeners.size){
      if(entry.es){entry.es.close();entry.es=null}
      if(entry.poll){clearInterval(entry.poll);entry.poll=null}
      readsStreams.delete(alias);
    }
  };
}
function makeReadsSource(alias){
  function rDocRef(path){
    checkPath(path,true);
    var id=path.slice(path.lastIndexOf("/")+1);
    return freeze({
      id:id,path:path,
      get:function(){return readsCall(alias,"get",{path:path}).then(function(j){return readsDocSnap(id,j.doc,false)})},
      onSnapshot:function(next,error){
        if(typeof next!=="function")throw new TypeError("reads onSnapshot requires a handler function");
        var lastKey=null,l;
        l=readsReader(function(){
          return readsCall(alias,"get",{path:path}).then(function(j){
            if(l.dead)return;
            var k=readsKey(j.doc);
            if(k===lastKey)return;
            lastKey=k;
            next(readsDocSnap(id,j.doc,false));
          });
        },error);
        l.touches=function(paths){return paths.indexOf(path)>=0};
        return readsListen(alias,l,error);
      },
      collection:function(sub){return rCollRef(path+"/"+readsCheckSegs(sub))}
    });
  }
  function rQuery(coll,q){
    function run(){
      if(q.orderBy.length>1)return Promise.reject(readsErr("invalid_argument","a query has at most one orderBy"));
      var o=q.orderBy[0]||{},lim=q.limit;
      if(lim!==undefined&&(typeof lim!=="number"||lim!==Math.floor(lim)||lim<1||lim>1000)){
        return Promise.reject(readsErr("invalid_argument","a limit is 1 to 1000"));
      }
      return readsCall(alias,"query",{collection:coll,where:q.where,orderBy:o.field||"",desc:!!o.desc,limit:lim||0}).then(function(j){return j.docs||[]});
    }
    return {
      where:function(field,op,value){return rQuery(coll,Object.assign({},q,{where:q.where.concat([{field:String(field),op:String(op),value:value}])}))},
      orderBy:function(field,dir){return rQuery(coll,Object.assign({},q,{orderBy:q.orderBy.concat([{field:String(field),desc:dir==="desc"}])}))},
      limit:function(n){return rQuery(coll,Object.assign({},q,{limit:n}))},
      get:function(){return run().then(function(docs){return readsQuerySnap(docs.map(function(d){return readsDocSnap(d.id,d,false)}),null)})},
      onSnapshot:function(next,error){
        if(typeof next!=="function")throw new TypeError("reads onSnapshot requires a handler function");
        var prev=null,byPath=new Map(),l;
        l=readsReader(function(){
          return run().then(function(docs){
            if(l.dead)return;
            var now=new Map(),changed=!prev||prev.docs.length!==docs.length;
            var snaps=docs.map(function(d,i){
              var k=readsKey(d),was=byPath.get(d.path);
              var s=was&&was.k===k?was.s:readsDocSnap(d.id,d,false);
              now.set(d.path,{k:k,s:s,i:i});
              if(!prev||prev.docs[i]!==s)changed=true;
              return s;
            });
            if(!changed)return;
            var changes=[];
            byPath.forEach(function(v,p){if(!now.has(p))changes.push(freeze({type:"removed",doc:v.s,oldIndex:v.i,newIndex:-1}))});
            now.forEach(function(v,p){
              var was=byPath.get(p);
              if(!was)changes.push(freeze({type:"added",doc:v.s,oldIndex:-1,newIndex:v.i}));
              else if(was.s!==v.s||was.i!==v.i)changes.push(freeze({type:"modified",doc:v.s,oldIndex:was.i,newIndex:v.i}));
            });
            byPath=now;
            prev=readsQuerySnap(snaps,freeze(changes));
            next(prev);
          });
        },error);
        l.touches=function(paths){return paths.some(function(p){return readsParentOf(p)===coll})};
        return readsListen(alias,l,error);
      }
    };
  }
  function rCollRef(path){
    checkPath(path,false);
    return freeze(Object.assign({},rQuery(path,{where:[],orderBy:[]}),{
      path:path,
      doc:function(id){
        if(typeof id!=="string"||!id)throw new TypeError("reads collection.doc(): a document id must be a string");
        return rDocRef(path+"/"+readsCheckSegs(id));
      }
    }));
  }
  return freeze({
    doc:function(p){return rDocRef(checkPath(p,true))},
    collection:function(p){return rCollRef(checkPath(p,false))}
  });
}
function readsCheckSegs(p){
  if(typeof p!=="string")throw new TypeError("a path is a string");
  return p;
}
var reads=freeze({
  source:function(alias){
    var a=String(alias);
    if(!readsAliases.has(a))throw new TypeError('reads source(): "'+a+'" is not an alias this artifact declared');
    return makeReadsSource(a);
  }
});

var embedCfg=(C.caps&&C.caps.embed&&typeof C.caps.embed==="object")?C.caps.embed:{};
var embedPins=Array.isArray(embedCfg.pins)?embedCfg.pins.filter(function(p){return p&&typeof p==="object"&&typeof p.path==="string"&&p.path.trim()}).map(function(p){return Object.assign({},p)}):[];
var embedBase=(C.home||(C.api||"").replace(/[^/]+\/_api$/,"")).replace(/[^/]+\/$/,"");
var embedSelfId=(function(){if(C.id)return String(C.id);var m=/(?:^|\/a\/)([a-z2-7]{26})(?:@\d+)?(?:\/|$)/.exec(String(C.home||C.api||""));return m?m[1]:""})();
var embedChain=[],embedDepth=0,embedChildInput=null;
try{
  var embWin=JSON.parse(String(window.name||"{}"));
  if(embWin&&Array.isArray(embWin.__magpie_embed_chain))embedChain=embWin.__magpie_embed_chain;
  if(embWin&&typeof embWin.__magpie_embed_depth==="number")embedDepth=embWin.__magpie_embed_depth;
  if(embWin&&embWin.__magpie_embed_input!==undefined)embedChildInput=deepFreeze(embWin.__magpie_embed_input);
}catch(_){}
var embedRefRe=/(?:^|\/a\/)([a-z2-7]{26}|[a-z2-7]{16})(?:@(\d+))?(?:\/|$)/;
function parseEmbedRef(raw){
  if(typeof raw!=="string")return null;
  var s=raw.split("#")[0].split("?")[0].trim(),m=embedRefRe.exec(s);
  if(!m)return null;
  return {id:m[1],version:m[2]?Number(m[2]):0};
}
function embedIsCyclic(id){if(!id)return false;return id===embedSelfId||embedChain.indexOf(id)>=0||embedDepth>=4}
function embedURL(ref){var base=embedBase||"/a/";if(base.charAt(base.length-1)!=="/")base+="/";return base+ref.id+(ref.version>0?"@"+ref.version:"")+"/"}
var embedInputFns=new Set();
var embedChildTakes={scrolls:false,drags:false};
var inEmbedFrame=embedDepth>0;
function embedReport(e){setTimeout(function(){throw e})}
if(window.parent!==window){
  if(typeof window.addEventListener==="function"){
    window.addEventListener("message",function(e){
      if(e.source!==window.parent||!e.data||typeof e.data!=="object")return;
      if(e.data.__frame_embed_init&&typeof e.data.__frame_embed_init==="object"){
        var init=e.data.__frame_embed_init;
        inEmbedFrame=true;
        if(typeof init.depth==="number")embedDepth=init.depth;
        if(Array.isArray(init.chain))embedChain=init.chain;
        if(init.takes&&typeof init.takes==="object"){embedChildTakes.scrolls=!!init.takes.scrolls;embedChildTakes.drags=!!init.takes.drags}
        if(init.input!==undefined){
          embedChildInput=deepFreeze(init.input);
          embedInputFns.forEach(function(fn){try{fn(embedChildInput)}catch(x){embedReport(x)}});
        }
      }
      if(Object.prototype.hasOwnProperty.call(e.data,"__frame_embed_input")){
        inEmbedFrame=true;
        embedChildInput=e.data.__frame_embed_input===undefined?null:deepFreeze(e.data.__frame_embed_input);
        embedInputFns.forEach(function(fn){try{fn(embedChildInput)}catch(x){embedReport(x)}});
      }
      if(e.data.__frame_embed_takes&&typeof e.data.__frame_embed_takes==="object"){
        inEmbedFrame=true;
        embedChildTakes.scrolls=!!e.data.__frame_embed_takes.scrolls;embedChildTakes.drags=!!e.data.__frame_embed_takes.drags;
      }
    });
    window.addEventListener("keydown",function(e){
      if(!inEmbedFrame||!e||typeof e.key!=="string")return;
      if(e.key==="Escape"||e.metaKey||e.ctrlKey){try{window.parent.postMessage({__frame_embed_key:e.key},"*")}catch(_){}}
    });
    window.addEventListener("wheel",function(e){
      if(!inEmbedFrame||(!embedChildTakes.scrolls&&!e.ctrlKey))return;
      var w=Math.max(1,window.innerWidth||1),h=Math.max(1,window.innerHeight||1);
      var payload={x:e.clientX/w,y:e.clientY/h,deltaX:e.deltaX,deltaY:e.deltaY};
      try{window.parent.postMessage(e.ctrlKey?{__frame_embed_zoom:payload}:{__frame_embed_pan:payload},"*")}catch(_){}
    },{passive:true});
  }
  try{window.parent.postMessage({__frame_embed_hello:true},"*")}catch(_){}
}
var EMBED_MAX_LIVE=16,embedLivePool=[];
function embedPoolAdd(entry){
  var idx=embedLivePool.indexOf(entry);if(idx>=0)embedLivePool.splice(idx,1);
  embedLivePool.push(entry);
  while(embedLivePool.length>EMBED_MAX_LIVE){
    var oldest=embedLivePool.shift();
    if(oldest&&oldest!==entry&&typeof oldest.park==="function")oldest.park();
  }
}
function embedPoolRemove(entry){var idx=embedLivePool.indexOf(entry);if(idx>=0)embedLivePool.splice(idx,1)}
var embedPicRoots=new WeakMap(),embedPicFrames=new Map(),embedPicOffscreen=new Set(),embedPicIO=null;
function embedEnsurePicIO(){
  if(embedPicIO||typeof IntersectionObserver!=="function")return embedPicIO;
  embedPicIO=new IntersectionObserver(function(entries){
    for(var i=0;i<entries.length;i++){
      var el=entries[i].target,fr=embedPicFrames.get(el);
      embedPicOffscreen.delete(el);
      if(!fr)continue;
      var sr=embedPicRoots.get(el);
      if(entries[i].isIntersecting){if(sr&&!fr.parentNode)sr.appendChild(fr)}
      else if(fr.parentNode){embedPicOffscreen.add(el)}
    }
    if(embedPicOffscreen.size>12){
      var excess=Array.from(embedPicOffscreen).slice(0,embedPicOffscreen.size-12);
      for(var j=0;j<excess.length;j++){
        embedPicOffscreen.delete(excess[j]);
        var oldFr=embedPicFrames.get(excess[j]);
        if(oldFr&&oldFr.parentNode)oldFr.remove();
      }
    }
  },{rootMargin:"200px"});
  return embedPicIO;
}
function embedPicture(el,linkOrId){
  var ref=typeof linkOrId==="string"?parseEmbedRef(linkOrId):null;
  if(typeof HTMLElement==="undefined"||!(el instanceof HTMLElement)||!ref){
    var err=new TypeError("picture needs an element and an artifact's link or id.");err.code="invalid";return Promise.reject(err);
  }
  if(embedIsCyclic(ref.id)){
    var cerr=new TypeError("picture cannot embed a cyclic artifact.");cerr.code="invalid";return Promise.reject(cerr);
  }
  var sr=embedPicRoots.get(el)||el.shadowRoot;
  if(!sr){
    try{sr=el.attachShadow({mode:"open"})}catch(e){
      var serr=new TypeError("picture needs an element of its own, with no shadow root.");serr.code="invalid";return Promise.reject(serr);
    }
  }
  embedPicRoots.set(el,sr);
  var st=document.createElement("style");
  st.textContent=":host{display:block;position:relative;overflow:hidden;min-height:150px}iframe{position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:inherit;pointer-events:none;color-scheme:light}";
  sr.replaceChildren(st,document.createElement("slot"));
  var fr=document.createElement("iframe");
  fr.setAttribute("sandbox","allow-scripts");
  fr.inert=true;
  fr.referrerPolicy="no-referrer";
  fr.setAttribute("aria-label",el.title||"Artifact preview");
  fr.name=JSON.stringify({__magpie_embed_depth:embedDepth+1,__magpie_embed_chain:embedChain.concat(embedSelfId?[embedSelfId]:[]),__magpie_embed_picture:true});
  fr.src=embedURL(ref)+"#picture_"+ref.id;
  embedPicFrames.set(el,fr);
  var io=embedEnsurePicIO();
  if(io){io.unobserve(el);io.observe(el)}else{sr.appendChild(fr)}
  return Promise.resolve(freeze({
    remove:function(){
      if(embedPicFrames.get(el)===fr){
        embedPicFrames.delete(el);
        embedPicOffscreen.delete(el);
        if(embedPicIO)embedPicIO.unobserve(el);
        fr.remove();
        st.remove();
      }
    }
  }));
}
function embedRender(el,target){
  if(typeof HTMLElement==="undefined"||!(el instanceof HTMLElement)){
    var bad=new TypeError("render needs an element.");bad.code="invalid";return Promise.reject(bad);
  }
  var status={status:"loading"},statusFns=new Set(),msgFns=new Set(),keyFns=new Set(),zoomFns=new Set(),msgBuf=[];
  var root=el.shadowRoot||el.attachShadow({mode:"open"});
  var iframe=null,chipEl=null,gone=false,curRefKey="",takesSpec=null,zoomEnabled=true,lastInput;
  var poolEntry={park:function(){if(gone||!iframe)return;try{iframe.remove()}catch(_){}iframe=null;setStatus("fallback","over_cap")}};
  function setStatus(st,reason){
    status=reason?{status:st,reason:reason}:{status:st};
    statusFns.forEach(function(fn){try{fn(Object.assign({},status))}catch(e){embedReport(e)}});
  }
  function extractTarget(t){
    if(typeof t==="string")return t;
    if(t&&typeof t==="object"){
      if(typeof t.slug==="string")return t.slug;
      if(typeof t.id==="string")return t.id;
      if(typeof t.url==="string")return t.url;
      if(t.input&&typeof t.input==="object"){
        if(typeof t.input.slug==="string")return t.input.slug;
        if(typeof t.input.id==="string")return t.input.id;
        if(typeof t.input.url==="string")return t.input.url;
      }
    }
    return "";
  }
  function extractInput(t){
    if(!t||typeof t!=="object")return undefined;
    if(t.input&&typeof t.input==="object")return t.input;
    if(t.data!==undefined)return t.data;
    return undefined;
  }
  function sendTakes(){
    if(iframe&&iframe.contentWindow&&takesSpec){
      try{iframe.contentWindow.postMessage({__frame_embed_takes:takesSpec},"*")}catch(_){}
    }
  }
  function sendInput(val){
    if(iframe&&iframe.contentWindow&&val!==undefined){
      try{iframe.contentWindow.postMessage({__frame_embed_input:val},"*")}catch(_){}
    }
  }
  function onWinMsg(e){
    if(!iframe||e.source!==iframe.contentWindow||!e.data||typeof e.data!=="object")return;
    if(e.data.__frame_embed_hello===true){
      try{iframe.contentWindow.postMessage({__frame_embed_init:{depth:embedDepth+1,chain:embedChain.concat(embedSelfId?[embedSelfId]:[]),input:lastInput,takes:takesSpec}},"*")}catch(_){}
    }
    if(typeof e.data.__frame_embed_emit==="string"){
      try{
        var parsed=JSON.parse(e.data.__frame_embed_emit);
        if(msgFns.size===0){if(msgBuf.length<64)msgBuf.push(parsed)}
        else msgFns.forEach(function(fn){try{fn(parsed)}catch(x){embedReport(x)}});
      }catch(_){}
    }
    if(e.data.__frame_embed_child&&typeof e.data.__frame_embed_child.height==="number"&&e.data.__frame_embed_child.height>0){
      try{iframe.style.height=Math.ceil(e.data.__frame_embed_child.height)+"px"}catch(_){}
    }
    if(typeof e.data.__frame_embed_key==="string"){
      var k=e.data.__frame_embed_key;
      keyFns.forEach(function(fn){try{fn(k)}catch(x){embedReport(x)}});
    }
    if(e.data.__frame_embed_zoom||e.data.__frame_embed_pan){
      var isZoom=!!e.data.__frame_embed_zoom;
      var zp=e.data.__frame_embed_zoom||e.data.__frame_embed_pan;
      var notInert=typeof el.closest==="function"?!el.closest("[inert]"):true;
      if(zoomEnabled&&zp&&typeof zp==="object"&&notInert){
        var rect=typeof iframe.getBoundingClientRect==="function"?iframe.getBoundingClientRect():{left:0,top:0,width:0,height:0};
        try{
          el.dispatchEvent(new WheelEvent("wheel",{bubbles:true,cancelable:true,composed:true,ctrlKey:isZoom,deltaX:Number(zp.deltaX)||0,deltaY:Number(zp.deltaY)||0,clientX:rect.left+(Number(zp.x)||0)*rect.width,clientY:rect.top+(Number(zp.y)||0)*rect.height}));
        }catch(_){}
        var zEv=freeze({type:isZoom?"zoom":"pan",x:Number(zp.x)||0,y:Number(zp.y)||0,deltaX:Number(zp.deltaX)||0,deltaY:Number(zp.deltaY)||0});
        zoomFns.forEach(function(fn){try{fn(zEv)}catch(x){embedReport(x)}});
      }
    }
    if(e.data.__frame_embed_drag!==undefined){
      var dEv=freeze({type:"drag",detail:e.data.__frame_embed_drag});
      zoomFns.forEach(function(fn){try{fn(dEv)}catch(x){embedReport(x)}});
    }
    if(e.data.__frame_embed_status&&typeof e.data.__frame_embed_status==="object"){
      var st=e.data.__frame_embed_status.status;
      var rsn=typeof e.data.__frame_embed_status.reason==="string"?e.data.__frame_embed_status.reason:undefined;
      if(st==="blocked"||st==="fallback"||st==="live"||st==="loading"){
        if(st==="blocked"&&rsn!=="needs_allow"){try{iframe.style.height="0px"}catch(_){}}
        setStatus(st,rsn);
      }
    }
  }
  if(typeof window.addEventListener==="function")window.addEventListener("message",onWinMsg);
  function renderChip(spec){
    if(chipEl){try{chipEl.remove()}catch(_){}chipEl=null}
    if(!spec||spec===false)return;
    var label=typeof spec==="string"?spec:(spec.label||spec.title||"");
    var href=typeof spec==="object"&&typeof spec.href==="string"?spec.href:"";
    if(!label&&!href)return;
    var node=href?document.createElement("a"):document.createElement("div");
    node.className="mp-embed-chip";
    node.textContent=label||"Open";
    if(href&&/^https?:|^\/a\//i.test(href)){node.href=href;node.target="_blank";node.rel="noreferrer"}
    node.style.cssText="position:absolute;top:8px;right:8px;z-index:2;padding:3px 9px;border-radius:var(--radius-md,6px);font:500 11px/1.4 'HarmonyOS Sans SC UI','HarmonyOS Sans SC','PingFang SC','Microsoft YaHei',sans-serif;background:#0f172a;color:#f8fafc;text-decoration:none";
    if(root.host&&typeof getComputedStyle==="function"&&getComputedStyle(root.host).position==="static")root.host.style.position="relative";
    chipEl=node;
    root.appendChild(node);
  }
  function clearRoot(){try{root.textContent=""}catch(_){}}
  function mount(t){
    if(gone)return;
    var raw=extractTarget(t),ref=parseEmbedRef(raw),nextInput=extractInput(t);
    if(!ref){
      embedPoolRemove(poolEntry);clearRoot();iframe=null;chipEl=null;curRefKey="";setStatus("fallback","failed");return;
    }
    if(embedIsCyclic(ref.id)){
      embedPoolRemove(poolEntry);clearRoot();iframe=null;chipEl=null;curRefKey="";setStatus("fallback","nested");return;
    }
    var refKey=ref.id+"@"+ref.version;
    if(iframe&&curRefKey===refKey&&status.status==="live"){lastInput=nextInput;sendInput(nextInput);return}
    curRefKey=refKey;lastInput=nextInput;setStatus("loading");
    var fr=document.createElement("iframe");
    fr.setAttribute("sandbox","allow-scripts allow-forms allow-modals allow-popups");
    fr.referrerPolicy="no-referrer";
    fr.setAttribute("aria-label",el.title||"Embedded artifact");
    fr.style.cssText="display:block;width:100%;min-height:240px;height:100%;border:0;border-radius:var(--radius-lg,8px)";
    var frameMeta={__magpie_embed_depth:embedDepth+1,__magpie_embed_chain:embedChain.concat(embedSelfId?[embedSelfId]:[])};
    if(nextInput!==undefined)frameMeta.__magpie_embed_input=nextInput;
    fr.name=JSON.stringify(frameMeta);
    fr.addEventListener("load",function(){if(!gone&&iframe===fr){setStatus("live");sendTakes();sendInput(lastInput)}});
    fr.addEventListener("error",function(){if(!gone&&iframe===fr)setStatus("fallback","failed")});
    fr.src=embedURL(ref);
    iframe=fr;
    try{if(chipEl)root.replaceChildren(fr,chipEl);else root.replaceChildren(fr)}catch(_){clearRoot();if(typeof root.appendChild==="function")root.appendChild(fr)}
    embedPoolAdd(poolEntry);
  }
  mount(target);
  return Promise.resolve(freeze({
    get status(){return status.status},
    onStatus:function(fn){statusFns.add(fn);try{fn(Object.assign({},status))}catch(e){embedReport(e)}return function(){statusFns.delete(fn)}},
    onMessage:function(fn){
      msgFns.add(fn);
      if(msgBuf.length){
        var pending=msgBuf.splice(0);
        for(var i=0;i<pending.length;i++){try{fn(pending[i])}catch(x){embedReport(x)}}
      }
      return function(){msgFns.delete(fn)};
    },
    onKey:function(fn){keyFns.add(fn);return function(){keyFns.delete(fn)}},
    takes:function(spec){if(spec&&typeof spec==="object"){takesSpec={scrolls:!!spec.scrolls,drags:!!spec.drags};sendTakes()}},
    chip:function(spec){renderChip(spec)},
    zooms:function(arg){
      if(typeof arg==="boolean"){zoomEnabled=arg;return}
      if(typeof arg==="function"){zoomFns.add(arg);return function(){zoomFns.delete(arg)}}
    },
    update:function(next){mount(next)},
    remove:function(){
      gone=true;embedPoolRemove(poolEntry);
      if(typeof window.removeEventListener==="function")window.removeEventListener("message",onWinMsg);
      if(iframe){try{iframe.remove()}catch(_){}iframe=null}
      if(chipEl){try{chipEl.remove()}catch(_){}chipEl=null}
      clearRoot();
    }
  }));
}
function embedDeep(o){if(o&&typeof o==="object"&&!Object.isFrozen(o)){freeze(o);Object.keys(o).forEach(function(k){embedDeep(o[k])})}return o}
var embed=freeze({
  list:function(){return Promise.resolve(embedDeep(embedPins.map(function(p){return Object.assign({},p)})))},
  render:embedRender,
  picture:embedPicture,
  input:function(){return embedChildInput},
  onInput:function(fn){embedInputFns.add(fn);return function(){embedInputFns.delete(fn)}},
  fit:function(h){
    if(window.parent!==window){try{window.parent.postMessage({__frame_embed_child:{height:typeof h==="number"&&h>0?h:document.documentElement.scrollHeight}},"*")}catch(_){}}
  },
  emit:function(data){
    var s=JSON.stringify(data);if(s===undefined)throw new TypeError("emit needs JSON.");
    if(window.parent!==window){try{window.parent.postMessage({__frame_embed_emit:s},"*")}catch(_){}}
  }
});
if(C.caps&&C.caps.embed&&typeof customElements!=="undefined"&&typeof HTMLElement!=="undefined"&&typeof ShadowRoot!=="undefined"&&typeof customElements.get==="function"&&!customElements.get("artifact-embed")){
  var embedPinById=new Map();
  embedPins.forEach(function(p){if(p.uuid)embedPinById.set(String(p.uuid).toLowerCase(),p);if(p.id)embedPinById.set(String(p.id).toLowerCase(),p)});
  var embedPinCache=new Map();
  function embedNested(el){
    for(var cur=el;;){var r=cur&&cur.getRootNode?cur.getRootNode():null;if(!(r instanceof ShadowRoot))return false;if(r.host&&r.host.localName==="artifact-embed")return true;cur=r.host}
  }
  function embedRewriteURLs(frag,baseUrl){
    var isRel=function(u){return !/^[a-z][a-z0-9+.-]*:/i.test(u)&&!u.startsWith("#")&&!u.startsWith("//")};
    frag.querySelectorAll("[src],[href],[poster]").forEach(function(n){
      if(n.localName==="artifact-embed")return;
      ["src","href","poster"].forEach(function(a){
        var v=n.getAttribute(a);if(v&&isRel(v))try{n.setAttribute(a,new URL(v,baseUrl).href)}catch(_){}
      });
    });
  }
  function embedLoadPin(pin){
    var key=pin.path;if(embedPinCache.has(key))return embedPinCache.get(key);
    var base=new URL(pin.path.endsWith("/")?pin.path:pin.path+"/",document.baseURI);
    var p=fetch(new URL("index.html",base).href).then(function(r){if(!r.ok)throw new Error("pin fetch "+r.status);return r.text()}).then(function(html){
      var doc=new DOMParser().parseFromString(html,"text/html"),tpl=doc.querySelector("template[shadowrootmode]");
      if(!tpl)throw new Error("pin has no template[shadowrootmode]");
      embedRewriteURLs(tpl.content,base);return {tpl:tpl,base:base.href};
    });
    p.catch(function(){embedPinCache.delete(key)});embedPinCache.set(key,p);return p;
  }
  var embedReady=document.readyState==="loading"?new Promise(function(res){document.addEventListener("DOMContentLoaded",function(){res()},{once:true})}):Promise.resolve();
  customElements.define("artifact-embed",class extends HTMLElement{
    static get observedAttributes(){return ["src"]}
    constructor(){super();this._seq=0}
    connectedCallback(){if(this._seq===0)this._load()}
    attributeChangedCallback(){if(this._seq>0)this._load()}
    _emit(state,detail){
      var seq=this._seq;this.dataset.state=state;
      var evDetail=Object.assign({state:state},detail||{});
      embedReady.then(function(){if(seq===this._seq&&typeof CustomEvent!=="undefined"&&typeof this.dispatchEvent==="function")this.dispatchEvent(new CustomEvent("claude:embed",{bubbles:true,detail:evDetail}))}.bind(this));
    }
    _load(){
      var seq=++this._seq,src=(this.getAttribute("src")||"").trim();
      if(!src||embedNested(this)){if(this.shadowRoot)this.shadowRoot.textContent="";this._emit("unresolved");return}
      var pin=embedPinById.get(src.toLowerCase());
      if(pin){
        this.dataset.state="loading";
        embedLoadPin(pin).then(function(loaded){
          if(seq!==this._seq)return;var sr=this.shadowRoot||this.attachShadow({mode:"open"});sr.replaceChildren(loaded.tpl.content.cloneNode(true));this._emit("ready",{uuid:pin.uuid||pin.id,id:pin.id||pin.uuid});
        }.bind(this),function(){if(seq!==this._seq)return;if(this.shadowRoot)this.shadowRoot.textContent="";this._emit("error",{uuid:pin.uuid||pin.id,id:pin.id||pin.uuid})}.bind(this));
        return;
      }
      var ref=parseEmbedRef(src);
      if(!ref||embedIsCyclic(ref.id)){if(this.shadowRoot)this.shadowRoot.textContent="";this._emit("unresolved");return}
      this.dataset.state="loading";
      var sr=this.shadowRoot||this.attachShadow({mode:"open"});
      var fr=document.createElement("iframe");
      fr.setAttribute("sandbox","allow-scripts allow-forms allow-modals allow-popups");
      fr.referrerPolicy="no-referrer";fr.setAttribute("aria-label",this.title||"Embedded artifact");
      fr.style.cssText="display:block;width:100%;min-height:240px;height:100%;border:0;border-radius:var(--radius-lg,8px)";
      fr.name=JSON.stringify({__magpie_embed_depth:embedDepth+1,__magpie_embed_chain:embedChain.concat(embedSelfId?[embedSelfId]:[])});
      fr.addEventListener("load",function(){if(seq===this._seq)this._emit("ready",{id:ref.id})}.bind(this));
      fr.addEventListener("error",function(){if(seq===this._seq)this._emit("error",{id:ref.id})}.bind(this));
      fr.src=embedURL(ref);sr.replaceChildren(fr);
    }
  });
}
// -- endpoints (contract 0.2.110) ---------------------------------------
  var epErr=function(code,msg){var e=new Error(msg||code);e.name="EndpointsError";e.code=code;return e};
  function epDeepFreeze(o){if(o&&typeof o==="object"&&!Object.isFrozen(o)){freeze(o);Object.keys(o).forEach(function(k){epDeepFreeze(o[k])})}return o}
  var endpoints=(function(){
    var METHODS={GET:1,POST:1,PUT:1,PATCH:1,DELETE:1};
    var PATH_RE=/^\/[A-Za-z0-9._~!$&'()*+,;=:@%/-]*$/;
    var HDR_RE=/^[!#$%&'*+.^_\x60|~0-9A-Za-z-]+$/;
    var cachedRaw=null,cachedSpec=null,cachedCompiled=null;
    function getSpec(){
      var rawCfg=C.caps&&C.caps.endpoints&&typeof C.caps.endpoints==="object"?C.caps.endpoints:{};
      if(cachedSpec&&cachedRaw===rawCfg)return {spec:cachedSpec,compiled:cachedCompiled};
      cachedRaw=rawCfg;
      var pathsCopy={};
      if(rawCfg.paths&&typeof rawCfg.paths==="object"&&!Array.isArray(rawCfg.paths)){
        try{
          var parsed=JSON.parse(JSON.stringify(rawCfg.paths));
          if(parsed&&typeof parsed==="object"&&!Array.isArray(parsed)){
            Object.keys(parsed).forEach(function(k){if(parsed[k]&&typeof parsed[k]==="object"&&!Array.isArray(parsed[k]))pathsCopy[k]=parsed[k]});
          }
        }catch(e){}
      }
      var infoObj=rawCfg.info&&typeof rawCfg.info==="object"?rawCfg.info:{};
      cachedSpec=epDeepFreeze({
        openapi:typeof rawCfg.openapi==="string"?rawCfg.openapi:"3.1.0",
        info:{title:typeof infoObj.title==="string"?infoObj.title:"",version:typeof infoObj.version==="string"?infoObj.version:""},
        paths:pathsCopy
      });
      cachedCompiled=Object.keys(cachedSpec.paths).filter(function(p){return p.indexOf("/")===0}).map(function(p){
        var methods={};
        Object.keys(cachedSpec.paths[p]||{}).forEach(function(m){var up=m.toUpperCase();if(METHODS[up])methods[up]=1});
        var clean=p.length>1&&p.slice(-1)==="/"?p.slice(0,-1):p;
        var segs=clean.slice(1).split("/").map(function(s){return /^\{.+\}$/.test(s)?null:s});
        return {segs:segs,methods:methods};
      });
      return {spec:cachedSpec,compiled:cachedCompiled};
    }
    function matchesSpec(method,p){
      var compiled=getSpec().compiled;
      if(!compiled.length)return true;
      var clean=p.length>1&&p.slice(-1)==="/"?p.slice(0,-1):p;
      var segs=clean.slice(1).split("/");
      return compiled.some(function(r){
        return r.methods[method]&&r.segs.length===segs.length&&r.segs.every(function(s,i){return s===null?segs[i]!=="":s===segs[i]});
      });
    }
    function b64ToU8(b64){
      var s=atob(b64),out=new Uint8Array(s.length);
      for(var i=0;i<s.length;i++)out[i]=s.charCodeAt(i);
      return out;
    }
    function u8ToB64(u8){
      var s="";
      for(var i=0;i<u8.length;i++)s+=String.fromCharCode(u8[i]);
      return btoa(s);
    }
    function toResponse(raw){
      if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
      var status=raw.status;
      if(typeof status!=="number"||Math.floor(status)!==status||status<200||status>599)return null;
      var empty=status===204||status===205||status===304;
      var hdrs=new Headers();
      if(raw.headers&&typeof raw.headers==="object"){
        Object.keys(raw.headers).forEach(function(k){
          var v=raw.headers[k];
          if(typeof v==="string"&&HDR_RE.test(k)&&!/^set-cookie2?$/i.test(k)&&!/[\r\n\0]/.test(v))hdrs.append(k,v);
        });
      }
      if(empty)return new Response(null,{status:status,headers:hdrs});
      if(raw.isBase64&&typeof raw.bodyBase64==="string"){
        if(!hdrs.has("content-type"))hdrs.set("content-type","application/octet-stream");
        return new Response(b64ToU8(raw.bodyBase64),{status:status,headers:hdrs});
      }
      if(Array.isArray(raw.chunks)){
        if(!hdrs.has("content-type"))hdrs.set("content-type","text/event-stream; charset=utf-8");
        var enc=new TextEncoder();
        var stream=new ReadableStream({
          start:function(controller){
            raw.chunks.forEach(function(ch){controller.enqueue(enc.encode(String(ch)))});
            controller.close();
          }
        });
        return new Response(stream,{status:status,headers:hdrs});
      }
      var ct=(hdrs.get("content-type")||"").toLowerCase();
      if(typeof raw.body==="string"&&ct&&ct.indexOf("application/json")<0){
        return new Response(raw.body,{status:status,headers:hdrs});
      }
      if(!hdrs.has("content-type"))hdrs.set("content-type","application/json");
      return new Response(JSON.stringify(raw.body===undefined?null:raw.body),{status:status,headers:hdrs});
    }
    function encodeEndpointBody(b){
      if(typeof FormData==="function"&&b instanceof FormData){
        var fields={},fileJobs=[];
        b.forEach(function(val,key){
          if(typeof Blob==="function"&&val instanceof Blob){
            fileJobs.push(val.arrayBuffer().then(function(ab){
              var u8=new Uint8Array(ab);
              if(u8.length>524288)throw epErr("invalid_request","FormData file exceeds 512 KiB");
              return {name:String(key),filename:typeof val.name==="string"?val.name:String(key),contentType:val.type||"application/octet-stream",dataBase64:u8ToB64(u8)};
            }));
          }else{
            fields[String(key)]=String(val);
          }
        });
        return Promise.all(fileJobs).then(function(files){return {formFields:fields,formFiles:files}});
      }
      if(b instanceof Uint8Array||b instanceof ArrayBuffer){
        var u8=b instanceof Uint8Array?b:new Uint8Array(b);
        if(u8.length>524288)return Promise.reject(epErr("invalid_request","binary body exceeds 512 KiB"));
        return Promise.resolve({bodyBase64:u8ToB64(u8)});
      }
      var bs;
      try{bs=JSON.stringify(b)}catch(e){return Promise.reject(epErr("invalid_request","body must be JSON-serializable"))}
      if(typeof bs!=="string"||bs.length>65536)return Promise.reject(epErr("invalid_request","body must be JSON-serializable and <=64 KiB"));
      return Promise.resolve({body:JSON.parse(bs)});
    }
    return freeze({
      openapi:function(){return Promise.resolve(getSpec().spec)},
      fetch:function(p,init){
        if(typeof p!=="string"||p.indexOf("/")!==0)return Promise.reject(epErr("invalid_request","path must be a string starting with \"/\""));
        if(p.length>200)return Promise.reject(epErr("invalid_request","path exceeds 200 characters"));
        if(!PATH_RE.test(p))return Promise.reject(epErr("invalid_request","path may hold only URL path characters"));
        if(init!==undefined&&(!init||typeof init!=="object"||Array.isArray(init)))return Promise.reject(epErr("invalid_request","init must be an object"));
        var o=init||{};
        var method=o.method===undefined?"GET":String(o.method).toUpperCase();
        if(!METHODS[method])return Promise.reject(epErr("invalid_request","method must be GET, POST, PUT, PATCH, or DELETE"));
        var reqBody={t:C.token,method:method,path:p};
        if(o.query!==undefined){
          if(!o.query||typeof o.query!=="object"||Array.isArray(o.query))return Promise.reject(epErr("invalid_request","query must be a plain object of strings"));
          var qs=JSON.stringify(o.query),qobj=JSON.parse(qs),qkeys=Object.keys(qobj);
          if(qkeys.length>32||qs.length>16384||qkeys.some(function(k){return !k||k.length>64||typeof qobj[k]!=="string"})){
            return Promise.reject(epErr("invalid_request","query must have at most 32 string entries (<=16 KiB)"));
          }
          reqBody.query=qobj;
        }
        if(o.headers&&typeof o.headers==="object"&&!Array.isArray(o.headers)){
          var hdrMap={};
          Object.keys(o.headers).slice(0,32).forEach(function(hk){
            if(HDR_RE.test(hk)&&typeof o.headers[hk]==="string")hdrMap[hk.toLowerCase()]=o.headers[hk];
          });
          if(Object.keys(hdrMap).length)reqBody.headers=hdrMap;
        }
        if(o.body!==undefined&&method==="GET")return Promise.reject(epErr("invalid_request","a GET carries no body"));
        if(!matchesSpec(method,p))return Promise.reject(epErr("invalid_request","no endpoint for "+method+" "+p+" is declared by this artifact"));
        var sig=o.signal;
        if(sig!=null&&!(sig instanceof AbortSignal))return Promise.reject(epErr("invalid_request","signal must be an AbortSignal"));
        if(sig&&sig.aborted)return Promise.reject(epErr("cancelled","the call was cancelled"));
        var prep=o.body!==undefined?encodeEndpointBody(o.body):Promise.resolve({});
        return prep.then(function(extra){
          Object.assign(reqBody,extra);
          return fetch(C.api+"/_api/endpoints",{method:"POST",body:JSON.stringify(reqBody),headers:{"Content-Type":"text/plain"},cache:"no-store",signal:sig});
        }).then(function(r){
          return r.json().catch(function(){return {error:{code:"upstream_error",message:"status "+r.status}}}).then(function(j){
            if(j&&j.error)throw epErr(j.error.code||"tool_error",j.error.message||"endpoint error");
            var resp=toResponse(j);
            if(!resp)throw epErr("tool_error","handler returned a malformed response");
            return resp;
          });
        },function(e){
          if(e&&e.name==="AbortError")throw epErr("cancelled","the call was cancelled");
          if(e&&e.name==="EndpointsError")throw e;
          throw epErr("upstream_error",(e&&e.message)||"endpoint unreachable");
        });
      }
    });
  })();
// -- server (contract 0.2.110) ------------------------------------------
  var srvErr=function(code,msg){var e=new Error(msg||code);e.name="ServerError";e.code=code;return e};
  var server=(function(){
    var API=C.api+"/_api/server";
    var KEY="magpie.srv."+((C&&C.id)||"local")+".unsent";
    var seq=0,state={},computed={},texts={},files={},journal=[],unsent=[];
    var lazyCache={},followingPeer=null,followFns=[];
    function canonJSON(v){
      if(v===null||typeof v!=="object")return JSON.stringify(v);
      if(Array.isArray(v))return "["+v.map(canonJSON).join(",")+"]";
      var ks=Object.keys(v).sort();
      return "{"+ks.map(function(k){return JSON.stringify(k)+":"+canonJSON(v[k])}).join(",")+"}";
    }
    function fnvHex(str){
      var h=2166136261>>>0;
      for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)>>>0}
      return ("00000000"+h.toString(16)).slice(-8);
    }
    function digestHash(){
      var raw=canonJSON({state:state,texts:texts,files:Object.keys(files).sort()});
      if(typeof crypto!=="undefined"&&crypto.subtle&&typeof crypto.subtle.digest==="function"){
        return crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw)).then(function(buf){
          var arr=new Uint8Array(buf),out="";
          for(var i=0;i<arr.length;i++)out+=(arr[i]<16?"0":"")+arr[i].toString(16);
          return out;
        });
      }
      return Promise.resolve("fnv_"+fnvHex(raw));
    }
    try{var raw=localStorage.getItem(KEY);if(raw){var arr=JSON.parse(raw);if(Array.isArray(arr))unsent=arr;}}catch(e){}
    var stateFns=[],computedFns=[],textFns={},journalFns=[],unsentFns=[],syncQ=null,es=null;
    function emit(fns,v){fns.slice().forEach(function(fn){try{fn(v)}catch(e){}})}
    function emitText(key,val){var set=textFns[key];if(!set)return;set.slice().forEach(function(fn){try{fn(val)}catch(e){}})}
    function copy(o){try{return JSON.parse(JSON.stringify(o))}catch(e){return o}}
    function persistUnsent(){try{if(unsent.length)localStorage.setItem(KEY,JSON.stringify(unsent));else localStorage.removeItem(KEY)}catch(e){}emit(unsentFns,unsent.length)}
    function post(body){
      if(typeof fetch!=="function")return Promise.reject(srvErr("unavailable","this browser has no fetch"));
      body.t=C.token;
      return fetch(API,{method:"POST",body:JSON.stringify(body),headers:{"Content-Type":"text/plain"},cache:"no-store"}).then(function(r){
        return r.json().catch(function(){return {error:{code:"upstream_error",message:"status "+r.status}}}).then(function(j){
          if(j&&j.error)throw srvErr(j.error.code||"unavailable",j.error.message||"server error");
          return j;
        });
      },function(e){throw srvErr("upstream_error",(e&&e.message)||"server unreachable")});
    }
    function applySnap(j){
      if(!j||typeof j!=="object")return;
      if(typeof j.seq==="number"&&j.seq>=seq)seq=j.seq;
      if(j.state&&typeof j.state==="object"&&!Array.isArray(j.state))state=j.state;
      if(j.computed&&typeof j.computed==="object"&&!Array.isArray(j.computed))computed=j.computed;
      if(j.texts&&typeof j.texts==="object"&&!Array.isArray(j.texts)){
        var oldTexts=texts;texts=j.texts;
        Object.keys(texts).forEach(function(k){if(oldTexts[k]!==texts[k])emitText(k,texts[k])});
        Object.keys(oldTexts).forEach(function(k){if(!Object.prototype.hasOwnProperty.call(texts,k))emitText(k,"")});
      }
      if(j.files&&typeof j.files==="object"&&!Array.isArray(j.files))files=j.files;
      if(Array.isArray(j.journal)){
        var incoming=j.journal;
        if(incoming.length){
          incoming.forEach(function(op){
            if(op&&typeof op.seq==="number"&&op.seq>0){
              for(var i=0;i<journal.length;i++)if(journal[i]&&journal[i].seq===op.seq)return;
            }
            journal.push(op);emit(journalFns,op);
          });
          if(journal.length>5000)journal=journal.slice(-5000);
        }
      }
      emit(stateFns,state);emit(computedFns,computed);
    }
    function ensureSSE(){
      if(es||typeof EventSource!=="function")return;
      try{
        es=new EventSource(API+"/events?t="+encodeURIComponent(C.token));
        es.onmessage=function(ev){var m;try{m=JSON.parse(String(ev.data))}catch(_){return}if(m&&typeof m.seq==="number"&&m.seq>seq)doSync().catch(function(){})};
        es.onerror=function(){};
      }catch(e){es=null}
    }
    function refused(err){return !!err&&(err.code==="limit_reached"||err.code==="quota_exceeded"||err.code==="invalid_argument")}
    function nextBatch(){
      var batch=[],bytes=0;
      for(var i=0;i<unsent.length&&batch.length<200;i++){
        var op=unsent[i],s=0;
        try{s=JSON.stringify(op).length}catch(e){s=0}
        if(batch.length&&bytes+s>900000)break;
        batch.push(op);bytes+=s;
      }
      return batch;
    }
    function dropOps(ops){
      var ids={};ops.forEach(function(op){if(op&&op.id)ids[op.id]=1});
      unsent=unsent.filter(function(op){return !(op&&op.id&&ids[op.id])});
    }
    function step(batch,lastErr){
      return post({op:"push",sinceSeq:seq,ops:batch}).then(function(j){
        dropOps(batch);applySnap(j);persistUnsent();
        if(unsent.length)return step(nextBatch(),lastErr);
        if(lastErr)throw lastErr;
        return state;
      },function(err){
        if(refused(err)){
          if(batch.length>1)return step(batch.slice(0,batch.length>>1),err);
          var bad=batch[0]&&batch[0].id;unsent=unsent.filter(function(op){return !bad||!op||op.id!==bad});
          persistUnsent();
          if(unsent.length)return step(nextBatch(),err);
          throw err;
        }
        throw err;
      });
    }
    function doSync(){
      if(syncQ)return syncQ;
      if(!unsent.length){
        syncQ=post({op:"get",sinceSeq:seq}).then(function(j){applySnap(j);return state}).finally(function(){syncQ=null});
        return syncQ;
      }
      var batch=nextBatch();
      syncQ=step(batch,null).then(function(r){syncQ=null;return r},function(e){syncQ=null;throw e});
      return syncQ;
    }
    function makeId(){return "op_"+Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,8)}
    function optimistic(op){
      if(!op||typeof op!=="object")return;
      var kind=op.kind||"set";
      if(kind==="set"){if(typeof op.key==="string"&&op.key)state[op.key]=op.value}
      else if(kind==="delete"){if(typeof op.key==="string"&&op.key)delete state[op.key]}
      else if(kind==="merge"&&op.value&&typeof op.value==="object"&&!Array.isArray(op.value)){
        Object.keys(op.value).forEach(function(k){if(op.value[k]===null||op.value[k]===undefined)delete state[k];else state[k]=op.value[k]});
      }else if(kind==="text"&&typeof op.key==="string"&&op.key){
        var cur=texts[op.key]||"",t=op.textOp||{};
        if(t.set!==undefined)cur=String(t.set);
        else{
          var ch=Array.from(cur),idx=Math.min(Math.max(Number(t.index)||0,0),ch.length),del=Math.min(Math.max(Number(t.delete)||0,0),ch.length-idx);
          cur=ch.slice(0,idx).join("")+String(t.insert||"")+ch.slice(idx+del).join("");
        }
        texts[op.key]=cur;emitText(op.key,cur);
      }
    }
    function enqueue(raw){
      if(!raw||typeof raw!=="object"||Array.isArray(raw))return Promise.reject(srvErr("invalid_argument","op must be an object"));
      var op=copy(raw);
      if(!op.id)op.id=makeId();
      optimistic(op);
      unsent.push(op);persistUnsent();
      return doSync();
    }
    function sub(fns,fn){if(typeof fn!=="function")return function(){};fns.push(fn);return function(){var i=fns.indexOf(fn);if(i>=0)fns.splice(i,1)}}
    function textSub(key,fn){if(typeof fn!=="function")return function(){};var k=String(key);(textFns[k]=textFns[k]||[]).push(fn);return function(){var s=textFns[k];if(!s)return;var i=s.indexOf(fn);if(i>=0)s.splice(i,1);if(!s.length)delete textFns[k]}}
    var api=freeze({
      scope:(C.caps&&C.caps.server&&typeof C.caps.server.scope==="string"&&C.caps.server.scope)||"artifact",
      sync:function(){return doSync()},
      state:function(){return state},
      onState:function(fn){return sub(stateFns,fn)},
      journal:freeze({
        append:function(op){return enqueue(op)},
        list:function(since){var n=Number(since)||0;return journal.filter(function(op){return (op.seq||0)>n})},
        onAppend:function(fn){return sub(journalFns,fn)}
      }),
      unsent:freeze({
        list:function(){return unsent.slice()},
        count:function(){return unsent.length},
        flush:function(){return doSync()},
        onChange:function(fn){return sub(unsentFns,fn)}
      }),
      computed:freeze({
        get:function(key){return computed[key]},
        all:function(){return computed},
        onChange:function(fn){return sub(computedFns,fn)}
      }),
      text:freeze({
        get:function(key){return texts[key]||""},
        set:function(key,val){return enqueue({kind:"text",key:String(key),textOp:{set:String(val)}})},
        splice:function(key,index,del,insert){return enqueue({kind:"text",key:String(key),textOp:{index:Number(index)||0,delete:Number(del)||0,insert:insert===undefined?"":String(insert),baseSeq:seq}})},
        onChange:function(key,fn){return textSub(key,fn)}
      }),
      files:freeze({
        list:function(){return Object.keys(files).sort().map(function(k){return files[k]})},
        put:function(name,text,contentType){
          var body={op:"file_put",name:String(name),text:String(text)};
          if(contentType!==undefined)body.contentType=String(contentType);
          return post(body).then(function(j){if(j&&j.file)files[j.file.name]=j.file;return j&&j.file});
        },
        get:function(name){return files[String(name)]||null},
        delete:function(name){
          return post({op:"file_delete",name:String(name)}).then(function(j){
            var deleted=!!(j&&j.deleted);if(deleted)delete files[String(name)];return deleted;
          });
        }
      }),
      lazy:freeze({
        load:function(key,loader){
          key=String(key);
          if(Object.prototype.hasOwnProperty.call(lazyCache,key))return lazyCache[key];
          var p=(typeof loader==="function"?Promise.resolve().then(function(){return loader(key)}):doSync().then(function(){
            return Object.prototype.hasOwnProperty.call(state,key)?state[key]:(Object.prototype.hasOwnProperty.call(files,key)?files[key]:null);
          }));
          lazyCache[key]=p;
          return p;
        },
        loaded:function(){return Object.keys(lazyCache)},
        invalidate:function(key){
          if(key===undefined)lazyCache={};
          else delete lazyCache[String(key)];
        }
      }),
      digest:freeze({
        hash:digestHash,
        verify:function(expected){return digestHash().then(function(h){return h===String(expected||"")})}
      }),
      capture:freeze({
        snapshot:function(){
          return deepFreeze({
            seq:seq,
            state:JSON.parse(JSON.stringify(state)),
            computed:JSON.parse(JSON.stringify(computed)),
            texts:JSON.parse(JSON.stringify(texts)),
            files:JSON.parse(JSON.stringify(files)),
            capturedAt:new Date().toISOString()
          });
        },
        restore:function(snap){
          if(!snap||typeof snap!=="object")return Promise.reject(srvErr("invalid_argument","restore requires a snapshot object"));
          var ops=[];
          var targetState=snap.state&&typeof snap.state==="object"?snap.state:{};
          Object.keys(state).forEach(function(k){
            if(!Object.prototype.hasOwnProperty.call(targetState,k))ops.push({kind:"delete",key:k});
          });
          Object.keys(targetState).forEach(function(k){
            ops.push({kind:"set",key:k,value:targetState[k]});
          });
          var targetTexts=snap.texts&&typeof snap.texts==="object"?snap.texts:{};
          Object.keys(targetTexts).forEach(function(k){
            ops.push({kind:"text",key:k,textOp:{set:String(targetTexts[k])}});
          });
          return ops.reduce(function(p,op){return p.then(function(){return enqueue(op)})},Promise.resolve()).then(function(){return doSync()});
        }
      }),
      follow:freeze({
        follow:function(peerId){
          followingPeer=peerId?String(peerId):null;
          followFns.slice().forEach(function(fn){try{fn(followingPeer)}catch(e){}});
          return followingPeer;
        },
        unfollow:function(){
          followingPeer=null;
          followFns.slice().forEach(function(fn){try{fn(null)}catch(e){}});
        },
        following:function(){return followingPeer},
        onFollow:function(fn){if(typeof fn!=="function")return function(){};followFns.push(fn);return function(){var i=followFns.indexOf(fn);if(i>=0)followFns.splice(i,1)}}
      })
    });
    if(C.caps&&C.caps.server){ensureSSE();if(typeof fetch==="function")doSync().catch(function(){})}
    return api;
  })();
// -- session (contract 0.2.110) -----------------------------------------
  function sessionErr(code,message){var e=new Error(message||code);e.name="SessionError";e.code=code;return e}
  var session=(function(){
    var API=C.api+"/_api/session";
    var es=null,poll=null,cache=null,subs=new Set();
    function deliver(msgs,problem){
      cache=[Array.isArray(msgs)?msgs:[],problem];
      Array.from(subs).forEach(function(fn){if(subs.has(fn)){try{fn(cache[0],cache[1])}catch(e){}}});
    }
    function postS(body){
      if(typeof fetch!=="function")return Promise.reject(sessionErr("unavailable","this browser has no fetch"));
      body.t=C.token;
      return fetch(API,{method:"POST",body:JSON.stringify(body),headers:{"Content-Type":"text/plain"},cache:"no-store"}).then(function(r){
        return r.json().catch(function(){return {error:{code:"upstream_error",message:"status "+r.status}}}).then(function(j){
          if(j&&j.error)throw sessionErr(j.error.code||"unavailable",j.error.message||"session error");
          return j;
        });
      },function(e){throw sessionErr("unavailable",(e&&e.message)||"session unreachable")});
    }
    function fetchAll(){
      return postS({op:"list"}).then(function(j){deliver(Array.isArray(j&&j.messages)?j.messages:[],undefined)},function(e){deliver([],e&&e.code?e.code:"unavailable")});
    }
    function connect(){
      if(es||poll||!subs.size)return;
      if(typeof EventSource==="function"&&!C.shared){
        try{
          es=new EventSource(API+"/events?t="+encodeURIComponent(C.token));
          es.onmessage=function(e){var m;try{m=JSON.parse(e.data)}catch(_){return}if(m&&Array.isArray(m.messages))deliver(m.messages,m.problem)};
          es.onerror=function(){if(!poll)poll=setInterval(fetchAll,15000)};
          es.onopen=function(){if(poll){clearInterval(poll);poll=null}};
        }catch(e){es=null}
      }else{
        fetchAll();poll=setInterval(fetchAll,3000);
      }
    }
    function disconnect(){
      if(subs.size)return;
      if(es){es.close();es=null}
      if(poll){clearInterval(poll);poll=null}
      cache=null;
    }
    return freeze({
      open:function(thread){
        if(thread!==undefined&&typeof thread!=="string")throw new TypeError("thread must be a string");
        var th=thread||undefined;
        return freeze({
          send:function(text,opts){
            if(typeof text!=="string"||!text.trim())return Promise.reject(sessionErr("invalid_request","message text must be a non-empty string"));
            var o=opts&&typeof opts==="object"?opts:{};
            return postS({
              op:"send",
              thread:th||"",
              text:text,
              modelTier:typeof o.modelTier==="string"?o.modelTier:"",
              model:typeof o.model==="string"?o.model:""
            }).then(function(j){if(!es&&subs.size)fetchAll();return epDeepFreeze(j)});
          },
          warm:function(){return postS({op:"warm"}).then(function(){},function(){})},
          onMessages:function(fn){
            if(typeof fn!=="function")throw new TypeError("handler must be a function");
            var wrap=function(msgs,problem){
              var filtered=th===undefined?msgs:msgs.filter(function(m){return (m.thread||"")===th});
              fn(JSON.parse(JSON.stringify(filtered)),problem);
            };
            subs.add(wrap);
            if(subs.size===1)connect();
            else if(cache)Promise.resolve().then(function(){if(subs.has(wrap)&&cache)wrap(cache[0],cache[1])});
            return function(){if(subs.delete(wrap)&&subs.size===0)disconnect()};
          },
          stop:function(id){return postS({op:"stop",thread:th||"",id:typeof id==="string"?id:""}).then(function(){})}
        });
      }
    });
  })();
  // -- call (full-duplex voice session) --------------------------------------
  var callReqN=0,callWait={},handleCallEvent=function(){};
  function callUtf8Len(s){try{if(typeof TextEncoder==="function")return new TextEncoder().encode(s).length}catch(_){}try{return unescape(encodeURIComponent(s)).length}catch(_){return s.length}}
  function callToolCtl(){if(typeof AbortController==="function")return new AbortController();var c={aborted:false};c.signal=c;c.abort=function(){c.aborted=true};return c}
  var voiceCall=(function(){
    var curState="idle",starting=false,activeTools=null,sharedSrc=null,sharedFrameTimer=null,lastFrameSig="",lastFrameAt=0;
    var stateSubs=new Set();
    var evNames={user:"onUser",reply:"onReply",replyText:"onReplyText",word:"onWord",record:"onRecord",error:"onError",switch:"onSwitch",closing:"onClosing",share:"onShare",end:"onEnd"};
    var evSubs={};
    Object.keys(evNames).forEach(function(k){evSubs[k]=new Set()});
    function callErr(code,msg){var e=new Error(msg||code);e.name="CallError";e.code=code;return e}
    function emit(set,payload){
      Array.from(set).forEach(function(fn){try{fn(payload)}catch(e){try{emit(evSubs.error,{message:(e&&e.message)||String(e)})}catch(_){}}});
    }
    function stopFrameLoop(){
      if(sharedFrameTimer!==null){clearInterval(sharedFrameTimer);sharedFrameTimer=null}
      lastFrameSig="";lastFrameAt=0;
    }
    function pumpSharedFrame(force){
      if(!sharedSrc||curState==="idle"||(typeof document!=="undefined"&&document.hidden))return Promise.resolve(false);
      var src=sharedSrc;
      return grabSharedFrame().then(function(f){
        if(!f||sharedSrc!==src||curState==="idle")return false;
        var sig=f.data.length+":"+f.data.slice(0,64)+":"+f.data.slice(-64),now=Date.now();
        if(!force&&sig===lastFrameSig&&now-lastFrameAt<5000)return false;
        lastFrameSig=sig;lastFrameAt=now;
        return shellCall("frame",[f]).then(function(){return true},function(){return false});
      });
    }
    function setShared(next){
      stopFrameLoop();
      if(sharedSrc&&sharedSrc.stream&&sharedSrc.stream.getTracks)sharedSrc.stream.getTracks().forEach(function(tr){try{tr.stop()}catch(_){}});
      sharedSrc=next;
      if(next){
        if(next.stream&&typeof next.stream.getVideoTracks==="function"){
          try{next.stream.getVideoTracks().forEach(function(tr){
            if(!tr||typeof tr.addEventListener!=="function")return;
            tr.addEventListener("ended",function(){
              if(sharedSrc!==next)return;
              setShared(null);
              shellCall("share",[null]).catch(function(){});
            },{once:true});
          })}catch(_){}
        }
        setTimeout(function(){if(sharedSrc===next&&curState!=="idle")pumpSharedFrame(true)},150);
        sharedFrameTimer=setInterval(function(){if(sharedSrc===next)pumpSharedFrame(false)},1000);
      }
      emit(evSubs.share,{source:next?next.source:null,stream:next?next.stream:null});
    }
    function setState(st,reason){
      if(st===curState)return;
      curState=st;starting=false;
      if(st==="idle"){
        if(activeTools){try{activeTools.ctl.abort()}catch(_){}activeTools=null}
        setShared(null);
      }
      emit(stateSubs,reason===undefined?{state:st}:{state:st,reason:reason});
      if(st==="idle")emit(evSubs.end,{reason:reason});
    }
    function shellCall(method,args){
      if(!window.parent||window.parent===window)return Promise.reject(callErr("unavailable","calls require Magpie's viewer shell"));
      var req=++callReqN;
      return new Promise(function(res,rej){
        callWait[req]=function(d){
          delete callWait[req];
          if(d&&d.error)rej(callErr(d.error.code||"unavailable",d.error.message||"call failed"));
          else res(d&&d.result);
        };
        try{window.parent.postMessage({source:"magpie-page",t:"call-rpc",req:req,method:method,args:args||[]},"*")}
        catch(e){delete callWait[req];rej(callErr("unavailable","can't reach the viewer shell"))}
      });
    }
    function grabSharedFrame(){
      if(!sharedSrc)return Promise.resolve(null);
      try{
        var c=document.createElement("canvas"),el=sharedSrc.el;
        if(!el||!c||!c.getContext)return Promise.resolve(null);
        var w=el.videoWidth||el.naturalWidth||el.width||640;
        var h=el.videoHeight||el.naturalHeight||el.height||360;
        var scale=Math.min(1,1024/Math.max(w,h,1));
        c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));
        c.getContext("2d").drawImage(el,0,0,c.width,c.height);
        var dataUrl=c.toDataURL("image/jpeg",0.72);
        var comma=dataUrl.indexOf(",");
        return Promise.resolve(comma>=0?{data:dataUrl.slice(comma+1),mime:"image/jpeg"}:null);
      }catch(e){return Promise.resolve(null)}
    }
    handleCallEvent=function(ev){
      if(!ev||typeof ev!=="object")return;
      if(ev.type==="state"&&typeof ev.state==="string"){setState(ev.state,ev.reason);return}
      if(ev.type==="unshared"){setShared(null);return}
      if(ev.type==="look"){grabSharedFrame().then(function(f){if(f)shellCall("frame",[f]).catch(function(){})});return}
      if(ev.type==="tool"&&activeTools&&ev.name){
        var td=activeTools.map[ev.name],ctl=activeTools.ctl;
        if(!td){shellCall("toolResult",[{id:ev.id,content:"Error: unknown tool "+ev.name,isError:true}]).catch(function(){});return}
        Promise.resolve().then(function(){return td.execute(ev.input||{},{signal:ctl.signal})}).then(function(val){
          var txt=typeof val==="string"?val:JSON.stringify(val===undefined?null:val);
          if(typeof txt!=="string")txt=String(txt);
          if(txt.length>32768)txt="Error: result too large ("+txt.length+" bytes > 32768)";
          return shellCall("toolResult",[{id:ev.id,content:txt,isError:false}]);
        },function(err){
          return shellCall("toolResult",[{id:ev.id,content:"Error: "+((err&&err.message)||String(err)),isError:true}]);
        }).catch(function(){});
        return;
      }
      if(evSubs[ev.type]){
        var copy=Object.assign({},ev);delete copy.type;
        emit(evSubs[ev.type],copy);
      }
    };
    var ns={
      start:function(opts){
        if(!opts||typeof opts!=="object"||typeof opts.prompt!=="string"||!opts.prompt.trim())return Promise.reject(callErr("invalid_argument","start takes {prompt, ...options}"));
        if(callUtf8Len(opts.prompt)>32768)return Promise.reject(callErr("invalid_argument","prompt is at most 32 KB"));
        var toolDefs=[],toolMap={};
        if(Array.isArray(opts.tools)){
          if(opts.tools.length>16)return Promise.reject(callErr("invalid_argument","at most 16 tools per call"));
          for(var i=0;i<opts.tools.length;i++){
            var td=opts.tools[i];
            if(!td||typeof td.name!=="string"||typeof td.description!=="string"||typeof td.execute!=="function")return Promise.reject(callErr("invalid_argument","each tool needs name, description, execute"));
            toolMap[td.name]=td;
            toolDefs.push({name:td.name,description:td.description,inputSchema:td.inputSchema||{type:"object",properties:{}}});
          }
        }
        if(opts.signal&&typeof AbortSignal==="function"&&!(opts.signal instanceof AbortSignal))return Promise.reject(callErr("invalid_argument","signal must be an AbortSignal"));
        if(opts.signal&&opts.signal.aborted)return Promise.reject(callErr("ended","signal already aborted"));
        var sent={prompt:opts.prompt,tools:toolDefs};
        ["language","voice","speed","timeZone","noTools","replies","history","redial","opening","model"].forEach(function(k){if(opts[k]!==undefined)sent[k]=opts[k]});
        activeTools={map:toolMap,ctl:callToolCtl()};starting=true;
        if(opts.signal&&opts.signal.addEventListener)opts.signal.addEventListener("abort",function(){ns.end().catch(function(){})},{once:true});
        return shellCall("start",[sent]).catch(function(e){
          starting=false;
          if(curState==="idle"&&activeTools){try{activeTools.ctl.abort()}catch(_){}activeTools=null}
          throw e;
        });
      },
      end:function(){return shellCall("end",[])},
      active:function(){return curState!=="idle"||starting},
      state:function(){return Promise.resolve(curState)},
      onState:function(fn){
        if(typeof fn!=="function")throw new TypeError("handler must be a function");
        stateSubs.add(fn);
        if(curState!=="idle")Promise.resolve().then(function(){if(stateSubs.has(fn))fn({state:curState})});
        return function(){stateSubs.delete(fn)};
      },
      share:function(target){
        if(target===null){setShared(null);return shellCall("share",[null]).then(function(){return true})}
        var getSrc,md=typeof navigator!=="undefined"&&navigator.mediaDevices;
        if(target==="screen"&&md&&md.getDisplayMedia){
          getSrc=md.getDisplayMedia({video:{frameRate:{ideal:5}}}).then(function(stream){
            var v=document.createElement("video");v.muted=true;v.playsInline=true;v.srcObject=stream;if(v.play)v.play().catch(function(){});
            return {source:"screen",stream:stream,el:v};
          });
        }else if(target==="camera"&&md&&md.getUserMedia){
          getSrc=md.getUserMedia({video:{width:{ideal:1280}}}).then(function(stream){
            var v=document.createElement("video");v.muted=true;v.playsInline=true;v.srcObject=stream;if(v.play)v.play().catch(function(){});
            return {source:"camera",stream:stream,el:v};
          });
        }else if((typeof HTMLCanvasElement!=="undefined"&&target instanceof HTMLCanvasElement)||(typeof HTMLVideoElement!=="undefined"&&target instanceof HTMLVideoElement)||(typeof HTMLImageElement!=="undefined"&&target instanceof HTMLImageElement)){
          getSrc=Promise.resolve({source:"app",stream:null,el:target});
        }else{
          return Promise.reject(callErr("invalid_argument",'share takes "screen", "camera", canvas/video/img element, or null'));
        }
        return getSrc.then(function(src){
          return shellCall("share",[src.source]).then(function(ok){
            if(!ok){if(src.stream&&src.stream.getTracks)src.stream.getTracks().forEach(function(tr){try{tr.stop()}catch(_){}});return false}
            setShared(src);return true;
          });
        },function(){throw callErr("not_granted","could not share source")});
      }
    };
    ["interrupt","mute","holdTurn","endTurn","type","note","setLanguage","setVoice","setSpeed","canShare"].forEach(function(verb){
      ns[verb]=function(arg){return shellCall(verb,arg===undefined?[]:[arg])};
    });
    Object.keys(evNames).forEach(function(k){
      ns[evNames[k]]=function(fn){
        if(typeof fn!=="function")throw new TypeError("handler must be a function");
        evSubs[k].add(fn);
        return function(){evSubs[k].delete(fn)};
      };
    });
    return freeze(ns);
  })();
  // -- ui -----------------------------------------------------------------
  var uiLastState={},uiListeners=new Set(),uiHelloSent=false,uiServed=!!(C.caps&&C.caps.ui&&window.parent!==window);
  function uiErr(code,message){var e=new Error(message||code);e.name="UIError";e.code=code;return e}
  function uiPeerColor(peer){var s=String(peer||""),h=0;for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;var cols=["#0a84ff","#30d158","#ff9f0a","#bf5af2","#ff375f","#64d2ff"];return cols[h%cols.length]}
  function ensureUIHello(){if(!uiHelloSent&&window.parent&&window.parent!==window){uiHelloSent=true;try{window.parent.postMessage({source:"magpie-page",t:"ui-hello"},"*")}catch(_){}}}
  function makeUIControl(kind,opts){
    if(!opts||typeof opts.change!=="function"||(opts.at!==undefined&&!(typeof HTMLElement!=="undefined"&&opts.at instanceof HTMLElement)))return Promise.reject(uiErr("invalid_argument","ui."+kind+"() needs a change function. If you pass at, it must be an HTML element."));
    ensureUIHello();
    var alive=true,lastSig=null;
    var sub={kind:kind,notify:function(){
      if(!alive)return;
      var val=uiLastState[kind]!==undefined?JSON.parse(JSON.stringify(uiLastState[kind])):null;
      if(kind==="people"&&served.room&&val){
        try{
          var peers=ensureLobby().list();
          if(peers.length){val.total=peers.length;val.faces=peers.slice(0,4).map(function(p){return {initials:p.sameTab?"Y":"P",color:uiPeerColor(p.peer)}})}
        }catch(_){}
      }
      var sig=JSON.stringify(val);if(sig===lastSig)return;lastSig=sig;
      try{opts.change(val)}catch(e){setTimeout(function(){throw e},0)}
    }};
    uiListeners.add(sub);sub.notify();
    return Promise.resolve(freeze({
      set:function(patch){
        if(!alive||!patch||typeof patch!=="object")return Promise.resolve();
        var msg={source:"magpie-page",t:"ui-action",kind:kind};
        if(patch.open!==undefined)msg.open=!!patch.open;
        if(patch.menu!==undefined)msg.menu=!!patch.menu;
        if(patch.list!==undefined)msg.list=!!patch.list;
        if(kind==="comment"&&Object.prototype.hasOwnProperty.call(patch,"avoid")){
          if(patch.avoid===null){msg.popupAt=null;}
          else if(typeof Element!=="undefined"&&patch.avoid instanceof Element){
            var ar=patch.avoid.getBoundingClientRect();
            msg.popupAt={x:Math.max(0,Math.round(ar.x)),y:Math.max(0,Math.round(ar.y)),width:Math.max(0,Math.round(ar.width)),height:Math.max(0,Math.round(ar.height))};
          }
        }
        if(window.parent&&window.parent!==window){try{window.parent.postMessage(msg,"*")}catch(_){}}
        return Promise.resolve();
      },
      release:function(){alive=false;uiListeners.delete(sub)}
    }));
  }
  function makeUIComposer(opts){
    var o=opts&&typeof opts==="object"?opts:{};
    if((o.in!==undefined&&!(typeof Element!=="undefined"&&o.in instanceof Element))||(o.change!==undefined&&typeof o.change!=="function"))return Promise.reject(uiErr("invalid_argument","composer takes {in, change}: an element and a function"));
    var host=o.in||null,wrap=null,input=null,btn=null,working=false,focused=false,alive=true,about=o.about;
    function emit(){
      if(!alive||typeof o.change!=="function")return;
      var empty=!input||!input.value.trim();
      var h=wrap?Math.max(44,Math.round(wrap.getBoundingClientRect().height)):44;
      try{o.change({working:working,empty:empty,focused:focused,height:h})}catch(e){setTimeout(function(){throw e},0)}
    }
    if(host){
      wrap=document.createElement("div");
      wrap.style.cssText="display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:var(--radius-xl,12px);border:1px solid rgba(128,128,128,.28);background:Canvas;color:CanvasText;box-sizing:border-box;min-height:44px;width:100%;font:13px/1.3 'HarmonyOS Sans SC UI','HarmonyOS Sans SC','PingFang SC','Microsoft YaHei',sans-serif";
      input=document.createElement("input");
      input.type="text";input.placeholder="Ask\u2026";
      input.style.cssText="flex:1;min-width:0;border:0;background:transparent;color:inherit";
      btn=document.createElement("button");
      btn.type="button";btn.className="ihui-btn ihui-btn-xs";btn.textContent="Send";
      btn.style.cssText="border:0;background:#0a84ff;color:#fff";
      var send=function(){
        var txt=input.value.trim();if(!txt||working)return;
        input.value="";working=true;btn.disabled=true;emit();
        var done=function(){working=false;btn.disabled=false;emit()};
        if(served.session&&typeof session.open==="function")session.open().send(txt).then(done,done);
        else if(served.comments&&typeof comments.sendToClaude==="function")comments.sendToClaude({anchor:{path:"body",x:0.5,y:0.5},text:txt}).then(done,done);
        else done();
      };
      input.addEventListener("input",emit);
      input.addEventListener("focus",function(){focused=true;emit()});
      input.addEventListener("blur",function(){focused=false;emit()});
      input.addEventListener("keydown",function(e){
        if(e.key==="Enter"){e.preventDefault();send()}
        else if(e.key==="Escape")wrap.dispatchEvent(new Event("cancel",{bubbles:true}));
      });
      btn.addEventListener("click",send);
      wrap.appendChild(input);wrap.appendChild(btn);host.appendChild(wrap);emit();
    }else if(typeof o.change==="function")emit();
    return Promise.resolve(freeze({
      set:function(patch){
        if(!alive||!patch||typeof patch!=="object")return Promise.resolve();
        if(patch.about!==undefined)about=patch.about;
        if(patch.mode==="open"&&input)input.focus();
        if(patch.mode==="hidden"&&wrap)wrap.hidden=true;
        if(patch.mode==="open"&&wrap)wrap.hidden=false;
        emit();return Promise.resolve();
      },
      release:function(){
        alive=false;if(wrap){wrap.remove();wrap=null}
        if(typeof o.change==="function")try{o.change(null)}catch(_){}
      }
    }));
  }
  var ui=freeze({share:function(o){return makeUIControl("share",o)},comment:function(o){return makeUIControl("comment",o)},people:function(o){return makeUIControl("people",o)},composer:makeUIComposer});
  if(uiServed&&typeof customElements!=="undefined"&&typeof HTMLElement!=="undefined"){
    var uiBaseCss=(function(){try{var el=document.querySelector&&document.querySelector("style[data-ihui-static-controls]");return el&&el.textContent||""}catch(_){return""}})();
    var UI_STYLE=":host{display:inline-flex;vertical-align:middle}:host([hidden]){display:none!important}button{all:unset;color:inherit;background:color-mix(in srgb,currentColor 6%,var(--card,#fff))}"+${JSON.stringify(STATIC_HTML_BUTTONS_CSS)}+":host([open]) button{background:color-mix(in srgb,currentColor 14%,var(--card,#fff))}";
    ["share","comment","people"].forEach(function(kind){
      var tag="claude-"+kind;
      if(customElements.get(tag))return;
      customElements.define(tag,class extends HTMLElement{
        constructor(){
          super();
          var sr=this.attachShadow({mode:"open"});
          var st=document.createElement("style");st.textContent=UI_STYLE+uiBaseCss;
          this._btn=document.createElement("button");this._btn.type="button";this._btn.className="ihui-btn ihui-btn-xs";this._state=null;this._ctl=null;
          sr.append(st,document.createElement("slot"),this._btn);
          this._btn.addEventListener("click",function(){
            if(this._ctl&&this._state&&!this._state.disabled)this._ctl.set({open:!this._state.open});
          }.bind(this));
        }
        connectedCallback(){
          var self=this;
          this._p=ui[kind]({at:this,change:function(s){
            self._state=s;self.hidden=!s;if(!s)return;
            self.toggleAttribute("open",!!s.open);self.toggleAttribute("disabled",!!s.disabled);
            if(s.count!=null)self.setAttribute("count",String(s.count));
            if(s.total!=null)self.setAttribute("total",String(s.total));
            if(s.badge)self.setAttribute("badge",String(s.badge));else self.removeAttribute("badge");
            self._btn.textContent=kind==="people"?(s.label||"People")+" ("+(s.total||1)+")":(s.label||kind)+(s.count?" "+s.count:"");
          }});
          this._p.then(function(ctl){self._ctl=ctl});
        }
        disconnectedCallback(){if(this._p)this._p.then(function(ctl){ctl.release()})}
      });
    });
    if(!customElements.get("claude-header")){
      customElements.define("claude-header",class extends HTMLElement{
        constructor(){
          super();
          var sr=this.attachShadow({mode:"open"});
          var st=document.createElement("style");st.textContent=":host{display:flex;align-items:center;gap:6px;padding:4px 8px}div{display:flex;align-items:center;gap:4px;margin-inline-start:auto}";
          var right=document.createElement("div");
          ["people","comment","share"].forEach(function(k){right.appendChild(document.createElement("claude-"+k))});
          sr.append(st,document.createElement("slot"),right);
        }
      });
    }
    if(!customElements.get("claude-composer")){
      customElements.define("claude-composer",class extends HTMLElement{
        constructor(){
          super();
          var sr=this.attachShadow({mode:"open"});
          var st=document.createElement("style");st.textContent=":host{display:block;max-width:100%}@media print{:host{display:none}}"+uiBaseCss;
          this._seat=document.createElement("div");
          sr.append(st,this._seat,document.createElement("slot"));
        }
        connectedCallback(){
          var self=this;
          this._p=ui.composer({in:this._seat,grows:"up",about:this.about,change:function(s){self.toggleAttribute("available",!!s)}});
        }
        disconnectedCallback(){if(this._p)this._p.then(function(ctl){ctl.release()})}
      });
    }
  }
  // -- desktop（原生桌面桥，对齐上游契约）：default/app/full 三层权限由宿主判定 --
  var desktopReqN=0,desktopWait={},handleDesktopEvent=function(){};
  var desktopServed=!!(C.caps&&C.caps.desktop&&window.parent!==window);
  var desktop=(function(){
    var handles={},hidN=0;
    function dErr(e){
      var msg=e&&e.code?e.code+": "+((e&&e.message)||""):((e&&e.message)||String(e));
      var err=new Error(msg);
      if(e&&e.code)err.code=e.code;
      return err;
    }
    function rpc(mod,method){
      var args=Array.prototype.slice.call(arguments,2);
      if(!permShellUp())return Promise.reject(dErr({code:"EPERM",message:"desktop requires Magpie's viewer shell"}));
      var req=++desktopReqN;
      return new Promise(function(res,rej){
        desktopWait[req]=function(d){delete desktopWait[req];if(d.error)rej(dErr(d.error));else res(d.value)};
        try{window.parent.postMessage({source:"magpie-page",t:"desktop-rpc",req:req,module:mod,method:method,args:args},"*")}catch(e){delete desktopWait[req];rej(dErr({code:"EIO",message:"can't reach the viewer shell"}))}
      });
    }
    function allocHandle(prefix,initListeners){
      var id=prefix+"-"+(++hidN)+"-"+Math.random().toString(36).slice(2,7);
      var map={};
      (initListeners||[]).forEach(function(pair){map[pair[0]]=[pair[1]]});
      handles[id]={listeners:map,backlog:{}};
      return id;
    }
    function onHandle(id,ev,fn){
      var h=handles[id];
      if(!h)return;
      (h.listeners[ev]=h.listeners[ev]||[]).push(fn);
      var back=h.backlog[ev]||[];
      delete h.backlog[ev];
      back.forEach(function(p){dispatchHandle(h,ev,p)});
    }
    function dispatchHandle(h,ev,payload){
      var ls=h.listeners[ev];
      if(!ls||!ls.length)return false;
      var callArgs=ev==="exit"&&payload&&typeof payload==="object"
        ? (payload.exitCode!==undefined?[{exitCode:payload.exitCode}]:[payload.code,payload.signal])
        : (ev==="error"?[dErr(payload)]:[payload]);
      ls.slice().forEach(function(fn){try{fn.apply(null,callArgs)}catch(e){}});
      return true;
    }
    handleDesktopEvent=function(ev){
      if(!ev||typeof ev!=="object"||!handles[ev.id])return;
      var h=handles[ev.id];
      if(!dispatchHandle(h,ev.event,ev.payload)){(h.backlog[ev.event]=h.backlog[ev.event]||[]).push(ev.payload)}
    };
    function wrapMethods(mod,names){
      var out={};
      names.split(" ").forEach(function(m){out[m]=function(){return rpc.apply(null,[mod,m].concat(Array.prototype.slice.call(arguments)))}});
      return freeze(out);
    }
    var osBase=wrapMethods("os","platform arch info");
    var osNS=Object.assign({},osBase);
    "release hostname homedir tmpdir username cpus totalmem uptime".split(" ").forEach(function(k){
      osNS[k]=function(){return rpc("os","info").then(function(info){return info&&info[k]})};
    });
    var shortcuts={};
    var menuClickId="",trayClickId="";
    function packMenu(items,cbMap){
      if(!Array.isArray(items))throw new TypeError("A menu template is an array of menu items.");
      return items.map(function(it){
        var copy=Object.assign({},it);
        if(typeof it.click==="function"){var cid="c"+(Object.keys(cbMap).length+1);cbMap[cid]=it.click;copy.click=cid}
        if(Array.isArray(it.submenu))copy.submenu=packMenu(it.submenu,cbMap);
        return copy;
      });
    }
    var ns=freeze({
      fs:wrapMethods("fs","readFile writeFile appendFile readdir stat lstat exists mkdir rm rmdir rename copyFile realpath"),
      os:freeze(osNS),
      shell:wrapMethods("shell","openPath showItemInFolder trashItem"),
      window:wrapMethods("window","setOptions getOptions place show hide getBounds setBounds print setIgnoreMouseEvents setVisibleOnAllWorkspaces setDraggableRegions"),
      notification:wrapMethods("notification","show"),
      dialog:wrapMethods("dialog","showOpenDialog showSaveDialog"),
      clipboard:wrapMethods("clipboard","readText writeText clear readImage"),
      screen:wrapMethods("screen","getCursorScreenPoint getAllDisplays"),
      install:(function(){
        var o={
          state:function(){return rpc("install","state")},
          request:function(){return rpc("install","request")}
        };
        Object.defineProperty(o,"uninstall",{value:function(){return rpc("install","uninstall")},enumerable:false});
        return freeze(o);
      })(),
      permissions:freeze({
        state:function(tier){return tier===undefined?rpc("permissions","state"):rpc("permissions","state",tier)},
        request:function(tier){return rpc("permissions","request",tier||"app")},
        manage:function(){return permissions.manage()}
      }),
      childProcess:freeze({
        exec:function(cmd,opts){return rpc("childProcess","exec",cmd,opts)},
        spawn:function(cmd,args,opts){
          var id=allocHandle("cp");
          var pidP=rpc("childProcess","spawn",id,cmd,args||[],opts||{}).then(function(r){return r&&r.pid},function(e){
            handleDesktopEvent({id:id,event:"error",payload:{message:e.message}});
            return null;
          });
          var onceStarted=function(m){
            var rest=Array.prototype.slice.call(arguments,1);
            return pidP.then(function(){return rpc.apply(null,["childProcess",m,id].concat(rest))});
          };
          return {
            pid:pidP,
            stdout:{on:function(ev,fn){if(ev==="data")onHandle(id,"stdout",fn)}},
            stderr:{on:function(ev,fn){if(ev==="data")onHandle(id,"stderr",fn)}},
            stdin:{write:function(d){return onceStarted("write",d)},end:function(){return onceStarted("end")}},
            on:function(ev,fn){if(ev==="exit"||ev==="close"||ev==="error")onHandle(id,ev==="close"?"exit":ev,fn)},
            kill:function(sig){return onceStarted("kill",sig)}
          };
        }
      }),
      pty:freeze({
        spawn:function(cmd,args,opts){
          var id=allocHandle("pty");
          var pidP=rpc("pty","spawn",id,cmd,args||[],opts||{}).then(function(r){return r&&r.pid},function(e){
            handleDesktopEvent({id:id,event:"error",payload:{message:e.message}});
            return null;
          });
          var onceStarted=function(m){
            var rest=Array.prototype.slice.call(arguments,1);
            return pidP.then(function(){return rpc.apply(null,["pty",m,id].concat(rest))});
          };
          return {
            pid:pidP,
            onData:function(fn){onHandle(id,"data",fn)},
            onExit:function(fn){onHandle(id,"exit",fn)},
            onError:function(fn){onHandle(id,"error",fn)},
            write:function(d){return onceStarted("write",d)},
            resize:function(cols,rows){return onceStarted("resize",cols,rows)},
            kill:function(){return onceStarted("kill")}
          };
        }
      }),
      globalShortcut:freeze({
        register:function(accel,cb){
          var id=allocHandle("gs",[["pressed",function(){if(typeof cb==="function")cb()}]]);
          return rpc("globalShortcut","register",id,accel).then(function(ok){
            if(ok){if(shortcuts[accel])delete handles[shortcuts[accel]];shortcuts[accel]=id}else delete handles[id];
            return ok;
          });
        },
        unregister:function(accel){
          return rpc("globalShortcut","unregister",accel).then(function(){
            if(shortcuts[accel]){delete handles[shortcuts[accel]];delete shortcuts[accel]}
          });
        },
        unregisterAll:function(){
          return rpc("globalShortcut","unregisterAll").then(function(){
            Object.keys(shortcuts).forEach(function(k){delete handles[shortcuts[k]];delete shortcuts[k]});
          });
        }
      }),
      Menu:freeze({
        setApplicationMenu:function(tpl){
          if(tpl==null){
            return rpc("Menu","setApplicationMenu",null).then(function(r){if(menuClickId){delete handles[menuClickId];menuClickId=""}return r});
          }
          var cbs={},items=packMenu(tpl,cbs);
          var id=allocHandle("menu",[["click",function(ev){if(ev&&cbs[ev.item])cbs[ev.item](ev)}]]);
          return rpc("Menu","setApplicationMenu",id,items).then(function(r){
            if(menuClickId)delete handles[menuClickId];
            menuClickId=id;
            return r;
          });
        },
        popup:function(tpl){
          var cbs={},items=packMenu(tpl,cbs);
          var id=allocHandle("menu",[["click",function(ev){if(ev&&cbs[ev.item])cbs[ev.item](ev)}]]);
          return rpc("Menu","popup",id,items).then(function(r){delete handles[id];return r},function(e){delete handles[id];throw e});
        }
      }),
      app:freeze({
        dock:freeze({
          setIcon:function(icon){return rpc("app","setDockIcon",icon)},
          setBadge:function(badge){return rpc("app","setDockBadge",badge)},
          setProgress:function(){return Promise.resolve(false)},
          setMenu:function(){return Promise.resolve(false)}
        })
      }),
      tray:freeze({
        set:function(opts){
          var o=opts&&typeof opts==="object"?Object.assign({},opts):{};
          var cbs={};
          var packedMenu=Array.isArray(o.menu)?packMenu(o.menu,cbs):o.menu;
          var onClick=typeof o.click==="function"?o.click:null;
          delete o.click;
          if(o.menu!==undefined)o.menu=packedMenu;
          var id=allocHandle("tray",[["click",function(ev){if(ev&&cbs[ev.item])cbs[ev.item](ev)}],["pressed",function(){if(onClick)onClick()}]]);
          return rpc("tray","set",id,o).then(function(r){
            if(trayClickId)delete handles[trayClickId];
            trayClickId=id;
            return r;
          });
        },
        remove:function(){
          return rpc("tray","remove").then(function(){if(trayClickId){delete handles[trayClickId];trayClickId=""}});
        }
      })
    });
    if(desktopServed){
      try{window.__claudeDesktop=ns;window.claudeArtifacts=ns}catch(e){}
      var dragLast="",dragScheduled=false;
      function collectDragRegions(){
        dragScheduled=false;
        if(typeof document==="undefined"||!document.body)return;
        var regs=[];
        var all=document.body.querySelectorAll("*");
        for(var i=0;i<all.length&&regs.length<128;i++){
          var el=all[i];
          var cs=window.getComputedStyle?getComputedStyle(el):null;
          var ar=cs?(cs.getPropertyValue("app-region")||cs.getPropertyValue("-webkit-app-region")||cs.getPropertyValue("--app-region")||"").trim().toLowerCase():"";
          if(ar!=="drag"&&ar!=="no-drag"){
            var stAttr=el.getAttribute&&el.getAttribute("style");
            if(stAttr){var sm=/(?:^|;)\s*(?:-webkit-)?app-region\s*:\s*(drag|no-drag)\b/i.exec(stAttr);if(sm)ar=sm[1].toLowerCase()}
          }
          if(ar!=="drag"&&ar!=="no-drag"&&el.getAttribute){
            var da=(el.getAttribute("data-app-region")||"").trim().toLowerCase();
            if(da==="drag"||da==="no-drag")ar=da;
            else if(el.hasAttribute("data-wails-drag"))ar="drag";
          }
          if(ar!=="drag"&&ar!=="no-drag")continue;
          var r=el.getBoundingClientRect();
          if(r.width<=0||r.height<=0)continue;
          regs.push({x:Math.round(r.left),y:Math.round(r.top),width:Math.round(r.width),height:Math.round(r.height),draggable:ar==="drag"});
        }
        var key=JSON.stringify(regs);
        if(key===dragLast)return;
        var prev=dragLast;
        dragLast=key;
        if(regs.length||prev)rpc("window","setDraggableRegions",regs).catch(function(){});
      }
      function scheduleDragRegions(){
        if(dragScheduled)return;
        dragScheduled=true;
        setTimeout(collectDragRegions,120);
      }
      if(typeof MutationObserver==="function"){
        var initDrag=function(){
          scheduleDragRegions();
          if(document.body)new MutationObserver(scheduleDragRegions).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["style","class"]});
        };
        if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",initDrag);
        else initDrag();
        window.addEventListener("resize",scheduleDragRegions);
      }
    }
    return ns;
  })();
  var served={permissions:true,user:true,db:!!(C.caps&&C.caps.db),artifact:!!(C.caps&&(C.caps.artifact||C.caps.self)),self:!!(C.caps&&(C.caps.artifact||C.caps.self)),assets:!!(C.caps&&C.caps.assets),mcp:!!(C.caps&&C.caps.mcp&&window.parent!==window),room:!!(C.caps&&C.caps.room),network:!!(C.caps&&C.caps.network),paste:!!(C.caps&&C.caps.paste&&window.parent!==window),comments:!!(C.caps&&C.caps.comments),downloads:!!(C.caps&&C.caps.downloads),files:!!(C.caps&&C.caps.files),dictation:!!(C.caps&&C.caps.dictation&&window.parent!==window),tts:!!(C.caps&&C.caps.tts&&window.parent!==window&&typeof Audio==="function"),sample:!!(C.caps&&C.caps.sample),embed:!!(C.caps&&C.caps.embed),reads:!!(C.caps&&C.caps.reads),trace:!!(C.caps&&C.caps.trace),endpoints:!!(C.caps&&C.caps.endpoints),server:!!(C.caps&&C.caps.server),session:!!(C.caps&&C.caps.session),call:!!(C.caps&&C.caps.call&&window.parent!==window),desktop:desktopServed,ui:uiServed};
var impls={db:db,user:user,permissions:permissions,artifact:artifact,self:artifact,assets:assets,room:room,network:network,paste:paste,comments:comments,downloads:downloads,files:files,mcp:mcp,dictation:dictation,tts:tts,sample:sample,embed:embed,reads:reads,trace:trace,endpoints:endpoints,server:server,session:session,call:voiceCall,desktop:desktop,ui:ui};
var memo={};
function use(name){name=String(name);if(!Object.prototype.hasOwnProperty.call(impls,name))return Promise.resolve(null);if(memo[name])return memo[name];return (memo[name]=Promise.resolve().then(function(){if(name==="room"&&served.room)ensureLobby();return served[name]?impls[name]:null}))}
var claudeObj={use:use};
try{Object.defineProperty(claudeObj,"hot",{value:hot,writable:false,configurable:false,enumerable:false})}catch(_){}
try{Object.defineProperty(window,"claude",{value:freeze(claudeObj),writable:false,configurable:false,enumerable:true})}catch(e){window.claude=freeze(claudeObj)}
installDeviceShims();
function hotHello(){if(window.parent&&window.parent!==window){try{window.parent.postMessage({source:"magpie-page",t:"hello",follows:follows},"*")}catch(_){}}}
})();`
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
