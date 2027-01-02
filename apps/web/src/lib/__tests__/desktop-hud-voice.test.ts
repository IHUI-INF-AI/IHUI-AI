// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'

const { listenMock, invokeMock, isTauriMock } = vi.hoisted(() => ({
  listenMock: vi.fn(),
  invokeMock: vi.fn(),
  isTauriMock: vi.fn(),
}))

vi.mock('@tauri-apps/api/event', () => ({ listen: listenMock }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: invokeMock }))
vi.mock('@/lib/api-base-url', () => ({ isTauriRuntime: isTauriMock }))

import {
  MAX_DESKTOP_WATCH_DISPLAYS,
  buildXiaofangPeekAction,
  captureDesktopWatchFrame,
  getDesktopXiaofangLauncherState,
  nextDesktopWatchDisplayIndex,
  onDesktopHudVoiceQuickMatch,
  onDesktopHudVoiceText,
  onDesktopHudVoiceWake,
  startDesktopBackgroundWatch,
  stopDesktopBackgroundWatch,
  syncDesktopHudVoice,
  takeDesktopBackgroundWatchFrame,
  toggleDesktopXiaofangLauncher,
  touchDesktopBackgroundWatch,
} from '@/lib/desktop-hud-voice'

describe('HUD 本地口令命中事件桥', () => {
  beforeEach(() => {
    listenMock.mockReset()
    invokeMock.mockReset().mockResolvedValue({ ok: true })
    isTauriMock.mockReset().mockReturnValue(true)
  })

  it('桌面壳下订阅原生事件并在触发时回调,返回清理函数', async () => {
    const unlisten = vi.fn()
    let captured: (() => void) | null = null
    listenMock.mockImplementation(async (_event: string, handler: () => void) => {
      captured = handler
      return unlisten
    })
    const onMatch = vi.fn()
    const off = await onDesktopHudVoiceQuickMatch(onMatch)
    expect(listenMock).toHaveBeenCalledWith('desktop-hud-voice-quick-match', expect.any(Function))
    ;(captured as (() => void) | null)?.()
    expect(onMatch).toHaveBeenCalledTimes(1)
    off()
    expect(unlisten).toHaveBeenCalledTimes(1)
  })

  it('订阅 HUD 文字事件并过滤空白内容', async () => {
    const unlisten = vi.fn()
    let captured: ((event: { payload?: { text?: string } }) => void) | null = null
    listenMock.mockImplementation(
      async (_event: string, handler: (event: { payload?: { text?: string } }) => void) => {
        captured = handler
        return unlisten
      },
    )
    const onText = vi.fn()
    const off = await onDesktopHudVoiceText(onText)
    expect(listenMock).toHaveBeenCalledWith('desktop-hud-voice-text', expect.any(Function))
    ;(captured as ((event: { payload?: { text?: string } }) => void) | null)?.({ payload: { text: '  把三条要点整理成待办 \n' } })
    expect(onText).toHaveBeenCalledWith('把三条要点整理成待办')
    ;(captured as ((event: { payload?: { text?: string } }) => void) | null)?.({ payload: { text: '   ' } })
    ;(captured as ((event: { payload?: { text?: string } }) => void) | null)?.({ payload: {} })
    expect(onText).toHaveBeenCalledTimes(1)
    off()
    expect(unlisten).toHaveBeenCalledTimes(1)
  })

  it('普通浏览器或事件桥失败时静默返回空清理函数', async () => {
    isTauriMock.mockReturnValue(false)
    const off = await onDesktopHudVoiceQuickMatch(() => undefined)
    off()
    expect(listenMock).not.toHaveBeenCalled()

    isTauriMock.mockReturnValue(true)
    listenMock.mockRejectedValueOnce(new Error('no event bridge'))
    const off2 = await onDesktopHudVoiceQuickMatch(() => undefined)
    expect(typeof off2).toBe('function')
  })

  it('订阅 HUD 唤醒事件并在触发时回调', async () => {
    const unlisten = vi.fn()
    let captured: (() => void) | null = null
    listenMock.mockImplementation(async (_event: string, handler: () => void) => {
      captured = handler
      return unlisten
    })
    const onWake = vi.fn()
    const off = await onDesktopHudVoiceWake(onWake)
    expect(listenMock).toHaveBeenCalledWith('desktop-hud-voice-wake', expect.any(Function))
    ;(captured as (() => void) | null)?.()
    expect(onWake).toHaveBeenCalledTimes(1)
    off()
    expect(unlisten).toHaveBeenCalledTimes(1)
  })

  it('启动钮状态读取 launcher-status 并解析可见/工作/快捷键/电脑控制开关', async () => {
    invokeMock.mockResolvedValueOnce({
      ok: true,
      visible: true,
      working: false,
      settings: { hudShortcut: 'Ctrl+Shift+Space' },
      computer: { enabled: true },
    })
    await expect(getDesktopXiaofangLauncherState()).resolves.toEqual({
      visible: true,
      working: false,
      shortcut: 'Ctrl+Shift+Space',
      computerEnabled: true,
    })
    expect(invokeMock).toHaveBeenCalledWith('desktop_hud_action', { action: 'launcher-status' })
  })

  it('启动钮状态在电脑控制关闭时如实返回 false,旧壳缺少 computer 字段时按可用处理', async () => {
    invokeMock.mockResolvedValueOnce({
      ok: true,
      visible: false,
      working: false,
      computer: { enabled: false },
    })
    await expect(getDesktopXiaofangLauncherState()).resolves.toEqual({
      visible: false,
      working: false,
      shortcut: 'Ctrl+Alt+H',
      computerEnabled: false,
    })
    invokeMock.mockResolvedValueOnce({ ok: true, visible: false, working: false })
    await expect(getDesktopXiaofangLauncherState()).resolves.toEqual({
      visible: false,
      working: false,
      shortcut: 'Ctrl+Alt+H',
      computerEnabled: true,
    })
  })

  it('启动钮切换调用 toggle,不直接发 wake 自动开麦', async () => {
    invokeMock.mockResolvedValueOnce({
      ok: true,
      visible: true,
      working: false,
      hudShortcut: 'Ctrl+Alt+Space',
    })
    await expect(toggleDesktopXiaofangLauncher()).resolves.toEqual({
      visible: true,
      working: false,
      shortcut: 'Ctrl+Alt+Space',
      computerEnabled: true,
    })
    expect(invokeMock).toHaveBeenCalledWith('desktop_hud_action', { action: 'toggle' })
    expect(invokeMock).not.toHaveBeenCalledWith('desktop_hud_action', { action: 'wake' })
  })

  it('旧桌面壳或异常响应时启动钮状态静默返回 null', async () => {
    invokeMock.mockResolvedValueOnce({ ok: true })
    await expect(getDesktopXiaofangLauncherState()).resolves.toBeNull()
    invokeMock.mockRejectedValueOnce(new Error('unsupported action'))
    await expect(toggleDesktopXiaofangLauncher()).resolves.toBeNull()
  })

  it('syncDesktopHudVoice 把持续看屏状态与当前前台窗口一并传给桌面壳', async () => {
    await syncDesktopHudVoice('listening', 0.4, '看屏', { enabled: true, focusWindow: '记事本' })
    expect(invokeMock).toHaveBeenCalledWith('desktop_hud_voice_update', {
      state: 'listening',
      volume: 0.4,
      caption: '看屏',
      screenWatching: true,
      screenFocusWindow: '记事本',
    })
    await syncDesktopHudVoice('listening', 0.4, '看屏', { enabled: false, focusWindow: '残留窗口' })
    expect(invokeMock).toHaveBeenLastCalledWith('desktop_hud_voice_update', {
      state: 'listening',
      volume: 0.4,
      caption: '看屏',
      screenWatching: false,
      screenFocusWindow: '',
    })
    await syncDesktopHudVoice('idle', 0, '', {
      enabled: true,
      focusWindow: '记事本',
      background: true,
    })
    expect(invokeMock).toHaveBeenLastCalledWith('desktop_hud_voice_update', {
      state: 'idle',
      volume: 0,
      caption: '',
      backgroundWatching: true,
      screenWatching: true,
      screenFocusWindow: '记事本',
    })
  })

  it('captureDesktopWatchFrame 经 HUD 窄桥取变化帧并转成 PNG data URL', async () => {
    invokeMock.mockResolvedValueOnce({
      screenshot: 'AAAA',
      displayIndex: 1,
      changedRatio: 0.32,
      displays: [{ index: 0 }, { index: 1 }],
    })
    await expect(captureDesktopWatchFrame()).resolves.toEqual({
      changed: true,
      image: 'data:image/png;base64,AAAA',
      displayIndex: 1,
      changedRatio: 0.32,
      displayCount: 2,
    })
    expect(invokeMock).toHaveBeenLastCalledWith('desktop_hud_action', { action: 'watch-frame' })

    invokeMock.mockResolvedValueOnce({
      screenshot: null,
      changed: false,
      changedRatio: 0,
      displayIndex: 0,
      displays: [{ index: 0 }, { index: 1 }],
    })
    await expect(captureDesktopWatchFrame(2)).resolves.toEqual({
      changed: false,
      displayIndex: 0,
      displayCount: 2,
    })
    expect(invokeMock).toHaveBeenLastCalledWith('desktop_hud_action', {
      action: 'watch-frame:2',
    })

    invokeMock.mockRejectedValueOnce(new Error('not ready'))
    await expect(captureDesktopWatchFrame(1)).resolves.toBeNull()
  })

  it('原生后台看屏引擎动作经既有 HUD 窄桥提交并解析数字 displayCount 与状态', async () => {
    invokeMock.mockResolvedValueOnce({
      active: true,
      queuedFrames: 0,
      displayCount: 2,
      activeCaptures: 2,
      streamMode: true,
      sampleFps: 9.8,
      drainedFrames: 42,
      captures: 1,
      changedFrames: 0,
      privacyPaused: false,
    })
    await expect(startDesktopBackgroundWatch('wc_test-1')).resolves.toEqual({
      active: true,
      privacyPaused: false,
      queuedFrames: 0,
      displayCount: 2,
      captures: 1,
      changedFrames: 0,
      streamMode: true,
      sampleFps: 9.8,
      drainedFrames: 42,
      activeCaptures: 2,
    })
    expect(invokeMock).toHaveBeenLastCalledWith('desktop_hud_action', {
      action: 'watch-engine:start:wc_test-1',
    })

    invokeMock.mockResolvedValueOnce({
      screenshot: 'AAAA',
      displayIndex: 1,
      changedRatio: 0.5,
      displayCount: 2,
    })
    await expect(takeDesktopBackgroundWatchFrame()).resolves.toEqual({
      changed: true,
      image: 'data:image/png;base64,AAAA',
      displayIndex: 1,
      changedRatio: 0.5,
      displayCount: 2,
    })
    expect(invokeMock).toHaveBeenLastCalledWith('desktop_hud_action', {
      action: 'watch-engine:next',
    })

    invokeMock.mockResolvedValueOnce({ changed: false, displayIndex: 0, displayCount: 2 })
    await expect(takeDesktopBackgroundWatchFrame(0)).resolves.toEqual({
      changed: false,
      displayIndex: 0,
      displayCount: 2,
    })
    expect(invokeMock).toHaveBeenLastCalledWith('desktop_hud_action', {
      action: 'watch-engine:next:0',
    })

    invokeMock.mockResolvedValueOnce({ active: false, queuedFrames: 0, displayCount: 0 })
    await expect(stopDesktopBackgroundWatch()).resolves.toMatchObject({ active: false })
    expect(invokeMock).toHaveBeenLastCalledWith('desktop_hud_action', {
      action: 'watch-engine:stop',
    })

    invokeMock.mockResolvedValueOnce({
      active: true,
      queuedFrames: 1,
      displayCount: 1,
      streamMode: true,
    })
    await expect(touchDesktopBackgroundWatch()).resolves.toMatchObject({
      active: true,
      queuedFrames: 1,
      streamMode: true,
    })
    expect(invokeMock).toHaveBeenLastCalledWith('desktop_hud_action', {
      action: 'watch-engine:touch',
    })

    invokeMock.mockResolvedValueOnce({ unexpected: true })
    await expect(startDesktopBackgroundWatch('bad id')).resolves.toBeNull()
    expect(invokeMock).toHaveBeenLastCalledWith('desktop_hud_action', {
      action: 'watch-engine:start',
    })
  })

  it('原生引擎失活标记在空帧与变化帧里都原样保留，供网页层限流重拉', async () => {
    invokeMock.mockResolvedValueOnce({
      screenshot: null,
      changed: false,
      displayIndex: 0,
      displayCount: 2,
      engine: true,
      engineActive: false,
    })
    await expect(takeDesktopBackgroundWatchFrame(0)).resolves.toEqual({
      changed: false,
      displayIndex: 0,
      displayCount: 2,
      engineActive: false,
    })

    invokeMock.mockResolvedValueOnce({
      screenshot: 'BBBB',
      changed: true,
      changedRatio: 0.2,
      displayIndex: 0,
      displayCount: 1,
      engine: true,
      engineActive: false,
    })
    await expect(takeDesktopBackgroundWatchFrame()).resolves.toEqual({
      changed: true,
      image: 'data:image/png;base64,BBBB',
      displayIndex: 0,
      changedRatio: 0.2,
      displayCount: 1,
      engineActive: false,
    })
  })

  it('多屏轮询按活动屏序号循环且单屏/旧壳保持跟随前台', () => {
    expect(MAX_DESKTOP_WATCH_DISPLAYS).toBe(16)
    expect(nextDesktopWatchDisplayIndex(1, 2)).toBe(0)
    expect(nextDesktopWatchDisplayIndex(0, 2)).toBe(1)
    expect(nextDesktopWatchDisplayIndex(undefined, 2)).toBe(1)
    expect(nextDesktopWatchDisplayIndex(3, 9)).toBe(4)
    expect(nextDesktopWatchDisplayIndex(15, 16)).toBe(0)
    expect(nextDesktopWatchDisplayIndex(3, 20)).toBe(4)
    expect(nextDesktopWatchDisplayIndex(1, 1)).toBeUndefined()
    expect(nextDesktopWatchDisplayIndex(1, undefined)).toBeUndefined()
  })

  it('30fps 视频流模式经 video-start 启动、解析 videoMode 并按 mime 拼 JPEG data URL', async () => {
    invokeMock.mockResolvedValueOnce({
      active: true,
      queuedFrames: 0,
      displayCount: 1,
      streamMode: true,
      videoMode: true,
      sampleFps: 29.9,
      privacyPaused: false,
      captures: 30,
      changedFrames: 12,
    })
    await expect(startDesktopBackgroundWatch('wc_video-1', { video: true })).resolves.toMatchObject(
      { active: true, streamMode: true, videoMode: true, sampleFps: 29.9 },
    )
    expect(invokeMock).toHaveBeenLastCalledWith('desktop_hud_action', {
      action: 'watch-engine:video-start:wc_video-1',
    })

    invokeMock.mockResolvedValueOnce({
      screenshot: 'JPEGDATA',
      mime: 'image/jpeg',
      displayIndex: 0,
      changedRatio: 0.4,
      displayCount: 1,
      engineActive: true,
    })
    await expect(takeDesktopBackgroundWatchFrame()).resolves.toMatchObject({
      changed: true,
      image: 'data:image/jpeg;base64,JPEGDATA',
      displayIndex: 0,
      changedRatio: 0.4,
      displayCount: 1,
      engineActive: true,
    })

    invokeMock.mockResolvedValueOnce({
      screenshot: 'H264DATA',
      mime: 'video/h264',
      codec: 'h264',
      keyframe: true,
      displayIndex: 1,
      changedRatio: 1,
      width: 800,
      height: 450,
      displayCount: 2,
    })
    await expect(takeDesktopBackgroundWatchFrame(1)).resolves.toMatchObject({
      changed: true,
      image: 'data:video/h264;base64,H264DATA',
      displayIndex: 1,
      changedRatio: 1,
      displayCount: 2,
      codec: 'h264',
      keyframe: true,
    })
  })
})

