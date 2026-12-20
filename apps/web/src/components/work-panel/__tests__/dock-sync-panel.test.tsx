// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { DockBrowserSyncController } from '@/hooks/use-dock-browser-sync'
import { DockSyncPanel } from '../dock-sync-panel'

const t = (key: string, values?: Record<string, string | number>): string =>
  ({
    settingsSyncTitle: '账号同步',
    settingsSyncEnabled: '自动同步到账号',
    settingsSyncEnabledHint: '登录后自动合并',
    settingsSyncNow: '立即同步',
    settingsSyncSyncing: '正在同步…',
    settingsSyncIdle: '等待同步',
    settingsSyncSyncedAt: `已同步 · ${values?.time ?? ''}`,
    settingsSyncSignedOut: '登录账号后即可跨设备同步',
    settingsSyncHint: '同步书签和历史',
    settingsSyncErrNetwork: '网络异常，稍后会自动重试',
  })[key] ?? key

function makeController(
  overrides: Partial<DockBrowserSyncController> = {},
): DockBrowserSyncController {
  return {
    state: 'idle',
    errorCode: null,
    lastSyncedAt: null,
    enabled: true,
    setEnabled: vi.fn(),
    syncNow: vi.fn(async () => {}),
    ...overrides,
  }
}

afterEach(cleanup)

describe('DockSyncPanel 账号同步区', () => {
  it('显示开关、立即同步按钮与提示，点击立即同步触发 syncNow', () => {
    const controller = makeController()
    render(<DockSyncPanel t={t} controller={controller} />)
    expect(screen.getByText('账号同步')).toBeTruthy()
    expect(screen.getByText('等待同步')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /立即同步/ }))
    expect(controller.syncNow).toHaveBeenCalledTimes(1)
  })

  it('切换自动同步开关调用 setEnabled', () => {
    const controller = makeController({ enabled: true })
    render(<DockSyncPanel t={t} controller={controller} />)
    fireEvent.click(screen.getByRole('switch'))
    expect(controller.setEnabled).toHaveBeenCalledWith(false)
  })

  it('未登录时禁用按钮并提示先登录,同步失败展示错误原因', () => {
    const signedOut = makeController({ state: 'signed_out', enabled: true })
    const { unmount } = render(<DockSyncPanel t={t} controller={signedOut} />)
    expect(screen.getByText('登录账号后即可跨设备同步')).toBeTruthy()
    expect((screen.getByRole('button', { name: /立即同步/ }) as HTMLButtonElement).disabled).toBe(true)
    unmount()

    render(
      <DockSyncPanel
        t={t}
        controller={makeController({ state: 'error', errorCode: 'network' })}
      />,
    )
    expect(screen.getByText('网络异常，稍后会自动重试')).toBeTruthy()
  })
})