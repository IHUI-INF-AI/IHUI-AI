/**
 * 制品与分享页的 Open Graph 预览卡：纯 SVG 生成与头部元数据注入。
 *
 * 对齐上游 `GET /a/<id>/og.svg` 与 `og:image`/`og:type`/`og:url`/`twitter:card`：
 * - 预览图是纯离线 SVG，文字转轮廓后不依赖字体、外链或浏览器渲染；
 * - 邀请制分享只显示 “Shared page”，不泄露标题、描述与文件；
 * - 所有标题/描述都做 XML 转义，注入 HTML 时做属性转义。
 */

import { rnRadius } from '@ihui/design-tokens'
import { ensureStaticHtmlControlsStyleTag } from '@ihui/shared/design/static-html-controls'
import { outlineSvgTexts } from './svg-text-outline.js'

export interface ArtifactOgMeta {
  title: string
  description?: string
  url: string
  image: string
  type?: string
  siteName?: string
}

const OG_COLORS = [
  '#274c77',
  '#3d5a40',
  '#5b4b8a',
  '#7a4a3a',
  '#365c63',
  '#4b5d2f',
  '#6d3f57',
  '#34495e',
] as const

const OG_WIDTH = 1200
const OG_HEIGHT = 630

function ogHash(id: string): number {
  let h = 2166136261
  for (const ch of id) {
    h ^= ch.codePointAt(0) ?? 0
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function attrEscape(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function ogInitial(s: string): string {
  for (const ch of s.trim()) {
    if (/[A-Za-z0-9]/.test(ch)) return ch.toUpperCase()
    if (/\p{L}|\p{N}/u.test(ch)) return ch
  }
  return ''
}

/** 按码点切分标题，优先在空格/连字符处换行，最多三行，尾行加省略号。 */
function wrapTitle(s: string, maxUnits: number, maxLines: number): string[] {
  const text = s.replace(/\s+/g, ' ').trim()
  if (!text) return []
  const lines: string[] = []
  let rest = Array.from(text)
  while (rest.length > 0 && lines.length < maxLines) {
    const lastLine = lines.length === maxLines - 1
    let take = Math.min(maxUnits, rest.length)
    if (rest.length > maxUnits || (lastLine && rest.length > take)) {
      if (!lastLine) {
        const window = rest.slice(0, take).join('')
        const at = Math.max(window.lastIndexOf(' '), window.lastIndexOf('-'))
        if (at > maxUnits * 0.45) take = at + 1
      }
    }
    let line = rest.slice(0, take).join('').trimEnd()
    if (lastLine && rest.length > take) line = `${line.replace(/[.,;:!?-]+$/u, '')}…`
    if (line) lines.push(line)
    rest = rest.slice(take)
    while (rest[0] === ' ') rest.shift()
    if (lastLine) break
  }
  return lines
}

function clipUnits(s: string, max: number): string {
  const chars = Array.from(s.replace(/\s+/g, ' ').trim())
  if (chars.length <= max) return chars.join('')
  return `${chars
    .slice(0, max - 1)
    .join('')
    .replace(/\s+\S*$/u, '')}…`
}

export interface ArtifactOgCardInput {
  id: string
  title: string
  description?: string
}

/** 生成 1200×630 的 Open Graph 预览 SVG；id 决定底色，标题与描述全部转义。 */
export function renderArtifactOgSvg(card: ArtifactOgCardInput): string {
  const color = OG_COLORS[ogHash(card.id) % OG_COLORS.length]!
  const title = card.title.trim() || 'Artifact'
  const titleLines = wrapTitle(title, 22, 3)
  const description = clipUnits(card.description ?? '', 90)
  const initial = ogInitial(title)
  const fontSize = titleLines.length >= 3 ? 58 : titleLines.length === 2 ? 68 : 82
  const titleTop = titleLines.length >= 3 ? 228 : titleLines.length === 2 ? 250 : 286
  const lineHeight = Math.round(fontSize * 1.2)
  const titleTspans = titleLines
    .map(
      (line, i) =>
        `<text x="112" y="${titleTop + i * lineHeight}" fill="#ffffff" font-family="'HarmonyOS Sans SC UI', 'HarmonyOS Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif" font-size="${fontSize}" font-weight="700">${xmlEscape(line)}</text>`,
    )
    .join('')
  const descriptionEl = description
    ? `<text x="112" y="${Math.min(560, titleTop + titleLines.length * lineHeight + 58)}" fill="#ffffff" fill-opacity="0.82" font-family="'HarmonyOS Sans SC UI', 'HarmonyOS Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif" font-size="30" font-weight="400">${xmlEscape(description)}</text>`
    : ''
  const initialEl = initial
    ? `<text x="1028" y="198" text-anchor="middle" fill="#ffffff" fill-opacity="0.92" font-family="'HarmonyOS Sans SC UI', 'HarmonyOS Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif" font-size="118" font-weight="800">${xmlEscape(initial)}</text>`
    : `<g transform="translate(958 112)" fill="none" stroke="#ffffff" stroke-opacity="0.92" stroke-width="8" stroke-linejoin="round"><rect x="0" y="0" width="140" height="140" rx="${rnRadius['2xl']}"/><path d="M26 108 L74 58 L100 84 L114 70 L114 114 L26 114 Z" fill="#ffffff" fill-opacity="0.88" stroke="none"/><circle cx="48" cy="42" r="12" fill="#ffffff" fill-opacity="0.88" stroke="none"/></g>`
  return outlineSvgTexts(
    [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}" viewBox="0 0 ${OG_WIDTH} ${OG_HEIGHT}" role="img" aria-label="${attrEscape(title)}">`,
      `<rect width="${OG_WIDTH}" height="${OG_HEIGHT}" rx="0" fill="${color}"/>`,
      `<rect x="56" y="56" width="${OG_WIDTH - 112}" height="${OG_HEIGHT - 112}" rx="${rnRadius['2xl']}" fill="none" stroke="#ffffff" stroke-opacity="0.16" stroke-width="2"/>`,
      initialEl,
      titleTspans,
      descriptionEl,
      '</svg>',
    ].join(''),
  )
}

/** 生成 Open Graph / Twitter 卡片所需的 meta 标签串（转义属性值）。 */
export function artifactOgMetaTags(meta: ArtifactOgMeta): string {
  const title = attrEscape(meta.title.trim() || 'Artifact')
  const description = meta.description?.trim() ? attrEscape(meta.description.trim()) : ''
  const tags = [
    `<meta property="og:title" content="${title}">`,
    ...(description ? [`<meta property="og:description" content="${description}">`] : []),
    `<meta property="og:type" content="${attrEscape(meta.type ?? 'website')}">`,
    `<meta property="og:url" content="${attrEscape(meta.url)}">`,
    `<meta property="og:image" content="${attrEscape(meta.image)}">`,
    `<meta property="og:image:width" content="${OG_WIDTH}">`,
    `<meta property="og:image:height" content="${OG_HEIGHT}">`,
    ...(meta.siteName
      ? [`<meta property="og:site_name" content="${attrEscape(meta.siteName)}">`]
      : []),
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${title}">`,
    ...(description ? [`<meta name="twitter:description" content="${description}">`] : []),
    `<meta name="twitter:image" content="${attrEscape(meta.image)}">`,
  ]
  return tags.join('')
}

/** 将 Open Graph 元数据插入 HTML 的 </head> 前；没有 </head> 的文档保持不变。 */
export function injectArtifactOg(html: string, meta: ArtifactOgMeta): string {
  if (!/<\/head>/i.test(html)) return html
  const tags = artifactOgMetaTags(meta)
  const withControls = ensureStaticHtmlControlsStyleTag(html)
  return withControls.replace(/<\/head>/i, `${tags}</head>`)
}
