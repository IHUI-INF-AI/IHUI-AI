// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  shareContent: vi.fn(),
  showHostToast: vi.fn(),
  copyText: vi.fn(),
  isWechatAvailable: vi.fn(),
  shareWebPageToSession: vi.fn(),
  shareWebPageToTimeline: vi.fn(),
  sheet: { current: null as null | Record<string, unknown> },
}))

vi.mock('react-native', () => ({
  Platform: { OS: 'android' },
}))

vi.mock('@ihui/ui-native', () => ({
  shareContent: mocks.shareContent,
}))

vi.mock('@ihui/shared/utils/host-toast', () => ({
  showHostToast: mocks.showHostToast,
}))

vi.mock('../src/i18n', () => ({
  t: (key: string) => key,
  useI18n: () => ({ t: (key: string) => key, locale: 'zh-CN' }),
}))

vi.mock('../src/lib/clipboard-copy', () => ({
  copyText: mocks.copyText,
}))

vi.mock('../src/lib/wechat', () => ({
  isWechatAvailable: mocks.isWechatAvailable,
  shareWebPageToSession: mocks.shareWebPageToSession,
  shareWebPageToTimeline: mocks.shareWebPageToTimeline,
}))

vi.mock('../src/components/ShareSheet', () => ({
  ShareSheet: (props: Record<string, unknown>) => {
    mocks.sheet.current = props
    return null
  },
}))

import { runShareChannel, share, ShareHost } from '../src/share/share-service'

beforeEach(() => {
  mocks.shareContent.mockReset().mockResolvedValue('shared')
  mocks.showHostToast.mockReset()
  mocks.copyText.mockReset().mockReturnValue(true)
  mocks.isWechatAvailable.mockReset().mockReturnValue(true)
  mocks.shareWebPageToSession.mockReset().mockResolvedValue(undefined)
  mocks.shareWebPageToTimeline.mockReset().mockResolvedValue(undefined)
  mocks.sheet.current = null
})

afterEach(() => {
  cleanup()
})

