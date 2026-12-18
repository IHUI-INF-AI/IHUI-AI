// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Spec 原生生成面板接线测试(2026-12-06)。
 *
 * 用户否决过「Web 已接通、移动端接不了」：本套件钉住端内确实调 Web 同一接口，
 * 而不是只看按钮文案。
 *  ① 挂载即取默认工作区，点生成后请求体 = 默认 workspacePath + scope=workspace；
 *  ② 切到「指定目录」后必须带用户填的相对路径，不静默退回整个工作区；
 *  ③ 接口失败时把后端错误上屏，不显示成功态；
 *  ④ 生成后自动刷新历史，点历史版本用 load 替换正文；
 *  ⑤ 对比当前走 diff 同一 scope，新增/删除行与 diff 正文上屏；
 *  ⑥ 任务拆分与智能增强都端内出结果，增强后正文同步更新。
 *  ⑦ 需求描述生成草稿，确认采用后成为当前 Spec。
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const ensureMock = vi.fn()
const generateMock = vi.fn()
const historyMock = vi.fn()
const loadMock = vi.fn()
const diffMock = vi.fn()
const tasksMock = vi.fn()
const enhanceMock = vi.fn()
const requirementMock = vi.fn()
const clipboardMock = vi.fn()

vi.mock('@react-native-clipboard/clipboard', () => ({
  default: { setString: (...args: unknown[]) => clipboardMock(...args) },
}))

