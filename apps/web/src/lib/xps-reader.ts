// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * XPS / OXPS 纯前端分页读取器（2026-12-28）。
 *
 * XPS 与 OXPS 本质是 ZIP 容器：FixedDocumentSequence.fdseq → *.fdoc → *.fpage。
 * 这里解析文档顺序与每个固定页里的 Glyphs（文本）、Path（矢量）与 ImageBrush（内嵌位图），
 * 输出可直接用 React SVG 分页渲染的模型；不依赖服务端、不转 PDF、不执行任何脚本。
 * 内嵌 .odttf 字体按 XPS 规范还原前 32 字节后经 FontFace 注入，缺失字形才回落系统字体。
 */

import JSZip from 'jszip'
import { normalizeArchivePath } from './archive-path'
import { FONT_STYLES, FONT_WEIGHTS } from '@ihui/design-tokens'
import { fileExtOf } from '@ihui/shared/utils'

export interface XpsTextItem {
  readonly kind: 'text'
  readonly text: string
  readonly x: number
  readonly y: number
  readonly fontSize: number
  readonly fill: string
  readonly transform?: string
  readonly fontStyle?: 'italic' | 'normal'
  readonly fontWeight?: number
  readonly fontFamily?: string
}

export interface XpsEmbeddedFont {
  readonly family: string
  readonly sourceName: string
  readonly mime: string
  readonly bytes: Uint8Array
}

export interface XpsPathItem {
  readonly kind: 'path'
  readonly d: string
  readonly fill: string
  readonly stroke?: string
  readonly strokeWidth?: number
  readonly fillRule?: 'evenodd' | 'nonzero'
  readonly transform?: string
}

export interface XpsImageItem {
  readonly kind: 'image'
  readonly href: string
  readonly clipD: string
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly transform?: string
}

export type XpsDrawItem = XpsTextItem | XpsPathItem | XpsImageItem

export interface XpsPage {
  readonly index: number
  readonly source: string
  readonly width: number
  readonly height: number
  readonly items: readonly XpsDrawItem[]
  readonly text: string
}

export interface XpsDocument {
  readonly pages: readonly XpsPage[]
  readonly note: string
  readonly fonts: readonly XpsEmbeddedFont[]
}

type Matrix = readonly [number, number, number, number, number, number]

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0]
const NUMBER_RE = /-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g

function parseNumbers(text: string): number[] {
  const matches = text.match(NUMBER_RE)
  if (!matches) return []
  return matches.map((value) => Number(value)).filter((value) => Number.isFinite(value))
}

function localNameOf(element: Element): string {
  const local = element.localName || element.nodeName.split(':').pop() || ''
  return local.toLowerCase()
}

function parseXml(text: string): Document | null {
  try {
    const doc = new DOMParser().parseFromString(text, 'application/xml')
    if (doc.getElementsByTagName('parsererror').length > 0) return null
    if (!doc.documentElement) return null
    return doc
  } catch {
    return null
  }
}

function getAttr(element: Element, name: string): string | null {
  const direct = element.getAttribute(name)
  if (direct !== null) return direct
  const lower = name.toLowerCase()
  for (const attr of Array.from(element.attributes)) {
    if (attr.localName.toLowerCase() === lower || attr.name.toLowerCase() === lower) {
      return attr.value
    }
  }
  return null
}

function elementsByLocalName(root: Document | Element, local: string): Element[] {
  const target = local.toLowerCase()
  const list = Array.from(root.getElementsByTagName('*'))
  return list.filter((element) => localNameOf(element) === target)
}

function parseMatrix(raw: string | null): Matrix | null {
  if (!raw) return null
  const values = parseNumbers(raw)
  if (values.length < 6) return null
  return [values[0]!, values[1]!, values[2]!, values[3]!, values[4]!, values[5]!]
}

