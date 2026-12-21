// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 资讯语义复用锁(packages/app/src/features/article-list/ArticleListScreen.tsx)。
//
// 该屏同时服务两套语义:
//   通用文章域(RN ArticleListScreen,只传 items/onRefresh 等既有 props)
//   资讯域(小程序 news/list + RN NewsScreen,额外显式传 keyword/categories/pinnedItem/readIds)
// 判据落在渲染结果上,防止「为了复用把资讯语义丢掉」:
//   ① 显式传搜索/分类/置顶/已读 ⇒ 四段全渲染,且回调真接上
//   ② 不传这些 props ⇒ 四段一律不存在(通用文章形态不被污染) —— 阴性对照
//   ③ 置顶条目不得在列表里重复出现

import { createElement, type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'

// 图标走通用替身（任意图标名都放行），不再维护白名单：
// 实现里每新增一个图标都不该让整屏在 render 阶段抛「No "Xxx" export is defined on the mock」。
vi.mock('lucide-react-native', async () => {
  const { lucideMock } = await import('./helpers/lucide-mock')
  return lucideMock()
})

vi.mock('../src/components/BackChevron', () => ({
  BackChevron: (p: { label: string }) => createElement('button', { 'data-back': p.label }),
}))

// 2026-12-13 分类段已由 `CategoryMenu`(唯一呈现:收起触发 + 锚定面板)承载,
// 旧的 CategoryInlineBar 横滑条已删除。这里仍用同一组 data-* 探针桩住它:
// 钉的是"列表页把分类数据真传进去、选中态真回显、点击真回到 onSelect",
// 不重复测 CategoryMenu 内部形态(那由组件自身用例与单一源守门负责)。
vi.mock('../src/components/category/CategoryMenu', () => ({
  CategoryMenu: (p: {
    items: { id: string; label: string }[]
    selectedId: string | null
    onSelect: (id: string) => void
  }) =>
    createElement(
      'div',
      { 'data-categories': p.items.map((i) => i.id).join(','), 'data-selected': p.selectedId },
      p.items.map((i) =>
        createElement(
          'button',
          { key: i.id, 'data-chip': i.id, onClick: () => p.onSelect(i.id) },
          i.label,
        ),
      ),
    ),
}))

vi.mock('../src/components/SearchInput', () => ({
  SearchInput: (p: {
    value: string
    placeholder?: string
    onChangeText: (v: string) => void
    onSubmit?: () => void
  }) =>
    createElement('input', {
      value: p.value,
      placeholder: p.placeholder,
      onChange: (e: { target: { value: string } }) => p.onChangeText(e.target.value),
      onKeyDown: (e: { key: string }) => {
        if (e.key === 'Enter') p.onSubmit?.()
      },
    }),
}))

vi.mock('../src/components/ScrollJumpButton', () => ({
  ScrollJumpButton: (p: { onPress: () => void; label: string }) =>
    createElement('button', { 'data-jump': p.label, onClick: p.onPress }, p.label),
}))

vi.mock('../src/components/ScreenStates', async () => {
  const { screenStatesMock } = await import('./helpers/screen-states-mock')
  return screenStatesMock({
    EmptyState: (p: { title: string }) => createElement('div', { 'data-empty': p.title }),
    ErrorState: (p: { message: string }) => createElement('div', { 'data-error': p.message }),
    ScreenSkeleton: () => createElement('div', { 'data-skeleton': '' }),
    PressableCard: (p: { style?: unknown; onPress?: () => void; children?: ReactNode }) =>
      createElement(
        'button',
        { 'data-card': '', 'data-style': JSON.stringify(p.style ?? {}), onClick: p.onPress },
        p.children,
      ),
  })
})

vi.mock('react-native', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  const flatten = (style: unknown): Record<string, unknown> => {
    if (style === null || style === undefined) return {}
    if (Array.isArray(style))
      return style.reduce<Record<string, unknown>>((acc, s) => Object.assign(acc, flatten(s)), {})
    if (typeof style === 'object') return style as Record<string, unknown>
    return {}
  }
  const DROP = new Set([
    'numberOfLines',
    'maxFontSizeMultiplier',
    'refreshControl',
    'contentContainerStyle',
    'onEndReached',
    'onEndReachedThreshold',
    'onScroll',
    'scrollEventThrottle',
    'ItemSeparatorComponent',
    'ListHeaderComponent',
    'ListFooterComponent',
    'ListEmptyComponent',
    'keyExtractor',
    'ref',
  ])
  const rnEl = (tag: string) => (p: Record<string, unknown>) => {
    const { style, children, onPress, ...rest } = p
    const dom: Record<string, unknown> = { 'data-style': JSON.stringify(flatten(style)) }
    for (const [k, v] of Object.entries(rest)) {
      if (DROP.has(k) || k.startsWith('accessibility') || k.startsWith('on')) continue
      // testID → data-testid:RN 语义的 testID 在 DOM 替身里要能被 getByTestId 查到
      if (k === 'testID') {
        dom['data-testid'] = v
        continue
      }
      dom[k] = v
    }
    if (typeof onPress === 'function') dom.onClick = onPress
    return createElement(tag, dom, children as never)
  }
  return {
    ...actual,
    useColorScheme: () => 'light',
    View: rnEl('div'),
    Text: rnEl('span'),
    Image: (p: Record<string, unknown>) => {
      const { source, ...rest } = p
      const uri =
        source && typeof source === 'object' ? (source as { uri?: string }).uri : undefined
      return rnEl('img')({ ...rest, src: uri })
    },
    Pressable: rnEl('button'),
    ActivityIndicator: () => createElement('div', { 'data-spinner': '' }),
    RefreshControl: () => null,
    // PageFrame 会同时探测 ScrollView/FlatList;本屏主滚动体是 FlatList,ScrollView 空桩即可。
    ScrollView: rnEl('div'),
    FlatList: (p: {
      data: unknown[]
      renderItem: (a: { item: unknown; index: number }) => ReactNode
      ListHeaderComponent?: ReactNode
      ListFooterComponent?: ReactNode
      ListEmptyComponent?: ReactNode
    }) =>
      createElement(
        'div',
        { 'data-list': '' },
        p.ListHeaderComponent ?? null,
        ...(p.data ?? []).map((item, index) =>
          createElement('div', { key: index }, p.renderItem({ item, index })),
        ),
        (p.data ?? []).length > 0
          ? (p.ListFooterComponent ?? null)
          : (p.ListEmptyComponent ?? null),
      ),
    StyleSheet: { create: (s: unknown) => s, flatten },
    Platform: { OS: 'web' },
  }
})

