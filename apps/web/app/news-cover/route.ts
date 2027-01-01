// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 站内资讯封面生成：外部聚合源自带的 OG 图带第三方品牌，本站不再直连展示，
 * 统一改由这里按标题生成智汇 AI 自有深空科技风 SVG 封面（无外链依赖、无第三方水印、秒开可缓存）。
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { rnRadius } from '@ihui/design-tokens'
import { IHUI_STATIC_FONT_STACK } from '@ihui/shared/design/static-html-fonts'

export const runtime = 'nodejs'

const WIDTH = 1200
const HEIGHT = 675

let coverFontCssPromise: Promise<string> | null = null
function loadCoverFontCss(): Promise<string> {
  if (!coverFontCssPromise) {
    coverFontCssPromise = (async () => {
      const candidates = [
        path.join(process.cwd(), 'public', 'fonts', 'HarmonyOS_SansSC_Bold.gb2312-l1.woff2'),
        path.join(process.cwd(), 'apps', 'web', 'public', 'fonts', 'HarmonyOS_SansSC_Bold.gb2312-l1.woff2'),
      ]
      for (const file of candidates) {
        try {
          const buf = await readFile(file)
          return `@font-face{font-family:'HarmonyOS Sans SC UI';src:url(data:font/woff2;base64,${buf.toString('base64')}) format('woff2');font-weight:600 900;font-style:normal;font-display:block}`
        } catch {
          // 尝试下一个候选路径
        }
      }
      return ''
    })()
  }
  return coverFontCssPromise
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

const CJK_CHAR_RE = /[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff]/
const CLOSING_PUNCT_RE = /^[，。、；：！？）》」』】”’…,.!?;:)\]]$/

/** 估算显示宽度：中日韩字符算 2，其他算 1。 */
function titleUnits(value: string): number {
  let total = 0
  for (const ch of Array.from(value)) total += CJK_CHAR_RE.test(ch) ? 2 : 1
  return total
}

/** 按词折行：英文单词、数字整体不拆开，中文逐字可断，标点不落行首，超长时末行省略。 */
function wrapTitle(title: string, maxUnits = 30, maxLines = 3): string[] {
  const clean = title.replace(/\s+/g, ' ').trim()
  if (!clean) return ['AI 资讯精选']
  const tokens: string[] = []
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean.charAt(i)
    if (ch === ' ') {
      tokens.push(' ')
    } else if (CJK_CHAR_RE.test(ch)) {
      tokens.push(ch)
    } else if (/[A-Za-z0-9]/.test(ch)) {
      let j = i + 1
      while (j < clean.length && /[A-Za-z0-9]/.test(clean.charAt(j))) j += 1
      tokens.push(clean.slice(i, j))
      i = j - 1
    } else {
      tokens.push(ch)
    }
  }
  const rawLines: string[] = []
  let current = ''
  let units = 0
  const pushLine = () => {
    const line = current.replace(/\s+$/, '')
    if (line) rawLines.push(line)
    current = ''
    units = 0
  }
  for (const token of tokens) {
    if (token === ' ') {
      if (current && !current.endsWith(' ')) {
        current += ' '
        units += 1
      }
      continue
    }
    const tokenUnits = titleUnits(token)
    const limit = maxUnits + (CLOSING_PUNCT_RE.test(token) ? 2 : 0)
    if (units + tokenUnits > limit && current.trim()) pushLine()
    if (tokenUnits > maxUnits) {
      for (const ch of Array.from(token)) {
        const w = titleUnits(ch)
        if (units + w > maxUnits && current) pushLine()
        current += ch
        units += w
      }
      continue
    }
    current += token
    units += tokenUnits
  }
  pushLine()
  let lines = rawLines.slice(0, maxLines)
  if (rawLines.length > maxLines) {
    let kept = ''
    let keptUnits = 0
    for (const ch of Array.from(lines[maxLines - 1] ?? '')) {
      const w = titleUnits(ch)
      if (keptUnits + w > maxUnits - 1) break
      kept += ch
      keptUnits += w
    }
    lines[maxLines - 1] = `${kept.replace(/\s+$/, '')}…`
  }
  return lines.length ? lines : ['AI 资讯精选']
}