describe('顶栏小方入口悬停唤出协作条的 peek 起点构建', () => {
  it('只输出入口在主窗内容区里的 CSS 像素矩形,不在网页侧混算屏幕坐标和缩放', () => {
    expect(buildXiaofangPeekAction({ left: 466.4, top: 8, width: 36, height: 36 })).toBe(
      'peek-start:466,8,36,36',
    )
    // 与 window.screenX 会受主屏缩放影响的旧算法不同,入口在哪一屏、缩放多少都不影响这里发出的本地坐标。
    expect(buildXiaofangPeekAction({ left: 40, top: 10, width: 36, height: 36 })).toBe(
      'peek-start:40,10,36,36',
    )
  })

  it('减弱动效偏好改用 peek-start-instant 直接落位真实协作条', () => {
    expect(
      buildXiaofangPeekAction({ left: 0, top: 0, width: 36, height: 36 }, { instant: true }),
    ).toBe('peek-start-instant:0,0,36,36')
  })

  it('深色主题把 dark 一起带给桌面壳,过渡表层从深色方块底色起步而不闪浅色', () => {
    expect(
      buildXiaofangPeekAction(
        { left: 466, top: 8, width: 36, height: 36 },
        { instant: false, theme: 'dark' },
      ),
    ).toBe('peek-start:466,8,36,36,dark')
    expect(
      buildXiaofangPeekAction(
        { left: 466, top: 8, width: 36, height: 36 },
        { instant: true, theme: 'light' },
      ),
    ).toBe('peek-start-instant:466,8,36,36,light')
  })

  it('异常数值回落默认值,坐标与尺寸都限制在安全边界内', () => {
    expect(
      buildXiaofangPeekAction({
        left: Number.NaN,
        top: Number.POSITIVE_INFINITY,
        width: 0,
        height: Number.NaN,
      }),
    ).toBe('peek-start:0,0,16,36')
    expect(buildXiaofangPeekAction({ left: -400000, top: 400000, width: 500, height: 1 })).toBe(
      'peek-start:-200000,200000,240,16',
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