describe('runShareChannel:统一渠道执行', () => {
  it('系统分享:标题/正文/链接透传给 shareContent,成功不提示错误', async () => {
    const outcome = await runShareChannel(
      { title: ' 标题 ', text: '正文', url: 'https://aizhs.top/a' },
      'system',
    )
    expect(outcome).toBe('shared')
    expect(mocks.shareContent).toHaveBeenCalledWith({
      title: '标题',
      message: '正文\nhttps://aizhs.top/a',
      url: 'https://aizhs.top/a',
    })
    expect(mocks.showHostToast).not.toHaveBeenCalled()
  })

  it('系统分享:本地文件走 url 字段,正文兜底不丢内容', async () => {
    await runShareChannel({ title: '文件', fileUri: 'file:///tmp/a.pdf' }, 'system')
    expect(mocks.shareContent).toHaveBeenCalledWith({
      title: '文件',
      message: 'file:///tmp/a.pdf',
      url: 'file:///tmp/a.pdf',
    })
  })

  it('iOS 系统分享:链接单列在 url,正文不再重复拼链接', async () => {
    const platform = (await import('react-native')).Platform as { OS: string }
    const previous = platform.OS
    platform.OS = 'ios'
    try {
      await runShareChannel({ title: '标题', text: '正文', url: 'https://aizhs.top/a' }, 'system')
      expect(mocks.shareContent).toHaveBeenCalledWith({
        title: '标题',
        message: '正文',
        url: 'https://aizhs.top/a',
      })
    } finally {
      platform.OS = previous
    }
  })

  it('iOS 系统分享:本地文件只走附件,不把文件地址重复写进正文', async () => {
    const platform = (await import('react-native')).Platform as { OS: string }
    const previous = platform.OS
    platform.OS = 'ios'
    try {
      await runShareChannel({ title: '文件', fileUri: 'file:///tmp/a.pdf' }, 'system')
      expect(mocks.shareContent).toHaveBeenCalledWith({
        title: '文件',
        message: undefined,
        url: 'file:///tmp/a.pdf',
      })
    } finally {
      platform.OS = previous
    }
  })

  it('系统分享失败:返回 failed 并提示 share.fail', async () => {
    mocks.shareContent.mockResolvedValue('failed')
    const outcome = await runShareChannel({ text: '正文' }, 'system')
    expect(outcome).toBe('failed')
    expect(mocks.showHostToast).toHaveBeenCalledWith('share.fail', { kind: 'error' })
  })

  it('复制渠道:有链接优先复制链接并提示 linkCopied', async () => {
    const outcome = await runShareChannel({ url: 'https://aizhs.top/a', text: '正文' }, 'copy')
    expect(outcome).toBe('copied')
    expect(mocks.copyText).toHaveBeenCalledWith('https://aizhs.top/a')
    expect(mocks.showHostToast).toHaveBeenCalledWith('share.linkCopied', { kind: 'success' })
  })

  it('复制渠道:纯文本提示 textCopied', async () => {
    const outcome = await runShareChannel({ text: ' 正文 ' }, 'copy')
    expect(outcome).toBe('copied')
    expect(mocks.copyText).toHaveBeenCalledWith('正文')
    expect(mocks.showHostToast).toHaveBeenCalledWith('share.textCopied', { kind: 'success' })
  })

  it('复制写入失败:返回 failed 并提示人工复制地址', async () => {
    mocks.copyText.mockReturnValue(false)
    const outcome = await runShareChannel({ url: 'https://aizhs.top/a' }, 'copy')
    expect(outcome).toBe('failed')
    expect(mocks.showHostToast).toHaveBeenCalledWith('share.copyFailManual', { kind: 'error' })
  })

  it('复制渠道无内容:failed 并提示 share.fail,不写剪贴板', async () => {
    const outcome = await runShareChannel({ title: '只有标题' }, 'copy')
    expect(outcome).toBe('failed')
    expect(mocks.copyText).not.toHaveBeenCalled()
    expect(mocks.showHostToast).toHaveBeenCalledWith('share.fail', { kind: 'error' })
  })

  it('微信好友:微信可用 + http 链接 → 调原生分享并提示 sentFriend', async () => {
    const outcome = await runShareChannel(
      {
        title: '标题',
        text: '描述',
        url: 'https://aizhs.top/a',
        imageUrl: 'https://aizhs.top/cover.png',
      },
      'wechat-session',
    )
    expect(outcome).toBe('shared')
    expect(mocks.shareWebPageToSession).toHaveBeenCalledWith({
      title: '标题',
      description: '描述',
      webpageUrl: 'https://aizhs.top/a',
      thumbImageUrl: 'https://aizhs.top/cover.png',
    })
    expect(mocks.showHostToast).toHaveBeenCalledWith('share.sentFriend', { kind: 'success' })
  })

  it('朋友圈:走 Timeline 接口并提示 sentMoments,缺标题/描述用默认词条补', async () => {
    const outcome = await runShareChannel({ url: 'https://aizhs.top/a' }, 'wechat-timeline')
    expect(outcome).toBe('shared')
    expect(mocks.shareWebPageToTimeline).toHaveBeenCalledWith({
      title: 'share.brandCommunity',
      description: 'share.defaultDesc',
      webpageUrl: 'https://aizhs.top/a',
      thumbImageUrl: undefined,
    })
    expect(mocks.showHostToast).toHaveBeenCalledWith('share.sentMoments', { kind: 'success' })
  })

  it('微信不可用:不调原生分享,降级复制链接并提示 copiedWx', async () => {
    mocks.isWechatAvailable.mockReturnValue(false)
    const outcome = await runShareChannel({ url: 'https://aizhs.top/a' }, 'wechat-session')
    expect(outcome).toBe('copied')
    expect(mocks.shareWebPageToSession).not.toHaveBeenCalled()
    expect(mocks.copyText).toHaveBeenCalledWith('https://aizhs.top/a')
    expect(mocks.showHostToast).toHaveBeenCalledWith('share.copiedWx', { kind: 'success' })
  })

  it('非 http 链接给微信:不调微信网页分享,降级复制并提示 copiedWx', async () => {
    const outcome = await runShareChannel({ url: 'file:///tmp/a.pdf' }, 'wechat-timeline')
    expect(outcome).toBe('copied')
    expect(mocks.shareWebPageToTimeline).not.toHaveBeenCalled()
    expect(mocks.copyText).toHaveBeenCalledWith('file:///tmp/a.pdf')
    expect(mocks.showHostToast).toHaveBeenCalledWith('share.copiedWx', { kind: 'success' })
  })

  it('用户在微信面板取消(USER_CANCEL):静默 dismissed,不复制也不提示失败', async () => {
    mocks.shareWebPageToSession.mockRejectedValue(new Error('USER_CANCEL'))
    const outcome = await runShareChannel({ url: 'https://aizhs.top/a' }, 'wechat-session')
    expect(outcome).toBe('dismissed')
    expect(mocks.copyText).not.toHaveBeenCalled()
    expect(mocks.showHostToast).not.toHaveBeenCalled()
  })

  it('微信调用报其他错:降级复制并提示 copiedWx', async () => {
    mocks.shareWebPageToTimeline.mockRejectedValue(new Error('boom'))
    const outcome = await runShareChannel({ url: 'https://aizhs.top/a' }, 'wechat-timeline')
    expect(outcome).toBe('copied')
    expect(mocks.copyText).toHaveBeenCalledWith('https://aizhs.top/a')
    expect(mocks.showHostToast).toHaveBeenCalledWith('share.copiedWx', { kind: 'success' })
  })
})

