export interface AuthFailureOptions {
  markers: readonly string[]
  tokenBadRe?: RegExp
  htmlLogin?: { extraMarkers?: readonly string[] } | false
}

/** 非 200 HTML 登录墙识别；可附带平台特有登录关键词。 */
export function looksLikeHtmlLoginPage(
  bodyText: string,
  extraMarkers: readonly string[] = [],
): boolean {
  const s = bodyText.slice(0, 2048).toLowerCase()
  if (!s.includes('<html') && !s.includes('<!doctype html')) return false
  return (
    s.includes('login') ||
    extraMarkers.some((m) => s.includes(m)) ||
    s.includes('sign in') ||
    s.includes('signin')
  )
}

/** 401/403 或响应体命中认证失效特征时返回 true。 */
export function isAuthFailureBy(
  statusCode: number,
  bodyText: string,
  options: AuthFailureOptions,
): boolean {
  if (statusCode === 401 || statusCode === 403) return true
  const lower = bodyText.toLowerCase()
  if (options.markers.some((m) => lower.includes(m))) return true
  if (options.tokenBadRe?.test(bodyText)) return true
  if (options.htmlLogin === false) return false
  return looksLikeHtmlLoginPage(bodyText, options.htmlLogin?.extraMarkers)
}

/** 把异常消息里的 HTTP 状态码还原成认证失效判定。 */
export function isAuthErrorBy(
  err: unknown,
  isAuthFailure: (statusCode: number, bodyText: string) => boolean,
): boolean {
  const message = err instanceof Error ? err.message : typeof err === 'string' ? err : ''
  const m = message.match(/HTTP\s+(\d{3})/i)
  const status = m ? Number(m[1]) : 0
  return isAuthFailure(status, message)
}
