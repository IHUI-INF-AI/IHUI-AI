// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { normalizeNewsArticleList } from '@ihui/shared/news'
import { NewsList } from '../NewsList'

vi.mock('next-intl', async () => {
  const fs = await import('node:fs')
  const path = await import('node:path')
  const messages = JSON.parse(
    fs.readFileSync(
      path.resolve(process.cwd(), '../../packages/i18n/messages/web/zh-CN.json'),
      'utf8',
    ),
  ) as Record<string, unknown>
  const read = (key: string): string | undefined => {
    const found = key.split('.').reduce<unknown>((node, part) => {
      if (node && typeof node === 'object' && part in (node as Record<string, unknown>)) {
        return (node as Record<string, unknown>)[part]
      }
      return undefined
    }, messages)
    return typeof found === 'string' ? found : undefined
  }
  return {
    useLocale: () => 'zh-CN',
    useTranslations: (namespace?: string) => {
      const translate = (key: string, vars?: Record<string, unknown>) => {
        const template = (namespace ? read(`${namespace}.${key}`) : undefined) ?? read(key) ?? key
        return vars
          ? template.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`))
          : template
      }
      translate.has = (key: string) =>
        (namespace ? read(`${namespace}.${key}`) !== undefined : false) || read(key) !== undefined
      return translate
    },
  }
})
vi.mock('next/link', () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string }) =>
    React.createElement('a', { href, ...rest }, children),
}))
vi.mock('../StoryInlineCoverage', () => ({
  StoryInlineCoverage: ({ storyId }: { storyId: string }) =>
    React.createElement('div', null, `inline:${storyId}`),
}))

afterEach(cleanup)

function renderList(row: Record<string, unknown>) {
  const items = normalizeNewsArticleList([
    {
      id: 'a1',
      title: '资讯标题',
      publishedAt: '2026-12-21T01:00:00.000Z',
      ...row,
    } as never,
  ])
  render(
    <NewsList
      items={items}
      isLoading={false}
      error={null}
      page={1}
      totalPages={1}
      total={1}
      onPageChange={() => {}}
    />,
  )
}

describe('资讯列表多源报道联动', () => {
  it('同事件多条报道时展示「另外 N 家也报道了」并直达事件脉络页', () => {
    renderList({ storyPublicId: 'story-abc', storyArticleCount: 8, storySourceCount: 5 })
    const link = screen.getByRole('link', { name: /另外 4 家也报道了/ })
    expect(link.getAttribute('href')).toBe('/news/story/story-abc')
  })

  it('只有一家报道时仍提供查看事件脉络入口', () => {
    renderList({ storyPublicId: 'story-solo', storyArticleCount: 1, storySourceCount: 1 })
    const link = screen.getByRole('link', { name: /查看事件脉络/ })
    expect(link.getAttribute('href')).toBe('/news/story/story-solo')
  })

  it('没有事件聚合的文章不显示事件脉络入口', () => {
    renderList({ title: '独立报道' })
    expect(screen.queryByRole('link', { name: /事件脉络/ })).toBeNull()
  })

  it('同事件有进展时展示「N 条进展」并与多源报道合并成一条事件脉络入口', () => {
    renderList({
      storyPublicId: 'story-dev',
      storyArticleCount: 8,
      storySourceCount: 5,
      storyDevelopmentCount: 2,
    })
    const link = screen.getByRole('link', { name: /2 条进展 · 另外 4 家也报道了 · 事件脉络/ })
    expect(link.getAttribute('href')).toBe('/news/story/story-dev')
  })

  it('只有事件进展但无其他报道时仍展示「N 条进展 · 事件脉络」', () => {
    renderList({
      storyPublicId: 'story-solo-dev',
      storyArticleCount: 1,
      storySourceCount: 1,
      storyDevelopmentCount: 1,
    })
    const link = screen.getByRole('link', { name: /1 条进展 · 事件脉络/ })
    expect(link.getAttribute('href')).toBe('/news/story/story-solo-dev')
  })

  it('点击展开按钮内联展示该事件的进展与多源报道，并可收起', () => {
    renderList({
      storyPublicId: 'story-inline',
      storyArticleCount: 3,
      storySourceCount: 3,
      storyDevelopmentCount: 1,
    })
    const btn = screen.getByRole('button', { name: '展开多源报道' })
    expect(btn.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(btn)
    expect(btn.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByText('inline:story-inline')).toBeTruthy()
    fireEvent.click(btn)
    expect(btn.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByText('inline:story-inline')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
