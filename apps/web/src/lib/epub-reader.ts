// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * EPUB 2/3 只读解析核心(走项目已有 jszip):
 * META-INF/container.xml → OPF metadata/manifest/spine → 章节文件 + 目录标签(nav.xhtml / NCX)。
 * 只返回元数据、章节路径与按需读取方法;不执行脚本、不写盘。渲染与净化在 epub-preview.tsx。
 */

import JSZip from 'jszip'

export interface EpubChapter {
  readonly id: string
  readonly title: string
  /** 归档内完整路径(未做 URL 解码) */
  readonly path: string
}

export interface EpubBook {
  readonly title: string
  readonly author: string
  readonly language: string
  readonly chapters: readonly EpubChapter[]
  readChapterText(path: string): Promise<string>
  readResource(path: string): Promise<Uint8Array | null>
}

function dirname(path: string): string {
  const slash = path.lastIndexOf('/')
  return slash >= 0 ? path.slice(0, slash + 1) : ''
}

function basename(path: string): string {
  const slash = path.lastIndexOf('/')
  return slash >= 0 ? path.slice(slash + 1) : path
}

/** 把 EPUB 内相对 href 解析成归档内完整路径(去 query/hash、折叠 . 与 ..)。 */
export function resolveEpubHref(basePath: string, href: string): string {
  const clean = href.split('#')[0]?.split('?')[0]?.trim() ?? ''
  if (!clean) return ''
  let decoded = clean
  try {
    decoded = decodeURIComponent(clean)
  } catch {
    decoded = clean
  }
  const joined = decoded.startsWith('/') ? decoded.slice(1) : `${dirname(basePath)}${decoded}`
  const stack: string[] = []
  for (const seg of joined.replace(/\\/g, '/').split('/')) {
    if (!seg || seg === '.') continue
    if (seg === '..') stack.pop()
    else stack.push(seg)
  }
  return stack.join('/')
}

function parseXml(text: string): Document | null {
  try {
    const xml = new DOMParser().parseFromString(text, 'application/xml')
    if (xml.getElementsByTagName('parsererror').length > 0) return null
    return xml
  } catch {
    return null
  }
}

function parseHtmlOrXml(text: string): Document | null {
  return (
    parseXml(text) ??
    (() => {
      try {
        return new DOMParser().parseFromString(text, 'text/html')
      } catch {
        return null
      }
    })()
  )
}

function byLocalName(doc: Document | Element, localName: string): Element[] {
  return Array.from(doc.getElementsByTagNameNS('*', localName))
}

function firstByLocalName(doc: Document | Element, localName: string): Element | null {
  const hit = byLocalName(doc, localName)[0]
  if (hit) return hit
  return doc.getElementsByTagName(localName)[0] ?? null
}

function textOf(doc: Document | Element, localName: string): string {
  const el = firstByLocalName(doc, localName)
  return el?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
}

function zipEntry(zip: JSZip, path: string): JSZip.JSZipObject | null {
  const direct = zip.file(path)
  if (direct) return direct
  const lower = path.toLowerCase()
  for (const name of Object.keys(zip.files)) {
    if (name.toLowerCase() === lower) return zip.file(name)
  }
  return null
}

function parseTocLabels(doc: Document, basePath: string, into: Map<string, string>): void {
  const navs = Array.from(doc.getElementsByTagName('nav'))
  const tocNav =
    navs.find((nav) => {
      for (const attr of Array.from(nav.attributes)) {
        if (attr.name.toLowerCase().endsWith('type') && attr.value.toLowerCase().includes('toc'))
          return true
      }
      return false
    }) ?? navs[0]
  if (!tocNav) return
  for (const anchor of Array.from(tocNav.getElementsByTagName('a'))) {
    const href = anchor.getAttribute('href') ?? ''
    const target = resolveEpubHref(basePath, href)
    const label = anchor.textContent?.replace(/\s+/g, ' ').trim() ?? ''
    if (target && label && !into.has(target)) into.set(target, label)
  }
}

function parseNcxLabels(doc: Document, basePath: string, into: Map<string, string>): void {
  for (const point of byLocalName(doc, 'navPoint')) {
    const label = textOf(point, 'text')
    const content = firstByLocalName(point, 'content')
    const src = content?.getAttribute('src') ?? ''
    const target = resolveEpubHref(basePath, src)
    if (target && label && !into.has(target)) into.set(target, label)
  }
}

