// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/** 社区板块纯函数工具（Web 原生页共用；不依赖 React / DOM）。 */

/** 截取正文摘要：折叠空白后按字符数截断，超长以省略号收尾。 */
export function excerptOf(text: string | null | undefined, max = 96): string {
  if (!text) return ''
  const flat = text.replace(/\s+/g, ' ').trim()
  if (flat.length <= max) return flat
  return `${flat.slice(0, max)}…`
}

/** 标签输入解析：中英文逗号、顿号、换行、空白都算分隔符，去重去空。 */
export function parseTagsInput(text: string): string[] {
  const seen = new Set<string>()
  for (const raw of text.split(/[,，、;；\s]+/)) {
    const tag = raw.trim()
    if (tag) seen.add(tag)
  }
  return Array.from(seen).slice(0, 10)
}

/** 帖子图片字段归一：兼容 string[]、JSON 字符串与单条 URL。 */
export function normalizeImages(images: unknown): string[] {
  if (Array.isArray(images)) {
    return images.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
  }
  if (typeof images === 'string' && images.trim()) {
    const raw = images.trim()
    if (raw.startsWith('[')) {
      try {
        const parsed: unknown = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          return parsed.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        }
      } catch {
        return []
      }
    }
    return [raw]
  }
  return []
}

/** 社区时间展示：无效值返回空串，避免 “Invalid Date” 上屏。 */
export function formatCommunityDate(
  iso: string | null | undefined,
  locale: string,
  withTime = true,
): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  try {
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
    }).format(d)
  } catch {
    return withTime ? d.toISOString().slice(0, 16).replace('T', ' ') : d.toISOString().slice(0, 10)
  }
}

/** 数字按当前语言格式化（1,234）。 */
export function formatCommunityNumber(n: number | null | undefined, locale: string): string {
  const safe = typeof n === 'number' && Number.isFinite(n) ? n : 0
  try {
    return new Intl.NumberFormat(locale).format(safe)
  } catch {
    return String(safe)
  }
}

/** 分页总页数（至少 1 页，便于 UI 判边界）。 */
export function totalPagesOf(total: number, pageSize: number): number {
  if (!Number.isFinite(total) || total <= 0 || pageSize <= 0) return 1
  return Math.max(1, Math.ceil(total / pageSize))
}