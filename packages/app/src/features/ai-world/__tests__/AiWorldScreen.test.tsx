// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TFunction } from '../../../types'
import { AiWorldScreen, type AiWorldEntry, type AiWorldScreenProps } from '../AiWorldScreen'

const t = ((key: string) => key) as unknown as TFunction

const toolItem: AiWorldEntry = {
  id: 'tool-openclaw',
  kind: 'tool',
  title: 'OpenClaw',
  summary: '开源 AI 工具',
  coverImage: null,
  source: 'openclaw',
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
    render(<AiWorldScreen {...baseProps} />)

    expect(screen.getByText('aiWorld.regionAll')).toBeTruthy()
    expect(screen.getByText('aiWorld.regionCn')).toBeTruthy()
    expect(screen.getByText('aiWorld.regionGlobal')).toBeTruthy()

    fireEvent.click(screen.getByText('aiWorld.regionGlobal'))
    expect(baseProps.onSelectRegion).toHaveBeenCalledWith('global')
  })

  it('资讯页不显示地域筛选', () => {
    render(<AiWorldScreen {...baseProps} tab="news" showRegion={false} />)

    expect(screen.queryByText('aiWorld.regionCn')).toBeNull()
  })

  it('条目卡可点击并显示 Stars', () => {
    render(<AiWorldScreen {...baseProps} />)

    expect(screen.getByText(/aiWorld.stars 395.4K/)).toBeTruthy()
    fireEvent.click(screen.getByText('OpenClaw'))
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
