// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment happy-dom
/**
 * 「网络加速 · 8K」卡片（桌面端独占）回归。
 *
 * 判据：
 *  1. 浏览器里什么都不渲染；
 *  2. 未开启点按钮 = 开启，状态跟随后端返回；
 *  3. 过渡态（preparing/starting）按钮禁用并显示「正在开启…」；
 *  4. 开启抛错要显示原因并复读真实状态；
 *  5. 平台不支持时给说明、开关禁用。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type * as React from 'react'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'

const { tMock } = vi.hoisted(() => ({ tMock: (key: string) => key }))
vi.mock('next-intl', () => ({ useTranslations: () => tMock }))

const host = vi.hoisted(() => ({ isTauriRuntime: vi.fn(() => true) }))
vi.mock('@/lib/api-base-url', () => host)

const accel = vi.hoisted(() => ({
  getNetAccelStatus: vi.fn(),
  enableNetAccel: vi.fn(),
  disableNetAccel: vi.fn(),
  watchNetAccel8k: vi.fn(),
  isNetAccelBusyPhase: (p?: string) => p === 'preparing' || p === 'starting' || p === 'stopping',
  isNetAccelWatchBusy: (p?: string) =>
    p === 'enabling' ||
    p === 'probing' ||
    p === 'switching' ||
    p === 'opening' ||
    p === 'loading' ||
    p === 'tuning' ||
    p === 'rotating',
}))
vi.mock('@/lib/net-accel', () => accel)

vi.mock('@ihui/ui-react', () => ({
  Card: ({ children, className }: { children?: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
  CardHeader: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  CardTitle: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  CardContent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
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
  AiAlert: ({ title }: { title?: string }) => <div data-testid="net-accel-error">{title}</div>,
}))

import { NetAccelCard } from '../net-accel-card'

function status(patch: Partial<Record<string, unknown>> = {}) {
  return {
    supported: true,
    enabled: false,
    running: false,
    phase: 'idle',
    message: '',
    mixedPort: 17890,
    apiPort: 19090,
    accelPort: 18899,
    systemProxy: false,
    ...patch,
  }
}

function watch(patch: Partial<Record<string, unknown>> = {}) {
  return {
    active: false,
    phase: 'idle',
    message: '',
    node: '',
    quality: '',
    width: 0,
    height: 0,
    droppedFrames: 0,
    totalFrames: 0,
    bufferedSecs: 0,
    playing: false,
    tried: 0,
    cleanNodes: 0,
    tabId: null,
    url: '',
    updatedAtMs: 0,
    ...patch,
  }
}

beforeEach(() => {
  host.isTauriRuntime.mockReturnValue(true)
  accel.getNetAccelStatus.mockResolvedValue(status())
  accel.enableNetAccel.mockResolvedValue(status({ enabled: true, running: true, phase: 'running' }))
  accel.disableNetAccel.mockResolvedValue(status())
  accel.watchNetAccel8k.mockResolvedValue(
    status({
      enabled: true,
      running: true,
      phase: 'running',
      watch: watch({
        active: true,
        phase: 'probing',
        message: '正在预检 40 个节点…',
        cleanNodes: 12,
      }),
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('NetAccelCard', () => {
  it('浏览器里什么都不渲染', () => {
    host.isTauriRuntime.mockReturnValue(false)
    const { container } = render(<NetAccelCard />)
    expect(container.textContent).toBe('')
    expect(accel.getNetAccelStatus).not.toHaveBeenCalled()
  })

  it('点开启后跟随后端返回的运行态', async () => {
    render(<NetAccelCard />)
    await waitFor(() => expect(screen.getByTestId('net-accel-toggle')).toBeTruthy())
    fireEvent.click(screen.getByTestId('net-accel-toggle'))
    await waitFor(() => expect(accel.enableNetAccel).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.getByText('netAccel.running')).toBeTruthy())
  })

  it('过渡态按钮禁用并显示正在开启', async () => {
    accel.getNetAccelStatus.mockResolvedValue(status({ enabled: true, phase: 'preparing' }))
    render(<NetAccelCard />)
    await waitFor(() => expect(screen.getByText('netAccel.enabling')).toBeTruthy())
    expect((screen.getByTestId('net-accel-toggle') as HTMLButtonElement).disabled).toBe(true)
  })

  it('开启抛错显示原因并复读状态', async () => {
    accel.enableNetAccel.mockRejectedValueOnce(new Error('端口被占用'))
    render(<NetAccelCard />)
    await waitFor(() => expect(screen.getByTestId('net-accel-toggle')).toBeTruthy())
    fireEvent.click(screen.getByTestId('net-accel-toggle'))
    await waitFor(() => expect(screen.getByTestId('net-accel-error')).toBeTruthy())
    expect(screen.getByTestId('net-accel-error').textContent).toContain('端口被占用')
    await waitFor(() => expect(accel.getNetAccelStatus).toHaveBeenCalledTimes(2))
  })

  it('不支持的平台：给说明、开关禁用', async () => {
    accel.getNetAccelStatus.mockResolvedValue(status({ supported: false }))
    render(<NetAccelCard />)
    await waitFor(() => expect(screen.getByText('netAccel.unsupported')).toBeTruthy())
    expect((screen.getByTestId('net-accel-toggle') as HTMLButtonElement).disabled).toBe(true)
    expect(screen.queryByTestId('net-accel-watch-panel')).toBeNull()
  })

  it('一键看 8K：调用命令并显示节点预检进度', async () => {
    render(<NetAccelCard />)
    await waitFor(() => expect(screen.getByTestId('net-accel-watch-8k')).toBeTruthy())
    fireEvent.click(screen.getByTestId('net-accel-watch-8k'))
    await waitFor(() => expect(accel.watchNetAccel8k).toHaveBeenCalledTimes(1))
    await waitFor(() =>
      expect(screen.getByTestId('net-accel-watch-status').textContent).toContain(
        '正在预检 40 个节点',
      ),
    )
    expect((screen.getByTestId('net-accel-watch-8k') as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByTestId('net-accel-watch-8k').textContent).toContain('netAccel.watchLoading')
  })

  it('一键看 8K 播放中：显示实时状态并允许重新选节点', async () => {
    accel.getNetAccelStatus.mockResolvedValue(
      status({
        enabled: true,
        running: true,
        phase: 'running',
        watch: watch({
          active: true,
          phase: 'playing',
          playing: true,
          node: 'N07',
          quality: 'highres',
          width: 7680,
          height: 4320,
          droppedFrames: 1,
          totalFrames: 420,
          message: '8K 播放中：节点 N07 · 4320p · 7680×4320 · 丢帧 1',
        }),
      }),
    )
    render(<NetAccelCard />)
    await waitFor(() =>
      expect(screen.getByTestId('net-accel-watch-status').textContent).toContain('7680×4320'),
    )
    expect((screen.getByTestId('net-accel-watch-8k') as HTMLButtonElement).disabled).toBe(false)
    expect(screen.getByTestId('net-accel-watch-8k').textContent).toContain('netAccel.watchAgain')
  })

  it('一键看 8K 失败：显示原因并允许重试', async () => {
    accel.getNetAccelStatus.mockResolvedValue(
      status({
        enabled: true,
        running: true,
        phase: 'running',
        watch: watch({ phase: 'error', message: '没有可用节点：40 个节点都被 YouTube 风控拦截' }),
      }),
    )
    render(<NetAccelCard />)
    await waitFor(() =>
      expect(screen.getByTestId('net-accel-watch-error').textContent).toContain('没有可用节点'),
    )
    expect((screen.getByTestId('net-accel-watch-8k') as HTMLButtonElement).disabled).toBe(false)
    expect(screen.getByTestId('net-accel-watch-8k').textContent).toContain('netAccel.watch8k')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
