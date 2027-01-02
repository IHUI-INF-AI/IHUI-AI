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
  /** 是否桌面壳:浏览器端(isDesktop=false)走本地实时语音胶囊开关。 */
  desktop: { value: true },
  peek: vi.fn(
    (
      rect: { left: number; top: number; width: number; height: number },
      env: { instant?: boolean; theme?: 'light' | 'dark' },
    ) =>
      `${env.instant ? 'peek-start-instant' : 'peek-start'}:${Math.round(rect.left)},${Math.round(rect.top)},${Math.round(rect.width)},${Math.round(rect.height)}`,
  ),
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

vi.mock('@/hooks/use-desktop', () => ({
  useTauriIpcReady: () => h.desktop.value,
}))

// 浏览器端点击打开的实时语音胶囊只验开关接线(语音栈本身有独立测试,不在这里加载)。
vi.mock('@/components/chat/realtime-voice-dialog', () => ({
  RealtimeVoiceDialog: ({
    open,
    autoStart,
    onClose,
    onExitComplete,
    showBackgroundWatch,
    anchorRef,
    anchorPlacement,
  }: {
    open: boolean
    autoStart?: boolean
    onClose?: () => void
    onExitComplete?: () => void
    showBackgroundWatch?: boolean
    anchorRef?: unknown
    anchorPlacement?: string
  }) => (
    <div
      data-testid="realtime-voice-dialog-mock"
      data-open={String(open)}
      data-auto-start={String(autoStart)}
      data-show-background-watch={String(showBackgroundWatch)}
      data-has-anchor={String(anchorRef !== undefined)}
      data-anchor-placement={anchorPlacement ?? ''}
      onClick={() => onClose?.()}
    >
      <button
        type="button"
        data-testid="realtime-voice-dialog-exit"
        onClick={(event) => {
          event.stopPropagation()
          onExitComplete?.()
        }}
      />
    </div>
  ),
}))

