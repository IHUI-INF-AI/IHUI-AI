// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 动态 tab 页薄壳锁(apps/miniapp-taro/src/pages/news/index.tsx)。
// 判据:①页源码直引共享 ArticleListScreen 且搜索/分类/置顶/已读四处传参在位;
// ②共享屏真挂进树里,props 带 hideHeader/分类/已读;③点击回调走已读落盘 + 资讯详情。

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createElement, type ReactNode } from 'react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'

const h = vi.hoisted(() => ({
  props: null as Record<string, unknown> | null,
  setStorageSync: vi.fn(),
  navigateTo: vi.fn(),
}))

vi.mock('@ihui/rn-app/features/article-list/ArticleListScreen', () => ({
  ArticleListScreen: (p: Record<string, unknown>) => {
    h.props = p
    return createElement('div', { 'data-screen': 'article-list' })
  },
}))

vi.mock('@/utils/api-config', () => ({ BASE_URL: 'https://api.test' }))
vi.mock('@/utils/auth', () => ({ getToken: () => null }))

vi.mock('@tarojs/taro', () => {
  const api = {
    request: vi.fn(() =>
      Promise.resolve({ data: { success: true, data: { list: [], total: 0 } } }),
    ),
    setNavigationBarTitle: vi.fn(),
    getStorageSync: vi.fn(() => ''),
    setStorageSync: h.setStorageSync,
    navigateTo: h.navigateTo,
    navigateBack: vi.fn(),
    stopPullDownRefresh: vi.fn(),
    showToast: vi.fn(),
  }
  return {
    default: api,
    ...api,
    usePullDownRefresh: vi.fn(),
    useReachBottom: vi.fn(),
  }
})

vi.mock('@/i18n', () => ({
  useTt: () => (key: string, fallback?: string) => fallback ?? key,
  t: (key: string) => key,
}))

vi.mock('@/components/ThemeRoot', () => {
  const Stub = (props: { children?: ReactNode }) =>
    createElement('div', { 'data-theme-root': '' }, props.children)
  Stub.displayName = 'ThemeRootStub'
  return { default: Stub }
})

import SquarePage from '../src/pages/news/index'

const PAGE_SOURCE = readFileSync(resolve('src/pages/news/index.tsx'), 'utf8')

const renderPage = () => {
  h.props = null
  const html = renderToStaticMarkup(createElement(SquarePage))
  return { html, props: h.props as unknown as Record<string, unknown> }
}

describe('动态 tab 页薄壳', () => {
  beforeEach(() => {
    h.setStorageSync.mockReset()
    h.navigateTo.mockReset()
  })

  it('① 源码直引共享屏,搜索/分类/置顶/已读四处传参在位(摘掉必红)', () => {
    expect(PAGE_SOURCE).toContain("from '@ihui/rn-app/features/article-list/ArticleListScreen'")
    expect(PAGE_SOURCE).toContain('categories={')
    expect(PAGE_SOURCE).toContain('pinnedItem={')
    expect(PAGE_SOURCE).toContain('readIds={')
    expect(PAGE_SOURCE).toContain('selectedCategory={')
    expect(PAGE_SOURCE).toContain('hideHeader')
    expect(PAGE_SOURCE).toContain("Taro.setStorageSync('news_read_ids'")
  })

  it('② 共享屏真挂进树里,props 带分类/已读,不再自带一套手写列表', () => {
    const { html, props } = renderPage()
    expect(html).toContain('data-theme-root')
    expect(html).toContain('data-screen="article-list"')
    expect(props).not.toBeNull()
    expect(props.hideHeader).toBe(true)
    expect(props.selectedCategory).toBe('all')
    expect((props.categories as { id: string }[]).map((c) => c.id)).toEqual(['all'])
    expect(Array.isArray(props.readIds)).toBe(true)
    expect(typeof props.onPressItem).toBe('function')
  })

  it('③ 点击回调走资讯详情(已读落盘在源码断言里钉住)', () => {
    const { props } = renderPage()
    ;(props.onPressItem as (item: { id: string }) => void)({ id: 'a1' })
    expect(h.navigateTo).toHaveBeenCalledWith({ url: '/pkg-content/news/detail?id=a1' })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