import { ArticleListScreen, assembleArticleDate } from '../src/features/article-list/ArticleListScreen'

type Item = {
  id: string
  title: string
  author: string
  views: number
  publishedAt: string
  summary?: string
  category?: string
  source?: string
  pinned?: boolean
  cover?: string
  coverFallback?: string
}

const t = (key: string, params?: { count?: number }) =>
  params?.count === undefined ? key : `${key}:${params.count}`

const ITEMS: Item[] = [
  {
    id: 'n1',
    title: '资讯甲',
    author: '编辑部',
    views: 12,
    publishedAt: '2026-11-01',
    summary: '摘要甲',
    category: '公告',
    source: '官网',
  },
  {
    id: 'n2',
    title: '资讯乙',
    author: '编辑部',
    views: 3,
    publishedAt: '2026-11-02',
  },
]

const PINNED: Item = {
  id: 'p1',
  title: '置顶资讯',
  author: '官方',
  views: 99,
  publishedAt: '2026-10-31',
  summary: '置顶摘要',
}

const base = {
  t,
  items: ITEMS,
  loading: false,
  refreshing: false,
  error: '',
  onRefresh: () => {},
  onPressItem: () => {},
  onBack: () => {},
  onEndReached: () => {},
  onToast: vi.fn(),
}

const CATEGORIES = [
  { id: 'all', label: '全部' },
  { id: 'announce', label: '公告' },
]

const styleOf = (el: Element) => {
  const raw = JSON.parse(el.getAttribute('data-style') || '{}') as unknown
  if (Array.isArray(raw))
    return raw.reduce<Record<string, unknown>>(
      (acc, s) => Object.assign(acc, (s ?? {}) as Record<string, unknown>),
      {},
    )
  return raw as Record<string, unknown>
}

