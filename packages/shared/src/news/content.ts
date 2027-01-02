/** 判断链接是否指向第三方聚合站（aihot.news 及其子域），展示层不得让读者跳回聚合站。 */
export function isAggregatorNewsUrl(url: string | null | undefined): boolean {
  const value = String(url ?? '').trim()
  if (!value) return false
  try {
    const parsed = new URL(value)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false
    return parsed.hostname === 'aihot.news' || parsed.hostname.endsWith('.aihot.news')
  } catch {
    return false
  }
}

/** 从候选链接里挑第一个可对外的原文地址：只认 http(s)，过滤聚合站与站内相对路径。 */
export function pickExternalNewsUrl(...candidates: Array<string | null | undefined>): string {
  for (const raw of candidates) {
    const value = String(raw ?? '').trim()
    if (!/^https?:\/\//i.test(value)) continue
    if (isAggregatorNewsUrl(value)) continue
    return value
  }
  return ''
}

/** 清洗资讯正文里第三方聚合源留下的痕迹（隐藏注释、来源属性、回指聚合站的来源页链接）。
 * 正文仍由各端自己的安全渲染链处理；这里只做与呈现无关的来源脱敏，不改写原始内容。
 */
export function sanitizeNewsArticleContent(html: string): string {
  if (!html) return ''
  let out = html.replace(/<!--[\s\S]*?-->/g, '')
  out = out.replace(
    /\s(?:data-aihot-[\w-]+|data-ihui-news-source)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/gi,
    '',
  )
  // 来源页列表项整体移除：聚合站链接对本站读者没有价值，保留会暴露内容来源。
  out = out.replace(
    /<li\b[^>]*>\s*<a\b[^>]*href=["']https?:\/\/(?:www\.)?aihot\.news\/[^"']*["'][^>]*>[\s\S]*?<\/a>\s*<\/li>/gi,
    '',
  )
  // 其余指向聚合站的链接退化为纯文字。
  out = out.replace(
    /<a\b[^>]*href=["']https?:\/\/(?:www\.)?aihot\.news\/[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi,
    '$1',
  )
  out = out.replace(/https?:\/\/(?:www\.)?aihot\.news\/[^\s"'<>]*/gi, '')
  out = out.replace(/AIHOT/g, '智汇 AI')
  return out
}

/** 正文纯文本清洗：供朗读、语音摘要等不走 HTML 渲染的消费方使用。 */
export function sanitizeNewsArticlePlainText(html: string): string {
  return sanitizeNewsArticleContent(html)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * 去掉正文行首的 markdown 标题井号 / 项目符号 / 有序序号，保留句内文本不动。
 * RN 端无 markdown/HTML 渲染器，资讯详情与文章详情共用这一份清洗口径。
 */
export function cleanNewsMarkdownLine(line: string): string {
  return line
    .replace(/^\s*#{1,6}\s+/, '')
    .replace(/^\s*[-*•]\s+/, '')
    .replace(/^\s*\d+[.)]\s+/, '')
    .trim()
}
