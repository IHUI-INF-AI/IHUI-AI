// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ masterApi: vi.fn(), login: vi.fn(() => true) }))
vi.mock('../master-api', () => ({ masterApi: mocks.masterApi }))
vi.mock('@/lib/login-dialog-trigger', () => ({ openLoginDialogOnce: mocks.login }))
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

import { MasterOperationLogDialog } from '../MasterOperationLogDialog'

function serverEntry(id: string, partial: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id,
    action: 'agent.definition.created',
    result: 'success',
    timestamp: '2026-12-20T02:00:00.000Z',
    agentName: '周报助手',
    version: 1,
    changeSummary: null,
    fromVersion: null,
    toVersion: null,
    ...partial,
  }
}

afterEach(cleanup)
beforeEach(() => {
  mocks.masterApi.mockReset()
  mocks.login.mockClear()
})

describe('MasterOperationLogDialog', () => {
  it('打开即读服务端审计链，展示动作、智能体、版本与总数', async () => {
    mocks.masterApi.mockResolvedValueOnce({
      list: [
        serverEntry('log-1'),
        serverEntry('log-2', {
          action: 'agent.definition.rolled_back',
          agentName: '合同审查员',
          changeSummary: '回到上一版提示词',
          fromVersion: 3,
          toVersion: 2,
        }),
      ],
      total: 21,
      page: 1,
      pageSize: 20,
    })
    render(<MasterOperationLogDialog open onClose={vi.fn()} />)

    expect(await screen.findByText(/新增了智能体 · 周报助手/)).toBeTruthy()
    expect(screen.getByText(/回滚了智能体 · 合同审查员/)).toBeTruthy()
    expect(screen.getByText(/回到上一版提示词 · 第 3 版 → 第 2 版/)).toBeTruthy()
    expect(screen.getByText('共 21 条，已显示 2 条')).toBeTruthy()
    expect(mocks.masterApi.mock.calls[0]?.[0]).toContain('/api/master/audit?')
    expect(mocks.masterApi.mock.calls[0]?.[0]).toContain('category=all')
    expect(mocks.masterApi.mock.calls[0]?.[0]).toContain('page=1')
  })

  it('切换类别会带 category 重新从第一页读取', async () => {
    mocks.masterApi.mockResolvedValueOnce({ list: [], total: 0, page: 1, pageSize: 20 })
    mocks.masterApi.mockResolvedValueOnce({ list: [], total: 0, page: 1, pageSize: 20 })
    render(<MasterOperationLogDialog open onClose={vi.fn()} />)
    await screen.findByText(/还没有服务端操作记录/)

    fireEvent.click(screen.getByRole('button', { name: '删除' }))
    await waitFor(() => expect(mocks.masterApi).toHaveBeenCalledTimes(2))
    expect(mocks.masterApi.mock.calls[1]?.[0]).toContain('category=delete')
    expect(await screen.findByText('这个类别下还没有记录，换一个类别看看。')).toBeTruthy()
    expect(screen.getByRole('button', { name: '删除' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('加载更多追加下一页且过滤重复条目', async () => {
    mocks.masterApi.mockResolvedValueOnce({
      list: [serverEntry('log-1'), serverEntry('log-2')],
      total: 3,
      page: 1,
      pageSize: 20,
    })
    mocks.masterApi.mockResolvedValueOnce({
      list: [serverEntry('log-2'), serverEntry('log-3', { agentName: '数据分析师' })],
      total: 3,
      page: 2,
      pageSize: 20,
    })
    render(<MasterOperationLogDialog open onClose={vi.fn()} />)
    const more = await screen.findByRole('button', { name: '加载更多（还有 1 条）' })
    fireEvent.click(more)
    expect(await screen.findByText(/新增了智能体 · 数据分析师/)).toBeTruthy()
    expect(screen.getAllByTestId('master-operation-log-item')).toHaveLength(3)
    expect(mocks.masterApi.mock.calls[1]?.[0]).toContain('page=2')
    expect(screen.queryByRole('button', { name: /加载更多/ })).toBeNull()
  })

  it('读取失败给出白话提示并可重试，Esc 关闭弹层', async () => {
    const onClose = vi.fn()
    mocks.masterApi.mockRejectedValueOnce(new Error('操作记录暂时读不到，审计链查询未完成'))
    mocks.masterApi.mockResolvedValueOnce({ list: [], total: 0, page: 1, pageSize: 20 })
    render(<MasterOperationLogDialog open onClose={onClose} />)

    expect(await screen.findByText('操作记录暂时读不到，审计链查询未完成')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '重试' }))
    await waitFor(() => expect(mocks.masterApi).toHaveBeenCalledTimes(2))
    expect(await screen.findByText(/还没有服务端操作记录/)).toBeTruthy()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('访客不请求审计接口，直接给登录出口', () => {
    render(<MasterOperationLogDialog open onClose={vi.fn()} guest />)

    expect(mocks.masterApi).not.toHaveBeenCalled()
    expect(screen.getByText(/登录后可以查看你对智能体做过的操作记录/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '登录后查看' }))
    expect(mocks.login).toHaveBeenCalledWith('/master')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
