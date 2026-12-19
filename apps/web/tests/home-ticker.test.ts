// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// @vitest-environment node
//
// 首页「最新动态」播报条装配纯函数回归锁(2026-12-19):
// 公告类型→徽标、置顶/活动/上新排序、活动时间窗过滤、条数上限。
import { describe, expect, it } from 'vitest'
import {
  buildHomeTickerItems,
  HOME_TICKER_LIMIT,
  TICKER_UPCOMING_WINDOW_MS,
} from '../src/lib/home-ticker'

const NOW = Date.parse('2026-12-19T10:00:00+08:00')
const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const iso = (offsetMs: number) => new Date(NOW + offsetMs).toISOString()

describe('buildHomeTickerItems 首页动态播报装配', () => {
  it('无公告无活动返回空数组(由 Marquee 回落 i18n 兜底)', () => {
    expect(buildHomeTickerItems([], [], NOW)).toEqual([])
  })

  it('公告类型映射到徽标类别并生成公告详情链接,7 天内新公告打 isNew', () => {
    const items = buildHomeTickerItems(
      [
        { id: 'u1', title: '上新：跨端共享屏收编', type: 'update', publishedAt: iso(-2 * HOUR) },
        { id: 'w1', title: '安全提醒', type: 'warning', publishedAt: iso(-10 * DAY) },
        { id: 'm1', title: '维护通知', type: 'maintenance', publishedAt: iso(-3 * DAY) },
        { id: 'n1', title: '普通通知', type: 'info', publishedAt: iso(-4 * DAY) },
      ],
      [],
      NOW,
    )
    const byText = Object.fromEntries(items.map((i) => [i.text, i]))
    expect(byText['上新：跨端共享屏收编']).toMatchObject({
      id: 'ann-u1',
      kind: 'update',
      href: '/news/announcements/u1',
      isNew: true,
    })
    expect(byText['安全提醒']).toMatchObject({
      kind: 'warning',
      href: '/news/announcements/w1',
      isNew: false,
    })
    expect(byText['维护通知']?.kind).toBe('maintenance')
    expect(byText['维护通知']?.isNew).toBe(true)
    expect(byText['普通通知']?.kind).toBe('notice')
  })

  it('排序:置顶公告 → 进行中活动 → 上新公告 → 其余公告 → 即将开始活动', () => {
    const items = buildHomeTickerItems(
      [
        { id: 'a-old-update', title: '上新(旧的)', type: 'update', publishedAt: iso(-20 * DAY) },
        {
          id: 'a-pinned',
          title: '置顶通知',
          type: 'info',
          isPinned: true,
          publishedAt: iso(-30 * DAY),
        },
        { id: 'a-warn', title: '新的提醒', type: 'warning', publishedAt: iso(-1 * HOUR) },
      ],
      [
        {
          id: 'x-soon',
          slug: 'soon-event',
          title: '即将开始的活动',
          startAt: iso(3 * DAY),
          endAt: iso(5 * DAY),
          status: 'published',
        },
        {
          id: 'x-live',
          slug: 'live-event',
          title: '进行中的活动',
          startAt: iso(-1 * DAY),
          endAt: iso(1 * DAY),
          status: 'published',
        },
      ],
      NOW,
    )
    expect(items.map((i) => i.text)).toEqual([
      '置顶通知',
      '进行中的活动',
      '上新(旧的)',
      '新的提醒',
      '即将开始的活动',
    ])
    expect(items.find((i) => i.text === '进行中的活动')).toMatchObject({
      id: 'act-x-live',
      kind: 'activity-live',
      href: '/activities/live-event',
    })
    expect(items.find((i) => i.text === '即将开始的活动')).toMatchObject({
      id: 'act-x-soon',
      kind: 'activity-soon',
      href: '/activities/soon-event',
    })
  })

  it('活动过滤:已结束、超出预告窗口、未发布、缺结束时间一律不上条', () => {
    const items = buildHomeTickerItems(
      [],
      [
        {
          id: 'e1',
          slug: 'ended',
          title: '已结束活动',
          startAt: iso(-3 * DAY),
          endAt: iso(-1 * HOUR),
          status: 'published',
        },
        {
          id: 'e2',
          slug: 'far',
          title: '很远的预告',
          startAt: iso(TICKER_UPCOMING_WINDOW_MS + DAY),
          endAt: iso(TICKER_UPCOMING_WINDOW_MS + 3 * DAY),
          status: 'published',
        },
        {
          id: 'e3',
          slug: 'draft',
          title: '未发布活动',
          startAt: iso(-1 * HOUR),
          endAt: iso(DAY),
          status: 'draft',
        },
        {
          id: 'e4',
          slug: 'no-end',
          title: '缺结束时间',
          startAt: iso(-1 * HOUR),
          status: 'published',
        },
        {
          id: 'e5',
          slug: 'live',
          title: '正常活动',
          startAt: iso(-1 * HOUR),
          endAt: iso(DAY),
          status: 'published',
        },
      ],
      NOW,
    )
    expect(items.map((i) => i.id)).toEqual(['act-e5'])
  })

  it(`最多只出 ${HOME_TICKER_LIMIT} 条`, () => {
    const many = Array.from({ length: 15 }, (_, i) => ({
      id: `a${i}`,
      title: `公告 ${i}`,
      type: 'info',
      publishedAt: iso(-i * HOUR),
    }))
    expect(buildHomeTickerItems(many, [], NOW)).toHaveLength(HOME_TICKER_LIMIT)
  })
})