describe('资讯语义复用锁', () => {
  it('① 显式传搜索/分类/置顶/已读 ⇒ 四段全渲染,置顶不在列表重复', () => {
    const onKeywordChange = vi.fn()
    const onSearch = vi.fn()
    const onSelectCategory = vi.fn()
    const onPressItem = vi.fn()
    const { container } = render(
      createElement(ArticleListScreen, {
        ...base,
        onPressItem,
        keyword: 'ai',
        searchPlaceholder: '搜索资讯',
        onKeywordChange,
        onSearch,
        categories: CATEGORIES,
        selectedCategory: 'announce',
        onSelectCategory,
        pinnedItem: PINNED,
        readIds: ['n1'],
      } as never),
    )

    // 搜索段
    const input = container.querySelector('input')
    expect(input).not.toBeNull()
    expect(input?.value).toBe('ai')
    expect(input?.getAttribute('placeholder')).toBe('搜索资讯')
    fireEvent.change(input as HTMLInputElement, { target: { value: 'ai2' } })
    expect(onKeywordChange).toHaveBeenCalledWith('ai2')
    fireEvent.keyDown(input as HTMLInputElement, { key: 'Enter' })
    expect(onSearch).toHaveBeenCalledTimes(1)

    // 分类段
    const bar = container.querySelector('[data-categories]')
    expect(bar?.getAttribute('data-categories')).toBe('all,announce')
    expect(bar?.getAttribute('data-selected')).toBe('announce')
    fireEvent.click(container.querySelector('[data-chip="announce"]') as Element)
    expect(onSelectCategory).toHaveBeenCalledWith('announce')

    // 置顶段 + 列表不重复
    expect(container.textContent).toContain('news.pinned')
    expect(container.textContent).toContain('置顶资讯')
    expect(container.textContent).not.toContain('p1')

    // 已读态:已读卡片弱化,未读卡片不弱化
    const cards = Array.from(container.querySelectorAll('[data-card]'))
    const readCard = cards.find((c) => (c.textContent || '').includes('资讯甲'))
    const unreadCard = cards.find((c) => (c.textContent || '').includes('资讯乙'))
    expect(styleOf(readCard as Element).opacity).toBe(0.55)
    expect(styleOf(unreadCard as Element).opacity).toBeUndefined()

    // 点击回调
    fireEvent.click(cards.find((c) => (c.textContent || '').includes('置顶资讯')) as Element)
    expect(onPressItem).toHaveBeenCalledWith(PINNED)
    fireEvent.click(unreadCard as Element)
    expect(onPressItem).toHaveBeenCalledWith(ITEMS[1])
  })

  it('② 阴性对照:不传搜索/分类/置顶/已读 ⇒ 四段一律不存在,通用文章形态不被污染', () => {
    const { container } = render(createElement(ArticleListScreen, base as never))
    expect(container.querySelector('input')).toBeNull()
    expect(container.querySelector('[data-categories]')).toBeNull()
    expect(container.textContent).not.toContain('news.pinned')
    expect(container.textContent).not.toContain('置顶资讯')
    // 未读点/已读弱化也不应出现(没有 readIds 就没有已读态)
    const cards = Array.from(container.querySelectorAll('[data-card]'))
    for (const c of cards) expect(styleOf(c).opacity).toBeUndefined()
  })

  it('③ 置顶条目从列表剔除 ⇒ 同 id 只出现一次', () => {
    const { container } = render(
      createElement(ArticleListScreen, {
        ...base,
        items: [ITEMS[0], PINNED, ITEMS[1]],
        pinnedItem: PINNED,
      } as never),
    )
    const hits = Array.from(container.querySelectorAll('[data-card]')).filter((c) =>
      (c.textContent || '').includes('置顶资讯'),
    )
    expect(hits).toHaveLength(1)
  })

  // 2026-11-23 审计实拍缺陷 ①(ISO 原文当日期)曾在另一套屏上修过,本屏(features/article-list)
  // 当时未覆盖 ⇒ 2026-11-26 实拍复现「阅读量 · 2026-11-25T00:00:30.753Z」。以下两例把它钉住。
  it('④ 发布时间按年/月/日重排,不泄露 ISO 原文;阅读量数字必须出现', () => {
    const isoItem: Item = {
      id: 'n3',
      title: '资讯丙',
      author: '编辑部',
      views: 7,
      publishedAt: '2026-11-22T00:01:02.620Z',
    }
    const { container } = render(
      createElement(ArticleListScreen, { ...base, items: [isoItem] } as never),
    )
    expect(container.textContent).toContain('2026/11/22')
    expect(container.textContent).not.toContain('2026-11-22T00:01:02.620Z')
    // 阅读量:模板本身无 {count} 占位符 ⇒ 数字由屏内显式渲染,不能只剩一个「阅读量」空壳
    expect(container.textContent).toContain('articleList.views 7')
  })

  it('⑤ formatToParts 段序被打乱(Hermes 月/日/年)时仍按年/月/日重排,缺段返回 null', () => {
    expect(
      assembleArticleDate([
        { type: 'month', value: '11' },
        { type: 'literal', value: '/' },
        { type: 'day', value: '22' },
        { type: 'literal', value: '/' },
        { type: 'year', value: '2026' },
      ]),
    ).toBe('2026/11/22')
    expect(assembleArticleDate([{ type: 'month', value: '11' }])).toBeNull()
  })

  // 2026-12-18 真机实拍(资讯暗/亮两档):悬浮顶栏盖住未让位的 BrandHero,只露出一截金色下边框。
  // 宿主 hideHeader 时必须与 FeedbackScreen/SupportScreen 同口径不渲染品牌主卡。
  it('⑥ hideHeader 宿主自绘顶栏时不渲染品牌主卡(不被顶栏压住/不重复标题),搜索栏仍吃 contentTopPadding 让位', () => {
    const searchProps = {
      ...base,
      searchPlaceholder: '搜索文档...',
      onKeywordChange: () => {},
      onSearch: () => {},
    }
    const { container, rerender } = render(
      createElement(ArticleListScreen, searchProps as never),
    )
    // 用 container 局部查询:testing-library 的 queryAllByTestId 绑在 document.body,
    // 本文件其它用例渲染的树未 cleanup 会串进来。
    const heroIn = () => container.querySelectorAll('[data-testid="article-list-hero"]')
    expect(heroIn().length).toBeGreaterThan(0)

    rerender(
      createElement(ArticleListScreen, {
        ...searchProps,
        hideHeader: true,
        contentTopPadding: 62,
      } as never),
    )
    expect(heroIn()).toHaveLength(0)

    const input = container.querySelector('input')
    expect(input).not.toBeNull()
    let el: Element | null = input
    let padded = false
    while (el) {
      const st = JSON.parse(el.getAttribute('data-style') || '{}') as Record<string, unknown>
      if (st.paddingTop === 62) {
        padded = true
        break
      }
      el = el.parentElement
    }
    expect(padded).toBe(true)
  })

  // 2026-12-21 李总:资讯一定要有配图 —— 普通卡/置顶卡都必须渲染封面位,
  // 主封面失效时回落 coverFallback;未带封面的通用文章卡保持原形态不硬塞默认图。
  it('⑧ 带封面条目在普通卡与置顶卡各自渲染封面并带失败兜底地址;通用文章无封面不渲染', () => {
    const covered: Item = {
      ...ITEMS[0],
      id: 'c1',
      title: '有图资讯',
      cover: 'https://api.example.com/uploads/a.png',
      coverFallback: 'https://api.example.com/uploads/news-covers/default-ai.jpg',
    }
    const coveredPinned: Item = {
      ...PINNED,
      id: 'c2',
      title: '有图置顶',
      cover: 'https://api.example.com/uploads/b.png',
      coverFallback: 'https://api.example.com/uploads/news-covers/default-ai.jpg',
    }
    const { container } = render(
      createElement(ArticleListScreen, {
        ...base,
        items: [covered, ITEMS[1]],
        pinnedItem: coveredPinned,
      } as never),
    )
    const cover = container.querySelector('[data-testid="article-cover-c1"]') as HTMLImageElement
    expect(cover).not.toBeNull()
    expect(cover.getAttribute('src')).toBe('https://api.example.com/uploads/a.png')
    const pinnedCover = container.querySelector(
      '[data-testid="article-cover-c2"]',
    ) as HTMLImageElement
    expect(pinnedCover).not.toBeNull()
    expect(pinnedCover.getAttribute('src')).toBe('https://api.example.com/uploads/b.png')
    expect(container.querySelector('[data-testid="article-cover-n2"]')).toBeNull()
    expect(container.querySelectorAll('[data-testid^="article-cover-"]')).toHaveLength(2)
  })
})
