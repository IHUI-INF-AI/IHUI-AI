// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { afterEach, describe, expect, it, vi } from 'vitest'

import { triggerAnchorDownload } from '../download'

describe('triggerAnchorDownload', () => {
  afterEach(() => vi.restoreAllMocks())

  it('按目标与 rel 参数创建临时链接、点击并移除', () => {
    const click = vi.fn()
    const remove = vi.fn()
    const anchor = {
      href: '',
      download: '',
      target: '',
      rel: '',
      click,
      remove,
    } as unknown as HTMLAnchorElement
    const createElement = vi.spyOn(document, 'createElement').mockReturnValue(anchor)
    const appendChild = vi.spyOn(document.body, 'appendChild').mockImplementation((node) => node)

    triggerAnchorDownload('https://example.com/a.png', 'a.png', {
      target: '_blank',
      rel: 'noopener noreferrer',
    })

    expect(createElement).toHaveBeenCalledWith('a')
    expect(anchor.href).toBe('https://example.com/a.png')
    expect(anchor.download).toBe('a.png')
    expect(anchor.target).toBe('_blank')
    expect(anchor.rel).toBe('noopener noreferrer')
    expect(appendChild).toHaveBeenCalledWith(anchor)
    expect(click).toHaveBeenCalledTimes(1)
    expect(remove).toHaveBeenCalledTimes(1)
  })
})
