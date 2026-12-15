/**
 * 解析 JWT 第二段载荷;不是合法三段式 JWT 或 JSON 时返回 null。
 * 各登录态提取/携带脚本共用,禁止再各写一份 base64url 解码。
 */
export function decodeJwtPayload(token) {
  if (typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  try {
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
  } catch {
    return null
  }
}