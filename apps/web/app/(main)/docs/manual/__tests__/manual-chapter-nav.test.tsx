// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import React from 'react'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const mockPathname = vi.hoisted(() => ({ value: '/docs/manual/agent' }))
vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname.value,
}))
vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
}))
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

import { ManualChapterBar } from '../_manual-chapter-bar'
import { MANUAL_CHAPTERS, manualChapterOf, manualItemListJsonLd } from '../_manual-chapters'
import { chapters } from '../_manual-nav'

describe('使用说明手册章节导航', () => {
  afterEach(() => {
    cleanup()
  })

  it('章节数据单一真相源：8 章、编号与页尾翻页索引一致', () => {
    expect(MANUAL_CHAPTERS).toHaveLength(8)
    expect(Object.keys(chapters)).toEqual(MANUAL_CHAPTERS.map((ch) => ch.num))
    for (const ch of MANUAL_CHAPTERS) {
      expect(chapters[ch.num]?.href).toBe(ch.href)
    }
  })

  it('结构化目录数据覆盖全部 8 章且不再漏章', () => {
    const items = manualItemListJsonLd('https://www.aizhs.top')
    expect(items).toHaveLength(8)
    expect(items[7]).toMatchObject({
      position: 8,
      name: '开发者接入',
      url: 'https://www.aizhs.top/docs/manual/developer-access',
    })
  })

  it('章节页顶部显示全部 8 章并仅高亮当前章', () => {
    mockPathname.value = '/docs/manual/agent/'
    const { container, getByRole } = render(<ManualChapterBar />)
    expect(getByRole('navigation').getAttribute('aria-label')).toBe('docs.navManual')
    const links = Array.from(container.querySelectorAll('ul a'))
    expect(links).toHaveLength(8)
    expect(links.map((a) => a.getAttribute('href'))).toEqual(
      MANUAL_CHAPTERS.map((ch) => ch.href),
    )
    const current = container.querySelectorAll('[aria-current="page"]')
    expect(current).toHaveLength(1)
    expect(current[0]?.getAttribute('href')).toBe('/docs/manual/agent')
  })

  it('手册总览 8 张章节卡片走客户端路由 Link，不再整页刷新', () => {
    const src = readFileSync(path.resolve(process.cwd(), 'app/(main)/docs/manual/page.tsx'), 'utf8')
    expect(src).toContain('<Link')
    expect(src).toContain('href={ch.href}')
    expect(src).not.toMatch(/<a\s*\n\s*href=\{ch\.href\}/)
  })

  it('章节页目录条提供返回手册总览入口，且宽度与手册正文对齐', () => {
    mockPathname.value = '/docs/manual/billing'
    const { container, getAllByRole } = render(<ManualChapterBar />)
    const overviewLinks = Array.from(container.querySelectorAll('a[href="/docs/manual"]'))
    expect(overviewLinks).toHaveLength(2)
    expect(getAllByRole('navigation')).toHaveLength(1)
    expect(container.firstElementChild?.className).toContain('max-w-5xl')
  })

  it('手册总览与无关路径不渲染章节目录条', () => {
    mockPathname.value = '/docs/manual'
    const { container } = render(<ManualChapterBar />)
    expect(container.innerHTML).toBe('')
    expect(manualChapterOf('/docs/manual')).toBeUndefined()
    expect(manualChapterOf('/docs/manual/developer-access/')).toMatchObject({ num: '08' })
  })
})