/** 解析 EPUB 字节为可阅读模型;结构缺失时抛错由调用方给失败卡。 */
export async function openEpub(input: Uint8Array | ArrayBuffer): Promise<EpubBook> {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  const zip = await JSZip.loadAsync(bytes)
  const containerEntry = zipEntry(zip, 'META-INF/container.xml')
  if (!containerEntry) throw new Error('EPUB 缺少 META-INF/container.xml')
  const containerDoc = parseXml(await containerEntry.async('string'))
  const rootfile = containerDoc ? firstByLocalName(containerDoc, 'rootfile') : null
  const opfPathRaw = rootfile?.getAttribute('full-path') ?? ''
  if (!opfPathRaw) throw new Error('EPUB container.xml 未声明 OPF 路径')
  let opfPath = opfPathRaw.replace(/^\/+/, '')
  try {
    opfPath = decodeURIComponent(opfPath)
  } catch {
    // keep raw
  }
  const opfEntry = zipEntry(zip, opfPath)
  if (!opfEntry) throw new Error(`EPUB 缺少 OPF 文件:${opfPath}`)
  const opfDoc = parseXml(await opfEntry.async('string'))
  if (!opfDoc) throw new Error('EPUB OPF 解析失败')

  const title = textOf(opfDoc, 'title') || '未命名电子书'
  const author = textOf(opfDoc, 'creator')
  const language = textOf(opfDoc, 'language')

  const manifest = new Map<string, { path: string; mediaType: string; properties: string }>()
  for (const item of byLocalName(opfDoc, 'item')) {
    const id = item.getAttribute('id') ?? ''
    const href = item.getAttribute('href') ?? ''
    if (!id || !href) continue
    manifest.set(id, {
      path: resolveEpubHref(opfPath, href),
      mediaType: (item.getAttribute('media-type') ?? '').toLowerCase(),
      properties: (item.getAttribute('properties') ?? '').toLowerCase(),
    })
  }

  const labels = new Map<string, string>()
  const navItem = [...manifest.values()].find((m) => m.properties.split(/\s+/).includes('nav'))
  if (navItem) {
    const entry = zipEntry(zip, navItem.path)
    if (entry) {
      const doc = parseHtmlOrXml(await entry.async('string'))
      if (doc) parseTocLabels(doc, navItem.path, labels)
    }
  }
  const ncxItem =
    [...manifest.values()].find((m) => m.mediaType === 'application/x-dtbncx+xml') ??
    (() => {
      const spine = firstByLocalName(opfDoc, 'spine')
      const tocId = spine?.getAttribute('toc')
      return tocId ? manifest.get(tocId) : undefined
    })()
  if (ncxItem && labels.size === 0) {
    const entry = zipEntry(zip, ncxItem.path)
    if (entry) {
      const doc = parseXml(await entry.async('string'))
      if (doc) parseNcxLabels(doc, ncxItem.path, labels)
    }
  }

  const chapters: EpubChapter[] = []
  const seen = new Set<string>()
  const spineEl = firstByLocalName(opfDoc, 'spine')
  const itemRefs = spineEl ? byLocalName(spineEl, 'itemref') : []
  const pushChapter = (id: string, path: string, fallbackTitle: string) => {
    if (!path || seen.has(path)) return
    seen.add(path)
    chapters.push({ id, title: labels.get(path) || fallbackTitle, path })
  }
  for (const ref of itemRefs) {
    const idref = ref.getAttribute('idref') ?? ''
    const item = manifest.get(idref)
    if (!item) continue
    const labelIndex = chapters.length + 1
    pushChapter(idref, item.path, `第 ${labelIndex} 章 · ${basename(item.path)}`)
  }
  if (chapters.length === 0) {
    // 少数不规范 EPUB 没写 spine:退到 manifest 里所有 XHTML 文档,保证仍可阅读。
    let index = 0
    for (const [id, item] of manifest) {
      if (!item.mediaType.includes('html') && !item.path.toLowerCase().endsWith('.xhtml')) continue
      index += 1
      pushChapter(id, item.path, labels.get(item.path) || `第 ${index} 节 · ${basename(item.path)}`)
    }
  }
  if (chapters.length === 0) throw new Error('EPUB 中没有可阅读的章节')

  return {
    title,
    author,
    language,
    chapters,
    async readChapterText(path: string) {
      const entry = zipEntry(zip, path)
      if (!entry) throw new Error(`EPUB 缺少章节文件:${path}`)
      return entry.async('string')
    },
    async readResource(path: string) {
      const entry = zipEntry(zip, path)
      if (!entry || entry.dir) return null
      return entry.async('uint8array')
    },
  }
}
