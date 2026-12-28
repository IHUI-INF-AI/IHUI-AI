// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { NewsArticleDetail } from '@ihui/shared/news'

const POSTER_WIDTH = 1080
const POSTER_HEIGHT = 1440
const POSTER_FONT = '"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif'

const CJK_CHAR = /[\u2e80-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/
const CJK_PUNCT = /[\u3000-\u303f\uff00-\uffef]/
const CLOSING_PUNCT = /[，。！？；：、）》」』】,.!?;:)\]]/

function tokenizeCanvasText(text: string): string[] {
  const tokens: string[] = []
  let word = ''
  const flush = () => {
    if (word) {
      tokens.push(word)
      word = ''
    }
  }
  for (const char of text.replace(/\s+/g, ' ').trim()) {
    if (char === ' ') {
      flush()
      tokens.push(' ')
    } else if (CJK_CHAR.test(char) || CJK_PUNCT.test(char)) {
      flush()
      tokens.push(char)
    } else {
      word += char
    }
  }
  flush()
  return tokens
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const tokens = tokenizeCanvasText(text)
  const lines: string[] = []
  let current = ''
  let truncated = false
  let index = 0

  for (; index < tokens.length; index += 1) {
    const token = tokens[index] ?? ''
    if (token === ' ') {
      if (current && !current.endsWith(' ')) current += ' '
      continue
    }
    if (current.trim() && ctx.measureText(`${current}${token}`.trimEnd()).width > maxWidth) {
      // 中文收尾标点允许悬挂，避免行首出现孤立标点。
      if (CLOSING_PUNCT.test(token) && CJK_PUNCT.test(token)) {
        const withPunct = `${current}${token}`.trimEnd()
        if (ctx.measureText(withPunct).width <= maxWidth * 1.08) {
          current = withPunct
          continue
        }
      }
      lines.push(current.trimEnd())
      current = ''
      if (lines.length >= maxLines) {
        truncated = true
        break
      }
    }
    if (!current && ctx.measureText(token).width > maxWidth) {
      for (const char of Array.from(token)) {
        const nextChar = `${current}${char}`
        if (current && ctx.measureText(nextChar).width > maxWidth) {
          lines.push(current)
          current = char
          if (lines.length >= maxLines) {
            truncated = true
            break
          }
        } else {
          current = nextChar
        }
      }
      if (truncated) break
      continue
    }
    current += token
  }

  if (lines.length < maxLines && current.trim()) lines.push(current.trimEnd())
  if (truncated && tokens.slice(index).some((token) => token !== ' ')) {
    const last = lines[lines.length - 1] ?? ''
    const glyphs = Array.from(last)
    lines[lines.length - 1] = `${glyphs.slice(0, Math.max(0, glyphs.length - 1)).join('')}…`
  }
  return lines
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  options: { background: string; color: string; font: string; paddingX?: number; height?: number },
): number {
  ctx.font = options.font
  const height = options.height ?? 52
  const paddingX = options.paddingX ?? 24
  const width = Math.ceil(ctx.measureText(text).width + paddingX * 2)
  ctx.fillStyle = options.background
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, 16)
  ctx.fill()
  ctx.fillStyle = options.color
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + paddingX, y + height / 2 + 1)
  return width
}

function posterDate(article: NewsArticleDetail): string {
  const iso = article.originalPublishedAt ?? article.publishedAt ?? ''
  const match = /^\d{4}-\d{2}-\d{2}/.exec(iso)
  return match ? match[0] : ''
}

