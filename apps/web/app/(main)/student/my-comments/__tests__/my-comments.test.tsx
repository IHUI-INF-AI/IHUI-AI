// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 我的评论旧页(2026-12-12 并入 /comments)契约取证。
 *
 * 旧页与 /comments 同调 GET /api/comments/mine,后者带完整分页与删除确认;
 * 旧页只保留重定向壳,防止书签与站内旧链落空。
 */
// @vitest-environment node
import { describe, expect, it, vi, beforeEach } from 'vitest'

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect }))

import MyCommentsPage from '../page'

describe('我的评论旧页', () => {
  beforeEach(() => redirect.mockReset())

  it('旧链归一到评论中心', () => {
    MyCommentsPage()
    expect(redirect).toHaveBeenCalledWith('/comments')
  })
})
