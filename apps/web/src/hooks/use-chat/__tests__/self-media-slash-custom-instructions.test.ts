// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 第八批:自媒体斜杠命令携带桌面自定义长期指令(system_prompt)的行为证明。
import { describe, it, expect, beforeEach, vi } from 'vitest'

const { fetchApiMock, loadDirectiveMock, runBestOfNMock } = vi.hoisted(() => ({
  fetchApiMock: vi.fn(),
  loadDirectiveMock: vi.fn(),
  runBestOfNMock: vi.fn(),
}))

vi.mock('@/lib/api', () => ({ fetchApi: fetchApiMock }))
vi.mock('@/lib/desktop-custom-instructions', () => ({
  loadDesktopCustomInstructionsDirective: loadDirectiveMock,
}))
vi.mock('@/api/best-of-api', () => ({ runBestOfN: runBestOfNMock }))
vi.mock('@ihui/api-client', () => ({
  runCommand: vi.fn(),
  postSessionGoal: vi.fn(),
}))
vi.mock('@/components/common', () => ({
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn() },
}))
vi.mock('@/components/ai/full-access-confirm-dialog', () => ({
  isFullAccessConfirmSuppressed: () => true,
}))
vi.mock('@/stores/agent-hooks', () => ({ emitAgentHook: vi.fn() }))
vi.mock('@/stores/ai-panel', () => ({
  useAiPanelStore: {
    getState: () => ({
      activeWorkspace: null,
      pendingPermissionMode: null,
      setPendingFullAccess: vi.fn(),
    }),
  },
}))
vi.mock('@/stores/ide-workspace', () => ({
  useIDEWorkspace: {
    getState: () => ({ workspacePath: null, fetchGitLog: vi.fn(), fetchDiffFiles: vi.fn() }),
  },
}))
vi.mock('@/stores/best-of', () => ({
  useBestOfStore: { getState: () => ({ setResult: vi.fn() }) },
}))

import { tryHandleSelfMediaSlash } from '../slash-commands'

function requestBody(): Record<string, unknown> {
  const init = fetchApiMock.mock.calls[0]?.[1] as { body?: string } | undefined
  return JSON.parse(init?.body ?? '{}') as Record<string, unknown>
}

beforeEach(() => {
  fetchApiMock.mockReset()
  loadDirectiveMock.mockReset()
  fetchApiMock.mockResolvedValue({
    success: true,
    data: { ok: true, title: '测试标题', date: '1224', articles: [] },
  })
})

describe('自媒体斜杠命令携带桌面自定义长期指令', () => {
  it('/wechat-article 有指令时写 system_prompt，空指令不写该字段', async () => {
    loadDirectiveMock.mockResolvedValue('<<<CUSTOM_INSTRUCTIONS\n口语化\nCUSTOM_INSTRUCTIONS>>>')
    await tryHandleSelfMediaSlash('/wechat-article 测试标题', vi.fn())
    expect(fetchApiMock.mock.calls[0]?.[0]).toBe('/api/self-media/wechat/generate')
    expect(requestBody()).toEqual({
      title: '测试标题',
      dryRun: true,
      system_prompt: '<<<CUSTOM_INSTRUCTIONS\n口语化\nCUSTOM_INSTRUCTIONS>>>',
    })

    fetchApiMock.mockReset()
    loadDirectiveMock.mockResolvedValue('')
    await tryHandleSelfMediaSlash('/wechat-article 测试标题', vi.fn())
    expect(requestBody()).toEqual({ title: '测试标题', dryRun: true })
  })

  it('/koubo-script 同样携带指令与日期/选题参数', async () => {
    loadDirectiveMock.mockResolvedValue('偏好补充')
    await tryHandleSelfMediaSlash('/koubo-script 1224 AI 工具', vi.fn())
    expect(fetchApiMock.mock.calls[0]?.[0]).toBe('/api/self-media/koubo/generate')
    expect(requestBody()).toEqual({
      date: '1224',
      topic: 'AI 工具',
      dryRun: true,
      system_prompt: '偏好补充',
    })
  })
})