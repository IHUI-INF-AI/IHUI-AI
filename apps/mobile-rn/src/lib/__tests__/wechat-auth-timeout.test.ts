// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 微信授权悬挂兜底夹具(2026-12-10 立)。
 *
 * 真机实测:用户在微信授权页点「拒绝」/左上角「关闭」后,react-native-wechat-lib 的
 * sendAuthRequest Promise 既不 resolve 也不 reject,finally 不执行 ⇒ 绿色微信登录按钮
 * spinner 一直转、loading 不复位。本夹具钉住超时兜底三条行为:
 *   ① SDK 正常返回 code 时原样透传;
 *   ② SDK 明确返回取消错误时按取消抛出;
 *   ③ SDK Promise 永不返回(悬挂)时,到 WECHAT_AUTH_TIMEOUT_MS 后必须 reject,
 *      错误归类为用户取消(errCode=-2、message 含「取消」),且收束后定时器被清掉,无残留。
 */
import { describe, expect, it, vi, afterEach } from 'vitest'

const lib = vi.hoisted(() => ({
  sendAuthRequest: vi.fn(),
  registerApp: vi.fn(),
  isWXAppInstalled: vi.fn(),
  shareWebpage: vi.fn(),
}))

vi.mock('react-native-wechat-lib', () => ({ ...lib }))

vi.mock('react-native', async (importOriginal) => {
  const original = await importOriginal<Record<string, unknown>>()
  return { ...original, Platform: { OS: 'android' } }
})

import { sendWechatAuth, WECHAT_AUTH_TIMEOUT_MS, WECHAT_ERRCODE } from '../wechat'

afterEach(() => {
  vi.clearAllMocks()
  vi.useRealTimers()
})

describe('微信授权悬挂兜底', () => {
  it('SDK 正常返回 code 时原样透传', async () => {
    lib.sendAuthRequest.mockResolvedValue({ errCode: 0, code: 'wx_code_123' })
    await expect(sendWechatAuth('snsapi_userinfo')).resolves.toBe('wx_code_123')
  })

  it('SDK 明确返回取消错误时抛出 errStr', async () => {
    lib.sendAuthRequest.mockResolvedValue({ errCode: WECHAT_ERRCODE.USER_CANCEL, errStr: 'cancel' })
    await expect(sendWechatAuth('snsapi_userinfo')).rejects.toThrow('cancel')
  })

  it('SDK 悬挂时超时兜底 reject 为取消类错误,且无残留定时器', async () => {
    // 永不 settle 的 Promise:复刻 SDK 取消/关闭授权页后回调丢失的真机形态
    lib.sendAuthRequest.mockImplementation(() => new Promise<never>(() => {}))

    vi.useFakeTimers()
    const pending = sendWechatAuth('snsapi_userinfo')
    const captured: unknown[] = []
    pending.catch((err) => captured.push(err))

    await vi.advanceTimersByTimeAsync(WECHAT_AUTH_TIMEOUT_MS)

    await expect(pending).rejects.toMatchObject({ errCode: WECHAT_ERRCODE.USER_CANCEL })
    const err = captured[0] as Error & { errCode: number }
    expect(err.message).toContain('取消')
    expect(err.errCode).toBe(WECHAT_ERRCODE.USER_CANCEL)
    // 收束后定时器必须清掉,不能把 90s 计时器留在事件循环里
    expect(vi.getTimerCount()).toBe(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
