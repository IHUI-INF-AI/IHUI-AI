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
  return { useTranslations: (ns = '') => withNs(ns), useLocale: () => 'zh-CN' }
})

vi.mock('../agent-avatar', () => ({ AgentAvatar: () => <span data-testid="avatar" /> }))
vi.mock('../MasterAgentBriefDrawer', () => ({
  MasterAgentBriefDrawer: ({ item }: { item: { id: string } }) => (
    <div data-testid="brief-drawer">{item.id}</div>
  ),
}))

import { MasterOrgChart } from '../MasterOrgChart'
import type { CreatedAgentsCtx } from '../created-agents-data'
import type { UnifiedAgentItem } from '../master-types'

const items: UnifiedAgentItem[] = Array.from({ length: 13 }, (_, index) => ({
  id: `ws-${index}`,
  source: 'workspace',
  sourceLabel: '工作台',
  name: `agent-${index}`,
  displayName: `工作台助手 ${index}`,
  description: '批量测试成员',
  status: 'active',
  role: 'coder',
  updatedAt: '2026-12-19T00:00:00.000Z',
  tools: [],
  actions: [],
}))

const ctx = {
  defById: new Map(),
} as unknown as CreatedAgentsCtx

afterEach(() => {
  cleanup()
})

describe('MasterOrgChart', () => {
  it('默认每组先露 12 条，点「再显示」后补齐', () => {
    render(<MasterOrgChart items={items} ctx={ctx} />)

    expect(screen.getAllByRole('listitem')).toHaveLength(12)
    fireEvent.click(screen.getByRole('button', { name: /再显示 1 个/ }))
    expect(screen.getAllByRole('listitem')).toHaveLength(13)
    expect(screen.getByRole('button', { name: '收起' })).toBeTruthy()
  })

  it('搜索收窄时命中项一次全部露出，不用再点展开', () => {
    render(<MasterOrgChart items={items} ctx={ctx} queryActive />)

    expect(screen.getAllByRole('listitem')).toHaveLength(13)
    expect(screen.queryByRole('button', { name: /再显示/ })).toBeNull()
  })

  it('整行可点：点名字就打开履历抽屉，不再只有右侧一个小眼睛', () => {
    render(<MasterOrgChart items={items} ctx={ctx} />)

    expect(screen.queryByTestId('brief-drawer')).toBeNull()
    const row = screen.getByRole('button', { name: '查看工作台助手 0的详情、派活或单聊' })
    fireEvent.click(row)
    expect(screen.getByTestId('brief-drawer').textContent).toBe('ws-0')
  })
})