function multiply(parent: Matrix, child: Matrix): Matrix {
  const [pa, pb, pc, pd, pe, pf] = parent
  const [ca, cb, cc, cd, ce, cf] = child
  return [
    pa * ca + pc * cb,
    pb * ca + pd * cb,
    pa * cc + pc * cd,
    pb * cc + pd * cd,
    pa * ce + pc * cf + pe,
    pb * ce + pd * cf + pf,
  ]
}

function matrixToSvg(matrix: Matrix): string | undefined {
  const [a, b, c, d, e, f] = matrix
  if (a === 1 && b === 0 && c === 0 && d === 1 && e === 0 && f === 0) return undefined
  const fmt = (value: number) => Number(value.toFixed(6)).toString()
  return `matrix(${fmt(a)} ${fmt(b)} ${fmt(c)} ${fmt(d)} ${fmt(e)} ${fmt(f)})`
}

function readElementTransform(element: Element): Matrix | null {
  const direct = parseMatrix(getAttr(element, 'RenderTransform'))
  if (direct) return direct
  for (const child of Array.from(element.children)) {
    const name = localNameOf(child)
    if (name.endsWith('.rendertransform') || name === 'rendertransform') {
      const matrixElement =
        localNameOf(child) === 'matrixtransform'
          ? child
          : (elementsByLocalName(child, 'MatrixTransform')[0] ?? null)
      const parsed = parseMatrix(matrixElement ? getAttr(matrixElement, 'Matrix') : null)
      if (parsed) return parsed
    }
  }
  return null
}

function normalizeHexColor(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return '#000000'
  const hex = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed
  if (/^[0-9a-fA-F]{6}$/.test(hex)) return `#${hex.toLowerCase()}`
  if (/^[0-9a-fA-F]{8}$/.test(hex)) {
    const alpha = parseInt(hex.slice(0, 2), 16) / 255
    const r = parseInt(hex.slice(2, 4), 16)
    const g = parseInt(hex.slice(4, 6), 16)
    const b = parseInt(hex.slice(6, 8), 16)
    if (alpha <= 0) return 'transparent'
    if (alpha >= 0.999) return `#${hex.slice(2).toLowerCase()}`
    return `rgba(${r}, ${g}, ${b}, ${Number(alpha.toFixed(3))})`
  }
  if (/^[0-9a-fA-F]{3}$/.test(hex)) {
    return `#${hex
      .split('')
      .map((char) => char + char)
      .join('')
      .toLowerCase()}`
  }
  if (/^[a-zA-Z]+$/.test(trimmed) && trimmed.length <= 20) return trimmed
  return '#000000'
}

function parseColor(raw: string | null): string | null {
  if (!raw) return null
  const value = raw.trim()
  if (!value) return null
  if (value.startsWith('ContextColor')) return null
  return normalizeHexColor(value)
}

function findBrushColor(element: Element, brushAttribute: string): string | null {
  const direct = parseColor(getAttr(element, brushAttribute))
  if (direct) return direct
  const target = `${localNameOf(element)}.${brushAttribute.toLowerCase()}`
  for (const child of Array.from(element.children)) {
    const childName = localNameOf(child)
    if (childName === target || childName === brushAttribute.toLowerCase()) {
      const solid = elementsByLocalName(child, 'SolidColorBrush')[0]
      if (solid) {
        const color = parseColor(getAttr(solid, 'Color'))
        if (color) return color
      }
    }
  }
  return null
}

function readImageBrushSource(element: Element): string | null {
  for (const brush of elementsByLocalName(element, 'ImageBrush')) {
    const source = getAttr(brush, 'ImageSource')
    if (source) return source
  }
  return null
}

