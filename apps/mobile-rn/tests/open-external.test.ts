// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * R18 外链打开单源:`openExternal` 的行为锁。
 *
 * 为什么需要这把锁:这个函数的全部价值在「失败可感知」与「从不抛」两条上,
 * 而这两条恰好是最容易被下一次重构悄悄改坏的 —— 把 catch 去掉、把 onFail 改成
 * 只在某个分支调、或让全局兜底盖掉调用方自己的文案,任何一个都退回"点了没反应"。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const openURL = vi.hoisted(() =>
  vi.fn(async (url: string) => {
    if (url.includes('#fail')) throw new Error('no handler for scheme')
    return true
  }),
)

/** R24:系统设置页。默认成功,单例失败由 `openSettings.mockRejectedValueOnce` 指定 —— 与 openURL 同一套路。 */
const openSettings = vi.hoisted(() => vi.fn(async () => true))

vi.mock('react-native', () => ({
  Linking: {
    openURL,
    openSettings,
    canOpenURL: async () => true,
    createURL: (path: string) => path,
    addEventListener: () => ({ remove() {} }),
    removeEventListener: () => {},
    getInitialURL: async () => null,
  },
}))

import {
  openAppSettings,
  openExternal,
  setOpenAppSettingsFailureHandler,
  setOpenExternalFailureHandler,
} from '../../../packages/ui-native/src/open-external'

describe('R18 openExternal:外链打开的唯一出口', () => {
  beforeEach(() => {
    openURL.mockClear()
    setOpenExternalFailureHandler(null)
  })
  afterEach(() => {
    setOpenExternalFailureHandler(null)
  })

  it('① 正常地址:交给系统 + 返回 true', async () => {
    await expect(openExternal('https://aizhs.top/x')).resolves.toBe(true)
    expect(openURL).toHaveBeenCalledTimes(1)
    expect(openURL).toHaveBeenCalledWith('https://aizhs.top/x')
  })

  it('② 空串 / 全空白:直接判失败,不调系统(避免 "no URL to open" 之类的原生告警)', async () => {
    await expect(openExternal('')).resolves.toBe(false)
    await expect(openExternal('   ')).resolves.toBe(false)
    expect(openURL).not.toHaveBeenCalled()
  })

  it('③ 系统拒绝:返回 false 且**不抛**(裸 await 不会把异常冒给调用方的 effect)', async () => {
    await expect(openExternal('tel:000#fail')).resolves.toBe(false)
  })

  it('④ 系统拒绝 + onFail:回调被调一次', async () => {
    const onFail = vi.fn()
    await openExternal('tel:000#fail', onFail)
    expect(onFail).toHaveBeenCalledTimes(1)
  })

  it('⑤ 系统拒绝 + 已注册全局兜底:共享屏不传文案也能被提示', async () => {
    const handler = vi.fn()
    setOpenExternalFailureHandler(handler)
    await openExternal('mailto:x@y#fail')
    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledWith('mailto:x@y#fail')
  })

  it('⑥ onFail 与全局兜底同时存在:只走 onFail(调用方文案优先,不重复弹两次)', async () => {
    const handler = vi.fn()
    const onFail = vi.fn()
    setOpenExternalFailureHandler(handler)
    await openExternal('tel:1#fail', onFail)
    expect(onFail).toHaveBeenCalledTimes(1)
    expect(handler).not.toHaveBeenCalled()
  })

  it('⑦ 成功时不惊动任何兜底', async () => {
    const handler = vi.fn()
    const onFail = vi.fn()
    setOpenExternalFailureHandler(handler)
    await openExternal('https://aizhs.top/ok', onFail)
    expect(handler).not.toHaveBeenCalled()
    expect(onFail).not.toHaveBeenCalled()
  })

  it('⑧ 两端空白被裁掉后再交给系统(用户数据里带换行的 url 也能开)', async () => {
    await openExternal('  https://aizhs.top/trailing \n')
    expect(openURL).toHaveBeenCalledWith('https://aizhs.top/trailing')
  })
})

/**
 * R24 跳系统设置页单源:`openAppSettings` 的行为锁。
 *
 * 与 R18 同构,但**兜底 handler 是独立的一个** —— 设置页失败没有 url 可传,
 * 若与链接兜底混用,链接的 handler 会收到一个伪造的地址、文案也就跟着错。
 * 这条锁就是钉住"两套兜底不串门"。
 */
describe('R24 openAppSettings:跳系统设置页的唯一出口', () => {
  beforeEach(() => {
    openSettings.mockClear()
    setOpenAppSettingsFailureHandler(null)
    setOpenExternalFailureHandler(null)
  })
  afterEach(() => {
    setOpenAppSettingsFailureHandler(null)
    setOpenExternalFailureHandler(null)
  })

  it('① 正常:交给系统 + 返回 true', async () => {
    await expect(openAppSettings()).resolves.toBe(true)
    expect(openSettings).toHaveBeenCalledTimes(1)
  })

  it('② 系统拒绝(ROM 无设置 Activity):返回 false 且**不抛**', async () => {
    openSettings.mockRejectedValueOnce(new Error('No Activity found to handle Intent'))
    await expect(openAppSettings()).resolves.toBe(false)
  })

  it('③ 系统拒绝 + onFail:回调被调一次', async () => {
    openSettings.mockRejectedValueOnce(new Error('boom'))
    const onFail = vi.fn()
    await openAppSettings(onFail)
    expect(onFail).toHaveBeenCalledTimes(1)
  })

  it('④ 系统拒绝 + 已注册全局兜底:不传文案也能被提示', async () => {
    openSettings.mockRejectedValueOnce(new Error('boom'))
    const handler = vi.fn()
    setOpenAppSettingsFailureHandler(handler)
    await openAppSettings()
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('⑤ onFail 与全局兜底同时存在:只走 onFail(不重复弹两次)', async () => {
    openSettings.mockRejectedValueOnce(new Error('boom'))
    const handler = vi.fn()
    const onFail = vi.fn()
    setOpenAppSettingsFailureHandler(handler)
    await openAppSettings(onFail)
    expect(onFail).toHaveBeenCalledTimes(1)
    expect(handler).not.toHaveBeenCalled()
  })

  it('⑥ 两套兜底不串门:设置页失败不惊动外链兜底,反之亦然', async () => {
    const linkHandler = vi.fn()
    const settingsHandler = vi.fn()
    setOpenExternalFailureHandler(linkHandler)
    setOpenAppSettingsFailureHandler(settingsHandler)
    openSettings.mockRejectedValueOnce(new Error('boom'))
    await openAppSettings()
    expect(settingsHandler).toHaveBeenCalledTimes(1)
    expect(linkHandler).not.toHaveBeenCalled()
    openURL.mockRejectedValueOnce(new Error('boom'))
    await openExternal('tel:1')
    expect(linkHandler).toHaveBeenCalledTimes(1)
    expect(settingsHandler).toHaveBeenCalledTimes(1)
  })

  it('⑦ 成功时不惊动任何兜底', async () => {
    const handler = vi.fn()
    setOpenAppSettingsFailureHandler(handler)
    await openAppSettings()
    expect(handler).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
