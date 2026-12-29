// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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

import { MasterContextCapsule } from '../master-context-capsule'

const context = {
  pageName: '订单 #12345',
  pathname: '/orders/12345',
  heading: '订单详情',
  alert: '库存不足，无法提交',
}

afterEach(cleanup)

describe('MasterContextCapsule', () => {
  it('显示总管正在看哪一页，并把页面上的可见提示摆出来', () => {
    render(
      <MasterContextCapsule
        context={context}
        off={false}
        onDismiss={vi.fn()}
        onRestore={vi.fn()}
      />,
    )

    expect(screen.getByText('正在看')).toBeTruthy()
    expect(screen.getByText('订单 #12345')).toBeTruthy()
    expect(screen.getByText('库存不足，无法提交')).toBeTruthy()
    expect(screen.getByTestId('master-context-capsule').dataset.off).toBe('false')
  })

  it('点 × 撤下这一页的上下文，恢复入口留在原位', () => {
    const onDismiss = vi.fn()
    const onRestore = vi.fn()
    render(
      <MasterContextCapsule context={context} off onDismiss={onDismiss} onRestore={onRestore} />,
    )

    expect(screen.getByText('这次不带页面')).toBeTruthy()
    expect(screen.queryByText('订单 #12345')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /重新带上「订单 #12345」/ }))
    expect(onRestore).toHaveBeenCalledTimes(1)
    expect(onDismiss).not.toHaveBeenCalled()
  })

  it('点 × 只触发撤下，不自动发送', () => {
    const onDismiss = vi.fn()
    render(
      <MasterContextCapsule
        context={context}
        off={false}
        onDismiss={onDismiss}
        onRestore={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /这次不带「订单 #12345」/ }))
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })
})
