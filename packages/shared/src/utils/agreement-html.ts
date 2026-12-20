// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 协议正文 HTML → 结构块（跨端共用纯逻辑，Web / RN 同源）。
 */
export type AgreementBlock =
  | { type: 'heading'; level: 1 | 2 | 3; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'listItem'; ordered: boolean; index: number; text: string }

const BLOCK_MARK = '\u0000'

function decodeInline(raw: string): string {
  return raw
    // 行内标签按零宽剥除:中文语境下补空格会在句读处冒出错位空隙(单测口径已钉死)
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * 协议正文 HTML → 结构块(2026-11-08 立)。
 * 先切块级语义(标题/列表)再剥标签:反过来做会把 h1 与 li 压成普通段落,语义就丢了。
 * 口径:标题 h1/h2 原样,h3-h6 收敛到 3;无序列表 index 恒 0,有序列表按 1 起递增。
 */
export function htmlToBlocks(html: string): AgreementBlock[] {
  const marked = String(html ?? '')
    .replace(
      /<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi,
      (_m, lv: string, inner: string) =>
        `${BLOCK_MARK}H${Math.min(Number(lv), 3)}${BLOCK_MARK}${decodeInline(inner)}${BLOCK_MARK}`,
    )
    .replace(/<(ul|ol)[^>]*>([\s\S]*?)<\/\1>/gi, (_m, tag: string, inner: string) => {
      const ordered = /^ol$/i.test(tag)
      const items = Array.from(inner.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)).map((m) =>
        decodeInline(m[1] ?? ''),
      )
      return items
        .map((t, i) => `${BLOCK_MARK}${ordered ? `O${i + 1}` : 'U'}${BLOCK_MARK}${t}${BLOCK_MARK}`)
        .join('')
    })
    .replace(/<\s*br\s*\/?\s*>/gi, '\n')
    .replace(/<\/(?:p|div|section|article|blockquote|tr)>/gi, '\n')

  const tokens = marked.split(BLOCK_MARK)
  const blocks: AgreementBlock[] = []
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i] ?? ''
    if (/^H[1-3]$/.test(token)) {
      const text = tokens[i + 1] ?? ''
      if (text) blocks.push({ type: 'heading', level: Number(token.slice(1)) as 1 | 2 | 3, text })
      i += 1
      continue
    }
    if (token === 'U' || /^O\d+$/.test(token)) {
      const text = tokens[i + 1] ?? ''
      if (text) {
        blocks.push({
          type: 'listItem',
          ordered: token !== 'U',
          index: token === 'U' ? 0 : Number(token.slice(1)),
          text,
        })
      }
      i += 1
      continue
    }
    for (const line of token.split('\n')) {
      const text = decodeInline(line)
      if (text) blocks.push({ type: 'paragraph', text })
    }
  }
  return blocks
}