// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { TooltipProvider } from '@radix-ui/react-tooltip'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  state: vi.fn(),
  toggle: vi.fn(),
  action: vi.fn(),
}))

const LABELS: Record<string, string> = {
  desktopSkydiveOpen: '打开 Skydive',
  desktopSkydiveHide: '隐藏 Skydive',
  desktopSkydiveLauncherStop: '停止 Skydive',
}

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => LABELS[key] ?? key,
}))

vi.mock('@/lib/desktop-hud-voice', () => ({
  getDesktopSkydiveLauncherState: h.state,
  toggleDesktopSkydiveLauncher: h.toggle,
  runDesktopHudAction: h.action,
}))

import { SkydiveLauncher } from '../SkydiveLauncher'

function renderLauncher() {
  return render(
    <TooltipProvider>
      <SkydiveLauncher />
    </TooltipProvider>,
  )
}

describe('顶栏 Skydive 启动钮(桌面端搜索按钮前面第一个)', () => {
  beforeEach(() => {
    h.state.mockReset()
    h.toggle.mockReset()
    h.action.mockReset()
    h.action.mockResolvedValue(true)
  })

  afterEach(() => cleanup())

  it('收起态显示打开文案与快捷键,点击只切换协作条', async () => {
    h.state.mockResolvedValue({ visible: false, working: false, shortcut: 'Ctrl+Alt+Space' })
    h.toggle.mockResolvedValue({ visible: true, working: false, shortcut: 'Ctrl+Alt+Space' })
    renderLauncher()
    const button = await screen.findByTestId('topbar-skydive-launcher')
    expect(button.getAttribute('data-topbar-lead')).toBe('')
    await waitFor(() =>
      expect(button.getAttribute('aria-label')).toBe('打开 Skydive · Ctrl+Alt+Space'),
    )
    expect(button.getAttribute('data-state')).toBe('closed')
    expect(button.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(button)
    await waitFor(() => expect(button.getAttribute('data-state')).toBe('visible'))
    expect(h.toggle).toHaveBeenCalledTimes(1)
    expect(button.getAttribute('aria-label')).toBe('隐藏 Skydive · Ctrl+Alt+Space')
    expect(button.getAttribute('aria-expanded')).toBe('true')
  })

  it('工作中显示停止文案,点击调用 stop 而不是 toggle', async () => {
    h.state.mockResolvedValue({ visible: true, working: true, shortcut: 'Ctrl+Alt+H' })
    renderLauncher()
    const button = await screen.findByTestId('topbar-skydive-launcher')
    expect(button.getAttribute('data-topbar-lead')).toBe('')
    await waitFor(() => expect(button.getAttribute('data-state')).toBe('working'))
    expect(button.getAttribute('aria-label')).toBe('停止 Skydive · Ctrl+Alt+H')
    expect(button.getAttribute('aria-expanded')).toBeNull()

    fireEvent.click(button)
    await waitFor(() => expect(h.action).toHaveBeenCalledWith('stop'))
    expect(h.toggle).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
