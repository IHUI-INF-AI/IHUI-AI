// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LayoutTemplate, MessageSquare, ShieldCheck } from 'lucide-react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  const withNs = (ns: string) => (key: string, values?: Record<string, unknown>) =>
    lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) => (values && k in values ? String(values[k]) : m))
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

import { MasterConsoleNav } from '../MasterConsoleNav'

afterEach(cleanup)

const ITEMS = [
  { key: 'chat' as const, label: '总管', icon: MessageSquare },
  { key: 'registry' as const, label: '智能体库', icon: LayoutTemplate },
  { key: 'approvals' as const, label: '待你确认', icon: ShieldCheck, attention: true, count: 3 },
]

describe('MasterConsoleNav', () => {
  it('侧栏：选中项标 aria-current，有事的项点金点', () => {
    render(<MasterConsoleNav items={ITEMS} view="registry" onSelect={vi.fn()} variant="sidebar" />)

    expect(screen.getByRole('button', { name: '智能体库' }).getAttribute('aria-current')).toBe(
      'page',
    )
    expect(screen.getByRole('button', { name: '总管' }).getAttribute('aria-current')).toBeNull()
    expect(screen.getByRole('button', { name: '待你确认' })).toBeTruthy()
  })

  it('横向 tab：计数徽章只在有数时出现，点击回传 key', () => {
    const onSelect = vi.fn()
    render(<MasterConsoleNav items={ITEMS} view="chat" onSelect={onSelect} variant="tabs" />)

    expect(screen.getByRole('button', { name: /待你确认/ }).textContent).toContain('3')
    fireEvent.click(screen.getByRole('button', { name: '智能体库' }))
    expect(onSelect).toHaveBeenCalledWith('registry')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
