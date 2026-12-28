// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 发布页 Markdown ⇄ 富文本 HTML 的唯一转换真源。
 *
 * 富文本模式复用统一 `RichTextEditor`，本文件只负责发布页的 Markdown 契约适配，
 * 覆盖标题、强调、下划线/删除线（删除线）、链接、图片、引用、列表、代码块、表格
 * 与换行，保证「源码模式 ⇄ 所见即所得」来回切换不丢格式。
 */

import { escapeHtmlLite } from '@ihui/shared/utils/escape-html'
import { toMediaImageUrl } from '@/lib/media-proxy'

const SAFE_URL_RE = /^(https?:\/\/|\/|#|mailto:)/i

/** 粘贴净化：去除危险标签与事件属性，保留结构；§4 禁止 <hr>，粘贴时直接剔除。 */
export function sanitizePublishHtml(html: string): string {
  return html
    .replace(/<\s*(script|iframe|style|object|embed|link|meta)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|iframe|style|object|embed|link|meta)[^>]*\/?>/gi, '')
    .replace(/<\s*hr[^>]*\/?>/gi, '')
    .replace(/\son\w+\s*=\s*"[^"]*"/gi, '')
    .replace(/\son\w+\s*=\s*'[^']*'/gi, '')
    .replace(/javascript:/gi, '')
}

function safeHref(url: string): string | null {
  if (!SAFE_URL_RE.test(url)) return null
  return url.replace(/"/g, '%22').replace(/</g, '%3C').replace(/>/g, '%3E')
}

/** 行内 Markdown → HTML（先暂存转义字符与代码片段，避免被后续强调语法误伤）。 */
function renderInlineMarkdown(raw: string): string {
  const stash: string[] = []
  const keep = (html: string): string => {
    stash.push(html)
    return `\u0000${stash.length - 1}\u0000`
  }

  let text = raw.replace(/\\([\\`*_{}\[\]()#+\-.!>|~<>])/g, (_match, ch: string) =>
    keep(escapeHtmlLite(ch)),
  )
  text = text.replace(/`([^`]+)`/g, (_match, code: string) =>
    keep(`<code>${escapeHtmlLite(code)}</code>`),
  )
  text = escapeHtmlLite(text)

  text = text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_match, alt: string, src: string) => {
    const safeSrc = toMediaImageUrl(src).replace(/"/g, '%22')
    return `<img src="${safeSrc}" alt="${alt}" />`
  })
  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, label: string, url: string) => {
    const href = safeHref(url)
    return href ? `<a href="${href}">${label}</a>` : label
  })
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  text = text.replace(/~~([^~]+)~~/g, '<s>$1</s>')
  text = text.replace(/\*([^*]+)\*/g, '<em>$1</em>')

  return text.replace(/\u0000(\d+)\u0000/g, (match, index: string) => stash[Number(index)] ?? match)
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.replace(/\\\|/g, '|').trim())
}

const TABLE_SEPARATOR_RE = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/

function isBlockStart(lines: string[], index: number): boolean {
  const line = lines[index] ?? ''
  return (
    /^```/.test(line) ||
    /^#{1,3} /i.test(line) ||
    /^>\s?/.test(line) ||
    /^\s*[-*+]\s+/.test(line) ||
    /^\s*\d+\.\s+/.test(line) ||
    /^---\s*$/.test(line) ||
    (line.trim().startsWith('|') && TABLE_SEPARATOR_RE.test(lines[index + 1] ?? ''))
  )
}

/** Markdown → 富文本 HTML（所见即所得初始化 / 源码模式切到富文本时使用）。 */
export function markdownToHtml(md: string): string {
  const lines = md.replace(/\r\n?/g, '\n').split('\n')
  const out: string[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i] ?? ''
    if (!line.trim()) {
      i += 1
      continue
    }

    const fence = line.match(/^```(\w*)\s*$/)
    if (fence) {
      i += 1
      const code: string[] = []
      while (i < lines.length && !/^```\s*$/.test(lines[i] ?? '')) {
        code.push(lines[i] ?? '')
        i += 1
      }
      if (i < lines.length) i += 1
      const lang = fence[1] ? ` class="language-${fence[1]}"` : ''
      out.push(`<pre><code${lang}>${escapeHtmlLite(code.join('\n'))}</code></pre>`)
      continue
    }

    const heading = line.match(/^(#{1,3})\s+(.*)$/)
    if (heading) {
      const level = heading[1]?.length ?? 1
      out.push(`<h${level}>${renderInlineMarkdown(heading[2] ?? '')}</h${level}>`)
      i += 1
      continue
    }

    if (/^---\s*$/.test(line)) {
      i += 1
      continue
    }

    if (line.trim().startsWith('|') && TABLE_SEPARATOR_RE.test(lines[i + 1] ?? '')) {
      const rows: string[][] = [splitTableRow(line)]
      i += 2
      while (i < lines.length && (lines[i] ?? '').trim().startsWith('|')) {
        rows.push(splitTableRow(lines[i] ?? ''))
        i += 1
      }
      const width = Math.max(1, ...rows.map((row) => row.length))
      const renderRow = (row: string[], tag: 'th' | 'td'): string =>
        `<tr>${Array.from({ length: width }, (_, idx) => {
          const cell = row[idx] ?? ''
          return `<${tag}>${renderInlineMarkdown(cell)}</${tag}>`
        }).join('')}</tr>`
      out.push(
        `<table><tbody>${renderRow(rows[0] ?? [], 'th')}${rows
          .slice(1)
          .map((row) => renderRow(row, 'td'))
          .join('')}</tbody></table>`,
      )
      continue
    }

    if (/^>\s?/.test(line)) {
      const quote: string[] = []
      while (i < lines.length && /^>\s?/.test(lines[i] ?? '')) {
        quote.push((lines[i] ?? '').replace(/^>\s?/, ''))
        i += 1
      }
      out.push(`<blockquote>${markdownToHtml(quote.join('\n'))}</blockquote>`)
      continue
    }

    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i] ?? '')) {
        items.push((lines[i] ?? '').replace(/^\s*[-*+]\s+/, ''))
        i += 1
      }
      out.push(
        `<ul>${items.map((item) => `<li><p>${renderInlineMarkdown(item)}</p></li>`).join('')}</ul>`,
      )
      continue
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i] ?? '')) {
        items.push((lines[i] ?? '').replace(/^\s*\d+\.\s+/, ''))
        i += 1
      }
      out.push(
        `<ol>${items.map((item) => `<li><p>${renderInlineMarkdown(item)}</p></li>`).join('')}</ol>`,
      )
      continue
    }

    const paragraph: string[] = [line]
    i += 1
    while (i < lines.length && (lines[i] ?? '').trim() && !isBlockStart(lines, i)) {
      paragraph.push(lines[i] ?? '')
      i += 1
    }
    out.push(`<p>${paragraph.map((part) => renderInlineMarkdown(part)).join('<br/>')}</p>`)
  }

  return out.join('')
}

function escapeMdText(text: string): string {
  return text.replace(/([\\`*_[\]~<>])/g, '\\$1')
}

