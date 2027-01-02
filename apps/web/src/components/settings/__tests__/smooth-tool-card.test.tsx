// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment happy-dom
/**
 * 「Smooth 桌面任务栏」卡片（桌面端独占）回归。
 *
 * 判据：
 *  1. 浏览器里什么都不渲染；
 *  2. 桌面端加载状态后显示已启用/未启用与版本；
 *  3. 点按钮分别调用一键启用 / 一键停用，并按返回状态刷新界面；
 *  4. 平台不支持给原因并禁用按钮；
 *  5. 随包缺组件时提示重新安装；
 *  6. 启用失败展示错误并在失败后回读状态。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type * as React from 'react'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'

const { tMock } = vi.hoisted(() => ({ tMock: (key: string) => key }))
vi.mock('next-intl', () => ({ useTranslations: () => tMock }))

const host = vi.hoisted(() => ({ isTauriRuntime: vi.fn(() => true) }))
vi.mock('@/lib/api-base-url', () => host)

const smooth = vi.hoisted(() => ({
  getSmoothToolStatus: vi.fn(),
  enableSmoothTool: vi.fn(),
  disableSmoothTool: vi.fn(),
  isSmoothToolOn: (s?: { enabled?: boolean; running?: boolean } | null) =>
    s?.enabled === true || s?.running === true,
}))
vi.mock('@/lib/smooth-tool', () => smooth)

vi.mock('@ihui/ui-react', () => ({
  Card: ({ children, className }: { children?: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
  CardHeader: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  CardTitle: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  CardContent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Loading: () => <span data-testid="loading" />,
  Button: ({
    children,
    onClick,
    disabled,
    'aria-label': ariaLabel,
    'data-testid': testId,
  }: {
    children?: React.ReactNode
    onClick?: () => void
    disabled?: boolean
    'aria-label'?: string
    'data-testid'?: string
  }) => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      data-testid={testId}
    >
      {children}
    </button>
  ),
}))

vi.mock('@/components/ai/ai-assist', () => ({
  AiAlert: ({ title }: { title?: string }) => <div data-testid="smooth-tool-error">{title}</div>,
}))

import { SmoothToolCard } from '../smooth-tool-card'

function status(patch: Record<string, unknown> = {}) {
  return {
    supported: true,
    reason: '',
    expectedVersion: '0.7.2',
    installed: true,
    installedVersion: '0.7.2',
    running: true,
    processCount: 2,
    autostart: true,
    enabled: true,
    bundled: true,
    message: '',
    ...patch,
  }
}

beforeEach(() => {
  host.isTauriRuntime.mockReturnValue(true)
  smooth.getSmoothToolStatus.mockResolvedValue(status())
  smooth.enableSmoothTool.mockResolvedValue(status())
  smooth.disableSmoothTool.mockResolvedValue(status({ running: false, enabled: false }))
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('SmoothToolCard', () => {
  it('浏览器里什么都不渲染', () => {
    host.isTauriRuntime.mockReturnValue(false)
    const { container } = render(<SmoothToolCard />)
    expect(container.firstChild).toBeNull()
    expect(smooth.getSmoothToolStatus).not.toHaveBeenCalled()
  })

  it('桌面端显示已启用与版本，点按钮调用一键停用', async () => {
    render(<SmoothToolCard />)
    await waitFor(() => expect(screen.getByTestId('smooth-tool-state')).toBeTruthy())
    expect(screen.getByTestId('smooth-tool-state').textContent).toBe('smoothTool.running')
    expect(screen.getByTestId('smooth-tool-version').textContent).toBe('smoothTool.versionLabel')
    const btn = screen.getByTestId('smooth-tool-toggle')
    expect(btn.textContent).toBe('smoothTool.disable')
    fireEvent.click(btn)
    await waitFor(() => expect(smooth.disableSmoothTool).toHaveBeenCalledTimes(1))
    await waitFor(() =>
      expect(screen.getByTestId('smooth-tool-state').textContent).toBe('smoothTool.stopped'),
    )
    expect(screen.getByTestId('smooth-tool-toggle').textContent).toBe('smoothTool.enable')
  })

  it('未启用时点按钮调用一键启用并切到已启用', async () => {
    smooth.getSmoothToolStatus.mockResolvedValue(
      status({
        running: false,
        enabled: false,
        installed: false,
        installedVersion: '',
        autostart: false,
        processCount: 0,
      }),
    )
    render(<SmoothToolCard />)
    await waitFor(() =>
      expect(screen.getByTestId('smooth-tool-state').textContent).toBe('smoothTool.stopped'),
    )
    fireEvent.click(screen.getByTestId('smooth-tool-toggle'))
    await waitFor(() => expect(smooth.enableSmoothTool).toHaveBeenCalledTimes(1))
    await waitFor(() =>
      expect(screen.getByTestId('smooth-tool-state').textContent).toBe('smoothTool.running'),
    )
  })

  it('平台不支持时给原因并禁用按钮', async () => {
    smooth.getSmoothToolStatus.mockResolvedValue(
      status({ supported: false, reason: '需要 Windows 11', running: false, enabled: false }),
    )
    render(<SmoothToolCard />)
    await waitFor(() => expect(screen.getByTestId('smooth-tool-unsupported')).toBeTruthy())
    expect(screen.getByTestId('smooth-tool-unsupported').textContent).toBe('需要 Windows 11')
    expect((screen.getByTestId('smooth-tool-toggle') as HTMLButtonElement).disabled).toBe(true)
  })

  it('随包缺组件时提示重新安装', async () => {
    smooth.getSmoothToolStatus.mockResolvedValue(
      status({ bundled: false, running: false, enabled: false }),
    )
    render(<SmoothToolCard />)
    await waitFor(() => expect(screen.getByTestId('smooth-tool-bundled-missing')).toBeTruthy())
  })

  it('启用失败展示错误并回读状态', async () => {
    smooth.getSmoothToolStatus.mockResolvedValue(status({ running: false, enabled: false }))
    smooth.enableSmoothTool.mockRejectedValueOnce(new Error('安装包缺少内置 Smooth 资源'))
    render(<SmoothToolCard />)
    await waitFor(() => expect(screen.getByTestId('smooth-tool-toggle')).toBeTruthy())
    fireEvent.click(screen.getByTestId('smooth-tool-toggle'))
    await waitFor(() => expect(screen.getByTestId('smooth-tool-error')).toBeTruthy())
    expect(smooth.getSmoothToolStatus.mock.calls.length).toBeGreaterThanOrEqual(2)
  })
})
