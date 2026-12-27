// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import type { AbstractIntlMessages } from 'next-intl'
import { sliceRouteMessages } from '../route-messages'

const allMessages = {
  common: { ok: 'ok' },
  news: { title: 'news' },
  newsDesk: { title: 'desk' },
  aiNewsFeed: { title: 'feed' },
  aiNews: { title: 'ai news' },
  aiAssist: { title: 'assist' },
  aiWorld: { title: 'world' },
  aiWorldDetailPage: { title: 'detail' },
  aiWorldCreatePage: { title: 'create' },
  streamErrors: { retry: 'retry' },
} as unknown as AbstractIntlMessages

describe('按路由词库切片：精确路由优先于通配路由', () => {
  it('/news 首屏必须带 newsDesk 与 aiNewsFeed', () => {
    const sliced = sliceRouteMessages('/news', allMessages)
    expect(sliced).toBeTruthy()
    expect(sliced?.messages.newsDesk).toBeTruthy()
    expect(sliced?.messages.aiNewsFeed).toBeTruthy()
  })

  it('/news/ai-news 不得被 /news/* 抢占，必须带 aiNewsFeed 与 aiNews', () => {
    const sliced = sliceRouteMessages('/news/ai-news', allMessages)
    expect(sliced).toBeTruthy()
    expect(sliced?.messages.aiNewsFeed).toBeTruthy()
    expect(sliced?.messages.aiNews).toBeTruthy()
  })

  it('/news/ai-world/create 不得被 /news/ai-world/* 抢占，必须带 aiWorldCreatePage', () => {
    const sliced = sliceRouteMessages('/news/ai-world/create', allMessages)
    expect(sliced).toBeTruthy()
    expect(sliced?.messages.aiWorldCreatePage).toBeTruthy()
  })

  it('/news/ai-world/123 详情必须带 aiWorldDetailPage、aiWorld 与 common', () => {
    const sliced = sliceRouteMessages('/news/ai-world/123', allMessages)
    expect(sliced).toBeTruthy()
    expect(sliced?.messages.aiWorldDetailPage).toBeTruthy()
    expect(sliced?.messages.aiWorld).toBeTruthy()
    expect(sliced?.messages.common).toBeTruthy()
  })

  it('资讯路由首屏必须带 streamErrors 壳词库，避免流式错误缺词', () => {
    for (const route of ['/news/ai-news', '/news/stories', '/news/leaderboard']) {
      const sliced = sliceRouteMessages(route, allMessages)
      expect(sliced, route).toBeTruthy()
      expect(sliced?.messages.streamErrors, route).toBeTruthy()
    }
  })

  it('/news/stories 与 /news/story/xxx 复用 ai-news 词库，不得被 /news/* 抢占', () => {
    for (const route of ['/news/stories', '/news/story/abc']) {
      const sliced = sliceRouteMessages(route, allMessages)
      expect(sliced, route).toBeTruthy()
      expect(sliced?.messages.aiNewsFeed, route).toBeTruthy()
      expect(sliced?.messages.aiNews, route).toBeTruthy()
    }
  })

  it('未命中映射的 404/未知路径只发壳词库，不再回退整本词库', () => {
    const sliced = sliceRouteMessages('/definitely-not-found-xyz', allMessages)
    expect(sliced).toBeTruthy()
    expect(sliced?.messages.common).toBeTruthy()
    expect(sliced?.messages.newsDesk).toBeUndefined()
    expect(sliced?.complete).toBe(false)
  })

})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
