// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 办公文档评论 @ 提醒的纯函数（2026-12-26 立）。
 *
 * 评论正文以 `@姓名` 约定提及协作者；保存评论时广播一条短提醒，
 * 在线协作者的名字命中时收到站内提示，不新增评论数据库表也不改写 Word 批注格式。
 */
export interface DocCommentMention {
  id: string
  from: string
  text: string
  mentions: string[]
  at: number
}

const MENTION_RE =
  /(?:^|[\s，。,.；;:：!?！？、()（）[\]【】<>《》"“”'‘’])@([^\s@，。,.；;:：!?！？、()（）[\]【】<>《》"“”'‘’]{1,40})/g
const MENTION_FRESH_MS = 10 * 60 * 1000

export function extractCommentMentions(text: string): string[] {
  const names = new Set<string>()
  MENTION_RE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = MENTION_RE.exec(text)) !== null) {
    const name = (match[1] ?? '').replace(/[：:]+$/, '').trim()
    if (name) names.add(name)
    if (names.size >= 20) break
  }
  return Array.from(names)
}

export function buildCommentMentionPayload(
  text: string,
  from: string,
  now = Date.now(),
): DocCommentMention | null {
  const trimmed = text.trim()
  const sender = from.trim()
  if (!trimmed || !sender) return null
  const mentions = extractCommentMentions(trimmed)
  if (mentions.length === 0) return null
  return {
    id: `cm-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    from: sender,
    text: trimmed.slice(0, 200),
    mentions,
    at: now,
  }
}

export function isCommentMentionForMe(
  raw: unknown,
  selfName: string,
  now = Date.now(),
): raw is DocCommentMention {
  if (!raw || typeof raw !== 'object') return false
  const record = raw as Record<string, unknown>
  if (
    typeof record.id !== 'string' ||
    typeof record.from !== 'string' ||
    typeof record.text !== 'string' ||
    typeof record.at !== 'number' ||
    !Array.isArray(record.mentions)
  ) {
    return false
  }
  const name = selfName.trim()
  if (!name || record.from === name) return false
  if (Math.abs(now - record.at) > MENTION_FRESH_MS) return false
  return record.mentions.some((item) => typeof item === 'string' && item === name)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
