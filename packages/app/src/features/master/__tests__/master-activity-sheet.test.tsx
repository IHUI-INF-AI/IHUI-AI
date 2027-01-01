// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { getTokens } from '../../../theme/tokens'
import { createMasterStyles } from '../master-styles'
import { MasterActivitySheet } from '../MasterActivitySheet'
import { MasterPulseStatusRow } from '../master-pulse-status-row'

afterEach(cleanup)

const tk = getTokens('light')
const styles = createMasterStyles(tk)

describe('MasterActivitySheet（总管活动明细）', () => {
  it('点开状态行后能看到在跑 / 待确认 / 24h 失败三组明细', () => {
    const pulse = {
      active: 1,
      pending: 2,
      failed: 1,
      phase: 'ready' as const,
      items: [
        {
          id: 'run-active-1',
          status: 'running',
          createdAt: new Date().toISOString(),
          definitionName: 'code-reviewer',
          definitionDisplayName: '代码审查员',
          goal: '检查登录页的输入校验',
        },
        {
          id: 'run-failed-1',
          status: 'failed',
          createdAt: new Date().toISOString(),
          definitionName: 'report-writer',
          definitionDisplayName: '周报写手',
          errorMessage: '模型超时',
        },
      ],
    }
    const onClose = vi.fn()
    const onOpenTasks = vi.fn()
    const onOpenApprovals = vi.fn()

    render(
      <MasterActivitySheet
        open
        onClose={onClose}
        styles={styles}
        tk={tk}
        pulse={pulse}
        onOpenTasks={onOpenTasks}
        onOpenApprovals={onOpenApprovals}
      />,
    )

    expect(screen.getByText('总管现在在替我干什么')).toBeTruthy()
    expect(screen.getByText('代码审查员')).toBeTruthy()
    expect(screen.getByText('检查登录页的输入校验')).toBeTruthy()

    fireEvent.click(screen.getByLabelText('待确认 2'))
    expect(screen.getByText(/共 2 条待你确认/)).toBeTruthy()
    fireEvent.click(screen.getByText('去待你确认'))
    expect(onOpenApprovals).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByLabelText('24h 失败 1'))
    expect(screen.getByText('周报写手')).toBeTruthy()
    expect(screen.getByText('模型超时')).toBeTruthy()

    fireEvent.click(screen.getByText('查看全部任务'))
    expect(onOpenTasks).toHaveBeenCalledTimes(1)
  })

  it('24h 失败行给三选一，改要求提交后把新要求交回宿主', () => {
    const onFollowupRun = vi.fn()
    const pulse = {
      active: 0,
      pending: 0,
      failed: 1,
      phase: 'ready' as const,
      items: [
        {
          id: 'run-failed-1',
          status: 'failed',
          createdAt: new Date().toISOString(),
          definitionName: 'report-writer',
          definitionDisplayName: '周报写手',
          goal: '整理本周周报',
          errorMessage: '模型超时',
        },
      ],
    }
    render(
      <MasterActivitySheet
        open
        onClose={vi.fn()}
        styles={styles}
        tk={tk}
        pulse={pulse}
        onFollowupRun={onFollowupRun}
      />,
    )

    expect(screen.getByText('周报写手')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '改要求' }))
    const input = screen.getByPlaceholderText('写清新的要求') as HTMLInputElement
    expect(input.value).toBe('整理本周周报')
    fireEvent.change(input, { target: { value: '只整理本周销售数据' } })
    fireEvent.click(screen.getByRole('button', { name: '按新要求重跑' }))
    expect(onFollowupRun).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'run-failed-1' }),
      'modify',
      '只整理本周销售数据',
    )
  })

  it('状态行升级为活动流入口，刷新仍单独可用', () => {
    const onOpenActivity = vi.fn()
    const onPress = vi.fn()
    render(
      <MasterPulseStatusRow
        tk={tk}
        pulse={{ active: 1, pending: 0, failed: 0, phase: 'ready' }}
        onPress={onPress}
        onOpenActivity={onOpenActivity}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '查看总管现在在替我干什么' }))
    expect(onOpenActivity).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: '刷新总管状态' }))
    expect(onPress).toHaveBeenCalledTimes(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
