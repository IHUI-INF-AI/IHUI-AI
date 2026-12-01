import { WEB_BASE_URL } from './webview-portal-config'

/** AI 世界封面在 DTO 中可能是 `/brands/...` 相对路径,RN Image 只认绝对 URL */
export function resolveAiWorldCoverUrl(url: string | null): string | null {
  if (!url) return null
  if (url.startsWith('//') || /^https?:\/\//i.test(url)) return url
  return url.startsWith('/') ? `${WEB_BASE_URL}${url}` : url
}
