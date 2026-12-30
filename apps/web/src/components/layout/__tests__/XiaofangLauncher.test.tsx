// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { TooltipProvider } from '@radix-ui/react-tooltip'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  state: vi.fn(),
  toggle: vi.fn(),
  action: vi.fn(),
}))

const LABELS: Record<string, string> = {
  desktopXiaofangOpen: '打开小方',
  desktopXiaofangHide: '隐藏小方',
  desktopXiaofangLauncherStop: '停止小方',
  desktopXiaofangSettings: '桌面操控设置',
}

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => LABELS[key] ?? key,
}))

vi.mock('@/lib/desktop-hud-voice', () => ({
  getDesktopXiaofangLauncherState: h.state,
  toggleDesktopXiaofangLauncher: h.toggle,
  runDesktopHudAction: h.action,
}))

import { XiaofangLauncher } from '../XiaofangLauncher'

function renderLauncher() {
  return render(
    <TooltipProvider>
      <XiaofangLauncher />
    </TooltipProvider>,
  )
}

describe('顶栏 Xiaofang 启动钮(桌面端搜索按钮前面第一个)', () => {
  beforeEach(() => {
    h.state.mockReset()
    h.toggle.mockReset()
    h.action.mockReset()
    h.action.mockResolvedValue(true)
  })

  afterEach(() => cleanup())

  it('收起态呈现动效核心,点击调用 wake 直接开麦交给小方自动化', async () => {
    h.state.mockResolvedValue({
      visible: false,
      working: false,
      shortcut: 'Ctrl+Alt+Space',
      computerEnabled: true,
    })
    renderLauncher()
    const button = await screen.findByTestId('topbar-xiaofang-launcher')
    expect(button.getAttribute('data-topbar-lead')).toBe('')
    await waitFor(() => expect(button.getAttribute('aria-label')).toBe('打开小方 · Ctrl+Alt+Space'))
    expect(button.getAttribute('data-state')).toBe('closed')
    expect(button.getAttribute('data-auto-ready')).toBe('true')
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(button.querySelector('.xiaofang-launcher-halo')).not.toBeNull()
    expect(button.querySelectorAll('.xiaofang-bar')).toHaveLength(4)

    fireEvent.click(button)
    await waitFor(() => expect(button.getAttribute('data-state')).toBe('visible'))
    expect(h.action).toHaveBeenCalledWith('wake')
    expect(h.toggle).not.toHaveBeenCalled()
    expect(button.getAttribute('aria-label')).toBe('隐藏小方 · Ctrl+Alt+Space')
    expect(button.getAttribute('aria-expanded')).toBe('true')
  })

  it('电脑控制未开启时点击先打开本机桌面操控设置,不直接绕过安全开关', async () => {
    h.state.mockResolvedValue({
      visible: false,
      working: false,
      shortcut: 'Ctrl+Alt+H',
      computerEnabled: false,
    })
    renderLauncher()
    const button = await screen.findByTestId('topbar-xiaofang-launcher')
    await waitFor(() => expect(button.getAttribute('aria-label')).toBe('桌面操控设置'))
    expect(button.getAttribute('data-auto-ready')).toBe('false')

    fireEvent.click(button)
    await waitFor(() => expect(h.action).toHaveBeenCalledWith('settings'))
    expect(h.action).not.toHaveBeenCalledWith('wake')
    expect(h.toggle).not.toHaveBeenCalled()
  })

  it('可见态点击收起协作条,旧壳不认 wake 时回退到 toggle 不丢入口', async () => {
    h.state.mockResolvedValue({
      visible: false,
      working: false,
      shortcut: 'Ctrl+Alt+Space',
      computerEnabled: true,
    })
    h.action.mockResolvedValue(false)
    h.toggle.mockResolvedValue({
      visible: true,
      working: false,
      shortcut: 'Ctrl+Alt+Space',
      computerEnabled: true,
    })
    renderLauncher()
    const button = await screen.findByTestId('topbar-xiaofang-launcher')
    await waitFor(() => expect(button.getAttribute('data-state')).toBe('closed'))
    fireEvent.click(button)
    await waitFor(() => expect(button.getAttribute('data-state')).toBe('visible'))
    expect(h.action).toHaveBeenCalledWith('wake')
    expect(h.toggle).toHaveBeenCalledTimes(1)

    h.state.mockResolvedValue({
      visible: true,
      working: false,
      shortcut: 'Ctrl+Alt+Space',
      computerEnabled: true,
    })
    h.toggle.mockResolvedValue({
      visible: false,
      working: false,
      shortcut: 'Ctrl+Alt+Space',
      computerEnabled: true,
    })
    fireEvent.click(button)
    await waitFor(() => expect(button.getAttribute('data-state')).toBe('closed'))
    expect(h.toggle).toHaveBeenCalledTimes(2)
  })

  it('工作中显示停止文案,点击调用 stop 而不是 toggle', async () => {
    h.state.mockResolvedValue({ visible: true, working: true, shortcut: 'Ctrl+Alt+H' })
    renderLauncher()
    const button = await screen.findByTestId('topbar-xiaofang-launcher')
    expect(button.getAttribute('data-topbar-lead')).toBe('')
    await waitFor(() => expect(button.getAttribute('data-state')).toBe('working'))
    expect(button.getAttribute('aria-label')).toBe('停止小方 · Ctrl+Alt+H')
    expect(button.getAttribute('aria-expanded')).toBeNull()

    fireEvent.click(button)
    await waitFor(() => expect(h.action).toHaveBeenCalledWith('stop'))
    expect(h.toggle).not.toHaveBeenCalled()
  })

  it('Web/RN/小程序五语言界面统一使用小方/Xiaofang,不混入英文别名', () => {
    const expected: Record<string, string> = {
      'zh-CN': '小方',
      'zh-TW': '小方',
      en: 'Xiaofang',
      ja: 'Xiaofang',
      ko: 'Xiaofang',
    }
    let repoRoot = process.cwd()
    while (!existsSync(resolve(repoRoot, 'packages/i18n/messages/web/en.json'))) {
      const parent = dirname(repoRoot)
      if (parent === repoRoot) break
      repoRoot = parent
    }
    for (const [locale, brand] of Object.entries(expected)) {
      const file = resolve(repoRoot, 'packages/i18n/messages/web', `${locale}.json`)
      const messages = JSON.parse(readFileSync(file, 'utf8')) as {
        nav?: Record<string, string>
        shortcutHelp?: { desc?: Record<string, string> }
      }
      for (const key of [
        'desktopXiaofangOpen',
        'desktopXiaofangHide',
        'desktopXiaofangLauncherStop',
      ]) {
        const value = messages.nav?.[key] ?? ''
        expect(value, `${locale} ${key}`).toContain(brand)
        expect(value, `${locale} ${key}`).not.toMatch(/\bdive\b/i)
      }
      const shortcut = messages.shortcutHelp?.desc?.ctrlAltH ?? ''
      expect(shortcut, `${locale} shortcutHelp`).toContain(brand)
      expect(shortcut, `${locale} shortcutHelp`).not.toMatch(/\bdive\b/i)
    }
    for (const scope of ['mobile-rn', 'miniapp-taro']) {
      for (const [locale, brand] of Object.entries(expected)) {
        const file = resolve(repoRoot, 'packages/i18n/messages', scope, `${locale}.json`)
        const messages = JSON.parse(readFileSync(file, 'utf8')) as {
          ia?: Record<string, string>
        }
        for (const key of ['badge', 'greeting']) {
          const value = messages.ia?.[key] ?? ''
          expect(value, `${scope} ${locale} ia.${key}`).toContain(brand)
          expect(value, `${scope} ${locale} ia.${key}`).not.toMatch(/\bdive\b/i)
        }
      }
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