function stableHash(value: string): number {
  let hash = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619) >>> 0
  }
  return hash
}

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url)
  const title = (searchParams.get('title') || 'AI 资讯精选').slice(0, 120)
  const source = (searchParams.get('source') || '').replace(/\s+/g, ' ').trim().slice(0, 36)
  const hue = 188 + (stableHash(title) % 44)
  const accent = `hsl(${hue} 92% 62%)`
  const accentSoft = `hsl(${hue} 92% 62% / 0.22)`
  const lines = wrapTitle(title)
  const longest = Math.max(...lines.map(titleUnits))
  const titleFont = longest > 27 ? 58 : 64
  const startY = lines.length >= 3 ? 246 : lines.length === 2 ? 278 : 316
  const lineHeight = titleFont + 22
  const tspans = lines
    .map((line, index) => {
      const y = startY + index * lineHeight
      return `<text x="86" y="${y}" font-size="${titleFont}" font-weight="800" fill="#f8fafc" letter-spacing="-1">${escapeXml(line)}</text>`
    })
    .join('')

  const rawSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${escapeXml(title)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#060d1a"/>
      <stop offset="0.55" stop-color="#0b1a30"/>
      <stop offset="1" stop-color="#111b36"/>
    </linearGradient>
    <radialGradient id="glowA" cx="0.82" cy="0.18" r="0.62">
      <stop offset="0" stop-color="${accentSoft}"/>
      <stop offset="1" stop-color="transparent"/>
    </radialGradient>
    <radialGradient id="glowB" cx="0.12" cy="0.95" r="0.55">
      <stop offset="0" stop-color="#6366f1" stop-opacity="0.22"/>
      <stop offset="1" stop-color="transparent"/>
    </radialGradient>
    <linearGradient id="bar" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${accent}"/>
      <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
    </linearGradient>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M48 0H0V48" fill="none" stroke="rgba(148,197,255,0.075)" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#bg)"/>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#grid)"/>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#glowA)"/>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#glowB)"/>
  <g opacity="0.55">
    <circle cx="1010" cy="150" r="132" fill="none" stroke="${accent}" stroke-opacity="0.28" stroke-width="1.5"/>
    <circle cx="1010" cy="150" r="196" fill="none" stroke="${accent}" stroke-opacity="0.12" stroke-width="1.5"/>
    <path d="M860 520 L1140 300" stroke="${accent}" stroke-opacity="0.18" stroke-width="1.5"/>
    <path d="M900 590 L1180 370" stroke="${accent}" stroke-opacity="0.1" stroke-width="1.5"/>
  </g>
  <g transform="translate(80 58)">
    <rect width="40" height="40" rx="${rnRadius.xl}" fill="${accent}"/>
    <path d="M11 28 L20 11 L29 28 M15.5 22 H24.5" fill="none" stroke="#06111f" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="54" y="27" font-family="'PingFang SC','Microsoft YaHei','Noto Sans SC','Noto Sans CJK SC',sans-serif" font-size="25" font-weight="700" fill="#e2e8f0">智汇 AI · 资讯</text>
    <rect x="982" y="-2" width="58" height="32" rx="${rnRadius.lg}" fill="rgba(255,255,255,0.06)" stroke="${accent}" stroke-opacity="0.35"/>
    <text x="1011" y="20" text-anchor="middle" font-family="'PingFang SC','Microsoft YaHei','Noto Sans SC',sans-serif" font-size="14" font-weight="700" fill="${accent}">AI</text>
  </g>
  <rect x="80" y="138" width="92" height="5" rx="${rnRadius.xs}" fill="${accent}"/>
  <text x="188" y="148" font-family="'PingFang SC','Microsoft YaHei','Noto Sans SC',sans-serif" font-size="18" font-weight="600" fill="${accent}" letter-spacing="3">AI INTELLIGENCE</text>
  <g font-family="'PingFang SC','Microsoft YaHei','Noto Sans SC','Noto Sans CJK SC',sans-serif">${tspans}</g>
  <rect x="80" y="${HEIGHT - 118}" width="360" height="2" fill="url(#bar)"/>
  <text x="80" y="${HEIGHT - 72}" font-family="'PingFang SC','Microsoft YaHei','Noto Sans SC',sans-serif" font-size="23" font-weight="600" fill="#cbd5e1">${escapeXml(source || '7×24 小时全球 AI 情报')}</text>
  <text x="${WIDTH - 80}" y="${HEIGHT - 72}" text-anchor="end" font-family="'PingFang SC','Microsoft YaHei','Noto Sans SC',sans-serif" font-size="21" font-weight="600" fill="rgba(226,232,240,0.55)">智汇 AI · 不止于办公</text>
  <text x="1120" y="600" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="128" font-weight="800" fill="rgba(255,255,255,0.055)" letter-spacing="-6">NEWS</text>
</svg>`
  const fontCss = await loadCoverFontCss()
  const svg = rawSvg
    .replace(/font-family="[^"]*"/g, `font-family="${IHUI_STATIC_FONT_STACK}"`)
    .replace('<defs>', `<defs>${fontCss ? `<style>${fontCss}</style>` : ''}`)

  return new Response(svg, {
    status: 200,
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
