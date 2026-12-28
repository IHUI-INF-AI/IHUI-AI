// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { normalizeArchivePath } from './archive-path'

export interface ChmTopic {
  readonly path: string
  readonly title: string
  readonly text: string
}

export interface ChmDocument {
  readonly topics: readonly ChmTopic[]
  readonly defaultPath: string
  readonly fileCount: number
  readonly note: string
}

const MAX_HTML_BYTES = 8 * 1024 * 1024
const MAX_TOPIC_CHARS = 24_000
const MAX_TOPICS = 600

const BLOCK_TAGS = new Set([
  'P',
  'DIV',
  'LI',
  'TR',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'SECTION',
  'ARTICLE',
  'PRE',
  'BLOCKQUOTE',
  'TABLE',
  'UL',
  'OL',
  'HR',
  'DT',
  'DD',
  'CENTER',
  'HEADER',
  'FOOTER',
])

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'HEAD',
  'TITLE',
  'XML',
  'OBJECT',
  'IFRAME',
  'FRAME',
  'FRAMESET',
])

function charsetLabelOf(head: string): string | null {
  const meta = /charset\s*=\s*["']?\s*([a-zA-Z0-9_-]+)/i.exec(head)
  if (!meta?.[1]) return null
  const label = meta[1].toLowerCase()
  if (label === 'gb2312' || label === 'gb_2312-80' || label === 'gb_2312') return 'gbk'
  if (label === 'iso-8859-1') return 'windows-1252'
  return label
}

/** 解码 CHM 内 HTML/HHC 文本：优先声明字符集，无声明时 UTF-8 严格解码，失败回落 GBK。 */
export function decodeChmHtml(bytes: Uint8Array): string {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  const head = data.subarray(0, Math.min(data.length, 4096))
  let ascii = ''
  for (let i = 0; i < head.length; i++) ascii += String.fromCharCode(head[i] ?? 0)
  const declared = charsetLabelOf(ascii)
  if (declared) {
    try {
      return new TextDecoder(declared).decode(data)
    } catch {
      // 声明的字符集不受支持时继续走无声明启发式。
    }
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(data)
  } catch {
    try {
      return new TextDecoder('gbk').decode(data)
    } catch {
      return new TextDecoder('utf-8').decode(data)
    }
  }
}

function safeDecodeUri(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function resolveTopicPath(basePath: string, reference: string): string {
  const cleaned = safeDecodeUri(reference.split('#')[0]?.split('?')[0]?.trim() ?? '').replace(
    /\\/g,
    '/',
  )
  if (!cleaned) return ''
  const baseDir = basePath.includes('/') ? basePath.slice(0, basePath.lastIndexOf('/')) : ''
  const combined = cleaned.startsWith('/')
    ? cleaned.slice(1)
    : baseDir
      ? `${baseDir}/${cleaned}`
      : cleaned
  const stack: string[] = []
  for (const segment of combined.split('/')) {
    if (!segment || segment === '.') continue
    if (segment === '..') {
      stack.pop()
      continue
    }
    stack.push(segment)
  }
  return normalizeArchivePath(stack.join('/'))
}

function basenameOf(path: string): string {
  return path.split('/').pop() ?? path
}

/** 解析 .hhc 目录中的「标题 → 本地页面」映射，用于主题列表显示和默认页选择。 */
export function parseChmTocTitles(files: ReadonlyMap<string, Uint8Array>): Map<string, string> {
  const titles = new Map<string, string>()
  const tocPaths = [...files.keys()]
    .filter((path) => /\.hh[ck]$/i.test(path))
    .sort(
      (a, b) => Number(!/toc\.hhc$/i.test(a)) - Number(!/toc\.hhc$/i.test(b)) || a.localeCompare(b),
    )
  for (const tocPath of tocPaths) {
    const bytes = files.get(tocPath)
    if (!bytes || bytes.length > MAX_HTML_BYTES) continue
    const doc = new DOMParser().parseFromString(decodeChmHtml(bytes), 'text/html')
    for (const object of Array.from(doc.getElementsByTagName('object'))) {
      const params = new Map<string, string>()
      for (const param of Array.from(object.getElementsByTagName('param'))) {
        const name = param.getAttribute('name')?.trim().toLowerCase()
        const value = param.getAttribute('value') ?? ''
        if (name) params.set(name, value)
      }
      const local = params.get('local')?.trim()
      const name = params.get('name')?.replace(/\s+/g, ' ').trim()
      if (!local || !name) continue
      const resolved = resolveTopicPath(tocPath, local)
      if (resolved && !titles.has(resolved.toLowerCase())) titles.set(resolved.toLowerCase(), name)
    }
  }
  return titles
}

function findFrameSrc(html: string): string | null {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const frame = doc.querySelector('frame[src], iframe[src]')
  const domSrc = frame?.getAttribute('src')?.trim()
  if (domSrc) return domSrc
  const match = /<frameset\b[\s\S]*?<frame\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i.exec(html)
  return match?.[1]?.trim() || null
}

/** 将 CHM 内 HTML 转为纯文本，剔除脚本/样式/嵌入对象，保留段落与换行。 */
export function htmlToText(html: string): { title: string; text: string } {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const title = (doc.querySelector('title')?.textContent ?? '').replace(/\s+/g, ' ').trim()
  const body = doc.body
  if (!body) return { title, text: '' }
  const chunks: string[] = []
  const pushBreak = () => {
    if (chunks.length > 0 && chunks[chunks.length - 1] !== '\n') chunks.push('\n')
  }
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      const raw = (node.textContent ?? '').replace(/\u00a0/g, ' ').replace(/[ \t\r\f\v]+/g, ' ')
      if (!raw) return
      if (raw.trim() || (raw === ' ' && chunks.length > 0 && chunks[chunks.length - 1] !== '\n'))
        chunks.push(raw)
      return
    }
    if (node.nodeType !== 1) return
    const el = node as Element
    const tag = el.tagName.toUpperCase()
    if (SKIP_TAGS.has(tag)) return
    if (tag === 'BR') {
      chunks.push('\n')
      return
    }
    if (tag === 'LI') {
      pushBreak()
      chunks.push('• ')
    } else if (BLOCK_TAGS.has(tag)) {
      pushBreak()
    }
    for (const child of Array.from(el.childNodes)) walk(child)
    if (BLOCK_TAGS.has(tag)) pushBreak()
  }
  walk(body)
  const text = chunks
    .join('')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter((line, index, lines) => line.length > 0 || (index > 0 && lines[index - 1]?.length))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return { title, text: text.slice(0, MAX_TOPIC_CHARS) }
}

