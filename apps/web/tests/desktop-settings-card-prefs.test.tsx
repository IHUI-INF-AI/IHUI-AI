// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * DesktopSettingsCard 的偏好控件交付面(2026-09-28 立)。
 *
 * 这里只测**卡片这一层**的五件事(宿主行为归 tests/use-desktop-desktop-prefs.test.ts):
 * 1. 关掉「显示托盘图标」时,发出去的 patch **只有那一项**;
 * 2. `showTrayIcon=false` 时「隐藏到托盘」一档按不下去并给一行原因(不是从界面上抹掉);
 * 3. 写失败必须点名 `desktopSaveFailed`,成功点名 `desktopSaved` —— 保存失败静默是这一族
 *    最常见的"看起来改了、其实没改";
 * 4. 底部那句说明按**有效档位**换措辞(三种),而不是永远写着"会最小化到托盘";
 * 5. 整卡不再留硬编码中文(本次把此前 47 处中文一并收进取词)。
 *
 * `useDesktop` / `next-intl` / `sonner` 都换成可控桩:取词桩直接回 key,所以本测试与语言包的
 * 落地进度无关(键还没加时它照样能判"有没有走 i18n")。
 * 注:mock 工厂里只引用**函数声明**(整体提升),不引用后面的 `const` —— 工厂会在导入阶段就被
 * 跑一次,那时 const 还在 TDZ 里(本仓 use-desktop-ipc-injection.test.ts 同一套形状)。
 */
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const updateDesktopPrefsMock = vi.fn()
const toastMock = { success: vi.fn(), error: vi.fn() }
/** 宿主回读结果:boolean = 切换后真实状态,null = 本次没改成 */
let autostartOutcome: boolean | null = true

vi.mock('next-intl', () => ({
  useTranslations: (ns: string) => (key: string) => `${ns}.${key}`,
}))

vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastMock.success(...args),
    error: (...args: unknown[]) => toastMock.error(...args),
  },
}))

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }))
vi.mock('@/lib/tauri-bridge', () => ({
  isTauri: () => false,
  getLocalizedAppName: () => 'IHUI AI',
  // 2026-12-15:卡片新增「默认浏览器」行(原托盘固定项迁来),读状态与拉起系统设置都可有可无 ——
  // 本文件测的是偏好控件,这一行返回"未知 + 未默认"即可,不让它参与断言。
  getDefaultBrowserStatus: async () => null,
  openDefaultBrowserSettings: async () => false,
  setHomeWallpaperMode: async () => undefined,
}))

// 关闭询问弹窗那套监听在 useDesktop 桩下没有宿主,挂它只会让本测试多一层无关副作用
vi.mock('@/components/common/CloseChoiceDialog', () => ({ CloseChoiceDialog: () => null }))

vi.mock('@/hooks/use-desktop', () => ({
  useDesktop: () => hookState(),
}))

/** 宿主回什么就落什么:卡片只读返回值,不参与裁定 */
let currentPrefs = hostPrefs()
/** 这台机器的桌面端有没有这套偏好命令(旧安装器 = false) */
let prefsSupported = true

/** 整体提升的函数声明:mock 工厂在导入阶段就会被调用,那时下面的 const 还没初始化 */
function hostPrefs(over: Record<string, unknown> = {}) {
  return {
    showTrayIcon: true,
    closeBehavior: 'ask',
    launchMinimized: false,
    traySingleClick: 'menu',
    unreadBadge: true,
    trayMenuItems: ['new_chat', 'show', 'hide', 'theme', 'settings', 'update', 'quit'],
    keepAwake: false,
    ...over,
  }
}

