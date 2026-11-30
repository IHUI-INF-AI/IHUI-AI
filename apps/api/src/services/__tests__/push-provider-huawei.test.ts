// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 华为 Push V3 服务端契约（2026-11-30 立）。
 *
 * 判据：显式 provider=huawei 的 token 不落入 FCM/Expo；OAuth 用应用级
 * client_secret；消息体是 v1/messages:send 的 token 数组；点击动作/渠道/数据
 * 都进入 android.notification 与 message.data。
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { env } from 'node:process'

const KEYS = ['HUAWEI_PUSH_APP_ID', 'HUAWEI_PUSH_APP_SECRET'] as const
const saved: Record<string, string | undefined> = {}
for (const key of KEYS) saved[key] = env[key]

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  for (const key of KEYS) {
    if (saved[key] === undefined) delete env[key]
    else env[key] = saved[key]
  }
})

async function sendOnce(responseCode: string) {
  env.HUAWEI_PUSH_APP_ID = '115751745'
  env.HUAWEI_PUSH_APP_SECRET = 'app-level-secret'
  const requests: Array<{ url: string; body?: string }> = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input)
      requests.push({ url, body: String(init?.body ?? '') })
      if (url.includes('/oauth2/v3/token')) {
        return new Response(JSON.stringify({ access_token: 'hw-at', expires_in: 3600 }), {
          status: 200,
        })
      }
      return new Response(
        JSON.stringify({ code: responseCode, msg: responseCode === '80000000' ? 'Success' : 'fail', requestId: 'r1' }),
        { status: 200 },
      )
    }),
  )
  vi.resetModules()
  const { sendPush } = await import('../push-provider.js')
  const result = await sendPush(
    { token: 'hms-token-1', provider: 'huawei' },
    {
      title: '课程提醒',
      body: '今晚 19:00 开课',
      channelId: 'msg-marimba',
      clickUrl: 'https://www.aizhs.top/notifications',
      data: { kind: 'course', id: 1 },
    },
  )
  return { result, requests }
}

describe('Huawei Push V3', () => {
  it('用应用级 OAuth 凭据发送并保留点击/渠道/数据', async () => {
    const { result, requests } = await sendOnce('80000000')
    expect(result.success).toBe(true)
    expect(result.provider).toBe('huawei')

    const tokenRequest = requests[0]
    expect(tokenRequest?.url).toContain('/oauth2/v3/token')
    expect(tokenRequest?.body).toContain('client_id=115751745')
    expect(tokenRequest?.body).toContain('client_secret=app-level-secret')

    const sendRequest = requests[1]
    expect(sendRequest?.url).toBe('https://push-api.cloud.huawei.com/v1/115751745/messages:send')
    expect(sendRequest?.body).toContain('"token":["hms-token-1"]')
    expect(sendRequest?.body).toContain('"channel_id":"msg-marimba"')
    expect(sendRequest?.body).toContain('"type":2')
    const parsed = JSON.parse(sendRequest?.body ?? '{}') as {
      message?: { data?: string }
    }
    expect(JSON.parse(parsed.message?.data ?? '{}')).toMatchObject({ kind: 'course', id: 1 })
  })

  it('非成功码按失败返回，不伪造 sent', async () => {
    const { result } = await sendOnce('80300002')
    expect(result.success).toBe(false)
    expect(result.provider).toBe('huawei')
    expect(result.error).toContain('80300002')
  })
})
