// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 2027-01-02 对标 Qoder / Trae 重做 AI 面板「项目文件夹」入口的回归锁:
// 1. 入口是带文字的按钮(不是无文字图标钮),未绑定「选择项目文件夹」/ 已绑定「项目文件夹」
// 2. 桌面端点「选择项目文件夹」直接走宿主原生选择器 workspacePickRoot 并一步绑定,
//    不再先弹自建文件管理器对话框;用户取消不绑定也不弹兜底
// 3. 绑定会写「最近使用的目录」(localStorage),再打开菜单可见
// 4. 没有原生选择器能力时才回退 LocalFolderPicker 兜底对话框
import * as React from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  isTauri: vi.fn(),
  workspacePickRoot: vi.fn(),
  workspaceAuthorizeRoot: vi.fn(),
  pickDirectoryNative: vi.fn(),
  detectPickerCapability: vi.fn(),
  createTauriWorkspaceHandle: vi.fn(),
  saveBrowserWorkspaceHandle: vi.fn(),
  loadBrowserWorkspaceContextByName: vi.fn(),
  invalidateBrowserWorkspaceContext: vi.fn(),
  getRecentWorkspaces: vi.fn(),
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: undefined, isLoading: false }),
}))

vi.mock('@/components/ui/dropdown-menu', async () => {
  const ReactMod = await import('react')
  const Ctx = ReactMod.createContext<{ open: boolean; setOpen: (v: boolean) => void }>({
    open: false,
    setOpen: () => {},
  })
  return {
    DropdownMenu: ({
      open,
      onOpenChange,
      children,
    }: {
      open: boolean
      onOpenChange: (v: boolean) => void
      children: React.ReactNode
    }) => ReactMod.createElement(Ctx.Provider, { value: { open, setOpen: onOpenChange } }, children),
    DropdownMenuTrigger: ({ children }: { children: React.ReactElement }) => {
      const ctx = ReactMod.useContext(Ctx)
      const child = children as React.ReactElement<{ onClick?: (e: unknown) => void }>
      return ReactMod.cloneElement(child, {
        onClick: (e: unknown) => {
          child.props.onClick?.(e)
          ctx.setOpen(!ctx.open)
        },
      })
    },
    DropdownMenuContent: ({ children }: { children: React.ReactNode }) => {
      const ctx = ReactMod.useContext(Ctx)
      return ctx.open ? ReactMod.createElement('div', { role: 'menu' }, children) : null
    },
    DropdownMenuItem: ({
      children,
      onSelect,
    }: {
      children: React.ReactNode
      onSelect?: () => void
    }) =>
      ReactMod.createElement(
        'button',
        { type: 'button', role: 'menuitem', onClick: () => onSelect?.() },
        children,
      ),
    DropdownMenuLabel: ({ children }: { children: React.ReactNode }) =>
      ReactMod.createElement('div', null, children),
  }
})

vi.mock('@/components/common', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}))

vi.mock('@/lib/tauri-bridge', () => ({
  isTauri: mocks.isTauri,
  workspacePickRoot: mocks.workspacePickRoot,
  workspaceAuthorizeRoot: mocks.workspaceAuthorizeRoot,
}))

vi.mock('@/lib/tauri-workspace-handle', () => ({
  createTauriWorkspaceHandle: mocks.createTauriWorkspaceHandle,
}))

vi.mock('@/lib/workspace-context-loader', () => ({
  clearBrowserWorkspaceHandle: vi.fn(),
  getBrowserWorkspaceHandle: () => undefined,
  getBrowserWorkspacePermission: vi.fn(async () => 'granted'),
  hydrateBrowserWorkspaceHandles: vi.fn(async () => []),
  isBrowserHandleWorkspaceKey: () => false,
  requestBrowserWorkspacePermission: vi.fn(async () => 'granted'),
  resolveBrowserWorkspaceKeyForHandle: vi.fn(async () => 'browser-dir'),
  saveBrowserWorkspaceHandle: mocks.saveBrowserWorkspaceHandle,
}))

vi.mock('@ihui/shared/stores', () => ({
  getGlobalEngineMode: () => 'local',
  resolveEffectiveEngineLeg: () => 'local',
}))

vi.mock('@/lib/api-base-url', () => ({ isRemoteWindow: () => false }))

vi.mock('@/hooks/use-chat/workspace', () => ({
  invalidateBrowserWorkspaceContext: mocks.invalidateBrowserWorkspaceContext,
  loadBrowserWorkspaceContextByName: mocks.loadBrowserWorkspaceContextByName,
}))

vi.mock('@ihui/api-client/endpoints/workspace', () => ({
  getRecentWorkspaces: mocks.getRecentWorkspaces,
  browseDirectory: vi.fn(async () => ({ success: true, data: { entries: [] } })),
}))

vi.mock('@/components/workspace/local-folder-picker', () => ({
  LocalFolderPicker: ({ open }: { open: boolean }) =>
    open ? React.createElement('div', { 'data-testid': 'local-folder-picker-dialog' }) : null,
}))

vi.mock('@/components/workspace/local-folder-picker-parts', () => ({
  basenameOf: (p: string) =>
    p
      .split(/[\\/]/)
      .filter(Boolean)
      .pop() ?? '',
  detectPickerCapability: mocks.detectPickerCapability,
  pickDirectoryNative: mocks.pickDirectoryNative,
}))

vi.mock('@/stores/chat', () => ({
  useChatStore: { getState: () => ({ conversationId: null }) },
}))

import { WorkspaceSelector } from '../workspace-selector'
import { useAiPanelStore } from '@/stores/ai-panel'