function hookState() {
  return {
    isDesktop: true,
    appInfo: { name: 'IHUI AI', version: '1.2.3', platform: 'windows' },
    isMaximized: false,
    autostartEnabled: false,
    autostartBusy: false,
    trayAlwaysVisible: true,
    loading: false,
    desktopPrefsLoading: false,
    desktopPrefsSupported: prefsSupported,
    desktopPrefs: currentPrefs,
    toggleAutostart: vi.fn(async () => autostartOutcome),
    toggleTrayAlwaysVisible: vi.fn(async () => true),
    updateDesktopPrefs: (patch: Record<string, unknown>) => updateDesktopPrefsMock(patch),
    resetWindow: vi.fn(async () => {}),
    notify: vi.fn(async () => {}),
    minimize: vi.fn(async () => {}),
    toggleMaximize: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
  }
}

import { DesktopSettingsCard } from '../app/(main)/settings/DesktopSettingsCard'

async function toggleShowTrayIcon() {
  fireEvent.click(screen.getByRole('switch', { name: 'settings.desktopShowTrayTitle' }))
  await waitFor(() => expect(updateDesktopPrefsMock).toHaveBeenCalled())
}

beforeEach(() => {
  updateDesktopPrefsMock.mockReset()
  toastMock.success.mockReset()
  toastMock.error.mockReset()
  currentPrefs = hostPrefs()
  prefsSupported = true
  autostartOutcome = true
  cleanup()
})

describe('DesktopSettingsCard — 托盘图标与关闭行为', () => {
  it('关托盘图标:patch 只带那一项,成功后提示 desktopSaved', async () => {
    updateDesktopPrefsMock.mockImplementation(async () => {
      currentPrefs = hostPrefs({ showTrayIcon: false, closeBehavior: 'quit' })
      return currentPrefs
    })
    render(<DesktopSettingsCard />)
    await toggleShowTrayIcon()

    expect(updateDesktopPrefsMock).toHaveBeenCalledWith({ showTrayIcon: false })
    expect(toastMock.success).toHaveBeenCalledWith('settings.desktopSaved')
    expect(toastMock.error).not.toHaveBeenCalled()
  })

  it('showTrayIcon=false ⇒「隐藏到托盘」按不下去且给一行原因(不是把档位藏掉)', () => {
    currentPrefs = hostPrefs({ showTrayIcon: false, closeBehavior: 'quit' })
    render(<DesktopSettingsCard />)
    const hideOption = screen.getByRole('button', { name: 'settings.desktopCloseHide' })
    expect((hideOption as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText('settings.desktopCloseDisabledHint')).toBeTruthy()
    // 其余档位仍在:藏掉档位会让人以为设置丢了
    expect(screen.getByRole('button', { name: 'settings.desktopCloseAsk' })).toBeTruthy()
  })

  it('写失败 ⇒ 点名 desktopSaveFailed,不谎报已保存', async () => {
    updateDesktopPrefsMock.mockResolvedValue(null)
    render(<DesktopSettingsCard />)
    await toggleShowTrayIcon()
    await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('settings.desktopSaveFailed'))
    expect(toastMock.success).not.toHaveBeenCalled()
  })

  it('底部那句说明按有效档位换措辞(ask / quit 两种各测一次)', () => {
    const { unmount } = render(<DesktopSettingsCard />)
    expect(screen.getByText('settings.desktopCloseNoteAsk')).toBeTruthy()
    expect(screen.queryByText('settings.desktopCloseNoteQuit')).toBeNull()
    unmount()

    currentPrefs = hostPrefs({ showTrayIcon: false, closeBehavior: 'quit' })
    render(<DesktopSettingsCard />)
    expect(screen.getByText('settings.desktopCloseNoteQuit')).toBeTruthy()
    expect(screen.queryByText('settings.desktopCloseNoteAsk')).toBeNull()
  })

  it('整卡文案一律走 settings 取词(不留一处硬编码中文)', () => {
    render(<DesktopSettingsCard />)
    expect(document.body.textContent ?? '').not.toMatch(/[一-龥]/)
  })

  it('Keep awake 开关:关闭态点一下只发 keepAwake:true,成功后提示 desktopSaved', async () => {
    updateDesktopPrefsMock.mockImplementation(async (patch: Record<string, unknown>) => {
      currentPrefs = hostPrefs({ keepAwake: true, ...patch })
      return currentPrefs
    })
    render(<DesktopSettingsCard />)
    const row = screen.getByRole('switch', { name: 'settings.desktopKeepAwakeTitle' })
    expect((row as HTMLButtonElement).getAttribute('aria-checked')).toBe('false')
    fireEvent.click(row)
    await waitFor(() => expect(updateDesktopPrefsMock).toHaveBeenCalledWith({ keepAwake: true }))
    await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('settings.desktopSaved'))
  })
})

