// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

const { dbWhereMock, createNotificationIdempotentMock } = vi.hoisted(() => ({
  dbWhereMock: vi.fn(),
  createNotificationIdempotentMock: vi.fn(),
}))

vi.mock('../../plugins/require-permission.js', () => ({
  requireAuth: async (request: { userId?: string }) => {
    request.userId = 'sender-1'
  },
}))

vi.mock('../../utils/ai-service-fetch.js', () => ({
  aiServiceFetch: vi.fn(),
  aiServiceFetchStream: vi.fn(),
  AiServiceTimeoutError: class AiServiceTimeoutError extends Error {},
}))

vi.mock('../../db/index.js', () => ({
  db: {
    select: () => ({
      from: () => ({
        where: dbWhereMock,
      }),
    }),
  },
}))

vi.mock('../../db/notification-queries.js', () => ({
  createNotificationIdempotent: createNotificationIdempotentMock,
}))

import { officeAiRoutes } from '../office-ai.js'

describe('POST /api/office/comment-mention 评论 @ 提醒持久通知', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = Fastify({ logger: false })
    await app.register(officeAiRoutes, { prefix: '/api/office' })
    await app.ready()
  })

  beforeEach(() => {
    dbWhereMock.mockReset()
    createNotificationIdempotentMock.mockReset()
    createNotificationIdempotentMock.mockResolvedValue({
      created: true,
      notification: { id: 'n-1' },
    })
  })

  afterAll(async () => {
    await app.close()
  })

  function mention(payload: unknown) {
    return app.inject({
      method: 'POST',
      url: '/api/office/comment-mention',
      payload: payload as never,
    })
  }

  it('按昵称解析收件人并复用通知中心幂等创建 mention 通知', async () => {
    dbWhereMock.mockResolvedValue([
      { id: 'u-2', nickname: '张三', username: 'zhangsan', status: 1 },
      { id: 'sender-1', nickname: '张三', username: 'sender', status: 1 },
      { id: 'u-3', nickname: '李四', username: 'lisi', status: 0 },
    ])
    const res = await mention({
      mentionId: 'mention-1',
      from: '李总',
      text: '请 @张三 核对第二段',
      mentions: ['张三', '李四'],
      documentName: '年度方案.docx',
      paragraphIndex: 1,
    })

    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.data).toEqual({ matched: 1, created: 1, userIds: ['u-2'] })
    expect(createNotificationIdempotentMock).toHaveBeenCalledTimes(1)
    expect(createNotificationIdempotentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'u-2',
        type: 'mention',
        title: '李总 在《年度方案.docx》评论中提到了你',
        content: '请 @张三 核对第二段',
        idempotencyKey: 'office-comment-mention:sender-1:mention-1:u-2',
      }),
    )
  })

  it('重复保存评论时幂等返回已匹配但未新建通知', async () => {
    dbWhereMock.mockResolvedValue([
      { id: 'u-2', nickname: '张三', username: 'zhangsan', status: 1 },
    ])
    createNotificationIdempotentMock.mockResolvedValue({
      created: false,
      notification: { id: 'n-1' },
    })
    const res = await mention({
      mentionId: 'mention-1',
      from: '李总',
      text: '请 @张三 核对第二段',
      mentions: ['张三'],
      documentName: '年度方案.docx',
      paragraphIndex: 1,
    })

    expect(res.statusCode).toBe(200)
    expect(res.json().data).toEqual({ matched: 1, created: 0, userIds: ['u-2'] })
  })

  it('缺少被提及人或正文时直接返回空结果，不查询用户表', async () => {
    const res = await mention({
      from: '李总',
      text: '普通评论',
      mentions: [],
      documentName: '年度方案.docx',
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().data).toEqual({ matched: 0, created: 0, userIds: [] })
    expect(dbWhereMock).not.toHaveBeenCalled()
    expect(createNotificationIdempotentMock).not.toHaveBeenCalled()
  })

  it('通知写入失败时返回明确错误且不抛出未处理异常', async () => {
    dbWhereMock.mockResolvedValue([
      { id: 'u-2', nickname: '张三', username: 'zhangsan', status: 1 },
    ])
    createNotificationIdempotentMock.mockRejectedValue(new Error('db down'))
    const res = await mention({
      mentionId: 'mention-1',
      from: '李总',
      text: '请 @张三 核对',
      mentions: ['张三'],
      documentName: '年度方案.docx',
      paragraphIndex: 0,
    })
    expect(res.statusCode).toBe(500)
    expect(res.json().message).toContain('评论提醒发送失败')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
