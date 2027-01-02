// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment happy-dom
/**
 * 「网络加速 · 8K」卡片（桌面端独占）回归。
 *
 * 判据：
 *  1. 浏览器里什么都不渲染；
 *  2. 总开关开启后自动展示 8K 优选状态，新版界面不再出现单独的「一键看 8K」按钮；
 *  3. 8K 自动优选失败只提示，不影响主加速运行；
 *  4. 程序卡片内展示手机永久订阅地址并支持一键复制；
 *  5. 旧版桌面端没有 auto8k 能力位时保留旧按钮兜底；
 *  6. 平台不支持时给说明、开关禁用。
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
  getNetAccelSubscription: vi.fn(),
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
    auto8k: true,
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
  accel.getNetAccelSubscription.mockResolvedValue({
    url: 'https://fast.aizhs.top:8444/8k-test.yaml',
    autoUpdateHours: 4,
    permanent: true,
  })
  accel.enableNetAccel.mockResolvedValue(status({ enabled: true, running: true, phase: 'running' }))
  accel.disableNetAccel.mockResolvedValue(status())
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
    expect(screen.queryByTestId('net-accel-auto8k')).toBeNull()
    expect(screen.queryByTestId('net-accel-mobile-sub')).toBeNull()
  })

  it('总开关开启后自动展示 8K 优选状态，不再有单独控制按钮', async () => {
    render(<NetAccelCard />)
    await waitFor(() => expect(screen.getByTestId('net-accel-toggle')).toBeTruthy())
    expect(screen.queryByTestId('net-accel-watch-8k')).toBeNull()
    expect(screen.queryByTestId('net-accel-watch-panel')).toBeNull()
    fireEvent.click(screen.getByTestId('net-accel-toggle'))
    await waitFor(() =>
      expect(screen.getByTestId('net-accel-auto8k-status').textContent).toBe(
        'netAccel.auto8kRunning',
      ),
    )
    expect(screen.queryByTestId('net-accel-watch-8k')).toBeNull()
  })

  it('8K 自动优选就绪：显示干净节点数量与自动选中节点', async () => {
    accel.getNetAccelStatus.mockResolvedValue(
      status({
        enabled: true,
        running: true,
        phase: 'running',
        watch: watch({ phase: 'ready', node: 'N07-abc', cleanNodes: 12, tried: 40, message: '' }),
      }),
    )
    render(<NetAccelCard />)
    await waitFor(() =>
      expect(screen.getByTestId('net-accel-auto8k-status').textContent).toBe(
        'netAccel.auto8kReady',
      ),
    )
    expect(screen.queryByTestId('net-accel-watch-8k')).toBeNull()
  })

  it('8K 自动优选探测中展示进度文案', async () => {
    accel.getNetAccelStatus.mockResolvedValue(
      status({
        enabled: true,
        running: true,
        phase: 'running',
        watch: watch({ active: true, phase: 'probing', tried: 12, cleanNodes: 3 }),
      }),
    )
    render(<NetAccelCard />)
    await waitFor(() =>
      expect(screen.getByTestId('net-accel-auto8k-status').textContent).toBe(
        'netAccel.auto8kProgress',
      ),
    )
    expect(screen.queryByTestId('net-accel-watch-8k')).toBeNull()
  })

  it('8K 自动优选失败只提示，不影响主开关运行状态', async () => {
    accel.getNetAccelStatus.mockResolvedValue(
      status({
        enabled: true,
        running: true,
        phase: 'running',
        watch: watch({
          phase: 'error',
          message: '8K 自动优选暂时未完成：没有找到能直出 8K 的干净节点',
        }),
      }),
    )
    render(<NetAccelCard />)
    await waitFor(() =>
      expect(screen.getByTestId('net-accel-auto8k-status').textContent).toBe(
        'netAccel.auto8kFailed',
      ),
    )
    expect(screen.getByTestId('net-accel-state').textContent).toBe('netAccel.running')
  })

  it('程序内展示手机永久订阅地址，并支持一键复制', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })
    render(<NetAccelCard />)
    await waitFor(() =>
      expect(screen.getByTestId('net-accel-mobile-sub-url').textContent).toBe(
        'https://fast.aizhs.top:8444/8k-test.yaml',
      ),
    )
    expect(accel.getNetAccelSubscription).toHaveBeenCalled()
    fireEvent.click(screen.getByTestId('net-accel-copy-mobile-sub'))
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith('https://fast.aizhs.top:8444/8k-test.yaml'),
    )
    await waitFor(() =>
      expect(screen.getByTestId('net-accel-copy-mobile-sub').textContent).toContain(
        'netAccel.mobileSubCopied',
      ),
    )
  })

  it('个人专属订阅地址按当前登录账号接口返回，不同账号显示不同地址', async () => {
    accel.getNetAccelSubscription.mockResolvedValueOnce({
      url: 'https://fast.aizhs.top:8444/8k-personal-a.yaml',
      autoUpdateHours: 4,
      permanent: true,
    })
    const first = render(<NetAccelCard />)
    await waitFor(() =>
      expect(screen.getByTestId('net-accel-mobile-sub-url').textContent).toBe(
        'https://fast.aizhs.top:8444/8k-personal-a.yaml',
      ),
    )
    first.unmount()
    accel.getNetAccelSubscription.mockResolvedValueOnce({
      url: 'https://fast.aizhs.top:8444/8k-personal-b.yaml',
      autoUpdateHours: 4,
      permanent: true,
    })
    render(<NetAccelCard />)
    await waitFor(() =>
      expect(screen.getByTestId('net-accel-mobile-sub-url').textContent).toBe(
        'https://fast.aizhs.top:8444/8k-personal-b.yaml',
      ),
    )
  })

  it('订阅地址获取失败时显示失败文案且禁用复制按钮', async () => {
    accel.getNetAccelSubscription.mockRejectedValueOnce(new Error('网络不可用'))
    render(<NetAccelCard />)
    await waitFor(() =>
      expect(screen.getByTestId('net-accel-sub-error').textContent).toContain(
        'netAccel.mobileSubLoadFailed',
      ),
    )
    expect(screen.getByTestId('net-accel-mobile-sub-url').textContent).toBe(
      'netAccel.mobileSubLoadFailed',
    )
    expect((screen.getByTestId('net-accel-copy-mobile-sub') as HTMLButtonElement).disabled).toBe(
      true,
    )
  })

  it('旧版桌面端没有自动优选能力时保留旧按钮兜底，不让旧客户端失去 8K 功能', async () => {
    accel.getNetAccelStatus.mockResolvedValue(
      status({ enabled: true, running: true, phase: 'running', auto8k: false }),
    )
    accel.watchNetAccel8k.mockResolvedValue(
      status({
        enabled: true,
        running: true,
        phase: 'running',
        auto8k: false,
        watch: watch({ active: true, phase: 'probing', message: '正在预检 40 个节点…' }),
      }),
    )
    render(<NetAccelCard />)
    await waitFor(() => expect(screen.getByTestId('net-accel-watch-8k')).toBeTruthy())
    expect(screen.queryByTestId('net-accel-auto8k')).toBeNull()
    fireEvent.click(screen.getByTestId('net-accel-watch-8k'))
    await waitFor(() => expect(accel.watchNetAccel8k).toHaveBeenCalledTimes(1))
  })

  it('展示节点自动更新的数量与最近更新时间', async () => {
    accel.getNetAccelStatus.mockResolvedValue(
      status({
        enabled: true,
        running: true,
        phase: 'running',
        nodesCount: 40,
        nodesUpdatedAtMs: 1767312000000,
      }),
    )
    render(<NetAccelCard />)
    await waitFor(() =>
      expect(screen.getByTestId('net-accel-mobile-sub-meta').textContent).toContain(
        'netAccel.mobileSubUpdatedAt',
      ),
    )
  })

  it('运行中展示真实 8K 速度区间、样本次数与达标状态', async () => {
    accel.getNetAccelStatus.mockResolvedValue(
      status({
        enabled: true,
        running: true,
        phase: 'running',
        liveSpeedMinMbps: 52.4,
        liveSpeedMaxMbps: 68.9,
        liveSpeedSamples: 5,
        liveSpeedStable: true,
        liveSpeedUpdatedAtMs: 1767348754000,
      }),
    )
    render(<NetAccelCard />)
    await waitFor(() => expect(screen.getByTestId('net-accel-live-speed')).toBeTruthy())
    expect(screen.getByTestId('net-accel-live-speed-value').textContent).toBe(
      'netAccel.liveSpeedRangeValue',
    )
    expect(screen.getByTestId('net-accel-live-speed-source').textContent).toBe(
      'netAccel.liveSpeedPool',
    )
    expect(screen.getByTestId('net-accel-live-speed-state').textContent).toBe(
      'netAccel.liveSpeedStable',
    )
    expect(screen.queryByTestId('net-accel-live-speed-node')).toBeNull()
    expect(screen.getByTestId('net-accel-live-speed').textContent).toContain(
      'netAccel.liveSpeedRangeLabel',
    )
    expect(screen.getByTestId('net-accel-live-speed').textContent).toContain(
      'netAccel.liveSpeedRangeHint',
    )
  })

  it('真实区间下限低于 8K 稳定线时明确提示不足', async () => {
    accel.getNetAccelStatus.mockResolvedValue(
      status({
        enabled: true,
        running: true,
        phase: 'running',
        liveSpeedMinMbps: 31.8,
        liveSpeedMaxMbps: 45.4,
        liveSpeedSamples: 5,
        liveSpeedStable: false,
        liveSpeedUpdatedAtMs: 1767348754000,
      }),
    )
    render(<NetAccelCard />)
    await waitFor(() =>
      expect(screen.getByTestId('net-accel-live-speed-state').textContent).toBe(
        'netAccel.liveSpeedNotStable',
      ),
    )
    expect(screen.getByTestId('net-accel-live-speed-value').textContent).toBe(
      'netAccel.liveSpeedRangeValue',
    )
  })

  it('真实样本不足 3 次时展示积累进度，不提前判稳定', async () => {
    accel.getNetAccelStatus.mockResolvedValue(
      status({
        enabled: true,
        running: true,
        phase: 'running',
        liveSpeedMinMbps: 41.2,
        liveSpeedMaxMbps: 44.8,
        liveSpeedSamples: 2,
        liveSpeedStable: false,
        liveSpeedUpdatedAtMs: 1767348754000,
      }),
    )
    render(<NetAccelCard />)
    await waitFor(() =>
      expect(screen.getByTestId('net-accel-live-speed-state').textContent).toBe(
        'netAccel.liveSpeedAccumulating',
      ),
    )
    expect(screen.getByTestId('net-accel-live-speed-value').textContent).toBe(
      'netAccel.liveSpeedRangeValue',
    )
  })

  it('新版桌面端尚未测出区间时展示正在用 8K 加速池真实测速', async () => {
    accel.getNetAccelStatus.mockResolvedValue(
      status({
        enabled: true,
        running: true,
        phase: 'running',
        liveSpeedMbps: 0,
        liveSpeedMinMbps: 0,
        liveSpeedMaxMbps: 0,
        liveSpeedSamples: 0,
        liveSpeedStable: false,
      }),
    )
    render(<NetAccelCard />)
    await waitFor(() =>
      expect(screen.getByTestId('net-accel-live-speed-value').textContent).toBe(
        'netAccel.liveSpeedRangeMeasuring',
      ),
    )
    expect(screen.getByTestId('net-accel-live-speed').textContent).toContain(
      'netAccel.liveSpeedRangeLabel',
    )
  })

  it('旧版桌面端仍展示原来的单节点实时网速与节点名', async () => {
    accel.getNetAccelStatus.mockResolvedValue(
      status({
        enabled: true,
        running: true,
        phase: 'running',
        liveSpeedMbps: 128.6,
        liveSpeedNode: 'N07-东京高速',
        liveSpeedUpdatedAtMs: 1767348754000,
      }),
    )
    render(<NetAccelCard />)
    await waitFor(() => expect(screen.getByTestId('net-accel-live-speed')).toBeTruthy())
    expect(screen.getByTestId('net-accel-live-speed-value').textContent).toBe(
      'netAccel.liveSpeedValue',
    )
    expect(screen.getByTestId('net-accel-live-speed-node').textContent).toBe(
      'netAccel.liveSpeedNode',
    )
    expect(screen.getByTestId('net-accel-live-speed').textContent).toContain(
      'netAccel.liveSpeedHint',
    )
  })

  it('实时网速尚未测出时展示正在实测提示', async () => {
    accel.getNetAccelStatus.mockResolvedValue(
      status({ enabled: true, running: true, phase: 'running' }),
    )
    render(<NetAccelCard />)
    await waitFor(() => expect(screen.getByTestId('net-accel-live-speed')).toBeTruthy())
    expect(screen.getByTestId('net-accel-live-speed-value').textContent).toBe(
      'netAccel.liveSpeedMeasuring',
    )
    expect(screen.queryByTestId('net-accel-live-speed-node')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
