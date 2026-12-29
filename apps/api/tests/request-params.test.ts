// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi } from 'vitest'
import type { FastifyReply, FastifyRequest } from 'fastify'

import {
  looseIdParamSchema,
  paginationSchema,
  parseIdParamWith,
  parsePagination,
  strictIdParamSchema,
} from '../src/utils/request-params.js'

function mockReply() {
  const send = vi.fn()
  const status = vi.fn(() => ({ send }))
  return { reply: { status } as unknown as FastifyReply, status, send }
}

function requestWith(queryOrParams: unknown, key: 'query' | 'params') {
  return { [key]: queryOrParams } as unknown as FastifyRequest
}

describe('request-params', () => {
  it('分页参数使用默认值并把空搜索词归一为 undefined', () => {
    const { reply } = mockReply()
    const result = parsePagination(requestWith({ search: '' }, 'query'), reply)

    expect(result).toEqual({ page: 1, pageSize: 20, search: undefined })
  })

  it('非法分页参数返回 400 和 null', () => {
    const { reply, status, send } = mockReply()
    const result = parsePagination(
      requestWith({ page: 0, pageSize: 101 }, 'query'),
      reply,
    )

    expect(result).toBeNull()
    expect(status).toHaveBeenCalledWith(400)
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ code: 400 }))
  })

  it('严格 ID 口径接受 UUID、数字和 slug，但拒绝路径分隔符', () => {
    expect(strictIdParamSchema.safeParse({ id: 'abc_123-XYZ' }).success).toBe(true)
    expect(strictIdParamSchema.safeParse({ id: '../etc/passwd' }).success).toBe(false)
  })

  it('宽松 ID 口径保持历史字符串接受范围', () => {
    expect(looseIdParamSchema.safeParse({ id: '../knowledge/a' }).success).toBe(true)
  })

  it('parseIdParamWith 成功时返回 id，失败时发送 400', () => {
    const ok = mockReply()
    const id = parseIdParamWith(
      strictIdParamSchema,
      requestWith({ id: 'user-1' }, 'params'),
      ok.reply,
    )
    expect(id).toBe('user-1')

    const bad = mockReply()
    const badId = parseIdParamWith(
      strictIdParamSchema,
      requestWith({ id: 'a/b' }, 'params'),
      bad.reply,
    )
    expect(badId).toBeNull()
    expect(bad.status).toHaveBeenCalledWith(400)
    expect(bad.send).toHaveBeenCalledWith(expect.objectContaining({ message: '参数错误' }))
  })

  it('分页 schema 与解析器推断结果一致', () => {
    const parsed = paginationSchema.parse({ page: '2', pageSize: '50' })
    expect(parsed).toEqual({ page: 2, pageSize: 50, search: undefined })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
