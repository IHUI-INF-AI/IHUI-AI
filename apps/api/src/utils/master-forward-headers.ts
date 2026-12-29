/** 总管内部服务转发请求头：JSON 内容类型并透传登录 Cookie。 */
export function buildForwardHeaders(request: {
  headers: { cookie?: string }
}): Record<string, string> {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  const cookie = request.headers.cookie
  if (cookie) headers.cookie = cookie
  return headers
}
