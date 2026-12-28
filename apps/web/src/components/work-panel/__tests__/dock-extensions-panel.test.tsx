// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { DockExtensionsPanel } from '../dock-extensions-panel'

const mocks = vi.hoisted(() => ({
  getExtensions: vi.fn(),
  pickDirectory: vi.fn(),
  addExtension: vi.fn(),
  setEnabled: vi.fn(),
  removeExtension: vi.fn(),
  openExtensionPage: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}))

vi.mock('@/lib/tauri-bridge', () => ({
  getDockedBrowserExtensions: mocks.getExtensions,
  pickDirectory: mocks.pickDirectory,
  addDockedBrowserExtension: mocks.addExtension,
  setDockedBrowserExtensionEnabled: mocks.setEnabled,
  removeDockedBrowserExtension: mocks.removeExtension,
  openDockedBrowserExtensionPage: mocks.openExtensionPage,
}))

vi.mock('sonner', () => ({
  toast: { success: mocks.success, error: mocks.error },
}))

const t = (key: string, values?: Record<string, string | number>): string => {
  const labels: Record<string, string> = {
    extensionsHeading: '浏览器扩展',
    extensionsHint: '从本地文件夹加载 Chromium 扩展',
    extensionsImport: '导入扩展文件夹',
    extensionsImporting: '正在加载…',
    extensionsLoading: '正在读取扩展列表…',
    extensionsLoadFailed: '读取扩展失败：{error}',
    extensionsRetry: '重试',
    extensionsEmpty: '还没有安装扩展',
    extensionsId: 'ID: {id}',
    extensionsStatusEnabled: '已启用',
    extensionsStatusDisabled: '已停用',
    extensionsToggleAria: '启用扩展',
    extensionsRemoveAria: '移除扩展',
    extensionsAdded: '已导入扩展 {name}',
    extensionsAddFailed: '导入失败：{error}',
    extensionsToggleFailed: '切换失败：{error}',
    extensionsEnabledToast: '已启用 {name}',
    extensionsDisabledToast: '已停用 {name}',
    extensionsRemoveFailed: '移除失败：{error}',
    extensionsRemovedToast: '已移除 {name}',
    extensionsOpenPopup: '打开扩展弹窗页',
    extensionsOpenOptions: '打开扩展选项页',
    extensionsOpenPageFailed: '打开扩展页面失败：{error}',
  }
  const template = labels[key] ?? key
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(values?.[name] ?? ''))
}