function resolveEntryPath(basePath: string, reference: string): string {
  const cleaned = reference.replace(/&amp;/g, '&').replace(/\\/g, '/').trim()
  const baseDir = basePath.includes('/') ? basePath.slice(0, basePath.lastIndexOf('/')) : ''
  const combined = cleaned.startsWith('/') ? cleaned.slice(1) : `${baseDir}/${cleaned}`
  const stack: string[] = []
  for (const segment of combined.split('/')) {
    if (!segment || segment === '.') continue
    if (segment === '..') stack.pop()
    else stack.push(segment)
  }
  return stack.join('/')
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

function isSfntFont(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false
  const tag =
    ((bytes[0] ?? 0) << 24) | ((bytes[1] ?? 0) << 16) | ((bytes[2] ?? 0) << 8) | (bytes[3] ?? 0)
  if (tag === 0x00010000) return true
  const magic = String.fromCharCode(bytes[0] ?? 0, bytes[1] ?? 0, bytes[2] ?? 0, bytes[3] ?? 0)
  return (
    magic === 'OTTO' ||
    magic === 'true' ||
    magic === 'typ1' ||
    magic === 'ttcf' ||
    magic === 'wOFF' ||
    magic === 'wOF2'
  )
}

function xpsFontMimeOf(bytes: Uint8Array): string {
  const magic = String.fromCharCode(bytes[0] ?? 0, bytes[1] ?? 0, bytes[2] ?? 0, bytes[3] ?? 0)
  if (magic === 'OTTO') return 'font/otf'
  if (magic === 'ttcf') return 'font/collection'
  if (magic === 'wOFF') return 'font/woff'
  if (magic === 'wOF2') return 'font/woff2'
  return 'font/ttf'
}

/**
 * 还原 XPS/ODTTF 字体：文件名（GUID）去掉连字符后按字节顺序取反，与前 32 字节循环 XOR。
 * 还原后必须是合法 sfnt 字体头，否则视为损坏/非字体的 .odttf 并忽略。
 */
export function deobfuscateOdttf(bytes: Uint8Array, fileName: string): Uint8Array | null {
  const base = fileName.replace(/\\/g, '/').split('/').pop() ?? ''
  if (!/\.odttf$/i.test(base)) return null
  const compact = base
    .replace(/\.odttf$/i, '')
    .replace(/[{}]/g, '')
    .replace(/-/g, '')
  if (!/^[0-9a-fA-F]{32}$/.test(compact)) return null
  const key = new Uint8Array(16)
  for (let i = 0; i < 16; i++) key[i] = parseInt(compact.slice(i * 2, i * 2 + 2), 16)
  const out = bytes.slice()
  const count = Math.min(32, out.length)
  for (let i = 0; i < count; i++) out[i] = (out[i] ?? 0) ^ (key[15 - (i % 16)] ?? 0)
  return isSfntFont(out) ? out : null
}

interface XpsFontLookup {
  readonly byPath: ReadonlyMap<string, string>
  readonly byBase: ReadonlyMap<string, string>
}

function mimeForName(name: string): string | null {
  const ext = fileExtOf(name)
  if (ext === 'png') return 'image/png'
  if (ext === 'jpg' || ext === 'jpeg' || ext === 'jpe') return 'image/jpeg'
  if (ext === 'gif') return 'image/gif'
  if (ext === 'bmp') return 'image/bmp'
  if (ext === 'webp') return 'image/webp'
  if (ext === 'svg') return 'image/svg+xml'
  return null
}

function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' })
}

interface ZipAccess {
  readonly zip: JSZip
  readonly entries: Map<string, string>
}

function buildZipAccess(zip: JSZip): ZipAccess {
  const entries = new Map<string, string>()
  for (const name of Object.keys(zip.files)) {
    const file = zip.files[name]
    if (!file || file.dir) continue
    entries.set(name.toLowerCase(), name)
  }
  return { zip, entries }
}

async function readEntryText(access: ZipAccess, path: string): Promise<string | null> {
  const actual = access.entries.get(path.toLowerCase())
  if (!actual) return null
  const file = access.zip.file(actual)
  if (!file) return null
  try {
    return await file.async('string')
  } catch {
    return null
  }
}

