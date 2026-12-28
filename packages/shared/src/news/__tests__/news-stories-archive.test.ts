import { describe, expect, it } from 'vitest'

import {
  EMPTY_NEWS_STORY_ARCHIVE,
  NEWS_STORY_STATUS_LABELS,
  newsStoryStatusLabel,
  normalizeNewsStoryArchiveResponse,
  normalizeNewsStoryStatus,
} from '../intelligence'

describe('AI 事件库共享模型', () => {
  it('状态归一与中文标签保持统一', () => {
    expect(normalizeNewsStoryStatus('active')).toBe('active')
    expect(normalizeNewsStoryStatus('WATCHING')).toBe('watching')
    expect(normalizeNewsStoryStatus('settled')).toBe('settled')
    expect(normalizeNewsStoryStatus('weird')).toBe('unknown')
    expect(normalizeNewsStoryStatus(null)).toBe('unknown')
    expect(newsStoryStatusLabel('active')).toBe('发酵中')
    expect(newsStoryStatusLabel('watching')).toBe('观察中')
    expect(newsStoryStatusLabel('settled')).toBe('已平息')
    expect(newsStoryStatusLabel(undefined)).toBe(NEWS_STORY_STATUS_LABELS.unknown)
  })

  it('完整归一事件库响应并派生状态统计与热门主题', () => {
    const data = normalizeNewsStoryArchiveResponse({
      page: '2',
      pageCount: 91,
      pageSize: 30,
      total: '2718',
      latestAt: '2026-12-20T05:10:38.650Z',
      entries: [
        {
          publicId: 'story-1',
          title: 'Gemini Helium 发布',
          summary: '低延迟低成本',
          status: 'active',
          sourceCount: 6,
          reportCount: 11,
          firstReportAt: '2026-12-19T01:00:00.000Z',
          latestAt: '2026-12-20T05:00:00.000Z',
          topics: [
            { slug: 'google', name: 'Google' },
            { slug: 'models', name: '模型' },
          ],
          coverageCount: 2,
          coverageSources: 2,
          maxAiScore: 88,
        },
        {
          publicId: 'story-2',
          title: 'Anthropic 安全研究限制',
          summary: '研究限制讨论',
          status: 'watching',
          sourceCount: 3,
          reportCount: 4,
          topics: [{ slug: 'anthropic', name: 'Anthropic' }],
        },
        { publicId: '', title: '无效条目' },
        { publicId: 'story-3', title: '' },
      ],
      meta: {
        source: 'snapshot',
        syncedAt: '2026-12-20T05:12:00.000Z',
        archivedTotal: 2718,
      },
    })
    expect(data.entries).toHaveLength(2)
    expect(data.page).toBe(2)
    expect(data.pageCount).toBe(91)
    expect(data.pageSize).toBe(30)
    expect(data.total).toBe(2718)
    expect(data.entries[0]).toMatchObject({
      publicId: 'story-1',
      status: 'active',
      sourceCount: 6,
      reportCount: 11,
      coverageCount: 2,
      coverageSources: 2,
      maxAiScore: 88,
    })
    expect(data.entries[0]?.topics).toEqual([
      { slug: 'google', name: 'Google' },
      { slug: 'models', name: '模型' },
    ])
    expect(data.entries[1]).toMatchObject({
      status: 'watching',
      coverageCount: 0,
      coverageSources: 0,
      maxAiScore: null,
    })
    expect(data.statusCounts).toEqual({ active: 1, watching: 1, settled: 0 })
    expect(data.topTopics).toEqual([
      { slug: 'google', name: 'Google', count: 1 },
      { slug: 'models', name: '模型', count: 1 },
      { slug: 'anthropic', name: 'Anthropic', count: 1 },
    ])
    expect(data.meta).toEqual({
      source: 'snapshot',
      syncedAt: '2026-12-20T05:12:00.000Z',
      archivedTotal: 2718,
    })
  })

  it('空与畸形输入安全回落默认快照', () => {
    expect(normalizeNewsStoryArchiveResponse(null)).toEqual(EMPTY_NEWS_STORY_ARCHIVE)
    expect(normalizeNewsStoryArchiveResponse({ entries: 'bad' }).entries).toEqual([])
    expect(normalizeNewsStoryArchiveResponse({ entries: [] })).toMatchObject({
      page: 1,
      pageCount: 1,
      pageSize: 30,
      total: 0,
    })
  })
})
