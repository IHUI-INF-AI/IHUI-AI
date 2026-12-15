/**
 * 访问令牌串规范化。
 *
 * 用户复制令牌时常连带两种杂质：粘贴时自动带上 `Bearer ` 前缀（很多文档写成
 * `Authorization: Bearer <token>`），或前后带换行/空格。两者都不该让登录失败 ——
 * 这里只做这两件事，其它字符一个不动（JWT 是 base64url，不能擅自裁剪）。
 */
export function normalizeAccessToken(raw: string): string {
  return (raw ?? '').trim().replace(/^Bearer\s+/i, '').trim()
}