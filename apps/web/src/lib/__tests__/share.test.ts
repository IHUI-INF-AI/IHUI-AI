// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { toastSuccess, toastError, copyMock } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  copyMock: vi.fn<(text: string) => Promise<boolean>>(),
}))

vi.mock('sonner', () => ({
  toast: { success: toastSuccess, error: toastError },
}))

vi.mock('@/lib/clipboard', () => ({
  copyTextToClipboard: copyMock,
}))

import { shareOnWeb } from '@/lib/share'

const origShare = Object.getOwnPropertyDescriptor(navigator, 'share')
const origCanShare = Object.getOwnPropertyDescriptor(navigator, 'canShare')

function setShare(
  share?: (data: Record<string, unknown>) => Promise<void>,
  canShare?: (data: Record<string, unknown>) => boolean,
) {
  Object.defineProperty(navigator, 'share', {
    value: share,
    configurable: true,
    writable: true,
  })
  Object.defineProperty(navigator, 'canShare', {
    value: canShare,
    configurable: true,
    writable: true,
  })
}

function restoreKey(key: 'share' | 'canShare', desc?: PropertyDescriptor) {
  if (desc) Object.defineProperty(navigator, key, desc)
  else delete (navigator as unknown as Record<string, unknown>)[key]
}

describe('shareOnWeb:Web 唯一分享出口', () => {
  beforeEach(() => {
    toastSuccess.mockReset()
    toastError.mockReset()
    copyMock.mockReset()
    setShare(undefined, undefined)
  })

  afterEach(() => {
    restoreKey('share', origShare)
    restoreKey('canShare', origCanShare)
  })

  it('空载荷:不调系统分享也不复制,直接 failed 并提示失败', async () => {
    const shareMock = vi.fn()
    setShare(shareMock)
    await expect(shareOnWeb({ title: '只有标题' })).resolves.toBe('failed')
    expect(shareMock).not.toHaveBeenCalled()
    expect(copyMock).not.toHaveBeenCalled()
    expect(toastError).toHaveBeenCalledWith('分享失败，请重试')
  })

  it('支持系统分享:传 title/text/url 并返回 shared,不落复制兜底', async () => {
    const shareMock = vi.fn(async () => undefined)
    setShare(shareMock)
    const outcome = await shareOnWeb({
      title: ' 标题 ',
      text: ' 看这个 ',
      url: ' https://aizhs.top/a ',
    })
    expect(outcome).toBe('shared')
    expect(shareMock).toHaveBeenCalledWith({
      title: '标题',
      text: '看这个',
      url: 'https://aizhs.top/a',
    })
    expect(copyMock).not.toHaveBeenCalled()
    expect(toastSuccess).not.toHaveBeenCalled()
  })

  it('正文已含链接:系统分享只发正文,不再额外附带 url 字段', async () => {
    const shareMock = vi.fn(async () => undefined)
    setShare(shareMock)
    await shareOnWeb({ text: '看这个 https://aizhs.top/a', url: 'https://aizhs.top/a' })
    expect(shareMock).toHaveBeenCalledWith({
      text: '看这个 https://aizhs.top/a',
    })
  })

  it('只有链接没有正文:系统分享只传 url,不把同一链接重复写进 text', async () => {
    const shareMock = vi.fn(async () => undefined)
    setShare(shareMock)
    await shareOnWeb({ title: '直播回放', url: 'https://www.aizhs.top/live/1/play' })
    expect(shareMock).toHaveBeenCalledWith({
      title: '直播回放',
      url: 'https://www.aizhs.top/live/1/play',
    })
  })

  it('正文就是链接本身:系统分享只传 url,不重复发正文', async () => {
    const shareMock = vi.fn(async () => undefined)
    setShare(shareMock)
    await shareOnWeb({ text: ' https://aizhs.top/a ', url: 'https://aizhs.top/a' })
    expect(shareMock).toHaveBeenCalledWith({ url: 'https://aizhs.top/a' })
  })

  it('非 http(s) 链接(如 file://):不传给系统 share 的 url,正文仍带文件地址', async () => {
    const shareMock = vi.fn(async () => undefined)
    setShare(shareMock)
    await shareOnWeb({ title: '文件', fileUri: 'file:///tmp/a.pdf' })
    expect(shareMock).toHaveBeenCalledWith({ title: '文件', text: 'file:///tmp/a.pdf' })
  })

  it('canShare 拒绝该载荷:不调系统分享,降级复制链接并提示', async () => {
    const shareMock = vi.fn(async () => undefined)
    copyMock.mockResolvedValue(true)
    setShare(shareMock, () => false)
    const outcome = await shareOnWeb({ url: 'https://aizhs.top/a', text: '正文' })
    expect(outcome).toBe('copied')
    expect(shareMock).not.toHaveBeenCalled()
    expect(copyMock).toHaveBeenCalledWith('https://aizhs.top/a')
    expect(toastSuccess).toHaveBeenCalledWith('链接已复制')
  })

  it('系统分享抛非取消错误:降级复制并使用调用方给的提示文案', async () => {
    setShare(
      vi.fn(async () => {
        throw new TypeError('not allowed')
      }),
    )
    copyMock.mockResolvedValue(true)
    const outcome = await shareOnWeb({ text: '正文内容' }, { copiedMessage: '已复制分享内容' })
    expect(outcome).toBe('copied')
    expect(copyMock).toHaveBeenCalledWith('正文内容')
    expect(toastSuccess).toHaveBeenCalledWith('已复制分享内容')
  })

  it('用户取消(AbortError):静默 dismissed,不复制也不提示失败', async () => {
    const abort = Object.assign(new Error('cancelled'), { name: 'AbortError' })
    setShare(
      vi.fn(async () => {
        throw abort
      }),
    )
    const outcome = await shareOnWeb({ url: 'https://aizhs.top/a' })
    expect(outcome).toBe('dismissed')
    expect(copyMock).not.toHaveBeenCalled()
    expect(toastSuccess).not.toHaveBeenCalled()
    expect(toastError).not.toHaveBeenCalled()
  })

  it('浏览器无 navigator.share:纯文本直接复制文本并提示"文本已复制"', async () => {
    copyMock.mockResolvedValue(true)
    const outcome = await shareOnWeb({ text: '  纯文本  ' })
    expect(outcome).toBe('copied')
    expect(copyMock).toHaveBeenCalledWith('纯文本')
    expect(toastSuccess).toHaveBeenCalledWith('文本已复制')
  })

  it('复制也失败:failed 并走调用方失败提示', async () => {
    copyMock.mockResolvedValue(false)
    const outcome = await shareOnWeb(
      { url: 'https://aizhs.top/a' },
      { failedMessage: '复制失败啦' },
    )
    expect(outcome).toBe('failed')
    expect(toastError).toHaveBeenCalledWith('复制失败啦')
    expect(toastSuccess).not.toHaveBeenCalled()
  })

  it('只有 fileUri、没有链接/文本:复制兜底使用文件地址,不复制空串', async () => {
    copyMock.mockResolvedValue(true)
    const outcome = await shareOnWeb({ fileUri: 'file:///tmp/a.pdf' })
    expect(outcome).toBe('copied')
    expect(copyMock).toHaveBeenCalledWith('file:///tmp/a.pdf')
  })
})