const RECENT_KEY = 'ihui-workspace-recent-v1'

beforeEach(() => {
  window.localStorage.clear()
  useAiPanelStore.setState({
    activeWorkspace: null,
    pendingPermissionSetup: null,
    pendingPermissionMode: null,
    conversationWorkspaces: {},
  })
  mocks.isTauri.mockReturnValue(true)
  mocks.workspacePickRoot.mockReset()
  mocks.workspaceAuthorizeRoot.mockReset()
  mocks.pickDirectoryNative.mockReset()
  mocks.detectPickerCapability.mockReturnValue({ showDirectoryPicker: false, tauri: true })
  mocks.createTauriWorkspaceHandle.mockReset()
  mocks.createTauriWorkspaceHandle.mockReturnValue({ kind: 'directory', name: 'demo' })
  mocks.saveBrowserWorkspaceHandle.mockReset()
  mocks.loadBrowserWorkspaceContextByName.mockReset()
  mocks.getRecentWorkspaces.mockResolvedValue({ success: true, data: { workspaces: [] } })
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

function openMenu() {
  fireEvent.click(screen.getByRole('button'))
  return screen.getAllByRole('menuitem')
}

describe('WorkspaceSelector 对标 Qoder / Trae:项目文件夹入口', () => {
  it('入口是带文字的按钮:未绑定显示「选择项目文件夹」,不是无文字图标钮', () => {
    render(<WorkspaceSelector />)
    const trigger = screen.getByRole('button', { name: 'addWorkspace' })
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
    expect(trigger.textContent).toContain('addWorkspace')
  })

  it('已绑定时入口显示「项目文件夹」,菜单里有「清空当前工作目录」', () => {
    useAiPanelStore.setState({ activeWorkspace: { path: 'G:\\work\\demo', name: 'demo' } })
    render(<WorkspaceSelector />)
    const trigger = screen.getByRole('button', { name: 'projectFolder' })
    expect(trigger.textContent).toContain('projectFolder')
    fireEvent.click(trigger)
    expect(screen.getByText('clearWorkspace')).toBeTruthy()
    fireEvent.click(screen.getByText('clearWorkspace').closest('button') as HTMLButtonElement)
    expect(useAiPanelStore.getState().activeWorkspace).toBeNull()
  })

  it('桌面端点「选择项目文件夹」直接走宿主原生选择器并一步绑定,不弹自建对话框', async () => {
    mocks.workspacePickRoot.mockResolvedValue({
      state: 'ok',
      kind: 'ok',
      root: 'G:\\work\\demo',
      reason: '',
    })
    render(<WorkspaceSelector />)
    const items = openMenu()
    await act(async () => {
      fireEvent.click(items[0] as HTMLButtonElement)
    })
    await waitFor(() => expect(useAiPanelStore.getState().activeWorkspace?.path).toBe('G:\\work\\demo'))
    expect(useAiPanelStore.getState().activeWorkspace?.name).toBe('demo')
    expect(mocks.workspacePickRoot).toHaveBeenCalledTimes(1)
    expect(mocks.createTauriWorkspaceHandle).toHaveBeenCalledWith('G:\\work\\demo', 'demo')
    expect(mocks.saveBrowserWorkspaceHandle).toHaveBeenCalledWith('demo', expect.anything())
    expect(mocks.loadBrowserWorkspaceContextByName).toHaveBeenCalledWith('demo')
    expect(useAiPanelStore.getState().pendingPermissionSetup).toEqual({
      path: 'G:\\work\\demo',
      name: 'demo',
    })
    expect(screen.queryByTestId('local-folder-picker-dialog')).toBeNull()
    const recent = JSON.parse(window.localStorage.getItem(RECENT_KEY) || '[]') as Array<{
      path: string
      name: string
    }>
    expect(recent[0]?.path).toBe('G:\\work\\demo')
  })

  it('用户取消系统选择器:不绑定、不弹兜底对话框', async () => {
    mocks.workspacePickRoot.mockResolvedValue({
      state: 'rejected',
      kind: 'suspicious_input',
      root: '',
      reason: '',
    })
    render(<WorkspaceSelector />)
    const items = openMenu()
    await act(async () => {
      fireEvent.click(items[0] as HTMLButtonElement)
    })
    await waitFor(() => expect(mocks.workspacePickRoot).toHaveBeenCalledTimes(1))
    expect(useAiPanelStore.getState().activeWorkspace).toBeNull()
    expect(screen.queryByTestId('local-folder-picker-dialog')).toBeNull()
  })

  it('最近使用的目录:打开菜单能看到本地记下的目录', async () => {
    window.localStorage.setItem(
      RECENT_KEY,
      JSON.stringify([{ path: 'G:\\old\\proj', name: 'proj', lastOpened: 1 }]),
    )
    render(<WorkspaceSelector />)
    fireEvent.click(screen.getByRole('button'))
    expect(screen.getByText('proj')).toBeTruthy()
    expect(screen.getByText('G:\\old\\proj')).toBeTruthy()
  })

  it('没有原生选择器能力(浏览器降级):回退打开自建选择器对话框', async () => {
    mocks.isTauri.mockReturnValue(false)
    mocks.detectPickerCapability.mockReturnValue({ showDirectoryPicker: false, tauri: false })
    render(<WorkspaceSelector />)
    const items = openMenu()
    fireEvent.click(items[0] as HTMLButtonElement)
    await waitFor(() => expect(screen.getByTestId('local-folder-picker-dialog')).toBeTruthy())
    expect(useAiPanelStore.getState().activeWorkspace).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
