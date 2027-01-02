// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 失败任务恢复动作（2027-01-02 深度收口）：重试成功后宿主刷新失败不误报重试失败。
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const retryMock = vi.hoisted(() => vi.fn())
vi.mock('../master-run-control', () => ({ retryMasterRun: retryMock }))

import { MasterRunRecoveryActions } from '../master-run-recovery-actions'

afterEach(() => {
  cleanup()
  retryMock.mockReset()
})

describe('MasterRunRecoveryActions', () => {
  it('重试已成功但刷新列表失败时仍显示成功回执，不误报重试失败', async () => {
    retryMock.mockResolvedValue({ ok: true })
    const onRetried = vi.fn(async () => {
      throw new Error('REFRESH_FAILED')
    })
    render(
      <MasterRunRecoveryActions
        runId="run-1"
        labels={{
          retry: '原样重试',
          reassign: '换人重跑',
          modify: '改要求',
          modifyPlaceholder: '补充要求',
          modifySubmit: '提交',
          modifyCancel: '取消',
          retrySuccess: '已重新派出',
          retryFailed: '重试失败',
        }}
        onFollowup={() => {}}
        onRetried={onRetried}
      />,
    )

    fireEvent.click(screen.getByTestId('master-recovery-retry'))
    await waitFor(() => expect(onRetried).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.getByTestId('master-recovery-notice')).toBeTruthy())
    expect(screen.getByTestId('master-recovery-notice').textContent).toContain('已重新派出')
    expect(screen.queryByTestId('master-recovery-error')).toBeNull()
  })
})
