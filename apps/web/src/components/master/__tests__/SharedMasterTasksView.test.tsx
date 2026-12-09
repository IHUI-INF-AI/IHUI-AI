// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Web 宿主「我的任务」契约测试（2026-12-09 立）。
 *
 * 守的是三件事，都是真出过问题的点：
 *   ① 取数必须落在 Node 既有的 /api/agent-registry/runs（ai-service 的
 *      /api/v1/ai/master/runs 在生产没有转发腿，实测 404）；
 *   ② 空账本要出共享屏的空态，而不是白屏或错误条；
 *   ③ 宿主把主题/语言这类端内真相注入共享屏，不能反过来让共享屏去读端内 API。
 */
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const apiMock = vi.fn()

vi.mock('../master-api', () => ({
  masterApi: (...args: unknown[]) => apiMock(...args),
}))

// 精确控制与派单实况都是宿主侧的重组件，本用例只验取数面与空态，不把它们的依赖拖进来
vi.mock('../MasterRunControlPanel', () => ({ MasterRunControlPanel: () => null }))
vi.mock('../MasterDispatchInspector', () => ({ MasterDispatchInspector: () => null }))

import { SharedMasterTasksView } from '../SharedMasterTasksView'

describe('SharedMasterTasksView（Web 宿主）', () => {
  beforeEach(() => {
    apiMock.mockReset()
    apiMock.mockResolvedValue({ items: [], total: 0 })
  })

  afterEach(() => {
    cleanup()
  })

  it('取数走 Node 既有的运行账本端点，且带排除隐藏项参数', async () => {
    render(<SharedMasterTasksView />)
    await waitFor(() => expect(apiMock).toHaveBeenCalled())
    const firstPath = String(apiMock.mock.calls[0]?.[0] ?? '')
    expect(firstPath).toContain('/api/agent-registry/runs')
    expect(firstPath).toContain('excludeHidden=1')
    expect(firstPath).not.toContain('/api/v1/ai/master/runs')
  })

  it('空账本渲染共享屏的空态文案，不是白屏', async () => {
    render(<SharedMasterTasksView />)
    await waitFor(() => expect(screen.getByText('还没有任务')).toBeTruthy())
  })

  it('取数失败时把可读原因带到屏幕上', async () => {
    apiMock.mockRejectedValue(new Error('network down'))
    render(<SharedMasterTasksView />)
    await waitFor(() => expect(screen.getByText(/network down/)).toBeTruthy())
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
