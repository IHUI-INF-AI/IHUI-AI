// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Spec 运维面板接线测试（2026-12-06）。
 *
 * 钉住流水线与监听确实调 Web 同一路由：
 *  ① 流水线先二次确认再执行，阶段与备份目录端内显示；
 *  ② 状态查询按 pipelineId 走 query，回滚需再次确认；
 *  ③ 文件监听刷新/启动/停止走同一 workspace，列表端内显示。
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const runPipelineMock = vi.fn()
const pipelineStatusMock = vi.fn()
const rollbackMock = vi.fn()
const loadVersionMock = vi.fn()
const watchStatusMock = vi.fn()
const startWatchMock = vi.fn()
const stopWatchMock = vi.fn()

vi.mock('@ihui/api-client', () => ({
  runSpecFullPipeline: (...args: unknown[]) => runPipelineMock(...args),
  getSpecPipelineStatus: (...args: unknown[]) => pipelineStatusMock(...args),
  rollbackSpecPipeline: (...args: unknown[]) => rollbackMock(...args),
  loadSpecVersion: (...args: unknown[]) => loadVersionMock(...args),
  getSpecWatchStatus: (...args: unknown[]) => watchStatusMock(...args),
  startSpecWatch: (...args: unknown[]) => startWatchMock(...args),
  stopSpecWatch: (...args: unknown[]) => stopWatchMock(...args),
}))

import { SpecOpsPanel } from '../SpecOpsPanel'

const t = (key: string): string => key
const SCOPE = { type: 'workspace' as const, path: undefined }
const BASE_SPEC = '# 规范\n\n内容'

function renderPanel(overrides: Partial<ComponentProps<typeof SpecOpsPanel>> = {}) {
  return render(
    <SpecOpsPanel
      t={t}
      workspacePath="/srv/workspaces/u1"
      scope={SCOPE}
      spec={BASE_SPEC}
      {...overrides}
    />,
  )
}

