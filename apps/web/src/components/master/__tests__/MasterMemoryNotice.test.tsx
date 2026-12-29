// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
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
  const nsCache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  const withNs = (ns: string) => {
    const cached = nsCache.get(ns)
    if (cached) return cached
    const fn = (key: string, values?: Record<string, unknown>) =>
      lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) =>
        values && k in values ? String(values[k]) : m,
      )
    nsCache.set(ns, fn)
    return fn
  }
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

import { MasterMemoryNotice } from '../MasterMemoryNotice'

function envelopeResponse(payload: unknown): Response {
  const body = JSON.stringify(payload)
  return {
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => body,
    json: async () => JSON.parse(body),
  } as Response
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('MasterMemoryNotice', () => {
  it('没有沉淀时不占位置', () => {
    const { container } = render(<MasterMemoryNotice notice={null} onDismiss={() => {}} />)
    expect(container.firstChild).toBeNull()
  })

  it('新增条目显示条数，并可逐条按 id 撤销', async () => {
    const calls: Array<{ url: string; method?: string }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method })
        return Promise.resolve(envelopeResponse({ code: 0, message: 'ok', data: { deleted: url } }))
      }),
    )
    const onUndone = vi.fn()
    render(
      <MasterMemoryNotice
        notice={{ added: 2, merged: 0, skipped: 0, total: 2, added_ids: ['mem-1', 'mem-2'] }}
        onDismiss={() => {}}
        onUndone={onUndone}
      />,
    )

    expect(screen.getByText('刚记住 2 条长期记忆')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '撤销' }))

    await waitFor(() => expect(calls).toHaveLength(2))
    expect(calls.map((call) => call.url)).toEqual([
      '/api/longterm-memory/entries/mem-1',
      '/api/longterm-memory/entries/mem-2',
    ])
    expect(calls.every((call) => call.method === 'DELETE')).toBe(true)
    await waitFor(() => expect(onUndone).toHaveBeenCalled())
  })

  it('只有合并更新时不给撤销按钮，只报条数', () => {
    render(
      <MasterMemoryNotice
        notice={{ added: 0, merged: 1, skipped: 0, total: 1, added_ids: [] }}
        onDismiss={() => {}}
      />,
    )

    expect(screen.getByText('已更新 1 条长期记忆')).toBeTruthy()
    expect(screen.queryByRole('button', { name: '撤销' })).toBeNull()
  })
})
