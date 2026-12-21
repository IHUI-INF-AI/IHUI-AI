// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { decodeHtmlEntities } from './html-entities'

export interface HtmlToPlainTextOptions {
  /** 整段移除（含内部文字）的标签名。 */
  removeTags?: string[]
  /** 是否移除 HTML 注释。 */
  removeComments?: boolean
  /** 换行标签 <br> 的替换文本。 */
  br?: string
  /** 列表项开始标签 <li> 的替换文本；不传按普通标签处理。 */
  listItemOpening?: string
  /** 块级开始标签的替换文本。 */
  openBlockReplacement?: string
  /** 块级闭合标签的替换文本。 */
  closeBlockReplacement?: string
  /** 需要按开始/闭合分别换行的块级标签集合。 */
  blockTags?: string[]
  /** 其余标签的替换文本。 */
  otherTagsReplacement?: string
  /** 进入通用规则前先执行的定向替换。 */
  customReplacements?: Array<{ pattern: RegExp; replacement: string }>
  /** 是否解码 HTML 实体（默认解码）。 */
  decodeEntities?: boolean
  /** 是否逐行折叠空白并裁剪行首尾。 */
  normalizeLineWhitespace?: boolean
  /** 是否全局折叠水平空白为单个空格。 */
  collapseHorizontalWhitespace?: boolean
  /** 是否去掉行尾空白（换行前）。 */
  trimTrailingSpaces?: boolean
  /** 是否丢弃空行（仅保留非空行）。 */
  dropEmptyLines?: boolean
  /** 连续空行上限：默认 2（即最多保留两个换行符）。 */
  maxConsecutiveNewlines?: number
}

/**
 * 把 HTML 片段转成纯文本：按调用方选项控制噪音标签、块级换行、列表前缀与空白折叠，
 * 让文档解析、订阅输出、网页抓取和资讯阅读共用同一套清洗流程。
 */
export function htmlToPlainText(html: string, options: HtmlToPlainTextOptions = {}): string {
  if (!html) return ''
  const {
    removeTags = [],
    removeComments = false,
    br = '\n',
    listItemOpening,
    openBlockReplacement = '\n',
    closeBlockReplacement = '\n',
    blockTags = [],
    otherTagsReplacement = '',
    customReplacements = [],
    decodeEntities = true,
    normalizeLineWhitespace = false,
    collapseHorizontalWhitespace = false,
    trimTrailingSpaces = false,
    dropEmptyLines = false,
    maxConsecutiveNewlines = 2,
  } = options
  let text = html
  for (const tag of removeTags) {
    text = text.replace(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, 'gi'), ' ')
  }
  if (removeComments) text = text.replace(/<!--[\s\S]*?-->/g, '')
  for (const item of customReplacements) {
    text = text.replace(item.pattern, item.replacement)
  }
  text = text.replace(/<br\s*\/?>/gi, br)
  if (listItemOpening !== undefined) {
    text = text.replace(/<li\b[^>]*>/gi, listItemOpening)
  }
  if (blockTags.length > 0) {
    const names = blockTags.join('|')
    text = text.replace(new RegExp(`<\\/(${names})\\s*>`, 'gi'), closeBlockReplacement)
    text = text.replace(new RegExp(`<(${names})\\b[^>]*>`, 'gi'), openBlockReplacement)
  }
  text = text.replace(/<[^>]+>/g, otherTagsReplacement)
  if (decodeEntities) text = decodeHtmlEntities(text)
  text = text.replace(/\r\n?/g, '\n')
  if (normalizeLineWhitespace) {
    text = text
      .split('\n')
      .map((line) => line.replace(/[ \t\f\v\u00a0]+/g, ' ').trim())
      .join('\n')
  } else if (collapseHorizontalWhitespace) {
    text = text.replace(/[ \t]+/g, ' ')
  }
  if (trimTrailingSpaces) text = text.replace(/[ \t]+\n/g, '\n')
  if (dropEmptyLines) {
    text = text
      .split('\n')
      .filter((line) => line.length > 0)
      .join('\n')
  } else if (maxConsecutiveNewlines > 0) {
    text = text.replace(
      new RegExp(`\\n{${maxConsecutiveNewlines + 1},}`, 'g'),
      '\n'.repeat(maxConsecutiveNewlines),
    )
  }
  return text.trim()
}
