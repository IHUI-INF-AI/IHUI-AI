// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌​‌‌​‌​​‌‌‌​‍‍‌‌​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​​‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Spec 原生生成面板接线测试(2026-12-06)。
 *
 * 用户否决过「Web 已接通、移动端接不了」：本套件钉住端内确实调 Web 同一接口，
 * 而不是只看按钮文案。
 *  ① 挂载即取默认工作区，点生成后请求体 = 默认 workspacePath + scope=workspace；
 *  ② 切到「指定目录」后必须带用户填的相对路径，不静默退回整个工作区；
 *  ③ 接口失败时把后端错误上屏，不显示成功态。
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const ensureMock = vi.fn()
const generateMock = vi.fn()

vi.mock('@ihui/api-client', () => ({
  ensureAgentDefaultWorkspace: (...args: unknown[]) => ensureMock(...args),
  generateSpec: (...args: unknown[]) => generateMock(...args),
}))

import { SpecGeneratePanel } from '../SpecGeneratePanel'

const t = (key: string): string => key

const OK_RESULT = {
  spec: '# 规范\n\n生成内容',
  sections: [{ title: '概览', content: '内容', level: 1 }],
  stats: { files: 3, symbols: 12, endpoints: 2, schemas: 1 },
  durationMs: 88,
}

describe('SpecGeneratePanel 原生接线', () => {
  beforeEach(() => {
    ensureMock.mockReset()
    generateMock.mockReset()
    ensureMock.mockResolvedValue({
      success: true,
      data: { workspacePath: '/srv/workspaces/u1', name: 'AI 默认工作区' },
    })
    generateMock.mockResolvedValue({ success: true, data: OK_RESULT })
  })

  it('① 默认工作区 + 整个工作区:请求体与 Web 同形', async () => {
    render(<SpecGeneratePanel t={t} />)
    await screen.findByDisplayValue('/srv/workspaces/u1')
    fireEvent.click(screen.getByText('spec.generate'))
    await waitFor(() => expect(generateMock).toHaveBeenCalledTimes(1))
    expect(generateMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      scope: { type: 'workspace', path: undefined },
    })
    expect(await screen.findByText(/生成内容/)).toBeTruthy()
    expect(screen.getByText('spec.generateSuccess')).toBeTruthy()
  })

  it('② 指定目录:带用户填的相对路径', async () => {
    render(<SpecGeneratePanel t={t} />)
    await screen.findByDisplayValue('/srv/workspaces/u1')
    fireEvent.click(screen.getByText('spec.scopeDir'))
    fireEvent.change(screen.getByPlaceholderText('spec.scopePathPlaceholder'), {
      target: { value: 'apps/web' },
    })
    fireEvent.click(screen.getByText('spec.generate'))
    await waitFor(() => expect(generateMock).toHaveBeenCalledTimes(1))
    expect(generateMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      scope: { type: 'dir', path: 'apps/web' },
    })
  })

  it('③ 失败:后端错误上屏,不冒充成功', async () => {
    generateMock.mockResolvedValue({ success: false, error: 'ai-service 不可用' })
    render(<SpecGeneratePanel t={t} />)
    await screen.findByDisplayValue('/srv/workspaces/u1')
    fireEvent.click(screen.getByText('spec.generate'))
    expect(await screen.findByText('ai-service 不可用')).toBeTruthy()
    expect(screen.queryByText('spec.generateSuccess')).toBeNull()
  })
})
