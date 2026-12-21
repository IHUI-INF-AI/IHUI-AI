import { afterEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { normalizeNewsReportPayload } from '@ihui/shared/news'

const archive = [
  { reportKey: 'daily:2026-12-21', period: '2026-12-21', title: 'AI 日报 · 2026-12-21', generatedAt: '2026-12-21T00:00:00.000Z' },
  { reportKey: 'daily:2026-12-20', period: '2026-12-20', title: 'AI 日报 · 2026-12-20', generatedAt: '2026-12-20T00:00:00.000Z' },
  { reportKey: 'daily:2026-11-30', period: '2026-11-30', title: 'AI 日报 · 2026-11-30', generatedAt: '2026-11-30T00:00:00.000Z' },
  { reportKey: 'daily:2026-10-08', period: '2026-10-08', title: 'AI 日报 · 2026-10-08', generatedAt: '2026-10-08T00:00:00.000Z' },
]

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
vi.mock('@/components/common', () => ({
  PageShell: ({ children }: { children: React.ReactNode }) =>
    React.createElement('main', null, children),
}))
vi.mock('../NewsRichDigest', () => ({
  NewsRichDigest: ({ text }: { text?: string }) => React.createElement('div', null, text),
}))
vi.mock('@ihui/shared/hooks/use-news-intelligence', () => ({
  useNewsReport: (kind: 'daily' | 'weekly' | 'monthly', period?: string) => {
    const active = period || '2026-12-21'
    const report = {
      ...normalizeNewsReportPayload(
        kind,
        {
          lead: { title: '头条导语', leadParagraph: '导语正文' },
          sections: [
            {
              label: '行业动态',
              items: [
                {
                  id: 'item-1',
                  title: '有原文报道',
                  summary: '摘要',
                  source: { name: 'IT之家' },
                  links: {
                    original: 'https://www.ithome.com/1/044/706.htm',
                    aihot: 'https://aihot.news/items/item-1',
                  },
                },
                {
                  id: 'item-2',
                  title: '只有聚合链接的报道',
                  summary: '摘要',
                  links: { aihot: 'https://aihot.news/items/item-2' },
                },
              ],
            },
          ],
          flashes: [],
        },
        active,
      ),
      reportKey: `${kind}:${active}`,
      summary: null,
    }
    return {
      data: { kind, report, archive: kind === 'daily' ? archive : [] },
      isLoading: false,
      error: null,
    }
  },
}))

import { NewsDailyDesk } from '../desks/NewsDailyDesk'

afterEach(cleanup)

describe('NewsDailyDesk 往期归档与原文外链', () => {
  it('日报按月份分组并默认只展开最新月份，点击后展开往月', () => {
    render(<NewsDailyDesk initialKind="daily" />)
    expect(screen.getByText('2026-12')).toBeTruthy()
    expect(screen.getByText('2026-11')).toBeTruthy()
    expect(screen.getByText('2026-10')).toBeTruthy()
    expect(screen.getByText('AI 日报 · 2026-12-20')).toBeTruthy()
    expect(screen.queryByText('AI 日报 · 2026-11-30')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /2026-11/ }))
    expect(screen.getByText('AI 日报 · 2026-11-30')).toBeTruthy()
    expect(screen.queryByText('AI 日报 · 2026-10-08')).toBeNull()
  })

  it('只给真实原文外链，聚合站链接不渲染为可点击链接', () => {
    render(<NewsDailyDesk initialKind="daily" />)
    const original = screen.getByRole('link', { name: /有原文报道/ })
    expect(original.getAttribute('href')).toBe('https://www.ithome.com/1/044/706.htm')
    expect(screen.queryByRole('link', { name: /只有聚合链接的报道/ })).toBeNull()
    const viewOriginalLinks = screen.queryAllByRole('link', { name: /查看原文/ })
    expect(viewOriginalLinks).toHaveLength(1)
    expect(viewOriginalLinks[0]?.getAttribute('href')).toBe('https://www.ithome.com/1/044/706.htm')
    const hrefs = Array.from(document.querySelectorAll('a')).map((a) => a.getAttribute('href') ?? '')
    expect(hrefs.some((href) => href.includes('aihot.news'))).toBe(false)
  })
})