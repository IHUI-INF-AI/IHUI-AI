import { describe, expect, it, vi } from 'vitest'
import { captureDockOverlaySnapshot, setDockPageVisibleWithRetry } from '../dock-overlay-snapshot'

describe('captureDockOverlaySnapshot', () => {
  it('首次抓帧失败后等待重试并返回快照 Data URL', async () => {
    const capture = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, error: '抓帧超时(8000ms)' })
      .mockResolvedValueOnce({ ok: true, screenshot: 'QUJD' })
    const wait = vi.fn().mockResolvedValue(undefined)

    const out = await captureDockOverlaySnapshot({ capture, wait })

    expect(out).toBe('data:image/png;base64,QUJD')
    expect(capture).toHaveBeenCalledTimes(2)
    expect(wait).toHaveBeenCalledWith(120)
  })

  it('抓到纯黑空白帧时视为无效并重试直到拿到正常画面', async () => {
    const capture = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, screenshot: 'QkxBQ0s=', blank: true })
      .mockResolvedValueOnce({ ok: true, screenshot: 'QUJD' })
    const wait = vi.fn().mockResolvedValue(undefined)

    const out = await captureDockOverlaySnapshot({ capture, wait })

    expect(out).toBe('data:image/png;base64,QUJD')
    expect(capture).toHaveBeenCalledTimes(2)
    expect(wait).toHaveBeenCalledWith(120)
  })

  it('连续抓到空白帧时放弃快照而不是显示黑底', async () => {
    const capture = vi.fn().mockResolvedValue({ ok: true, screenshot: 'QkxBQ0s=', blank: true })
    const wait = vi.fn().mockResolvedValue(undefined)

    const out = await captureDockOverlaySnapshot({ capture, wait })

    expect(out).toBeNull()
    expect(capture).toHaveBeenCalledTimes(3)
  })

  it('连续失败或抛错时最多尝试三次并返回 null', async () => {
    const capture = vi.fn().mockRejectedValue(new Error('抓帧异常'))
    const wait = vi.fn().mockResolvedValue(undefined)

    const out = await captureDockOverlaySnapshot({ capture, wait })

    expect(out).toBeNull()
    expect(capture).toHaveBeenCalledTimes(3)
    expect(wait).toHaveBeenCalledTimes(2)
  })

  it('抓帧卡住超过总预算时立即放弃，不拖住浮层', async () => {
    const capture = vi.fn(() => new Promise<{ ok: boolean }>(() => {}))

    const out = await captureDockOverlaySnapshot({ capture, budgetMs: 30 })

    expect(out).toBeNull()
    expect(capture).toHaveBeenCalledTimes(1)
  })
})

describe('setDockPageVisibleWithRetry', () => {
  it('首次显隐失败后重试，成功返回 null', async () => {
    const setVisible = vi.fn().mockResolvedValueOnce('停靠页暂时不可用').mockResolvedValueOnce(null)
    const wait = vi.fn().mockResolvedValue(undefined)

    const out = await setDockPageVisibleWithRetry(setVisible, true, { wait })

    expect(out).toBeNull()
    expect(setVisible).toHaveBeenCalledTimes(2)
    expect(setVisible).toHaveBeenLastCalledWith(true)
    expect(wait).toHaveBeenCalledTimes(1)
  })

  it('持续失败时重试三次并返回最后的错误文案', async () => {
    const setVisible = vi.fn().mockResolvedValue('原生窗口不可用')
    const wait = vi.fn().mockResolvedValue(undefined)

    const out = await setDockPageVisibleWithRetry(setVisible, false, { wait })

    expect(out).toBe('原生窗口不可用')
    expect(setVisible).toHaveBeenCalledTimes(3)
    expect(setVisible).toHaveBeenLastCalledWith(false)
  })
})