vi.mock('@ihui/api-client', () => ({
  ensureAgentDefaultWorkspace: (...args: unknown[]) => ensureMock(...args),
  generateSpec: (...args: unknown[]) => generateMock(...args),
  generateSpecFromRequirement: (...args: unknown[]) => requirementMock(...args),
  listSpecHistory: (...args: unknown[]) => historyMock(...args),
  loadSpecVersion: (...args: unknown[]) => loadMock(...args),
  diffSpec: (...args: unknown[]) => diffMock(...args),
  splitSpecTasks: (...args: unknown[]) => tasksMock(...args),
  enhanceSpec: (...args: unknown[]) => enhanceMock(...args),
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
    historyMock.mockReset()
    loadMock.mockReset()
    diffMock.mockReset()
    tasksMock.mockReset()
    enhanceMock.mockReset()
    requirementMock.mockReset()
    clipboardMock.mockReset()
    ensureMock.mockResolvedValue({
      success: true,
      data: { workspacePath: '/srv/workspaces/u1', name: 'AI 默认工作区' },
    })
    generateMock.mockResolvedValue({ success: true, data: OK_RESULT })
    historyMock.mockResolvedValue({ success: true, data: { history: [] } })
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

  it('④ 生成后刷新历史，点版本用 load 替换正文', async () => {
    historyMock.mockResolvedValue({
      success: true,
      data: {
        history: [{ timestamp: '2026-12-06T13:00:00.000Z', filePath: 'spec.md', summary: '首次' }],
      },
    })
    loadMock.mockResolvedValue({
      success: true,
      data: { spec: '# 旧版本\n\n历史内容', filePath: 'spec.md' },
    })
    render(<SpecGeneratePanel t={t} />)
    await screen.findByDisplayValue('/srv/workspaces/u1')
    fireEvent.click(screen.getByText('spec.generate'))
    await waitFor(() => expect(historyMock).toHaveBeenCalledTimes(1))
    expect(historyMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      scope: { type: 'workspace', path: undefined },
    })
    fireEvent.click(screen.getByText('spec.historyTitle'))
    const row = await screen.findByText('2026-12-06T13:00:00.000Z')
    fireEvent.click(row)
    await waitFor(() => expect(loadMock).toHaveBeenCalledTimes(1))
    expect(loadMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      scope: { type: 'workspace', path: undefined },
      version: '2026-12-06T13:00:00.000Z',
    })
    expect(await screen.findByText(/# 旧版本/)).toBeTruthy()
  })

  it('⑤ 对比当前走同一 scope，diff 统计与正文上屏', async () => {
    diffMock.mockResolvedValue({
      success: true,
      data: {
        oldSpec: '# 旧',
        newSpec: '# 新',
        diff: '@@ -1 +1 @@\n-旧\n+新',
        addedLines: 1,
        removedLines: 1,
        changedFiles: ['spec.md'],
      },
    })
    render(<SpecGeneratePanel t={t} />)
    await screen.findByDisplayValue('/srv/workspaces/u1')
    fireEvent.click(screen.getByText('spec.diffAction'))
    await waitFor(() => expect(diffMock).toHaveBeenCalledTimes(1))
    expect(diffMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      scope: { type: 'workspace', path: undefined },
    })
    expect(await screen.findByText('spec.diffSummary')).toBeTruthy()
    expect(await screen.findByText(/@@ -1 \+1 @@/)).toBeTruthy()
    expect(screen.getByText('spec.md')).toBeTruthy()
  })

  it('⑥ 任务拆分与智能增强端内出结果，增强后正文更新', async () => {
    tasksMock.mockResolvedValue({
      success: true,
      data: {
        tasks: [
          {
            title: '补齐鉴权',
            description: '为路由增加 requireAuth',
            priority: 'P0',
            estimated_complexity: 'S',
          },
        ],
      },
    })
    enhanceMock.mockResolvedValue({
      success: true,
      data: {
        spec: '# 增强后的规范',
        enhancement: 'AI 新增分析',
        filePath: 'spec.md',
      },
    })
    render(<SpecGeneratePanel t={t} />)
    await screen.findByDisplayValue('/srv/workspaces/u1')
    fireEvent.click(screen.getByText('spec.tasksAction'))
    expect(await screen.findByText('补齐鉴权')).toBeTruthy()
    expect(tasksMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      scope: { type: 'workspace', path: undefined },
    })
    fireEvent.click(screen.getByText('spec.enhanceAction'))
    expect(await screen.findByText('AI 新增分析')).toBeTruthy()
    expect(enhanceMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      scope: { type: 'workspace', path: undefined },
    })
    expect(await screen.findByText(/# 增强后的规范/)).toBeTruthy()
  })

  it('⑦ 需求生成草稿：带上所选格式，采用后成为当前 Spec', async () => {
    requirementMock.mockResolvedValue({
      success: true,
      data: {
        spec: '# 需求草稿\n\n登录页改造',
        sections: [
          { title: '概述', level: 1 },
          { title: 'API 契约', level: 1 },
        ],
        format: 'markdown',
      },
    })
    render(<SpecGeneratePanel t={t} />)
    await screen.findByDisplayValue('/srv/workspaces/u1')
    fireEvent.click(screen.getByText('spec.requirementAction'))
    fireEvent.click(screen.getByText('spec.requirementFormatMarkdown'))
    fireEvent.change(screen.getByPlaceholderText('spec.requirementPlaceholder'), {
      target: { value: '登录页增加找回密码' },
    })
    fireEvent.click(screen.getByText('spec.requirementRun'))
    await waitFor(() => expect(requirementMock).toHaveBeenCalledTimes(1))
    expect(requirementMock).toHaveBeenCalledWith({
      workspacePath: '/srv/workspaces/u1',
      requirement: '登录页增加找回密码',
      format: 'markdown',
    })
    expect(await screen.findByText(/# 需求草稿/)).toBeTruthy()
    fireEvent.click(screen.getByText('spec.requirementAdopt'))
    expect(await screen.findByText('spec.requirementAdopted')).toBeTruthy()
    expect(screen.getAllByText(/# 需求草稿/).length).toBeGreaterThan(0)
  })

  it('⑧ 当前 Spec 与任务清单可复制，任务清单格式可直接进 PROJECT_PLAN', async () => {
    tasksMock.mockResolvedValue({
      success: true,
      data: {
        tasks: [
          {
            title: '补齐鉴权',
            description: '为路由增加 requireAuth',
            priority: 'P0',
            estimated_complexity: 'S',
          },
        ],
      },
    })
    render(<SpecGeneratePanel t={t} />)
    await screen.findByDisplayValue('/srv/workspaces/u1')
    fireEvent.click(screen.getByText('spec.generate'))
    expect(await screen.findByText(/生成内容/)).toBeTruthy()
    fireEvent.click(screen.getByText('spec.copySpec'))
    await waitFor(() => expect(clipboardMock).toHaveBeenCalledWith(OK_RESULT.spec))
    expect(await screen.findByText('spec.copySpecDone')).toBeTruthy()

    fireEvent.click(screen.getByText('spec.tasksAction'))
    expect(await screen.findByText('补齐鉴权')).toBeTruthy()
    fireEvent.click(screen.getByText('spec.tasksCopy'))
    await waitFor(() => {
      const copied = clipboardMock.mock.calls.at(-1)?.[0] as string
      expect(copied).toContain('## Spec 拆分任务')
      expect(copied).toContain('- [ ] **P0** 补齐鉴权(S) — 为路由增加 requireAuth')
    })
    expect(await screen.findByText('spec.tasksCopied')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
