// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 会话接力 token（2026-12-05 立）
 *
 * 用途：用户在一台设备上聊到一半，换另一台设备继续同一会话。
 * 不建表、不落库：token 自带会话 id + 用户 id + 过期时间，服务端用 JWT_SECRET 做 HMAC-SHA256。
 * 一次性由短 TTL 保证（10 分钟），不维护 nonce 黑名单 —— 重放窗口内也只能打开**本人**会话，
 * 且 redeem 时会再次校验会话归属，泄露面限于"本人另一台设备"。
 *
 * 安全边界：
 *  - token 只放在 URL/请求体，不进日志；路由层不打印。
 *  - 常量时间比较签名；长度/格式不符直接拒绝。
 *  - 过期、版本不符、用户不符、会话不归属 —— 全部 fail-closed。
 */

import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

export const CHAT_HANDOFF_TOKEN_VERSION = 1
export const CHAT_HANDOFF_TTL_MS = 10 * 60 * 1000
const MAX_TOKEN_LENGTH = 2048

export interface ChatHandoffClaims {
  v: typeof CHAT_HANDOFF_TOKEN_VERSION
  /** conversation id */
  c: string
  /** user id */
  u: string
  /** expires at (ms) */
  e: number
  /** nonce，防同毫秒同会话 token 完全相同 */
  n: string
}

function b64url(input: Buffer): string {
  return input.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function fromB64url(input: string): Buffer | null {
  if (!/^[A-Za-z0-9_-]+$/.test(input)) return null
  try {
    return Buffer.from(input.replace(/-/g, '+').replace(/_/g, '/'), 'base64')
  } catch {
    return null
  }
}

function sign(body: string, secret: string): string {
  return b64url(createHmac('sha256', secret).update(body).digest())
}

export function issueChatHandoffToken(
  input: { conversationId: string; userId: string },
  secret: string,
  now = Date.now(),
  ttlMs = CHAT_HANDOFF_TTL_MS,
): { token: string; expiresAt: number } {
  if (!input.conversationId || !input.userId) throw new Error('chat-handoff: 缺少会话或用户')
  if (!secret || secret.length < 32) throw new Error('chat-handoff: 密钥不可用')
  const claims: ChatHandoffClaims = {
    v: CHAT_HANDOFF_TOKEN_VERSION,
    c: input.conversationId,
    u: input.userId,
    e: now + Math.max(60_000, Math.min(ttlMs, 30 * 60 * 1000)),
    n: randomBytes(12).toString('hex'),
  }
  const body = b64url(Buffer.from(JSON.stringify(claims), 'utf8'))
  return { token: `${body}.${sign(body, secret)}`, expiresAt: claims.e }
}

export type ChatHandoffVerifyResult =
  | { ok: true; claims: ChatHandoffClaims }
  | { ok: false; reason: 'malformed' | 'bad-signature' | 'expired' | 'version' }

export function verifyChatHandoffToken(
  token: string,
  secret: string,
  now = Date.now(),
): ChatHandoffVerifyResult {
  if (!token || token.length > MAX_TOKEN_LENGTH || !secret)
    return { ok: false, reason: 'malformed' }
  const dot = token.indexOf('.')
  if (dot <= 0 || dot !== token.lastIndexOf('.')) return { ok: false, reason: 'malformed' }
  const body = token.slice(0, dot)
  const sig = token.slice(dot + 1)
  const expected = sign(body, secret)
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, reason: 'bad-signature' }
  const raw = fromB64url(body)
  if (!raw) return { ok: false, reason: 'malformed' }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw.toString('utf8'))
  } catch {
    return { ok: false, reason: 'malformed' }
  }
  if (!parsed || typeof parsed !== 'object') return { ok: false, reason: 'malformed' }
  const c = parsed as Partial<ChatHandoffClaims>
  if (c.v !== CHAT_HANDOFF_TOKEN_VERSION) return { ok: false, reason: 'version' }
  if (typeof c.c !== 'string' || !c.c || typeof c.u !== 'string' || !c.u) {
    return { ok: false, reason: 'malformed' }
  }
  if (typeof c.e !== 'number' || !Number.isFinite(c.e) || typeof c.n !== 'string') {
    return { ok: false, reason: 'malformed' }
  }
  if (c.e <= now) return { ok: false, reason: 'expired' }
  return { ok: true, claims: c as ChatHandoffClaims }
}