function escapeLineStart(line: string): string {
  if (/^\d+\.\s/.test(line)) return line.replace(/^(\d+)\./, '$1\\.')
  return /^(#{1,6}\s|>|[-*+]\s|---+$)/.test(line) ? `\\${line}` : line
}

function codeSpan(text: string): string {
  const fence = text.includes('`') ? '``' : '`'
  return `${fence}${text}${fence}`
}

/** 行内 HTML → Markdown。 */
function renderInline(node: Node): string {
  if (node.nodeType === 3) return escapeMdText(node.textContent ?? '')
  if (node.nodeType !== 1) return ''

  const el = node as HTMLElement
  const tag = el.tagName.toLowerCase()
  const children = (): string =>
    Array.from(el.childNodes)
      .map((child) => renderInline(child))
      .join('')

  switch (tag) {
    case 'br':
      return '\n'
    case 'strong':
    case 'b': {
      const inner = children()
      return inner.trim() ? `**${inner}**` : inner
    }
    case 'em':
    case 'i': {
      const inner = children()
      return inner.trim() ? `*${inner}*` : inner
    }
    case 's':
    case 'strike':
    case 'del': {
      const inner = children()
      return inner.trim() ? `~~${inner}~~` : inner
    }
    case 'u':
      // 发布页 Markdown 不表达下划线，转换时保留文字、不留下会被当成正文的裸 HTML。
      return children()
    case 'code':
      return codeSpan(el.textContent ?? '')
    case 'a': {
      const inner = children()
      const href = el.getAttribute('href') ?? ''
      const safe = safeHref(href)
      return inner && safe ? `[${inner}](${safe})` : inner
    }
    case 'img': {
      const src = el.getAttribute('src') ?? ''
      if (!src) return ''
      const alt = escapeMdText(el.getAttribute('alt') ?? '')
      return `![${alt}](${toMediaImageUrl(src)})`
    }
    default:
      return children()
  }
}

function renderInlineChildren(el: Node): string {
  return Array.from(el.childNodes)
    .map((child) => renderInline(child))
    .join('')
}

const BLOCK_TAGS = new Set([
  'p',
  'div',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'blockquote',
  'ul',
  'ol',
  'pre',
  'table',
])

function renderList(el: HTMLElement, ordered: boolean): string {
  const items = Array.from(el.children).filter((child) => child.tagName.toLowerCase() === 'li')
  return items
    .map((li, index) => {
      const content = walkBlocks(li)
        .split('\n')
        .map((line, lineIndex) => (lineIndex === 0 ? line : line ? `  ${line}` : line))
        .join('\n')
      const marker = ordered ? `${index + 1}. ` : '- '
      return content ? `${marker}${content}` : marker.trim()
    })
    .filter((line) => line !== '-' && !/^\d+\.$/.test(line))
    .join('\n')
}

function renderTable(el: HTMLElement): string {
  const rows = Array.from(el.querySelectorAll('tr')).map((tr) =>
    Array.from(tr.children).map((cell) => {
      const content = walkBlocks(cell).replace(/\n+/g, '<br>').trim()
      return content.replace(/\|/g, '\\|')
    }),
  )
  if (rows.length === 0) return ''
  const width = Math.max(1, ...rows.map((row) => row.length))
  const line = (row: string[]): string =>
    `| ${Array.from({ length: width }, (_, idx) => row[idx] ?? '').join(' | ')} |`
  const header = line(rows[0] ?? [])
  const separator = `| ${Array.from({ length: width }, () => '---').join(' | ')} |`
  return [header, separator, ...rows.slice(1).map(line)].join('\n')
}

function renderCodeBlock(el: HTMLElement): string {
  const codeEl = el.querySelector('code')
  const code = codeEl?.textContent ?? el.textContent ?? ''
  const langMatch = /language-(\w+)/.exec(codeEl?.className ?? '')
  const longestRun = Math.max(0, ...(code.match(/`+/g) ?? []).map((run) => run.length))
  const fence = '`'.repeat(Math.max(3, longestRun + 1))
  const lang = langMatch?.[1] ?? ''
  return `${fence}${lang}\n${code.replace(/\n$/, '')}\n${fence}`
}

function renderBlock(el: HTMLElement, tag: string): string {
  if (/^h[1-6]$/.test(tag)) {
    const level = Number(tag.slice(1))
    const content = renderInlineChildren(el).trim()
    return content ? `${'#'.repeat(level)} ${content}` : ''
  }
  if (tag === 'p') {
    const content = renderInlineChildren(el).replace(/^\n+|\n+$/g, '')
    if (!content.trim()) return ''
    return content
      .split('\n')
      .map((line) => escapeLineStart(line))
      .join('\n')
  }
  if (tag === 'blockquote') {
    const inner = walkBlocks(el)
    if (!inner) return ''
    return inner
      .split('\n')
      .map((line) => (line ? `> ${line}` : '>'))
      .join('\n')
  }
  if (tag === 'ul') return renderList(el, false)
  if (tag === 'ol') return renderList(el, true)
  if (tag === 'pre') return renderCodeBlock(el)
  if (tag === 'table') return renderTable(el)
  if (tag === 'div') return walkBlocks(el)
  return ''
}

/** DOM 节点 → Markdown：块级节点之间空一行，行内节点按语义输出。 */
function walkBlocks(parent: Node): string {
  const blocks: string[] = []
  let inlineBuffer = ''
  const flushInline = (): void => {
    const text = inlineBuffer.trim()
    if (text)
      blocks.push(
        text
          .split('\n')
          .map((line) => escapeLineStart(line))
          .join('\n'),
      )
    inlineBuffer = ''
  }

  for (const node of Array.from(parent.childNodes)) {
    if (node.nodeType === 3) {
      inlineBuffer += escapeMdText(node.textContent ?? '')
      continue
    }
    if (node.nodeType !== 1) continue
    const el = node as HTMLElement
    const tag = el.tagName.toLowerCase()
    if (BLOCK_TAGS.has(tag)) {
      flushInline()
      const block = renderBlock(el, tag)
      if (block.trim()) blocks.push(block)
    } else {
      inlineBuffer += renderInline(el)
    }
  }
  flushInline()
  return blocks.join('\n\n')
}

/** 富文本 HTML → Markdown（发布页提交与草稿契约）。 */
export function htmlToMarkdown(html: string): string {
  if (typeof DOMParser === 'undefined') {
    return html
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  }
  const doc = new DOMParser().parseFromString(
    `<div id="__publish_root">${sanitizePublishHtml(html)}</div>`,
    'text/html',
  )
  const root = doc.getElementById('__publish_root')
  if (!root) return ''
  return walkBlocks(root)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
