/**
 * 清洗资讯正文里第三方聚合源留下的痕迹（隐藏注释、来源属性、回指聚合站的来源页链接）。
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