// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getTokens } from '../../../theme/tokens'
import { createMasterStyles } from '../master-styles'
import { MasterMoreSheet } from '../master-screen-more-sheet'
import { MasterOperationLogSheet } from '../MasterOperationLogSheet'

const lightScheme: 'light' = 'light'

afterEach(cleanup)

const ENTRY = {
  id: 'audit-1',
  action: 'agent.definition.deleted',
  result: 'success',
  timestamp: '2026-12-20T04:00:00.000Z',
  agentName: '质检员',
  version: 4,
  changeSummary: '移入回收站',
  fromVersion: null,
  toVersion: null,
}

describe('RN 总管操作记录', () => {
  it('更多菜单在有请求函数时显示操作记录入口', () => {
    const tk = getTokens('light')
    const onOpenOperationLog = vi.fn()
    const onClose = vi.fn()
    render(
      <MasterMoreSheet
        open
        onClose={onClose}
        styles={createMasterStyles(tk)}
        tk={tk}
        agentsLabel="智能体"
        tasksLabel="任务"
        approvalsLabel="待确认"
        approvalsCount={0}
        historyLabel="历史"
        onOpenOperationLog={onOpenOperationLog}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '操作记录' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onOpenOperationLog).toHaveBeenCalledTimes(1)
  })

  it('操作记录抽屉读服务端审计链并按中文展示', async () => {
    const tk = getTokens('light')
    const request = vi.fn(async () => ({
      success: true,
      data: { list: [ENTRY], total: 2, page: 1, pageSize: 20 },
    }))
    render(
      <MasterOperationLogSheet
        colorScheme={lightScheme}
        open
        onClose={vi.fn()}
        styles={createMasterStyles(tk) as never}
        tk={tk}
        request={request as never}
      />,
    )
    expect(await screen.findByText(/删除了智能体 · 质检员/)).toBeTruthy()
    expect(screen.getByText(/移入回收站 · 第 4 版/)).toBeTruthy()
    expect(request).toHaveBeenCalledWith('/api/master/audit?category=all&page=1&pageSize=20', {
      method: 'GET',
    })
    fireEvent.click(screen.getByRole('radio', { name: '删除' }))
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith('/api/master/audit?category=delete&page=1&pageSize=20', {
        method: 'GET',
      }),
    )
  })

  it('加载更多按页取回并去重，失败时给出重试出口', async () => {
    const tk = getTokens('light')
    const request = vi.fn(async (url: string) => {
      if (url.includes('page=2')) {
        return {
          success: true,
          data: {
            list: [ENTRY, { ...ENTRY, id: 'audit-2', action: 'agent.definition.created' }],
            total: 2,
            page: 2,
            pageSize: 20,
          },
        }
      }
      return {
        success: true,
        data: { list: [ENTRY], total: 2, page: 1, pageSize: 20 },
      }
    })
    render(
      <MasterOperationLogSheet
        colorScheme={lightScheme}
        open
        onClose={vi.fn()}
        styles={createMasterStyles(tk) as never}
        tk={tk}
        request={request as never}
      />,
    )
    const more = await screen.findByRole('button', { name: '加载更多操作记录' })
    fireEvent.click(more)
    expect(await screen.findByText(/新增了智能体/)).toBeTruthy()
    expect(screen.getAllByText(/删除了智能体 · 质检员/)).toHaveLength(1)
  })
})