async function readEntryBytes(access: ZipAccess, path: string): Promise<Uint8Array | null> {
  const actual = access.entries.get(path.toLowerCase())
  if (!actual) return null
  const file = access.zip.file(actual)
  if (!file) return null
  try {
    return await file.async('uint8array')
  } catch {
    return null
  }
}

function sortFpageFallback(entries: string[]): string[] {
  return entries
    .filter((name) => name.toLowerCase().endsWith('.fpage'))
    .sort((a, b) => naturalCompare(a, b))
}

async function collectPageSources(access: ZipAccess): Promise<string[]> {
  const sources: string[] = []
  const sequences = Array.from(access.entries.values())
    .filter((name) => name.toLowerCase().endsWith('.fdseq'))
    .sort((a, b) => {
      const aFixed = /(^|\/)fixeddocumentsequence\.fdseq$/i.test(a) ? 0 : 1
      const bFixed = /(^|\/)fixeddocumentsequence\.fdseq$/i.test(b) ? 0 : 1
      return aFixed - bFixed || naturalCompare(a, b)
    })
  const documents: Array<{ path: string; base: string }> = []
  for (const seqPath of sequences) {
    const text = await readEntryText(access, seqPath)
    if (!text) continue
    const doc = parseXml(text)
    if (!doc) continue
    const refs = elementsByLocalName(doc, 'FixedDocumentReference')
    for (const ref of refs) {
      const source = getAttr(ref, 'Source')
      if (source) documents.push({ path: resolveEntryPath(seqPath, source), base: seqPath })
    }
    if (refs.length > 0) break
  }
  if (documents.length === 0) {
    const fdocs = Array.from(access.entries.values())
      .filter((name) => name.toLowerCase().endsWith('.fdoc'))
      .sort(naturalCompare)
    for (const path of fdocs) documents.push({ path, base: path })
  }
  for (const documentRef of documents) {
    const actualKey = access.entries.get(documentRef.path.toLowerCase())
    if (!actualKey) continue
    const text = await readEntryText(access, actualKey)
    if (!text) continue
    const doc = parseXml(text)
    if (!doc) continue
    const pageRefs = elementsByLocalName(doc, 'PageContent')
    for (const pageRef of pageRefs) {
      const source = getAttr(pageRef, 'Source')
      if (!source) continue
      const resolved = resolveEntryPath(actualKey, source)
      const hit = access.entries.get(resolved.toLowerCase())
      if (hit) sources.push(hit)
    }
  }
  if (sources.length > 0) return sources
  return sortFpageFallback(Array.from(access.entries.values()))
}

function getPathData(element: Element): string | null {
  const raw = getAttr(element, 'Data')
  if (!raw) return null
  const stripped = raw.replace(/^\s*[Ff][01]\s*/, '').trim()
  if (!stripped) return null
  return stripped
}

function pathFillRule(raw: string | null): 'evenodd' | 'nonzero' | undefined {
  if (!raw) return undefined
  if (/^\s*[Ff]0\b/.test(raw) || /^\s*[Ff]0(?=[MmLlCcQqAaZzHhVv])/.test(raw)) return 'evenodd'
  return undefined
}

