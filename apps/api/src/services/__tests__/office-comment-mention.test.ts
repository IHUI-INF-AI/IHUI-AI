// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildCommentMentionNotification,
  commentMentionIdempotencyKey,
  matchMentionTargets,
  normalizeCommentMentionInput,
} from '../office-comment-mention'

describe('office-comment-mention 评论提醒落库辅助', () => {
  it('归一化请求并生成稳定的兜底幂等键', () => {
    const raw = {
      from: ' 李总 ',
      text: ' 请 @张三 核对第二段 ',
      mentions: ['@张三', '张三', ' 李四 ', '', 123],
      documentName: ' 年度方案.docx ',
      paragraphIndex: 1.9,
    }
    const input = normalizeCommentMentionInput(raw, 'sender-1')
    expect(input).not.toBeNull()
    expect(input?.from).toBe('李总')
    expect(input?.mentions).toEqual(['张三', '李四'])
    expect(input?.paragraphIndex).toBe(1)
    expect(input?.documentName).toBe('年度方案.docx')
    expect(input?.mentionId).toHaveLength(32)
    expect(normalizeCommentMentionInput(raw, 'sender-1')?.mentionId).toBe(input?.mentionId)
    expect(normalizeCommentMentionInput({ ...raw, mentionId: 'm-1' }, 'sender-1')?.mentionId).toBe(
      'm-1',
    )
    expect(normalizeCommentMentionInput({ ...raw, text: '  ' }, 'sender-1')).toBeNull()
    expect(normalizeCommentMentionInput({ ...raw, mentions: [] }, 'sender-1')).toBeNull()
    expect(normalizeCommentMentionInput(null, 'sender-1')).toBeNull()
  })

  it('按昵称或用户名匹配收件人，排除发送者与禁用账号', () => {
    const targets = matchMentionTargets(
      ['张三', '@lisi', '不存在'],
      [
        { id: 'u1', nickname: '张三', username: 'zhangsan', status: 1 },
        { id: 'u2', nickname: '李四', username: 'LiSi', status: 1 },
        { id: 'u3', nickname: '张三', username: 'zhangsan2', status: 1 },
        { id: 'sender', nickname: '本人', username: 'me', status: 1 },
        { id: 'u4', nickname: '李四', username: 'lisi-disabled', status: 0 },
      ],
      'sender',
    )
    expect(targets).toEqual([
      { userId: 'u1', matched: ['张三'] },
      { userId: 'u3', matched: ['张三'] },
      { userId: 'u2', matched: ['lisi'] },
    ])
    expect(
      matchMentionTargets(['本人'], [{ id: 'sender', nickname: '本人', status: 1 }], 'sender'),
    ).toEqual([])
  })

  it('生成 mention 通知内容并按发件人、评论与收件人生成幂等键', () => {
    const payload = buildCommentMentionNotification({
      mentionId: 'm-1',
      from: '李总',
      text: '请核对第二段',
      mentions: ['张三'],
      documentName: '年度方案.docx',
      paragraphIndex: 1,
    })
    expect(payload.title).toBe('李总 在《年度方案.docx》评论中提到了你')
    expect(payload.content).toBe('请核对第二段')
    expect(payload.data).toMatchObject({
      source: 'office-comment',
      mentionId: 'm-1',
      documentName: '年度方案.docx',
      paragraphIndex: 1,
    })
    expect(commentMentionIdempotencyKey('sender', 'm-1', 'u1')).toBe(
      'office-comment-mention:sender:m-1:u1',
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