describe('share():统一入口与 ShareHost', () => {
  it('空载荷:不弹面板、不调系统分享,直接 failed 并回调', async () => {
    const onOutcome = vi.fn()
    const outcome = await share({ title: '只有标题' }, { onOutcome })
    expect(outcome).toBe('failed')
    expect(onOutcome).toHaveBeenCalledWith('failed')
    expect(mocks.shareContent).not.toHaveBeenCalled()
  })

  it('没有 ShareHost 挂载时:缺省回落系统分享', async () => {
    const onOutcome = vi.fn()
    const outcome = await share({ title: '标题', text: '正文' }, { onOutcome })
    expect(outcome).toBe('shared')
    expect(mocks.shareContent).toHaveBeenCalledTimes(1)
    expect(onOutcome).toHaveBeenCalledWith('shared')
  })

  it('有 ShareHost 时:缺省弹面板,选中渠道后执行并关闭面板', async () => {
    render(<ShareHost />)
    expect(mocks.sheet.current?.visible).toBe(false)
    let pending!: Promise<unknown>
    act(() => {
      pending = share({ title: '标题', text: '正文', url: 'https://aizhs.top/a' })
    })
    expect(mocks.sheet.current?.visible).toBe(true)
    expect(mocks.sheet.current?.payload).toEqual({
      title: '标题',
      text: '正文',
      url: 'https://aizhs.top/a',
    })
    let outcome: unknown
    await act(async () => {
      ;(mocks.sheet.current?.onSelect as (channel: string) => void)('copy')
      outcome = await pending
    })
    expect(outcome).toBe('copied')
    expect(mocks.sheet.current?.visible).toBe(false)
    expect(mocks.copyText).toHaveBeenCalledWith('https://aizhs.top/a')
  })

  it('有 ShareHost 时:指定 channel 直达,不弹面板', async () => {
    render(<ShareHost />)
    const outcome = await share({ url: 'https://aizhs.top/a' }, { channel: 'copy' })
    expect(outcome).toBe('copied')
    expect(mocks.sheet.current?.visible).toBe(false)
    expect(mocks.copyText).toHaveBeenCalledWith('https://aizhs.top/a')
  })

  it('面板关闭:等待中的分享按 dismissed 结束并回调', async () => {
    render(<ShareHost />)
    const onOutcome = vi.fn()
    let pending!: Promise<unknown>
    act(() => {
      pending = share({ url: 'https://aizhs.top/a' }, { onOutcome })
    })
    let outcome: unknown
    await act(async () => {
      ;(mocks.sheet.current?.onClose as () => void)()
      outcome = await pending
    })
    expect(outcome).toBe('dismissed')
    expect(onOutcome).toHaveBeenCalledWith('dismissed')
    expect(mocks.sheet.current?.visible).toBe(false)
  })

  it('新请求顶掉旧请求:旧请求按 dismissed 结束,面板展示新载荷', async () => {
    render(<ShareHost />)
    const oldOutcome = vi.fn()
    let p1!: Promise<unknown>
    let p2!: Promise<unknown>
    act(() => {
      p1 = share({ url: 'https://aizhs.top/old' }, { onOutcome: oldOutcome })
      p2 = share({ url: 'https://aizhs.top/new' })
    })
    await expect(p1).resolves.toBe('dismissed')
    expect(oldOutcome).toHaveBeenCalledWith('dismissed')
    expect(mocks.sheet.current?.payload).toEqual({ url: 'https://aizhs.top/new' })
    let outcome: unknown
    await act(async () => {
      ;(mocks.sheet.current?.onSelect as (channel: string) => void)('system')
      outcome = await p2
    })
    expect(outcome).toBe('shared')
    expect(mocks.shareContent).toHaveBeenCalledWith({
      title: undefined,
      message: 'https://aizhs.top/new',
      url: 'https://aizhs.top/new',
    })
  })

  it('宿主卸载:等待中的分享按 dismissed 结束,不留悬挂 Promise', async () => {
    const view = render(<ShareHost />)
    let pending!: Promise<unknown>
    act(() => {
      pending = share({ text: '正文' })
    })
    view.unmount()
    await expect(pending).resolves.toBe('dismissed')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