/**
 * 开机自启的提示语只认宿主回读(2026-12-14 立)。
 *
 * 钉的是"点了就报成功"这一型:enable 抛错(旧客户端无此命令 / 注册表被组策略拦)时,
 * 此前 SwitchRow 立即弹「已启用开机自启」,用户以为开好了,开机却没起来。
 */
describe('DesktopSettingsCard — 开机自启提示只认回读', () => {
  it('回读=开启 ⇒ 提示 desktopAutostartOn', async () => {
    autostartOutcome = true
    render(<DesktopSettingsCard />)
    fireEvent.click(screen.getByRole('switch', { name: 'settings.desktopAutostartTitle' }))
    await waitFor(() =>
      expect(toastMock.success).toHaveBeenCalledWith('settings.desktopAutostartOn'),
    )
    expect(toastMock.error).not.toHaveBeenCalled()
  })

  it('回读=关闭(开了却被系统回滚)⇒ 按真实状态提示 desktopAutostartOff', async () => {
    autostartOutcome = false
    render(<DesktopSettingsCard />)
    fireEvent.click(screen.getByRole('switch', { name: 'settings.desktopAutostartTitle' }))
    await waitFor(() =>
      expect(toastMock.success).toHaveBeenCalledWith('settings.desktopAutostartOff'),
    )
    expect(toastMock.error).not.toHaveBeenCalled()
  })

  it('切换失败 ⇒ 点名 desktopAutostartFailed,不谎报已启用', async () => {
    autostartOutcome = null
    render(<DesktopSettingsCard />)
    fireEvent.click(screen.getByRole('switch', { name: 'settings.desktopAutostartTitle' }))
    await waitFor(() =>
      expect(toastMock.error).toHaveBeenCalledWith('settings.desktopAutostartFailed'),
    )
    expect(toastMock.success).not.toHaveBeenCalled()
  })
})

/**
 * 旧安装器(没有 get_desktop_prefs 这条命令)下的卡片形态(2026-09-28 立)。
 *
 * 钉的是"读不到当成读到了"这一型:宿主要不到偏好时,把本地默认档摆出去冒充现状,
 * 用户拨完什么也不会发生(表现就是"设置无效"而零提示)。必须改成明说需要更新版本,
 * 并且**连同步开关一起不给** —— 同步开着却无法落回本机,比没有同步更糟。
 */
describe('DesktopSettingsCard — 宿主不支持这套偏好时(旧安装器)', () => {
  it('六行与同步行都不出现,只给一行"需要更新桌面端版本"', () => {
    prefsSupported = false
    render(<DesktopSettingsCard />)
    expect(screen.getByText('settings.desktopPrefsUnsupported')).toBeTruthy()
    expect(screen.queryByRole('switch', { name: 'settings.desktopShowTrayTitle' })).toBeNull()
    expect(screen.queryByRole('switch', { name: 'settings.desktopSyncTitle' })).toBeNull()
  })

  it('反向对照:supported=true 时这两行照旧出现(不得把早退写成整卡消失)', () => {
    prefsSupported = true
    render(<DesktopSettingsCard />)
    expect(screen.queryByText('settings.desktopPrefsUnsupported')).toBeNull()
    expect(screen.getByRole('switch', { name: 'settings.desktopShowTrayTitle' })).toBeTruthy()
    expect(screen.getByRole('switch', { name: 'settings.desktopSyncTitle' })).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