describe('SpecOpsPanel 流水线与监听', () => {
  beforeEach(() => {
    runPipelineMock.mockReset()
    pipelineStatusMock.mockReset()
    rollbackMock.mockReset()
    loadVersionMock.mockReset()
    watchStatusMock.mockReset()
    startWatchMock.mockReset()
    stopWatchMock.mockReset()
  })

  it('① 流水线二次确认后执行，阶段与备份端内显示', async () => {
    runPipelineMock.mockResolvedValue({
      success: true,
      data: {
        pipelineId: 'pipe-1',
        stages: [
          { name: 'apply_spec', status: 'success', log: 'spec 已保存' },
          { name: 'commit', status: 'skipped', log: '未开启自动提交' },
        ],
        overallStatus: 'partial',
        backupDir: '.ihui-agent/specs/backups/pipe-1',
        commitSha: '',
      },
    })
    renderPanel()

    fireEvent.click(screen.getByText('spec.pipelineRun'))
    expect(runPipelineMock).not.toHaveBeenCalled()
    expect(screen.getByText('spec.pipelineConfirmHint')).toBeTruthy()

    fireEvent.click(screen.getByText('spec.pipelineConfirm'))
    await waitFor(() => expect(runPipelineMock).toHaveBeenCalledTimes(1))
    expect(runPipelineMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      scope: SCOPE,
      newSpec: BASE_SPEC,
      autoCommit: false,
    })
    expect(await screen.findByText(/spec.pipelineStageApplySpec/)).toBeTruthy()
    expect(screen.getByText(/spec.pipelineStatusPartial/)).toBeTruthy()
    expect(screen.getByText(/\.ihui-agent\/specs\/backups\/pipe-1/)).toBeTruthy()
  })

  it('② 状态查询按 ID 走 query，回滚需二次确认', async () => {
    runPipelineMock.mockResolvedValue({
      success: true,
      data: {
        pipelineId: 'pipe-1',
        stages: [],
        overallStatus: 'success',
        backupDir: '.ihui-agent/specs/backups/pipe-1',
        commitSha: '',
      },
    })
    pipelineStatusMock.mockResolvedValue({
      success: true,
      data: {
        pipelineId: 'pipe-2',
        stages: [],
        overallStatus: 'success',
        backupDir: '.ihui-agent/specs/backups/pipe-2',
        commitSha: '',
        ran: true,
      },
    })
    rollbackMock.mockResolvedValue({
      success: true,
      data: { rolled: 1, errors: [], backupDir: '.ihui-agent/specs/backups/pipe-1' },
    })
    loadVersionMock.mockResolvedValue({
      success: true,
      data: { spec: '# 回滚后的规范', version: 'v1' },
    })
    renderPanel()

    fireEvent.click(screen.getByText('spec.pipelineRun'))
    fireEvent.click(screen.getByText('spec.pipelineConfirm'))
    await screen.findByText(/spec.pipelineStageApplySpec|spec.pipelineStages/)

    fireEvent.change(screen.getByPlaceholderText('spec.pipelineStatusPlaceholder'), {
      target: { value: 'pipe-2' },
    })
    const queryButtons = screen.getAllByText('spec.pipelineStatusQuery')
    fireEvent.click(queryButtons[queryButtons.length - 1]!)
    await waitFor(() => expect(pipelineStatusMock).toHaveBeenCalledTimes(1))
    expect(pipelineStatusMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      scope: SCOPE,
      pipelineId: 'pipe-2',
    })

    fireEvent.click(screen.getByText('spec.pipelineRollback'))
    expect(rollbackMock).not.toHaveBeenCalled()
    expect(screen.getByText('spec.pipelineRollbackHint')).toBeTruthy()
    fireEvent.click(screen.getByText('spec.pipelineRollbackConfirm'))
    await waitFor(() => expect(rollbackMock).toHaveBeenCalledTimes(1))
    expect(rollbackMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      backupDir: '.ihui-agent/specs/backups/pipe-1',
    })
    await waitFor(() => expect(loadVersionMock).toHaveBeenCalledTimes(1))
    expect(loadVersionMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      scope: SCOPE,
      version: 'latest',
    })
  })

  it('③ 监听刷新/启动/停止走同一 workspace', async () => {
    watchStatusMock
      .mockResolvedValueOnce({ success: true, data: { watchers: [] } })
      .mockResolvedValueOnce({
        success: true,
        data: {
          watchers: [
            {
              watchId: 'watch-1',
              scope: SCOPE,
              workspacePath: '/srv/workspaces/u1',
              webhookUrl: null,
              startedAt: '2026-12-06T15:00:00.000Z',
              watchPath: '/srv/workspaces/u1/.ihui-agent/specs',
            },
          ],
        },
      })
      .mockResolvedValue({ success: true, data: { watchers: [] } })
    startWatchMock.mockResolvedValue({
      success: true,
      data: {
        watchId: 'watch-1',
        status: 'active',
        watchPath: '/srv/workspaces/u1/.ihui-agent/specs',
        webhookUrl: null,
      },
    })
    stopWatchMock.mockResolvedValue({
      success: true,
      data: { watchId: 'watch-1', status: 'stopped' },
    })
    renderPanel()

    fireEvent.click(screen.getByText('spec.opsWatch'))
    await waitFor(() => expect(watchStatusMock).toHaveBeenCalledTimes(1))
    expect(screen.getByText('spec.watchEmpty')).toBeTruthy()

    fireEvent.click(screen.getByText('spec.watchStart'))
    await waitFor(() => expect(startWatchMock).toHaveBeenCalledTimes(1))
    expect(startWatchMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      scope: SCOPE,
    })
    expect(await screen.findByText(/watch-1/)).toBeTruthy()

    fireEvent.click(screen.getByText('spec.watchStop'))
    await waitFor(() => expect(stopWatchMock).toHaveBeenCalledTimes(1))
    expect(stopWatchMock).toHaveBeenCalledWith('watch-1')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