vi.mock('@/lib/desktop-hud-voice', () => ({
  buildXiaofangPeekAction: h.peek,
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
    h.peek.mockClear()
    h.action.mockResolvedValue(true)
    h.desktop.value = true
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('收起态呈现精修方块与四根声波细条(不再有发光光环/黑圆盘),点击调用 wake 直接开麦交给小方自动化', async () => {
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
    expect(button.querySelector('.xiaofang-entry-bars')).not.toBeNull()
    expect(button.className).not.toContain('rounded-full')
    expect(button.querySelector('.xiaofang-launcher-halo')).toBeNull()
    expect(button.querySelector('.xiaofang-launcher-ping')).toBeNull()
    expect(button.querySelectorAll('.xiaofang-entry-bar')).toHaveLength(4)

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

  it('鼠标悬停停留约 0.14 秒才向桌面壳发 peek-start 唤出真实协作条,离开立即发 peek-cancel', async () => {
    h.state.mockResolvedValue({
      visible: false,
      working: false,
      shortcut: 'Ctrl+Alt+H',
      computerEnabled: true,
    })
    renderLauncher()
    const button = await screen.findByTestId('topbar-xiaofang-launcher')
    await waitFor(() => expect(button.getAttribute('data-auto-ready')).toBe('true'))
    h.action.mockClear()

    fireEvent.pointerEnter(button, { pointerType: 'mouse' })
    await new Promise((resolve) => setTimeout(resolve, 70))
    expect(h.peek).not.toHaveBeenCalled()

    await new Promise((resolve) => setTimeout(resolve, 130))
    await waitFor(() => expect(h.peek).toHaveBeenCalledTimes(1))
    const [rect, env] = h.peek.mock.calls[0]!
    expect(rect).toHaveProperty('width')
    expect(rect).toHaveProperty('height')
    expect(env.instant).toBe(false)
    expect(env.theme).toBe('light')
    await waitFor(() =>
      expect(h.action).toHaveBeenCalledWith(expect.stringMatching(/^peek-start:/)),
    )

    h.action.mockClear()
    fireEvent.pointerLeave(button)
    expect(h.action).toHaveBeenCalledWith('peek-cancel')
  })

  it('鼠标快速扫过顶栏不触发悬停唤出,也不发取消动作', async () => {
    h.state.mockResolvedValue({
      visible: false,
      working: false,
      shortcut: 'Ctrl+Alt+H',
      computerEnabled: true,
    })
    renderLauncher()
    const button = await screen.findByTestId('topbar-xiaofang-launcher')
    await waitFor(() => expect(button.getAttribute('data-auto-ready')).toBe('true'))
    h.action.mockClear()

    fireEvent.pointerEnter(button, { pointerType: 'mouse' })
    fireEvent.pointerLeave(button)
    await new Promise((resolve) => setTimeout(resolve, 190))
    expect(h.peek).not.toHaveBeenCalled()
    expect(h.action).not.toHaveBeenCalled()
  })

  it('减弱动效偏好下悬停仍唤出真实协作条,但要求桌面壳直接落位不播窗口动画', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    )
    h.state.mockResolvedValue({
      visible: false,
      working: false,
      shortcut: 'Ctrl+Alt+H',
      computerEnabled: true,
    })
    renderLauncher()
    const button = await screen.findByTestId('topbar-xiaofang-launcher')
    await waitFor(() => expect(button.getAttribute('data-auto-ready')).toBe('true'))
    h.action.mockClear()

    fireEvent.pointerEnter(button, { pointerType: 'mouse' })
    await waitFor(() => expect(h.peek).toHaveBeenCalledTimes(1), { timeout: 600 })
    const [, env] = h.peek.mock.calls[0]!
    expect(env.instant).toBe(true)
    await waitFor(() =>
      expect(h.action).toHaveBeenCalledWith(expect.stringMatching(/^peek-start-instant:/)),
    )
    fireEvent.pointerLeave(button)
  })

  it('协作条已显示或电脑控制未开启时,悬停不再重复唤出', async () => {
    h.state.mockResolvedValue({
      visible: true,
      working: false,
      shortcut: 'Ctrl+Alt+H',
      computerEnabled: true,
    })
    renderLauncher()
    const button = await screen.findByTestId('topbar-xiaofang-launcher')
    await waitFor(() => expect(button.getAttribute('data-state')).toBe('visible'))
    h.action.mockClear()
    fireEvent.pointerEnter(button, { pointerType: 'mouse' })
    await new Promise((resolve) => setTimeout(resolve, 190))
    expect(h.peek).not.toHaveBeenCalled()
    expect(h.action).not.toHaveBeenCalled()
    cleanup()

    h.state.mockResolvedValue({
      visible: false,
      working: false,
      shortcut: 'Ctrl+Alt+H',
      computerEnabled: false,
    })
    renderLauncher()
    const disabledButton = await screen.findByTestId('topbar-xiaofang-launcher')
    await waitFor(() => expect(disabledButton.getAttribute('data-auto-ready')).toBe('false'))
    fireEvent.pointerEnter(disabledButton, { pointerType: 'mouse' })
    await new Promise((resolve) => setTimeout(resolve, 190))
    expect(h.peek).not.toHaveBeenCalled()
  })

  it('浏览器端(无桌面壳)照常显示:文案不带桌面快捷键,点一下打开实时语音胶囊、再点收起,不调桌面壳动作', async () => {
    h.desktop.value = false
    renderLauncher()
    const button = await screen.findByTestId('topbar-xiaofang-launcher')
    expect(button.getAttribute('aria-label')).toBe('打开小方')
    expect(button.getAttribute('data-state')).toBe('closed')
    expect(button.getAttribute('data-topbar-lead')).toBe('')
    expect(button.querySelector('.xiaofang-entry-bars')).not.toBeNull()
    expect(screen.queryByTestId('realtime-voice-dialog-mock')).toBeNull()

    fireEvent.click(button)
    const dialog = await screen.findByTestId('realtime-voice-dialog-mock')
    // 浏览器端胶囊锚定顶栏小方按钮、向下展开(不固定屏幕底部中间压住内容),展开即自动开麦,并隐藏桌面专属「后台看屏」
    expect(dialog.getAttribute('data-has-anchor')).toBe('true')
    expect(dialog.getAttribute('data-anchor-placement')).toBe('below')
    expect(dialog.getAttribute('data-auto-start')).toBe('true')
    expect(dialog.getAttribute('data-show-background-watch')).toBe('false')
    await waitFor(() => expect(button.getAttribute('data-state')).toBe('visible'))
    expect(button.getAttribute('aria-label')).toBe('隐藏小方')
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(h.action).not.toHaveBeenCalled()
    expect(h.state).not.toHaveBeenCalled()

    fireEvent.click(button)
    await waitFor(() => expect(dialog.getAttribute('data-open')).toBe('false'))
    await waitFor(() => expect(button.getAttribute('data-state')).toBe('closed'))
    // 关闭时先留着胶囊播收回动画(不立即卸载),动画播完 onExitComplete 才真正卸载
    expect(screen.getByTestId('realtime-voice-dialog-mock')).toBe(dialog)
    fireEvent.click(screen.getByTestId('realtime-voice-dialog-exit'))
    await waitFor(() => expect(screen.queryByTestId('realtime-voice-dialog-mock')).toBeNull())
  })

  it('浏览器端胶囊展开后点击页面其他区域自动收回,再次点开可重新挂载', async () => {
    h.desktop.value = false
    renderLauncher()
    const button = await screen.findByTestId('topbar-xiaofang-launcher')
    fireEvent.click(button)
    const dialog = await screen.findByTestId('realtime-voice-dialog-mock')
    expect(dialog.getAttribute('data-open')).toBe('true')

    fireEvent.pointerDown(document.body)
    await waitFor(() => expect(dialog.getAttribute('data-open')).toBe('false'))
    expect(button.getAttribute('data-state')).toBe('closed')
    fireEvent.click(screen.getByTestId('realtime-voice-dialog-exit'))
    await waitFor(() => expect(screen.queryByTestId('realtime-voice-dialog-mock')).toBeNull())

    fireEvent.click(button)
    const reopened = await screen.findByTestId('realtime-voice-dialog-mock')
    expect(reopened.getAttribute('data-open')).toBe('true')
    expect(reopened.getAttribute('data-auto-start')).toBe('true')
  })

  it('浏览器端悬停不向桌面壳发 peek-start(没有 HUD 可唤)', async () => {
    h.desktop.value = false
    renderLauncher()
    const button = await screen.findByTestId('topbar-xiaofang-launcher')
    fireEvent.pointerEnter(button, { pointerType: 'mouse' })
    await new Promise((resolve) => setTimeout(resolve, 190))
    expect(h.peek).not.toHaveBeenCalled()
    expect(h.action).not.toHaveBeenCalled()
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