/** 从 7zz 解包结果构建 CHM 文档模型：排除框架页、关联目录标题、优选首页主题。 */
export function buildChmDocument(files: ReadonlyMap<string, Uint8Array>): ChmDocument {
  const lookup = new Map<string, string>()
  for (const path of files.keys()) lookup.set(normalizeArchivePath(path).toLowerCase(), path)
  const htmlPaths = [...files.keys()]
    .filter((path) => /\.html?$/i.test(path))
    .sort((a, b) => a.localeCompare(b))
  const tocTitles = parseChmTocTitles(files)
  const frameTargets = new Map<string, string>()
  const topics: ChmTopic[] = []
  for (const path of htmlPaths) {
    const bytes = files.get(path)
    if (!bytes || bytes.length === 0 || bytes.length > MAX_HTML_BYTES) continue
    if (topics.length >= MAX_TOPICS) break
    const html = decodeChmHtml(bytes)
    const frameRef = findFrameSrc(html)
    if (frameRef) {
      const target = resolveTopicPath(path, frameRef)
      const actual = lookup.get(target.toLowerCase())
      if (actual && actual !== path) frameTargets.set(path.toLowerCase(), actual)
      continue
    }
    const parsed = htmlToText(html)
    const normalized = normalizeArchivePath(path).toLowerCase()
    const title =
      (tocTitles.get(normalized) ?? (parsed.title || basenameOf(path))).trim() || basenameOf(path)
    topics.push({ path, title, text: parsed.text })
  }
  if (topics.length === 0) throw new Error('CHM 中没有可预览的 HTML 帮助主题')
  const pagePaths = new Set(topics.map((topic) => topic.path))
  const followFrames = (candidate: string): string | null => {
    let current = lookup.get(candidate.toLowerCase()) ?? null
    for (let depth = 0; depth < 6 && current; depth++) {
      if (pagePaths.has(current)) return current
      const next = frameTargets.get(current.toLowerCase())
      if (!next) return null
      current = next
    }
    return current && pagePaths.has(current) ? current : null
  }
  const candidates = [
    'index.htm',
    'index.html',
    'default.htm',
    'default.html',
    'home.htm',
    'home.html',
    'welcome.htm',
    'welcome.html',
  ]
  let defaultPath = topics[0]?.path ?? ''
  for (const candidate of candidates) {
    const resolved = followFrames(candidate)
    if (resolved) {
      defaultPath = resolved
      break
    }
  }
  return {
    topics,
    defaultPath,
    fileCount: files.size,
    note: `共 ${topics.length} 个帮助主题 · ${files.size} 个归档文件 · 本地安全文本渲染（不执行脚本、不加载外部资源）`,
  }
}
