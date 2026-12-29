// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { cleanup, render, screen } from '@testing-library/react'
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

import { MasterRunStepTimeline } from '../master-run-step-timeline'

afterEach(cleanup)

describe('MasterRunStepTimeline 派活进度时间线', () => {
  it('按账本顺序画出步骤：可读智能体名 + 状态词 + 耗时', () => {
    render(
      <MasterRunStepTimeline
        fallbackAgent="执行"
        steps={[
          { agent: 'coder', status: 'succeeded', durationMs: 12_000 },
          { agent: '审核员', status: 'running' },
        ]}
      />,
    )
    const list = screen.getByTestId('master-run-step-timeline')
    const rows = list.querySelectorAll('li')
    expect(rows).toHaveLength(2)
    expect(rows[0]?.textContent).toContain('开发工程师')
    expect(rows[0]?.textContent).toContain('已成功')
    expect(rows[0]?.textContent).toContain('12 秒')
    expect(rows[1]?.textContent).toContain('审核员')
    expect(rows[1]?.textContent).toContain('进行中')
  })

  it('状态色点走语义档：在跑金 / 成功绿 / 没跑成红 / 其余灰', () => {
    render(
      <MasterRunStepTimeline
        fallbackAgent="执行"
        steps={[
          { status: 'running' },
          { status: 'succeeded' },
          { status: 'failed' },
          { status: 'paused' },
        ]}
      />,
    )
    const dots = screen
      .getByTestId('master-run-step-timeline')
      .querySelectorAll('li > span.rounded-full')
    expect(dots[0]?.className).toContain('bg-master-gold')
    expect(dots[1]?.className).toContain('bg-master-green')
    expect(dots[2]?.className).toContain('bg-master-red')
    expect(dots[3]?.className).toContain('bg-master-ink-faint')
  })

  it('没名字时用调用方兜底（可按下标拼「步骤 N」），缺状态与耗时不补造', () => {
    render(
      <MasterRunStepTimeline
        fallbackAgent={(index) => `步骤 ${index + 1}`}
        steps={[{ agent: '', status: '' }]}
      />,
    )
    const row = screen.getByTestId('master-run-step-timeline').querySelector('li')
    expect(row?.textContent).toBe('步骤 1')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
