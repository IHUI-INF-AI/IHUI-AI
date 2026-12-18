// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TFunction } from '../../../types'
import { AiWorldScreen, type AiWorldEntry, type AiWorldScreenProps } from '../AiWorldScreen'

// 2026-12-13 榜单/分类/地域选择已统一收敛到 CategoryMenu(唯一呈现 = 收起触发 + 锚定面板),
// 不再把三档平铺成三枚 Chip。本用例钉的是"页面把三档地域真喂进去、选中态回显、
// 点击接回 onSelectRegion",不重复测 CategoryMenu 内部形态(那由组件自身用例与单一源守门负责)。
vi.mock('../../../components/category/CategoryMenu', () => ({
  CategoryMenu: (p: {
    items: { id: string; label: string }[]
    selectedId: string | null
    onSelect: (id: string) => void
    testID?: string
  }) =>
    createElement(
      'div',
      {
        'data-cat-menu': p.testID ?? '',
        'data-items': p.items.map((i) => i.id).join(','),
        'data-selected': p.selectedId,
      },
      p.items.map((i) =>
        createElement(
          'button',
          { key: i.id, 'data-cat-item': i.id, onClick: () => p.onSelect(i.id) },
          i.label,
        ),
      ),
    ),
}))

const t = ((key: string) => key) as unknown as TFunction

const toolItem: AiWorldEntry = {
  id: 'tool-github',
  kind: 'tool',
  title: 'GitHub',
  summary: '开源协作平台',
  coverImage: null,
  source: 'github',
  viewCount: 1200,
  region: 'global',
  stars: 395400,
}

const TEST_COLOR_SCHEME: AiWorldScreenProps['colorScheme'] = 'light'

const baseProps: AiWorldScreenProps = {
  t,
  colorScheme: TEST_COLOR_SCHEME,
  loading: false,
  refreshing: false,
  filterLoading: false,
  error: '',
  tab: 'apps',
  onSwitchTab: vi.fn(),
  onBack: vi.fn(),
  search: '',
  onSearchChange: vi.fn(),
  filterActive: false,
  onClearFilter: vi.fn(),
  categories: [],
  activeCategorySlug: null,
  onSelectCategory: vi.fn(),
  items: [toolItem],
  onRefresh: vi.fn(),
  onPressItem: vi.fn(),
  showRegion: true,
  region: 'cn',
  onSelectRegion: vi.fn(),
  hasMore: false,
  loadingMore: false,
  onEndReached: vi.fn(),
  onPressBenchmark: vi.fn(),
  leaderboards: [],
  activeLeaderboard: 'overall',
  onSelectLeaderboard: vi.fn(),
  rankCategories: [],
  activeRankCategory: 'overall',
  onSelectRankCategory: vi.fn(),
  rankings: [],
  rankLoading: false,
  rankError: '',
  onRetryRankings: vi.fn(),
  onRetry: vi.fn(),
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('AiWorldScreen 多端对齐行为', () => {
  it('七个页签全部渲染,切换页签交给宿主', () => {
    render(<AiWorldScreen {...baseProps} />)

    for (const key of ['tools', 'apps', 'news', 'papers', 'projects', 'rankings', 'benchmark']) {
      expect(screen.getByText(`aiWorld.${key}`)).toBeTruthy()
    }

    fireEvent.click(screen.getByText('aiWorld.news'))
    expect(baseProps.onSwitchTab).toHaveBeenCalledWith('news')
  })

  it('应用/工具页显示国内海外筛选,点击切换地域', () => {
    const { container } = render(<AiWorldScreen {...baseProps} />)

    const regionMenu = container.querySelector('[data-cat-menu="ai-world-region-bar"]')
    expect(regionMenu, 'Missing: 地域筛选(ai-world-region-bar)').toBeTruthy()
    expect(regionMenu!.getAttribute('data-items')).toBe('all,cn,global')
    expect(regionMenu!.getAttribute('data-selected')).toBe('cn')
    fireEvent.click(regionMenu!.querySelector('[data-cat-item="global"]') as Element)
    expect(baseProps.onSelectRegion).toHaveBeenCalledWith('global')
  })

  it('资讯页不显示地域筛选', () => {
    render(<AiWorldScreen {...baseProps} tab="news" showRegion={false} />)

    expect(screen.queryByText('aiWorld.regionCn')).toBeNull()
  })

  it('条目卡可点击并显示 Stars', () => {
    render(<AiWorldScreen {...baseProps} />)

    expect(screen.getByText(/aiWorld.stars 395.4K/)).toBeTruthy()
    fireEvent.click(screen.getByText('GitHub'))
    expect(baseProps.onPressItem).toHaveBeenCalledWith(toolItem)
  })

  it('全球模型榜页只给入口,点击打开 Web 完整榜', () => {
    render(<AiWorldScreen {...baseProps} tab="benchmark" />)

    expect(screen.getByText('aiWorld.benchmarkHint')).toBeTruthy()
    fireEvent.click(screen.getByText('aiWorld.openBenchmark'))
    expect(baseProps.onPressBenchmark).toHaveBeenCalledTimes(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
