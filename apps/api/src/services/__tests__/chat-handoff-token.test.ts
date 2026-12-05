// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  issueChatHandoffToken,
  verifyChatHandoffToken,
  CHAT_HANDOFF_TOKEN_VERSION,
} from '../chat-handoff-token'

const SECRET = '0123456789abcdef0123456789abcdef'
const NOW = 1_760_000_000_000

describe('chat-handoff-token', () => {
  it('签发后可验，claims 与会话/用户一致', () => {
    const { token, expiresAt } = issueChatHandoffToken(
      { conversationId: 'conv-1', userId: 'user-1' },
      SECRET,
      NOW,
    )
    expect(expiresAt).toBe(NOW + 10 * 60 * 1000)
    const result = verifyChatHandoffToken(token, SECRET, NOW + 1)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.claims).toMatchObject({
        v: CHAT_HANDOFF_TOKEN_VERSION,
        c: 'conv-1',
        u: 'user-1',
      })
    }
  })

  it('过期后拒绝', () => {
    const { token } = issueChatHandoffToken({ conversationId: 'c', userId: 'u' }, SECRET, NOW)
    const result = verifyChatHandoffToken(token, SECRET, NOW + 10 * 60 * 1000 + 1)
    expect(result).toEqual({ ok: false, reason: 'expired' })
  })

  it('改签名 / 换密钥 / 改载荷都拒绝', () => {
    const { token } = issueChatHandoffToken({ conversationId: 'c', userId: 'u' }, SECRET, NOW)
    const [body = '', sig = ''] = token.split('.')
    expect(verifyChatHandoffToken(`${body}.${sig.slice(0, -1)}x`, SECRET, NOW).ok).toBe(false)
    expect(verifyChatHandoffToken(token, `${SECRET}z`, NOW).ok).toBe(false)
    const forged = Buffer.from(
      JSON.stringify({ v: 1, c: 'other', u: 'u', e: NOW + 1000, n: 'n' }),
      'utf8',
    )
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '')
    expect(verifyChatHandoffToken(`${forged}.${sig}`, SECRET, NOW).ok).toBe(false)
  })

  it('畸形输入全部 fail-closed', () => {
    expect(verifyChatHandoffToken('', SECRET, NOW).ok).toBe(false)
    expect(verifyChatHandoffToken('no-dot', SECRET, NOW).ok).toBe(false)
    expect(verifyChatHandoffToken('a.b.c', SECRET, NOW).ok).toBe(false)
    expect(verifyChatHandoffToken('x'.repeat(5000), SECRET, NOW).ok).toBe(false)
  })

  it('ttl 被夹在 1–30 分钟', () => {
    const short = issueChatHandoffToken({ conversationId: 'c', userId: 'u' }, SECRET, NOW, 1000)
    expect(short.expiresAt).toBe(NOW + 60_000)
    const long = issueChatHandoffToken(
      { conversationId: 'c', userId: 'u' },
      SECRET,
      NOW,
      24 * 60 * 60 * 1000,
    )
    expect(long.expiresAt).toBe(NOW + 30 * 60 * 1000)
  })
})