/** 在 1080×1440 画布上绘制可下载的资讯分享海报（纯本地 Canvas，无外部图片跨域问题）。 */
export function drawNewsPoster(canvas: HTMLCanvasElement, article: NewsArticleDetail): boolean {
  const ctx = canvas.getContext('2d')
  if (!ctx) return false
  canvas.width = POSTER_WIDTH
  canvas.height = POSTER_HEIGHT
  ctx.clearRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT)

  const background = ctx.createLinearGradient(0, 0, POSTER_WIDTH, POSTER_HEIGHT)
  background.addColorStop(0, '#07131f')
  background.addColorStop(0.55, '#0c2333')
  background.addColorStop(1, '#0a1a29')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT)

  const glow = ctx.createRadialGradient(860, 180, 20, 860, 180, 520)
  glow.addColorStop(0, 'rgba(45, 212, 191, 0.22)')
  glow.addColorStop(1, 'rgba(45, 212, 191, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT)

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(48, 48, POSTER_WIDTH - 96, POSTER_HEIGHT - 96, 36)
  ctx.stroke()

  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#ffffff'
  ctx.font = `700 40px ${POSTER_FONT}`
  ctx.fillText('智汇 AI', 100, 140)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.56)'
  ctx.font = `500 26px ${POSTER_FONT}`
  ctx.textAlign = 'right'
  ctx.fillText('AI 深度情报', POSTER_WIDTH - 100, 136)
  ctx.textAlign = 'left'

  let pillX = 100
  const pillY = 196
  if (article.isSelected) {
    pillX +=
      drawPill(ctx, '每日精选', pillX, pillY, {
        background: 'rgba(16, 185, 129, 0.2)',
        color: '#6ee7b7',
        font: `700 26px ${POSTER_FONT}`,
      }) + 16
  }
  if (typeof article.aiScore === 'number') {
    pillX +=
      drawPill(ctx, `AI 评分 ${article.aiScore}`, pillX, pillY, {
        background: 'rgba(255, 255, 255, 0.1)',
        color: '#ffffff',
        font: `600 26px ${POSTER_FONT}`,
      }) + 16
  }
  const category = article.categoryName ?? article.topicTags[0] ?? 'AI 资讯'
  drawPill(ctx, category.slice(0, 10), pillX, pillY, {
    background: 'rgba(255, 255, 255, 0.08)',
    color: 'rgba(255, 255, 255, 0.78)',
    font: `500 26px ${POSTER_FONT}`,
  })

  const CONTENT_LEFT = 100
  const CONTENT_WIDTH = POSTER_WIDTH - CONTENT_LEFT * 2
  const CONTENT_BOTTOM = 1204
  const FOOTER_DIVIDER_Y = 1248
  const TITLE_MAX_LINES = 4

  const titleFontSize = article.title.length > 34 ? 62 : 72
  const titleLineHeight = titleFontSize + 22
  ctx.fillStyle = '#ffffff'
  ctx.font = `700 ${titleFontSize}px ${POSTER_FONT}`
  const titleLines = wrapCanvasLines(ctx, article.title, CONTENT_WIDTH, TITLE_MAX_LINES)
  let cursorY = 336
  for (const line of titleLines) {
    ctx.fillText(line, CONTENT_LEFT, cursorY)
    cursorY += titleLineHeight
  }

  ctx.fillStyle = '#2dd4bf'
  ctx.fillRect(CONTENT_LEFT, cursorY - 36, 96, 8)
  cursorY += 36

  const summary = article.summary || article.recommendReason || ''
  const hasReason = Boolean(article.recommendReason && article.recommendReason !== summary)
  if (summary) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.56)'
    ctx.font = `600 28px ${POSTER_FONT}`
    ctx.fillText('核心摘要', CONTENT_LEFT, cursorY)
    cursorY += 52
    ctx.fillStyle = 'rgba(255, 255, 255, 0.86)'
    ctx.font = `400 34px ${POSTER_FONT}`
    const summaryLineHeight = 54
    const reasonReserve = hasReason ? 18 + 38 + 2 * 46 : 0
    const summaryLastBaseline = CONTENT_BOTTOM - reasonReserve
    const summaryMaxLines = Math.max(
      2,
      Math.floor((summaryLastBaseline - cursorY) / summaryLineHeight) + 1,
    )
    const summaryLines = wrapCanvasLines(ctx, summary, CONTENT_WIDTH, summaryMaxLines)
    for (const line of summaryLines) {
      ctx.fillText(line, CONTENT_LEFT, cursorY)
      cursorY += summaryLineHeight
    }
  }

  if (hasReason) {
    cursorY += 12
    ctx.fillStyle = '#6ee7b7'
    ctx.font = `600 28px ${POSTER_FONT}`
    ctx.fillText('为什么值得看', CONTENT_LEFT, cursorY)
    cursorY += 40
    ctx.fillStyle = 'rgba(255, 255, 255, 0.76)'
    ctx.font = `400 30px ${POSTER_FONT}`
    const reasonLines = wrapCanvasLines(ctx, article.recommendReason ?? '', CONTENT_WIDTH, 2)
    for (const line of reasonLines) {
      ctx.fillText(line, CONTENT_LEFT, cursorY)
      cursorY += 46
    }
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)'
  ctx.fillRect(CONTENT_LEFT, FOOTER_DIVIDER_Y, CONTENT_WIDTH, 2)

  ctx.fillStyle = '#ffffff'
  const sourceUrl = `www.aizhs.top/news/${article.id}`
  const maxUrlWidth = POSTER_WIDTH - 200
  let urlFontSize = 30
  ctx.font = `600 ${urlFontSize}px ${POSTER_FONT}`
  while (urlFontSize > 20 && ctx.measureText(sourceUrl).width > maxUrlWidth) {
    urlFontSize -= 2
    ctx.font = `600 ${urlFontSize}px ${POSTER_FONT}`
  }
  const urlText =
    ctx.measureText(sourceUrl).width <= maxUrlWidth
      ? sourceUrl
      : wrapCanvasLines(ctx, sourceUrl, maxUrlWidth, 1)[0] || sourceUrl
  ctx.fillText(urlText, 100, 1312)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)'
  ctx.font = `400 26px ${POSTER_FONT}`
  const date = posterDate(article)
  ctx.fillText(
    `${date ? `${date} · ` : ''}每日精选 · 事件脉络 · 主题大事记 · Agent 接口`,
    100,
    1368,
  )
  return true
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
