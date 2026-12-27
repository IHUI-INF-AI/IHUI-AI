// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * R19 系统分享单源:`shareContent` 的行为锁。
 *
 * 这个出口的一半价值在「三种结果分得清」—— 用户取消不等于是失败,
 * 失败必须能让调用方挂提示;另一半在「android 忽略 url」这条事实上:
 * 只有 message 的调用在两端都能发出去,只给 url 的调用在安卓上会拿到空内容。
 * 下面每一例都钉其中一条,任何一条被下一次重构改坏都会红。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const shareSpy = vi.hoisted(() =>
  vi.fn(async (content: { message?: string; url?: string }) => {
    if (content.message === '#fail') throw new Error('share sheet unavailable')
    if (content.message === '#cancel') return { action: 'dismissedAction' }
    return { action: 'sharedAction' }
  }),
)

vi.mock('react-native', () => ({
  Share: {
    share: shareSpy,
    sharedAction: 'sharedAction',
    dismissedAction: 'dismissedAction',
  },
}))

import { shareContent } from '../../../packages/ui-native/src/share'

describe('R19 shareContent:系统分享的唯一出口', () => {
  beforeEach(() => {
    shareSpy.mockClear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('空内容不弹面板,直接判 failed 并回调', async () => {
    const onFail = vi.fn()
    const outcome = await shareContent({}, onFail)
    expect(outcome).toBe('failed')
    expect(onFail).toHaveBeenCalledTimes(1)
    expect(shareSpy).not.toHaveBeenCalled()
  })

  it('只有空白 message、又没有 url 时同样不弹面板', async () => {
    const onFail = vi.fn()
    expect(await shareContent({ message: '   ' }, onFail)).toBe('failed')
    expect(onFail).toHaveBeenCalledTimes(1)
    expect(shareSpy).not.toHaveBeenCalled()
  })

  it('用户真的分享出去 → shared,且不触发失败回调', async () => {
    const onFail = vi.fn()
    expect(await shareContent({ message: '正文' }, onFail)).toBe('shared')
    expect(onFail).not.toHaveBeenCalled()
    expect(shareSpy).toHaveBeenCalledWith({ title: undefined, message: '正文' })
  })

  it('用户取消 → dismissed,不算失败,不触发失败回调', async () => {
    const onFail = vi.fn()
    expect(await shareContent({ message: '#cancel' }, onFail)).toBe('dismissed')
    expect(onFail).not.toHaveBeenCalled()
  })

  it('面板没起来 → failed 并回调,且从不抛', async () => {
    const onFail = vi.fn()
    await expect(shareContent({ message: '#fail' }, onFail)).resolves.toBe('failed')
    expect(onFail).toHaveBeenCalledTimes(1)
  })

  it('只给 url(iOS 分享文件)时原样透传,不塞空 message', async () => {
    expect(await shareContent({ url: 'file:///tmp/a.pdf', title: 'a.pdf' })).toBe('shared')
    expect(shareSpy).toHaveBeenCalledWith({
      title: 'a.pdf',
      message: undefined,
      url: 'file:///tmp/a.pdf',
    })
  })

  it('title 与 message 同时给时都透传(安卓的 chooser 标题靠 title)', async () => {
    await shareContent({ title: '标题', message: '正文' })
    expect(shareSpy).toHaveBeenCalledWith({ title: '标题', message: '正文' })
  })

  it('首尾空白被裁掉,不会把带空白的串交给面板', async () => {
    await shareContent({ message: '  正文  ', title: '  标题  ' })
    expect(shareSpy).toHaveBeenCalledWith({ title: '标题', message: '正文' })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
