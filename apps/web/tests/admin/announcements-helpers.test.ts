// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiOrThrowMock = vi.hoisted(() => vi.fn())
vi.mock('@/lib/api', () => ({ apiOrThrow: apiOrThrowMock }))

import {
  buildAnnouncementPayload,
  EMPTY_FORM,
  fetchList,
} from '../../app/(main)/admin/announcements/helpers'

describe('后台公告管理 helpers', () => {
  beforeEach(() => {
    apiOrThrowMock.mockReset()
  })

  it('fetchList 读管理端公告接口（与首页最新动态同一张公告表）并保留分类', async () => {
    apiOrThrowMock.mockResolvedValue({
      list: [
        {
          id: 'a1',
          title: '新功能上线',
          content: '正文',
          type: 'update',
          isPinned: true,
          isPublished: true,
          publishedAt: '2026-12-19T10:00:00.000Z',
        },
      ],
    })
    const list = await fetchList()
    expect(apiOrThrowMock).toHaveBeenCalledWith('/api/admin/announcements')
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({
      id: 'a1',
      type: 'update',
      isPinned: true,
      isPublished: true,
    })
  })

  it('fetchList 对缺失分类回落 info', async () => {
    apiOrThrowMock.mockResolvedValue({ list: [{ id: 'a2', title: '公告' }] })
    const list = await fetchList()
    expect(list[0]?.type).toBe('info')
  })

  it('buildAnnouncementPayload 必须携带所选分类（上新/提醒/维护/公告）', () => {
    expect(buildAnnouncementPayload({ ...EMPTY_FORM, type: 'update' })).toMatchObject({
      type: 'update',
    })
    expect(buildAnnouncementPayload({ ...EMPTY_FORM, type: 'maintenance' })).toMatchObject({
      type: 'maintenance',
    })
  })
})