const demo = { id: 'ext-demo', name: '演示扩展', enabled: true, popupPath: null, optionsPath: null }

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('DockExtensionsPanel 扩展管理', () => {
  it('加载并展示已安装扩展，可停用与重新启用', async () => {
    mocks.getExtensions.mockResolvedValue({ items: [demo], error: null })
    mocks.setEnabled.mockResolvedValue(null)
    const onCountChange = vi.fn()
    render(<DockExtensionsPanel t={t} onCountChange={onCountChange} />)

    expect(await screen.findByText('演示扩展')).toBeTruthy()
    expect(screen.getByText('ID: ext-demo')).toBeTruthy()
    expect(screen.getByText('已启用')).toBeTruthy()
    expect(onCountChange).toHaveBeenCalledWith(1)

    const toggle = screen.getByRole('switch', { name: '启用扩展: 演示扩展' })
    expect(toggle.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(toggle)
    await waitFor(() => expect(mocks.setEnabled).toHaveBeenCalledWith('ext-demo', false))
    await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('false'))
    expect(screen.getByText('已停用')).toBeTruthy()
    expect(mocks.success).toHaveBeenCalledWith('已停用 演示扩展')

    fireEvent.click(toggle)
    await waitFor(() => expect(mocks.setEnabled).toHaveBeenCalledWith('ext-demo', true))
    await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('true'))
  })

  it('选择文件夹后导入扩展并刷新列表', async () => {
    mocks.getExtensions
      .mockResolvedValueOnce({ items: [], error: null })
      .mockResolvedValueOnce({ items: [demo], error: null })
    mocks.pickDirectory.mockResolvedValue('C:\\extensions\\demo')
    mocks.addExtension.mockResolvedValue({ info: demo, error: null })
    render(<DockExtensionsPanel t={t} />)

    expect(await screen.findByText('还没有安装扩展')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '导入扩展文件夹' }))
    await waitFor(() => expect(mocks.pickDirectory).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(mocks.addExtension).toHaveBeenCalledWith('C:\\extensions\\demo'))
    expect(await screen.findByText('演示扩展')).toBeTruthy()
    expect(mocks.success).toHaveBeenCalledWith('已导入扩展 演示扩展')
    expect(mocks.getExtensions).toHaveBeenCalledTimes(2)
  })

  it('按 manifest 声明展示弹窗页/选项页入口，打开失败时给出错误提示', async () => {
    const withPages = {
      ...demo,
      popupPath: 'popup.html',
      optionsPath: 'pages/options.html',
    }
    mocks.getExtensions.mockResolvedValue({ items: [withPages], error: null })
    mocks.openExtensionPage.mockResolvedValue(null)
    render(<DockExtensionsPanel t={t} />)

    expect(await screen.findByText('演示扩展')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '打开扩展弹窗页: 演示扩展' }))
    await waitFor(() => expect(mocks.openExtensionPage).toHaveBeenCalledWith('ext-demo', 'popup'))
    fireEvent.click(screen.getByRole('button', { name: '打开扩展选项页: 演示扩展' }))
    await waitFor(() => expect(mocks.openExtensionPage).toHaveBeenCalledWith('ext-demo', 'options'))
    expect(mocks.error).not.toHaveBeenCalled()

    mocks.openExtensionPage.mockResolvedValue('该扩展未声明选项页')
    fireEvent.click(screen.getByRole('button', { name: '打开扩展选项页: 演示扩展' }))
    await waitFor(() =>
      expect(mocks.error).toHaveBeenCalledWith('打开扩展页面失败：该扩展未声明选项页'),
    )
  })

  it('未声明弹窗页/选项页的扩展不显示对应入口', async () => {
    mocks.getExtensions.mockResolvedValue({ items: [demo], error: null })
    render(<DockExtensionsPanel t={t} />)

    expect(await screen.findByText('演示扩展')).toBeTruthy()
    expect(screen.queryByRole('button', { name: '打开扩展弹窗页: 演示扩展' })).toBeNull()
    expect(screen.queryByRole('button', { name: '打开扩展选项页: 演示扩展' })).toBeNull()
  })

  it('移除扩展后刷新列表；失败时给出错误提示', async () => {
    mocks.getExtensions
      .mockResolvedValueOnce({ items: [demo], error: null })
      .mockResolvedValueOnce({ items: [], error: null })
    mocks.removeExtension.mockResolvedValue(null)
    render(<DockExtensionsPanel t={t} />)

    expect(await screen.findByText('演示扩展')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '移除扩展: 演示扩展' }))
    await waitFor(() => expect(mocks.removeExtension).toHaveBeenCalledWith('ext-demo'))
    expect(await screen.findByText('还没有安装扩展')).toBeTruthy()
    expect(mocks.success).toHaveBeenCalledWith('已移除 演示扩展')

    cleanup()
    mocks.getExtensions.mockResolvedValue({ items: [demo], error: null })
    mocks.removeExtension.mockResolvedValue('移除扩展失败: 拒绝访问')
    render(<DockExtensionsPanel t={t} />)
    expect(await screen.findByText('演示扩展')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '移除扩展: 演示扩展' }))
    await waitFor(() =>
      expect(mocks.error).toHaveBeenCalledWith('移除失败：移除扩展失败: 拒绝访问'),
    )
  })
})
