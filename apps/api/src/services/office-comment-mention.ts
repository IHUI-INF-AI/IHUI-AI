// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createHash } from 'node:crypto'

export interface OfficeCommentMentionInput {
  mentionId: string
  from: string
  text: string
  mentions: string[]
  documentName: string
  paragraphIndex: number
}

export interface MentionTargetRow {
  id: string
  nickname?: string | null
  username?: string | null
  status?: number | null
}

export interface MentionTarget {
  userId: string
  matched: string[]
}

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, maxLength)
}

/**
 * 归一化评论 @ 提醒请求；缺少正文或被提及人时返回 null。
 * 同一发送人、同一正文与段落会生成稳定的兜底幂等键，重复保存评论不重复发通知。
 */
export function normalizeCommentMentionInput(
  raw: unknown,
  senderId: string,
): OfficeCommentMentionInput | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const body = raw as Record<string, unknown>
  const mentionsRaw = Array.isArray(body.mentions) ? body.mentions : []
  const mentions = Array.from(
    new Set(
      mentionsRaw
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim().replace(/^@/, '').slice(0, 64))
        .filter(Boolean),
    ),
  ).slice(0, 20)
  const text = cleanText(body.text, 200)
  if (mentions.length === 0 || !text) return null
  const from = cleanText(body.from, 80) || '同事'
  const documentName = cleanText(body.documentName, 200)
  const rawParagraph = typeof body.paragraphIndex === 'number' ? body.paragraphIndex : 0
  const paragraphIndex = Number.isFinite(rawParagraph)
    ? Math.min(100_000, Math.max(0, Math.floor(rawParagraph)))
    : 0
  let mentionId = cleanText(body.mentionId, 128)
  if (!mentionId) {
    mentionId = createHash('sha256')
      .update(`${senderId}\0${from}\0${text}\0${paragraphIndex}`)
      .digest('hex')
      .slice(0, 32)
  }
  return { mentionId, from, text, mentions, documentName, paragraphIndex }
}

/** 按昵称或用户名解析被提及用户，排除发送者本人与非正常状态账号。 */
export function matchMentionTargets(
  mentions: readonly string[],
  rows: readonly MentionTargetRow[],
  senderId: string,
): MentionTarget[] {
  const targets = new Map<string, MentionTarget>()
  for (const rawMention of mentions) {
    const token = rawMention.trim().replace(/^@/, '')
    if (!token) continue
    const lowerToken = token.toLowerCase()
    for (const row of rows) {
      if (!row.id || row.id === senderId) continue
      if (row.status !== undefined && row.status !== null && row.status !== 1) continue
      const nickname = (row.nickname ?? '').trim()
      const username = (row.username ?? '').trim()
      if (nickname !== token && username.toLowerCase() !== lowerToken) continue
      const existing = targets.get(row.id)
      if (existing) {
        if (!existing.matched.includes(token)) existing.matched.push(token)
      } else {
        targets.set(row.id, { userId: row.id, matched: [token] })
      }
    }
  }
  return Array.from(targets.values()).slice(0, 50)
}

export function buildCommentMentionNotification(input: OfficeCommentMentionInput): {
  title: string
  content: string
  data: Record<string, unknown>
} {
  const where = input.documentName ? `《${input.documentName}》` : '文档'
  return {
    title: `${input.from} 在${where}评论中提到了你`,
    content: input.text,
    data: {
      source: 'office-comment',
      mentionId: input.mentionId,
      documentName: input.documentName,
      paragraphIndex: input.paragraphIndex,
      from: input.from,
    },
  }
}

export function commentMentionIdempotencyKey(
  senderId: string,
  mentionId: string,
  targetUserId: string,
): string {
  return `office-comment-mention:${senderId}:${mentionId}:${targetUserId}`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