function pathBounds(
  pathData: string,
): { x: number; y: number; width: number; height: number } | null {
  const numbers = parseNumbers(pathData)
  if (numbers.length < 4) return null
  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY
  for (let i = 0; i + 1 < numbers.length; i += 2) {
    const x = numbers[i]!
    const y = numbers[i + 1]!
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  const width = maxX - minX
  const height = maxY - minY
  if (!(width > 0) || !(height > 0)) return null
  return { x: minX, y: minY, width, height }
}

const SKIPPED_CONTAINERS = new Set([
  'fixedpage.resources',
  'canvas.resources',
  'resourcedictionary',
  'documentoutline',
  'storyfragments',
  'pagecontent',
  'glyphs.fill',
  'path.fill',
  'path.stroke',
])

async function parseFixedPage(
  access: ZipAccess,
  pagePath: string,
  index: number,
  imageCache: Map<string, string | null>,
  fontLookup: XpsFontLookup,
): Promise<XpsPage | null> {
  const text = await readEntryText(access, pagePath)
  if (!text) return null
  const doc = parseXml(text)
  if (!doc) return null
  const root = doc.documentElement
  if (localNameOf(root) !== 'fixedpage') return null
  const width = Number(getAttr(root, 'Width')) || 816
  const height = Number(getAttr(root, 'Height')) || 1056
  const items: XpsDrawItem[] = []
  const textChunks: string[] = []

  const loadImage = async (source: string): Promise<string | null> => {
    const resolved = resolveEntryPath(pagePath, source)
    const key = resolved.toLowerCase()
    const cached = imageCache.get(key)
    if (cached !== undefined) return cached
    const actual = access.entries.get(key)
    if (!actual) {
      imageCache.set(key, null)
      return null
    }
    const mime = mimeForName(actual)
    if (!mime) {
      imageCache.set(key, null)
      return null
    }
    const bytes = await readEntryBytes(access, actual)
    if (!bytes || bytes.length === 0 || bytes.length > 32 * 1024 * 1024) {
      imageCache.set(key, null)
      return null
    }
    const url = `data:${mime};base64,${bytesToBase64(bytes)}`
    imageCache.set(key, url)
    return url
  }

  const walk = async (element: Element, parentTransform: Matrix): Promise<void> => {
    for (const child of Array.from(element.children)) {
      const name = localNameOf(child)
      if (SKIPPED_CONTAINERS.has(name) || name.endsWith('.resources')) continue
      const own = readElementTransform(child)
      const transform = own ? multiply(parentTransform, own) : parentTransform
      const transformSvg = matrixToSvg(transform)
      if (name === 'glyphs') {
        const unicode = getAttr(child, 'UnicodeString') ?? ''
        if (unicode) {
          const origin = parseNumbers(getAttr(child, 'Origin') ?? '')
          const fontSize = Number(getAttr(child, 'FontRenderingEmSize')) || 12
          const fill = findBrushColor(child, 'Fill') ?? '#000000'
          const simulations = (getAttr(child, 'StyleSimulations') ?? '').toLowerCase()
          const fontUri = getAttr(child, 'FontUri') ?? ''
          const fontBase = fontUri.replace(/\\/g, '/').split('/').pop()?.toLowerCase() ?? ''
          const fontFamily = fontUri
            ? (fontLookup.byPath.get(resolveEntryPath(pagePath, fontUri).toLowerCase()) ??
              fontLookup.byPath.get(normalizeArchivePath(fontUri).toLowerCase()) ??
              fontLookup.byBase.get(fontBase))
            : undefined
          items.push({
            kind: 'text',
            text: unicode,
            x: origin[0] ?? 0,
            y: origin[1] ?? 0,
            fontSize,
            fill,
            ...(transformSvg ? { transform: transformSvg } : {}),
            ...(simulations.includes('italicsimulation') ? { fontStyle: FONT_STYLES.italic } : {}),
            ...(simulations.includes('boldsimulation') ? { fontWeight: FONT_WEIGHTS.bold } : {}),
            ...(fontFamily ? { fontFamily } : {}),
          })
          textChunks.push(unicode)
        }
        continue
      }
      if (name === 'path') {
        const rawData = getAttr(child, 'Data')
        const d = getPathData(child)
        if (!d) continue
        const imageSource = readImageBrushSource(child)
        if (imageSource) {
          const href = await loadImage(imageSource)
          const bounds = pathBounds(d)
          if (href && bounds) {
            items.push({
              kind: 'image',
              href,
              clipD: d,
              x: bounds.x,
              y: bounds.y,
              width: bounds.width,
              height: bounds.height,
              ...(transformSvg ? { transform: transformSvg } : {}),
            })
            continue
          }
        }
        const fill = findBrushColor(child, 'Fill')
        const stroke = findBrushColor(child, 'Stroke')
        if (!fill && !stroke) continue
        const strokeWidthRaw = Number(getAttr(child, 'StrokeThickness'))
        const strokeWidth =
          Number.isFinite(strokeWidthRaw) && strokeWidthRaw > 0 ? strokeWidthRaw : 1
        const fillRule = pathFillRule(rawData)
        items.push({
          kind: 'path',
          d,
          fill: fill ?? 'none',
          ...(stroke ? { stroke } : {}),
          ...(stroke ? { strokeWidth } : {}),
          ...(fillRule ? { fillRule } : {}),
          ...(transformSvg ? { transform: transformSvg } : {}),
        })
        continue
      }
      if (name === 'canvas' || name === 'fixedpage') {
        await walk(child, transform)
      }
      // 其它画刷、资源、元数据节点不参与绘制。
    }
  }

  await walk(root, IDENTITY)
  return {
    index,
    source: pagePath,
    width,
    height,
    items,
    text: textChunks.join(' '),
  }
}

/**
 * 打开 XPS / OXPS：按文档顺序解析全部固定页（不影响原文件，不写盘）。
 */
export async function openXps(bytes: Uint8Array): Promise<XpsDocument> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(bytes)
  } catch {
    throw new Error('不是有效的 XPS/OXPS 容器（ZIP 解析失败）')
  }
  const access = buildZipAccess(zip)
  if (access.entries.size === 0) throw new Error('XPS/OXPS 容器为空')
  const pageSources = await collectPageSources(access)
  if (pageSources.length === 0) {
    throw new Error('XPS/OXPS 中没有找到可渲染的固定页（.fpage）')
  }
  const fonts: XpsEmbeddedFont[] = []
  const fontByPath = new Map<string, string>()
  const fontByBase = new Map<string, string>()
  let fontBytesTotal = 0
  for (const actual of access.entries.values()) {
    if (!actual.toLowerCase().endsWith('.odttf')) continue
    const raw = await readEntryBytes(access, actual)
    if (!raw || raw.length < 4 || raw.length > 16 * 1024 * 1024) continue
    if (fontBytesTotal + raw.length > 48 * 1024 * 1024) break
    const restored = deobfuscateOdttf(raw, actual)
    if (!restored) continue
    const family = `IHUI-XPS-Font-${fonts.length}`
    fonts.push({ family, sourceName: actual, mime: xpsFontMimeOf(restored), bytes: restored })
    fontByPath.set(actual.toLowerCase(), family)
    const base = actual.split('/').pop()?.toLowerCase()
    if (base) fontByBase.set(base, family)
    fontBytesTotal += restored.length
  }
  const fontLookup: XpsFontLookup = { byPath: fontByPath, byBase: fontByBase }
  const pages: XpsPage[] = []
  const imageCache = new Map<string, string | null>()
  for (const source of pageSources) {
    const page = await parseFixedPage(access, source, pages.length, imageCache, fontLookup)
    if (page) pages.push(page)
  }
  if (pages.length === 0) {
    throw new Error('XPS/OXPS 的固定页均无法解析')
  }
  const imageCount = pages.reduce(
    (sum, page) => sum + page.items.filter((item) => item.kind === 'image').length,
    0,
  )
  const textCount = pages.reduce(
    (sum, page) => sum + page.items.filter((item) => item.kind === 'text').length,
    0,
  )
  const fontNote = fonts.length > 0 ? ` · 内嵌字体 ${fonts.length} 个已还原` : ''
  const note =
    (imageCount > 0
      ? `共 ${pages.length} 页 · 纯前端分页渲染（文本 ${textCount} 段、矢量与内嵌位图 ${imageCount} 处）`
      : `共 ${pages.length} 页 · 纯前端分页渲染（文本 ${textCount} 段、矢量图形已解析）`) + fontNote
  return { pages, note, fonts }
}
