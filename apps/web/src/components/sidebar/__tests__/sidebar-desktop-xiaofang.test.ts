import { describe, expect, it, vi } from 'vitest'
import { createDesktopXiaofangMenuItems } from '../sidebar-desktop-xiaofang'

const { runDesktopHudAction } = vi.hoisted(() => ({
  runDesktopHudAction: vi.fn(async (_action: string) => true),
}))
vi.mock('@/lib/desktop-hud-voice', () => ({
  runDesktopHudAction: (action: string) => runDesktopHudAction(action),
}))

const labels = { show: '显示协作条', settings: '设置', stop: '停止', resume: '恢复' }

describe('createDesktopXiaofangMenuItems', () => {
  it('四项分别映射到既有 desktop_hud_action 动作并先关菜单', async () => {
    runDesktopHudAction.mockClear()
    const onDone = vi.fn()
    const items = createDesktopXiaofangMenuItems(labels, { onDone })
    expect(items.map((item) => item.key)).toEqual([
      'desktop-xiaofang-show',
      'desktop-xiaofang-settings',
      'desktop-xiaofang-stop',
      'desktop-xiaofang-resume',
    ])
    const expected = ['show', 'settings', 'stop', 'resume']
    items.forEach((item) => item.onSelect?.())
    expect(onDone).toHaveBeenCalledTimes(4)
    expect(runDesktopHudAction.mock.calls.map(([action]) => action)).toEqual(expected)
    await Promise.resolve()
  })

  it('桥调用失败时回调 onError，不抛异常', async () => {
    runDesktopHudAction.mockImplementationOnce(async () => false)
    const onError = vi.fn()
    const items = createDesktopXiaofangMenuItems(labels, { onError })
    items[0]!.onSelect?.()
    await Promise.resolve()
    expect(onError).toHaveBeenCalledTimes(1)
  })
})